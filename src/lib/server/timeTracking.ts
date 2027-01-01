import { FieldValue, Timestamp, type DocumentReference, type DocumentSnapshot, type Transaction } from "firebase-admin/firestore";
import { adminDb, RequestError, type TeamUser } from "./firebase";
import { pluginAccess, writeActivity } from "./pluginAccess";

type TaskOperation =
    | { action: "start"; todoId: string; timeZone: string }
    | { action: "pause" }
    | { action: "recover"; todoId: string; endMillis: number; discard: boolean }
    | { action: "manual"; todoId: string; seconds: number; note: string }
    | { action: "complete" | "reopen" | "deleteTodo"; todoId: string }
    | { action: "deleteEntry"; todoId: string; entryId: string };

const seconds = (value: unknown) => typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value)) : 0;

function updateTotals(todo: DocumentSnapshot, source: string, delta: number, count: number) {
    const timer = Math.max(0, seconds(todo.get("timerTrackedSeconds")) + (source === "manual" ? 0 : delta));
    const manual = Math.max(0, seconds(todo.get("manualTrackedSeconds")) + (source === "manual" ? delta : 0));
    return {
        timerTrackedSeconds: timer, manualTrackedSeconds: manual, totalTrackedSeconds: timer + manual,
        timeEntryCount: Math.max(0, seconds(todo.get("timeEntryCount")) + count),
        ...(count > 0 ? { lastTrackedAt: FieldValue.serverTimestamp() } : {}),
    };
}

async function readTimer(tx: Transaction, pluginId: string, uid: string) {
    const timers = adminDb().collection("activeTimers");
    const scoped = timers.doc(`${uid}_${pluginId}`);
    const [scopedDoc, legacyDoc] = await Promise.all([tx.get(scoped), tx.get(timers.doc(uid))]);
    const matching = (record: DocumentSnapshot) => record.get("userId") === uid && record.get("pluginId") === pluginId;
    if (scopedDoc.exists && !matching(scopedDoc)) throw new RequestError(409, "Sayaç verisi onarılmalı.");
    const current = scopedDoc.exists ? scopedDoc : matching(legacyDoc) ? legacyDoc : null;
    return { scoped, current };
}

async function readRunningEntry(tx: Transaction, todo: DocumentReference, timer: DocumentSnapshot) {
    const id = timer.get("timeEntryId");
    if (typeof id !== "string" || !id || id.includes("/")) throw new RequestError(409, "Sayaç kaydı geçersiz.");
    const entry = await tx.get(todo.collection("timeEntries").doc(id));
    if (entry.exists && (entry.get("userId") !== timer.get("userId") || entry.get("status") !== "running")) {
        throw new RequestError(409, "Sayaç kaydı eşleşmiyor.");
    }
    return entry;
}

