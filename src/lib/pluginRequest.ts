import { auth } from "@/lib/firebaseAuth";

export async function pluginRequest(pluginId: string, data: Record<string, unknown>) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Please sign in again.");
    const response = await fetch(`/api/plugins/${encodeURIComponent(pluginId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The change could not be saved.");
    return result;
}
