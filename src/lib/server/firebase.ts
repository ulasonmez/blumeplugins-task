import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { teamRole } from "@/lib/teamIdentity";

export function adminApp() {
    const existing = getApps()[0];
    if (existing) return existing;
    const emulatorProject = process.env.GCLOUD_PROJECT;
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST && emulatorProject?.startsWith("demo-")) {
        return initializeApp({ projectId: emulatorProject });
    }
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
    if (Boolean(clientEmail) !== Boolean(privateKey) || !projectId) {
        throw new Error("Firebase Admin configuration is incomplete.");
    }
    const credential = clientEmail && privateKey ? cert({ projectId, clientEmail, privateKey }) : applicationDefault();
    return initializeApp({ projectId, credential });
}

export function adminDb() {
    return getFirestore(adminApp());
}

export class RequestError extends Error {
    constructor(readonly status: number, message: string) {
        super(message);
    }
}

export async function requireTeamUser(request: Request) {
    const header = request.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) throw new RequestError(401, "Please sign in again.");
    const auth = getAuth(adminApp());
    const token = await auth.verifyIdToken(header.slice(7), true).catch(() => null);
    if (!token) throw new RequestError(401, "Please sign in again.");
    const profile = await adminDb().collection("users").doc(token.uid).get();
    const name = profile.data()?.displayName;
    if (typeof name !== "string") throw new RequestError(403, "Team access is required.");
    return { uid: token.uid, name, role: teamRole(name) };
}

export type TeamUser = Awaited<ReturnType<typeof requireTeamUser>>;