function closeTimer(
    tx: Transaction, todo: DocumentSnapshot, timer: DocumentSnapshot, entry: DocumentSnapshot,
    endedAt: Timestamp, source: "timer" | "recovery", removeTimer = true,
) {
    const startedAt = entry.get("startedAt") ?? timer.get("startedAt");
    if (!(startedAt instanceof Timestamp)) throw new RequestError(409, "Sayaç başlangıcı geçersiz.");
    if (endedAt.toMillis() < startedAt.toMillis()) throw new RequestError(400, "Bitiş, başlangıçtan önce olamaz.");
    const durationSeconds = Math.floor((endedAt.toMillis() - startedAt.toMillis()) / 1000);
    tx.set(entry.ref, {
        userId: timer.get("userId"), userName: entry.get("userName") ?? todo.get("createdByName") ?? "",
        startedAt, endedAt, durationSeconds, status: "completed", source,
        createdAt: entry.get("createdAt") ?? startedAt, updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    if (removeTimer) tx.delete(timer.ref);
    return updateTotals(todo, source, durationSeconds, 1);
}

export async function runTaskOperation(pluginId: string, user: TeamUser, operation: TaskOperation) {
    if (operation.action === "deleteTodo") {
        await deleteTask(pluginId, user, operation.todoId);
        return;
    }
    await adminDb().runTransaction(async (tx) => {
        const { plugin, project, elevated } = await pluginAccess(tx, pluginId, user);
        const teamTodo = plugin.collection("todos");
        const now = Timestamp.now();
        const action = operation.action;

        if (action === "pause" || action === "recover") {
            const { current } = await readTimer(tx, pluginId, user.uid);
            if (!current) {
                if (action === "recover") return;
                throw new RequestError(409, "Aktif sayaç bulunamadı.");
            }
            const todoId = current.get("todoId");
            if (typeof todoId !== "string" || !todoId || todoId.includes("/")
                || (action === "recover" && operation.todoId !== todoId)) {
                throw new RequestError(409, "Sayaç görevle eşleşmiyor.");
            }
            const todo = await tx.get(teamTodo.doc(todoId));
            if (!todo.exists) {
                tx.delete(current.ref);
                return;
            }
            if (todo.get("createdByUid") !== user.uid) throw new RequestError(403, "Bu sayaç size ait değil.");
            const entry = await readRunningEntry(tx, todo.ref, current);
            const discard = action === "recover" && operation.discard;
            const end = action === "recover" ? Timestamp.fromMillis(Math.min(now.toMillis(), operation.endMillis)) : now;
            if (discard) {
                tx.delete(entry.ref);
                tx.delete(current.ref);
            } else {
                tx.update(todo.ref, closeTimer(tx, todo, current, entry, end, action === "recover" ? "recovery" : "timer"));
            }
            const event = action === "pause" ? "paused_todo_timer" : discard ? "discarded_running_timer" : "recovered_long_timer";
            writeActivity(tx, plugin, user, event, todo.get("text"));
            return;
        }

        const todo = await tx.get(teamTodo.doc(operation.todoId));
        if (!todo.exists) throw new RequestError(404, "Görev bulunamadı.");
        if (todo.get("deletingAt")) throw new RequestError(409, "Görev siliniyor.");
        const owner = todo.get("createdByUid");
        if (owner !== user.uid && (!elevated || action === "start" || action === "manual")) {
            throw new RequestError(403, "Bu görev için yetkiniz yok.");
        }

        switch (operation.action) {
            case "start": {
                if (todo.get("completed")) throw new RequestError(409, "Tamamlanmış görevde sayaç başlatılamaz.");
                const { scoped, current } = await readTimer(tx, pluginId, owner);
                if (current?.get("todoId") === todo.id) return;
                if (current) {
                    const started = current.get("startedAt");
                    const formatter = new Intl.DateTimeFormat("en", { timeZone: operation.timeZone });
                    if (!(started instanceof Timestamp) || now.toMillis() - started.toMillis() > 8 * 3600 * 1000
                        || formatter.format(started.toDate()) !== formatter.format(now.toDate())) {
                        throw new RequestError(409, "Açık kalan sayacı kapatın veya kurtarın.");
                    }
                    const previous = await tx.get(teamTodo.doc(current.get("todoId")));
                    if (previous.exists) {
                        if (previous.get("createdByUid") !== owner || previous.get("deletingAt")) {
                            throw new RequestError(409, "Önceki sayaç görevle eşleşmiyor.");
                        }
                        const entry = await readRunningEntry(tx, previous.ref, current);
                        tx.update(previous.ref, closeTimer(tx, previous, current, entry, now, "timer", !current.ref.isEqual(scoped)));
                    } else if (!current.ref.isEqual(scoped)) {
                        tx.delete(current.ref);
                    }
                }
                const entry = todo.ref.collection("timeEntries").doc();
                tx.create(entry, {
                    userId: owner, userName: user.name, source: "timer", status: "running", startedAt: now,
                    endedAt: null, durationSeconds: 0, createdAt: now, updatedAt: now,
                });
                tx.set(scoped, {
                    userId: owner, pluginId, pluginName: project.get("name"), todoId: todo.id, todoText: todo.get("text"),
                    timeEntryId: entry.id, startedAt: now, createdAt: now, baseTrackedSeconds: seconds(todo.get("totalTrackedSeconds")),
                });
                if (!todo.get("firstStartedAt")) tx.update(todo.ref, { firstStartedAt: now });
                writeActivity(tx, plugin, user, current ? "switched_todo_timer" : "started_todo_timer", todo.get("text"));
                break;
            }
            case "manual":
                tx.create(todo.ref.collection("timeEntries").doc(), {
                    userId: owner, userName: user.name, source: "manual", status: "completed", startedAt: null,
                    endedAt: now, durationSeconds: operation.seconds, note: operation.note, createdAt: now, updatedAt: now,
                });
                tx.update(todo.ref, updateTotals(todo, "manual", operation.seconds, 1));
                writeActivity(tx, plugin, user, "added_manual_time", todo.get("text"));
                break;
            case "complete":
            case "reopen": {
                const completed = operation.action === "complete";
                if (todo.get("completed") === completed) return;
                let totals = {};
                if (completed) {
                    const { current } = await readTimer(tx, pluginId, owner);
                    if (current?.get("todoId") === todo.id) {
                        const entry = await readRunningEntry(tx, todo.ref, current);
                        totals = closeTimer(tx, todo, current, entry, now, "timer");
                    }
                }
                tx.update(todo.ref, { completed, completedAt: completed ? now : null, ...totals });
                writeActivity(tx, plugin, user, completed ? "completed_todo" : "uncompleted_todo", todo.get("text"));
                break;
            }
            case "deleteEntry": {
                const entry = await tx.get(todo.ref.collection("timeEntries").doc(operation.entryId));
                if (!entry.exists) return;
                if (entry.get("userId") !== owner || entry.get("status") !== "completed") {
                    throw new RequestError(409, "Bu süre kaydı silinemez.");
                }
                tx.delete(entry.ref);
                tx.update(todo.ref, updateTotals(todo, entry.get("source"), -seconds(entry.get("durationSeconds")), -1));
                writeActivity(tx, plugin, user, "deleted_time_entry", todo.get("text"));
                break;
            }
        }
    });
}

async function deleteTask(pluginId: string, user: TeamUser, todoId: string) {
    let more: boolean;
    do {
        more = await adminDb().runTransaction(async (tx) => {
            const { plugin, elevated } = await pluginAccess(tx, pluginId, user);
            const todo = await tx.get(plugin.collection("todos").doc(todoId));
            if (!todo.exists) return false;
            const owner = todo.get("createdByUid");
            if (owner !== user.uid && !elevated) throw new RequestError(403, "Bu görev için yetkiniz yok.");
            if (!todo.get("deletingAt")) {
                const { current } = await readTimer(tx, pluginId, owner);
                if (current?.get("todoId") === todo.id) throw new RequestError(409, "Önce çalışan sayacı durdurun.");
            }
            const entries = await tx.get(todo.ref.collection("timeEntries").limit(400));
            if (entries.size === 400) {
                tx.update(todo.ref, { deletingAt: FieldValue.serverTimestamp() });
                entries.docs.forEach((entry) => tx.delete(entry.ref));
                return true;
            }
            entries.docs.forEach((entry) => tx.delete(entry.ref));
            tx.delete(todo.ref);
            writeActivity(tx, plugin, user, "deleted_todo", todo.get("text"));
            return false;
        });
    } while (more);
}
