import { FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { adminApp, adminDb, requireTeamUser, RequestError, type TeamUser } from "@/lib/server/firebase";
import { pluginAccess, writeActivity } from "@/lib/server/pluginAccess";
import { runTaskOperation } from "@/lib/server/timeTracking";
import { loginEmail } from "@/lib/teamIdentity";

function identifier(value: unknown) {
    if (typeof value !== "string" || !value || value.length > 150 || value.includes("/") || value === "." || value === "..") {
        throw new RequestError(400, "Invalid document identifier.");
    }
    return value;
}

function dateString(value: unknown) {
    if (value === "") return value;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new RequestError(400, "Invalid date.");
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new RequestError(400, "Invalid date.");
    }
    return value;
}

async function handleOperation(pluginId: string, user: TeamUser, data: Record<string, unknown>) {
    const action = data.action;
    switch (action) {
        case "pause":
            return runTaskOperation(pluginId, user, { action });
        case "start": {
            const timeZone = typeof data.timeZone === "string" && data.timeZone.length < 100 ? data.timeZone : "UTC";
            try { new Intl.DateTimeFormat("en", { timeZone }); } catch { throw new RequestError(400, "Invalid time zone."); }
            return runTaskOperation(pluginId, user, { action, todoId: identifier(data.todoId), timeZone });
        }
        case "recover":
            if (typeof data.endMillis !== "number" || !Number.isFinite(data.endMillis) || data.endMillis < 0) {
                throw new RequestError(400, "Invalid end time.");
            }
            return runTaskOperation(pluginId, user, {
                action, todoId: identifier(data.todoId), endMillis: data.endMillis, discard: data.discard === true,
            });
        case "manual":
            if (typeof data.seconds !== "number" || !Number.isSafeInteger(data.seconds) || data.seconds <= 0 || data.seconds > 31 * 86400) {
                throw new RequestError(400, "Süre 1 saniye ile 31 gün arasında olmalıdır.");
            }
            return runTaskOperation(pluginId, user, {
                action, todoId: identifier(data.todoId), seconds: data.seconds,
                note: typeof data.note === "string" ? data.note.slice(0, 4000) : "",
            });
        case "complete":
        case "reopen":
        case "deleteTodo":
            return runTaskOperation(pluginId, user, { action, todoId: identifier(data.todoId) });
        case "deleteEntry":
            return runTaskOperation(pluginId, user, { action, todoId: identifier(data.todoId), entryId: identifier(data.entryId) });
        case "addMember": {
            const name = typeof data.name === "string" ? data.name.trim() : "";
            if (!name || name.length > 120) throw new RequestError(400, "Invalid username.");
            // Authorize before looking up a team identity and check again in the write transaction.
            const allowed = await adminDb().runTransaction(async (tx) => (await pluginAccess(tx, pluginId, user)).canManage);
            if (!allowed) throw new RequestError(403, "Plugin management access is required.");
            const candidate = await getAuth(adminApp()).getUserByEmail(loginEmail(name)).catch(() => null);
            if (!candidate || candidate.disabled) throw new RequestError(404, "User not found.");
            await adminDb().runTransaction(async (tx) => {
                const { plugin, canManage } = await pluginAccess(tx, pluginId, user);
                if (!canManage) throw new RequestError(403, "Plugin management access is required.");
                const ref = plugin.collection("members").doc(candidate.uid);
                const [profile, existing] = await Promise.all([
                    tx.get(adminDb().collection("users").doc(candidate.uid)), tx.get(ref),
                ]);
                const displayName = profile.get("displayName");
                if (typeof displayName !== "string") throw new RequestError(404, "User not found.");
                if (existing.exists) throw new RequestError(409, "User is already a member.");
                tx.create(ref, { uid: candidate.uid, displayName, role: "member", joinedAt: FieldValue.serverTimestamp() });
                writeActivity(tx, plugin, user, "added_member", displayName);
            });
            return;
        }
        case "removeMember":
        case "setDate":
        case "addTodo":
        case "visit":
            await adminDb().runTransaction(async (tx) => {
                const { plugin, canManage } = await pluginAccess(tx, pluginId, user);
                if (action === "removeMember") {
                    if (!canManage) throw new RequestError(403, "Plugin management access is required.");
                    const member = await tx.get(plugin.collection("members").doc(identifier(data.uid)));
                    if (!member.exists) return;
                    if (member.get("role") !== "member") throw new RequestError(403, "Plugin owners cannot be removed.");
                    tx.delete(member.ref);
                    writeActivity(tx, plugin, user, "removed_member", member.get("displayName"));
                } else if (action === "setDate") {
                    const field = data.field;
                    if (field !== "startDate" && field !== "endDate") throw new RequestError(400, "Invalid date field.");
                    const date = dateString(data.value);
                    tx.update(plugin, { [field]: date });
                    writeActivity(tx, plugin, user, "changed_date", `${field === "startDate" ? "Start" : "End"} date changed to ${date}`);
                } else if (action === "addTodo") {
                    const todo = typeof data.text === "string" ? data.text.trim() : "";
                    if (!todo || todo.length > 4000 || typeof data.order !== "number" || !Number.isSafeInteger(data.order)) {
                        throw new RequestError(400, "Invalid task.");
                    }
                    tx.create(plugin.collection("todos").doc(), {
                        text: todo, createdByUid: user.uid, createdByName: user.name, completed: false,
                        createdAt: FieldValue.serverTimestamp(), completedAt: null, notes: "", order: data.order,
                    });
                    writeActivity(tx, plugin, user, "added_todo", todo);
                } else {
                    writeActivity(tx, plugin, user, "entered_page", "Viewed the plugin page");
                }
            });
            return;
        default:
            throw new RequestError(400, "Unknown operation.");
    }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const user = await requireTeamUser(request);
        const { id } = await context.params;
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new RequestError(400, "Invalid request.");
        await handleOperation(identifier(id), user, body);
        return Response.json({ ok: true });
    } catch (error) {
        if (error instanceof RequestError) return Response.json({ error: error.message }, { status: error.status });
        console.error("Plugin operation failed:", error);
        return Response.json({ error: "The change could not be saved." }, { status: 500 });
    }
}
