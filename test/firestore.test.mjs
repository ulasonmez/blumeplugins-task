import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readFile } from "node:fs/promises";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";

let env;
const database = (uid, token) => uid ? env.authenticatedContext(uid, token).firestore() : env.unauthenticatedContext().firestore();

before(async () => {
    env = await initializeTestEnvironment({
        projectId: "demo-blume-security",
        firestore: { rules: await readFile("firestore.rules", "utf8") },
    });
    await env.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const batch = writeBatch(db);
        for (const [id, displayName] of [["root", "Ulas"], ["admin", "Emir"], ["owner", "Owner"], ["member", "Member"], ["other", "Other"]]) {
            batch.set(doc(db, "users", id), { displayName, email: `${id}@example.test` });
        }
        batch.set(doc(db, "plugins", "one"), { createdByUid: "owner", memberUids: ["other"], order: 0 });
        batch.set(doc(db, "plugins", "legacy"), { createdByUid: "owner" });
        for (const [uid, role] of [["owner", "owner"], ["member", "member"]]) {
            batch.set(doc(db, "plugins", "one", "members", uid), { uid, role });
        }
        batch.set(doc(db, "plugins", "one", "todos", "task"), { createdByUid: "member", text: "Task", totalTrackedSeconds: 20 });
        batch.set(doc(db, "plugins", "one", "todos", "task", "timeEntries", "entry"), { userId: "member", durationSeconds: 20 });
        batch.set(doc(db, "activeTimers", "member"), { userId: "member", pluginId: "one" });
        batch.set(doc(db, "plugins", "one", "logs", "event"), { uid: "member" });
        batch.set(doc(db, "roleplayMods", "record"), { title: "Published", version: "private" });
        await batch.commit();
    });
});

after(async () => env?.cleanup());

test("project queries and membership only expose authorized records", async () => {
    const member = database("member");
    const outsider = database("other");
    await assertFails(getDoc(doc(database(), "plugins", "one")));
    await assertFails(getDoc(doc(outsider, "plugins", "one")));
    await assertFails(getDoc(doc(database("new", { name: "Ulas" }), "plugins", "one")));
    await assertFails(getDocs(collection(member, "plugins")));
    await assertFails(getDocs(collection(outsider, "plugins", "one", "members")));
    await assertSucceeds(getDoc(doc(member, "plugins", "one")));
    await assertSucceeds(getDocs(collection(member, "plugins", "one", "members")));
    const memberships = await assertSucceeds(getDocs(query(collectionGroup(member, "members"), where("uid", "==", "member"))));
    assert.equal(memberships.size, 1);
    const legacy = await assertSucceeds(getDocs(query(collection(database("owner"), "plugins"), where("createdByUid", "==", "owner"))));
    assert.equal(legacy.size, 2);
    await assertSucceeds(getDocs(collection(database("root"), "plugins")));
});

test("plugin, profiles, membership and sorting enforce distinct permissions", async () => {
    const plugin = (uid) => doc(database(uid), "plugins", "one");
    await assertFails(updateDoc(plugin("other"), { startDate: "2026-11-30" }));
    await assertFails(updateDoc(plugin("member"), { memberUids: ["other"] }));
    await assertFails(updateDoc(plugin("owner"), { order: 5 }));
    await assertSucceeds(updateDoc(plugin("root"), { order: 5 }));
    await assertFails(updateDoc(plugin("admin"), { name: "New", videoUrl: "https://youtu.be/abcdefghijk" }));
    await assertSucceeds(updateDoc(plugin("owner"), { name: "New", videoUrl: "https://youtu.be/abcdefghijk" }));
    await assertFails(updateDoc(plugin("owner"), { videoUrl: "https://example.test/" }));
    await assertFails(getDocs(collection(database("root"), "users")));
    await assertFails(getDoc(doc(database("member"), "users", "owner")));
    await assertFails(setDoc(doc(database("new"), "users", "new"), { displayName: "New" }));
    await assertFails(updateDoc(doc(database("member"), "users", "member"), { displayName: "Emir" }));
    const db = database("admin");
    const project = doc(db, "plugins", "new");
    const owner = doc(project, "members", "admin");
    const fields = { createdByUid: "admin", createdByName: "Emir", name: "Created", videoUrl: "https://youtu.be/abcdefghijk", createdAt: serverTimestamp() };
    await assertFails(setDoc(project, fields));
    const batch = writeBatch(db);
    batch.set(project, fields);
    batch.set(owner, { uid: "admin", role: "owner", displayName: "Emir", joinedAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
});

test("timer data, summaries and activity are writable only through the server", async () => {
    const member = database("member");
    const other = database("other");
    await assertSucceeds(getDoc(doc(member, "activeTimers", "member")));
    await assertSucceeds(getDoc(doc(member, "activeTimers", "member_one")));
    await assertFails(getDoc(doc(other, "activeTimers", "member")));
    await assertFails(updateDoc(doc(other, "activeTimers", "member"), { userId: "other" }));
    await assertFails(updateDoc(doc(member, "activeTimers", "member"), { pluginId: "changed" }));
    const task = doc(member, "plugins", "one", "todos", "task");
    await assertSucceeds(updateDoc(task, { notes: "Edited" }));
    await assertFails(updateDoc(task, { totalTrackedSeconds: 999 }));
    await assertFails(updateDoc(doc(task, "timeEntries", "entry"), { userId: "other" }));
    await assertFails(updateDoc(doc(member, "plugins", "one", "logs", "event"), { uid: "other" }));
    await assertFails(setDoc(doc(member, "plugins", "one", "logs", "new"), { uid: "other" }));
});

test("chat messages carry the sender's own identity and stay unchanged", async () => {
    const message = (uid, id) => doc(database(uid), "plugins", "one", "messages", id);
    const fields = { text: "Hello", senderId: "member", senderName: "Member", createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(message("member", "first"), fields));
    await assertSucceeds(getDoc(message("owner", "first")));
    await assertFails(getDoc(message("other", "first")));
    await assertFails(setDoc(message("other", "outside"), { ...fields, senderId: "other", senderName: "Other" }));
    await assertFails(setDoc(message("owner", "forged"), fields));
    await assertFails(setDoc(message("owner", "name"), { ...fields, senderId: "owner", senderName: "Ulas" }));
    await assertFails(updateDoc(message("owner", "first"), { text: "Changed" }));
    await assertFails(deleteDoc(message("owner", "first")));
});

test("Roleplay source documents require an administrator", async () => {
    const record = (uid) => doc(database(uid), "roleplayMods", "record");
    await assertFails(getDoc(record()));
    await assertFails(getDoc(record("member")));
    await assertSucceeds(getDoc(record("root")));
});
