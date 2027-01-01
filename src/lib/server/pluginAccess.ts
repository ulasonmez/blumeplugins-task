import { FieldValue, type Transaction, type DocumentReference } from "firebase-admin/firestore";
import { adminDb, RequestError, type TeamUser } from "./firebase";

export async function pluginAccess(transaction: Transaction, pluginId: string, user: TeamUser) {
    const plugin = adminDb().collection("plugins").doc(pluginId);
    const [project, member] = await Promise.all([
        transaction.get(plugin),
        transaction.get(plugin.collection("members").doc(user.uid)),
    ]);
    if (!project.exists) throw new RequestError(404, "Plugin not found.");
    const isCreator = project.get("createdByUid") === user.uid;
    const elevated = user.role === "superadmin" || (user.role === "admin" && member.exists);
    if (!isCreator && !member.exists && !elevated) {
        throw new RequestError(403, "Plugin membership is required.");
    }
    return { plugin, project, elevated, canManage: isCreator || elevated || member.get("role") === "owner" };
}

export function writeActivity(
    transaction: Transaction, plugin: DocumentReference, user: TeamUser, action: string, details: unknown,
) {
    transaction.create(plugin.collection("logs").doc(), {
        uid: user.uid, userName: user.name, action,
        details: typeof details === "string" ? details.slice(0, 4000) : "", timestamp: FieldValue.serverTimestamp(),
    });
}
