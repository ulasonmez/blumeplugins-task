import type { User } from "firebase/auth";
import { loginEmail, teamRole } from "@/lib/teamIdentity";

export { loginEmail };

export async function getTeamProfile(user: User) {
    const [{ db }, { doc, getDoc }] = await Promise.all([
        import("@/lib/firebase"), import("firebase/firestore"),
    ]);
    const profile = await getDoc(doc(db, "users", user.uid));
    const displayName = profile.data()?.displayName;
    return typeof displayName === "string" ? { displayName, role: teamRole(displayName) } : null;
}
