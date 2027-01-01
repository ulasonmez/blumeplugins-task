import { unstable_cache } from "next/cache";
import { adminApp, adminDb } from "./firebase";
import { youtubeUrl } from "@/lib/videoUrl";

const getCachedRoleplayMods = unstable_cache(async (projectId: string) => {
    if (adminApp().options.projectId !== projectId) throw new Error("Unexpected Firebase project.");
    const snapshot = await adminDb().collection("roleplayMods").orderBy("order").get();
    return snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
            title: typeof data.title === "string" ? data.title : "",
            videoUrl: typeof data.videoUrl === "string" ? youtubeUrl(data.videoUrl)?.href ?? "" : "",
            version: typeof data.publicVersion === "string" ? data.publicVersion : "",
            badge: typeof data.badge === "string" ? data.badge : "",
        };
    });
}, ["public-roleplay-mods"], { revalidate: 30 });

export function getPublicRoleplayMods() {
    const projectId = adminApp().options.projectId;
    if (!projectId) throw new Error("Firebase project ID is required.");
    return getCachedRoleplayMods(projectId);
}
