import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { after, before, test } from "node:test";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const projectId = "demo-blume-security";
const host = "http://127.0.0.1:3190";
const password = "test-only-password-112";
const tokens = {};
let appProcess;
let db;

before(async () => {
    assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^(127[.]0[.]0[.]1|localhost):/);
    assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "", /^(127[.]0[.]0[.]1|localhost):/);
    const app = initializeApp({ projectId });
    db = getFirestore(app);
    const auth = getAuth(app);
    for (const [uid, displayName] of [["owner", "Owner"], ["member", "Member"], ["other", "Other"], ["noProfile", "NoProfile"]]) {
        const email = `${uid.toLowerCase()}@plugin-tasks.local`;
        await auth.createUser({ uid, email, password, displayName: uid === "other" ? "Ulas" : displayName });
        if (uid !== "noProfile") await db.doc(`users/${uid}`).set({ displayName });
        const login = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, returnSecureToken: true }),
        });
        assert.equal(login.status, 200);
        tokens[uid] = (await login.json()).idToken;
    }
    await db.doc("plugins/one").set({ name: "One", createdByUid: "owner" });
    await db.doc("plugins/one/members/member").set({ uid: "member", displayName: "Member", role: "member" });
    await db.doc("plugins/two").set({ name: "Two", createdByUid: "member" });
    await db.doc("roleplayMods/a").set({ title: "Second", videoUrl: "https://youtu.be/abcdefghijk", order: 2, version: "private", publicVersion: "published", extra: "hidden" });
    await db.doc("roleplayMods/b").set({ title: "First", videoUrl: "https://www.youtube.com/watch?v=abcdefghijk", order: 1, version: "private" });

    appProcess = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3190"], {
        stdio: "inherit",
        env: { ...process.env, GCLOUD_PROJECT: projectId, FIREBASE_ADMIN_CLIENT_EMAIL: "", FIREBASE_ADMIN_PRIVATE_KEY: "" },
    });
    for (let attempt = 0; attempt < 50; attempt++) {
        const response = await fetch(`${host}/auth`).catch(() => null);
        if (response?.ok) return;
        if (appProcess.exitCode !== null) break;
        await delay(100);
    }
    throw new Error("Local production server did not start.");
});

after(async () => {
    appProcess?.kill();
    await db?.terminate();
});

