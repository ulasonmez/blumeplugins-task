import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebaseAuth";
import { getTeamProfile } from "@/lib/team";

export function useTeamSession() {
    const router = useRouter();
    const [session, setSession] = useState<{
        user: User;
        profile: NonNullable<Awaited<ReturnType<typeof getTeamProfile>>>;
    } | null>(null);
    useEffect(() => {
        let active = true;
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                if (active) {
                    setSession(null);
                    router.replace("/auth");
                }
                return;
            }
            const profile = await getTeamProfile(user).catch(() => null);
            if (!active || auth.currentUser !== user) return;
            if (profile) setSession({ user, profile });
            else await signOut(auth);
        });
        return () => {
            active = false;
            unsubscribe();
        };
    }, [router]);
    return session;
}