async function call(uid, data, status = 200, pluginId = "one") {
    const response = await fetch(`${host}/api/plugins/${pluginId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(uid ? { Authorization: `Bearer ${tokens[uid]}` } : {}) },
        body: JSON.stringify(data),
    });
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
}

test("membership and date changes are scoped and recorded under the verified actor", async () => {
    await call(null, { action: "setDate", field: "startDate", value: "2026-11-30" }, 401);
    await call("noProfile", { action: "visit" }, 403);
    await call("other", { action: "setDate", field: "startDate", value: "2026-11-30" }, 403);
    await call("member", { action: "addMember", name: "Other" }, 403);
    await call("member", { action: "setDate", field: "startDate", value: "2026-02-30" }, 400);
    await call("member", { action: "setDate", field: "startDate", value: "2026-11-30" });
    await call("owner", { action: "addMember", name: "Other" });
    await call("other", { action: "visit" });
    await call("owner", { action: "removeMember", uid: "other" });
    await call("other", { action: "visit" }, 403);
    const events = await db.collection("plugins/one/logs").get();
    const dateChange = events.docs.find((event) => event.get("action") === "changed_date");
    assert.equal(dateChange?.get("uid"), "member");
    assert.equal(dateChange?.get("userName"), "Member");
    assert.ok(dateChange?.get("timestamp") instanceof Timestamp);
    await getAuth().updateUser("other", { disabled: true });
    await call("other", { action: "visit" }, 401);
});

test("legacy and scoped timers maintain matching records and task totals", async () => {
    const tasks = db.collection("plugins/one/todos");
    const own = tasks.doc("own");
    const second = tasks.doc("second");
    const legacy = tasks.doc("legacy");
    const startedAt = Timestamp.fromMillis(Date.now() - 90_000);
    for (const task of [own, second, legacy]) await task.set({ text: task.id, createdByUid: "member", completed: false });
    await legacy.collection("timeEntries").doc("old").set({ userId: "member", status: "running", startedAt, source: "timer" });
    await db.doc("activeTimers/member").set({
        userId: "member", pluginId: "one", todoId: "legacy", timeEntryId: "old", startedAt,
    });
    await call("member", { action: "pause" });
    assert.equal((await db.doc("activeTimers/member").get()).exists, false);
    assert.ok((await legacy.get()).get("totalTrackedSeconds") >= 90);

    await call("owner", { action: "start", todoId: "own", timeZone: "UTC" }, 403);
    await Promise.all([
        call("member", { action: "start", todoId: "own", timeZone: "UTC" }),
        call("member", { action: "start", todoId: "own", timeZone: "UTC" }),
    ]);
    assert.equal((await own.collection("timeEntries").get()).size, 1);
    await db.doc("plugins/two/todos/independent").set({ text: "Independent", createdByUid: "member", completed: false });
    await call("member", { action: "start", todoId: "independent", timeZone: "UTC" }, 200, "two");
    await call("member", { action: "start", todoId: "second", timeZone: "UTC" });
    assert.equal((await db.doc("activeTimers/member_one").get()).get("todoId"), "second");
    assert.equal((await db.doc("activeTimers/member_two").get()).get("todoId"), "independent");
    await call("member", { action: "complete", todoId: "second" });
    assert.equal((await db.doc("activeTimers/member_one").get()).exists, false);
    await call("member", { action: "manual", todoId: "own", seconds: 120 });
    const entries = own.collection("timeEntries");
    const manual = (await entries.where("source", "==", "manual").get()).docs[0];
    const aggregate = async () => {
        const snapshot = await own.get();
        const records = await entries.where("status", "==", "completed").get();
        assert.equal(snapshot.get("totalTrackedSeconds"), records.docs.reduce((sum, doc) => sum + doc.get("durationSeconds"), 0));
        assert.equal(snapshot.get("timeEntryCount"), records.size);
    };
    await aggregate();
    await call("member", { action: "deleteEntry", todoId: "own", entryId: manual.id });
    await aggregate();
    await call("member", { action: "start", todoId: "own", timeZone: "UTC" });
    await call("member", { action: "recover", todoId: "own", endMillis: Date.now() });
    await aggregate();
    await call("member", { action: "deleteTodo", todoId: "own" });
    assert.equal((await own.get()).exists, false);
    assert.equal((await entries.get()).empty, true);
});

test("public JSON projects explicit fields and public routes have protective headers", async () => {
    const auth = await fetch(`${host}/auth`);
    assert.equal(auth.headers.get("x-frame-options"), "DENY");
    assert.equal(auth.headers.get("x-content-type-options"), "nosniff");
    assert.match(auth.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    assert.doesNotMatch(await auth.text(), /Don.t have an account/);
    assert.equal((await fetch(`${host}/api/youtuber-info`)).status, 404);
    async function expectList(videos) {
        const deadline = Date.now() + 40_000;
        let output;
        do {
            const response = await fetch(`${host}/roleplay-mods.json`);
            assert.equal(response.status, 200);
            output = await response.json();
            if (JSON.stringify(output) === JSON.stringify({ videos })) return;
            await delay(1000);
        } while (Date.now() < deadline);
        assert.deepEqual(output, { videos });
    }

    const first = { title: "First", videoUrl: "https://www.youtube.com/watch?v=abcdefghijk", version: "", badge: "" };
    const second = { title: "Second", videoUrl: "https://youtu.be/abcdefghijk", version: "published", badge: "" };
    await expectList([first, second]);
    await db.doc("roleplayMods/a").update({ order: 0, publicVersion: "updated", version: "still private" });
    await expectList([{ ...second, version: "updated" }, first]);
});
