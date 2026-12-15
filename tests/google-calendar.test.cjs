const test = require("node:test");
const assert = require("node:assert/strict");

require("../js/calendar-data.js");
require("../js/mock-data.js");
const { createMockServices } = require("../js/mock-service.js");

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function createCalendarHarness(sessionStorage = new MemoryStorage()) {
  const eventStore = new Map();
  const firestoreStore = new Map();
  const preferences = new Map();
  const calls = [];
  let authListener = null;
  let consentedScopes = [];
  let authParameters = null;
  let omitCredentialExtractor = false;
  let signInPopupCount = 0;
  let reauthenticatePopupCount = 0;

  function documentReference(path) {
    return {
      async get() {
        const value = firestoreStore.get(path);
        return { exists: value !== undefined, data: () => value };
      },
      async set(value) { firestoreStore.set(path, value); },
      collection(name) { return collectionReference(`${path}/${name}`); }
    };
  }

  function collectionReference(path) {
    return {
      doc(id) { return documentReference(`${path}/${id}`); },
      async get() {
        const prefix = `${path}/`;
        const docs = [...preferences.entries()]
          .filter(([docPath]) => docPath.startsWith(prefix))
          .map(([docPath, data]) => ({
            id: docPath.slice(prefix.length),
            data: () => data
          }));
        return { docs };
      }
    };
  }

  const db = { collection(name) { return collectionReference(name); } };
  const authUser = {
    uid: "calendar-test-user",
    displayName: "Calendar Test",
    email: "calendar-test@example.com",
    async reauthenticateWithPopup(provider) {
      reauthenticatePopupCount += 1;
      consentedScopes = [...provider.scopes];
      return { credential: { accessToken: "mock-calendar-access-token" } };
    }
  };
  const authClient = {
    currentUser: authUser,
    onAuthStateChanged(listener) { authListener = listener; },
    async signInWithPopup(provider) {
      signInPopupCount += 1;
      consentedScopes = [...provider.scopes];
      await authListener(authUser);
      return { user: authUser, credential: { accessToken: "mock-calendar-access-token" } };
    },
    async signOut() {}
  };

  class GoogleAuthProvider {
    constructor() { this.scopes = []; }
    addScope(scope) { this.scopes.push(scope); }
    setCustomParameters(parameters) { authParameters = parameters; }
    static credentialFromResult(result) { return omitCredentialExtractor ? null : result.credential; }
  }

  const app = { auth: () => authClient, firestore: () => db };
  const firebase = {
    apps: [app],
    app: () => app,
    initializeApp: () => app,
    auth: { GoogleAuthProvider },
    firestore: { FieldValue: { serverTimestamp: () => "server-time" } }
  };

  global.window = global;
  global.localStorage = new MemoryStorage();
  global.sessionStorage = sessionStorage;
  global.location = { origin: "https://example.test", pathname: "/f1/" };
  global.fetch = async (url, options = {}) => {
    const method = options.method || "GET";
    const eventId = method === "POST" ? null : decodeURIComponent(url.split("/").pop());
    calls.push({ method, url, authorization: options.headers?.Authorization });
    assert.equal(options.headers?.Authorization, "Bearer mock-calendar-access-token");

    if (method === "GET") {
      if (!eventStore.has(eventId)) return response(404, { error: { message: "Not found" } });
      return response(200, eventStore.get(eventId));
    }
    if (method === "POST") {
      const event = JSON.parse(options.body);
      eventStore.set(event.id, event);
      return response(200, event);
    }
    if (method === "PATCH") {
      const event = { ...eventStore.get(eventId), ...JSON.parse(options.body), id: eventId };
      eventStore.set(eventId, event);
      return response(200, event);
    }
    if (method === "DELETE") {
      eventStore.delete(eventId);
      return response(204, null);
    }
    throw new Error(`Unexpected Calendar API method: ${method}`);
  };

  global.F1FirebaseConfig = {};
  global.F1FirebaseServices = undefined;
  delete require.cache[require.resolve("../js/firebase-service.js")];
  require("../js/firebase-service.js");

  const services = global.F1FirebaseServices.createFirebaseServices(firebase);
  return {
    services,
    authUser,
    calls,
    eventStore,
    firestoreStore,
    sessionStorage,
    get consentedScopes() { return consentedScopes; },
    get authParameters() { return authParameters; },
    get signInPopupCount() { return signInPopupCount; },
    get reauthenticatePopupCount() { return reauthenticatePopupCount; },
    omitCredentialExtractor() { omitCredentialExtractor = true; },
    async signIn() { await authListener(authUser); }
  };
}

function response(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async json() {
      if (body === null) throw new Error("No JSON body");
      return body;
    }
  };
}

test("首次 Google 登入取得行事曆權限，之後同步不再要求登入", async () => {
  const harness = createCalendarHarness();
  const user = await harness.services.auth.signInWithGoogle();
  const uid = user.uid;
  const accessToken = await harness.services.calendar.authorize(uid);
  assert.equal(accessToken, "mock-calendar-access-token");
  assert.deepEqual(harness.consentedScopes, ["https://www.googleapis.com/auth/calendar.events.owned"]);
  assert.deepEqual(harness.authParameters, { prompt: "select_account" });
  assert.equal(await harness.services.calendar.authorize(uid), accessToken);
  assert.equal(harness.signInPopupCount, 1);
  assert.equal(harness.reauthenticatePopupCount, 0);

  const event = global.F1CalendarData.events.find((item) => item.id === "bahrain-2027");
  const session = event.sessions.find((item) => item.id.endsWith("-fp1"));
  assert.ok(new Date(session.startsAtUtc).getTime() > Date.now());

  const created = await harness.services.calendar.syncSelectedSessions(uid, [session.id], [event], accessToken);
  assert.deepEqual(created, { created: 1, updated: 0, deleted: 0, synced: 1 });
  assert.equal(harness.eventStore.size, 1);
  const calendarEventId = [...harness.eventStore.keys()][0];
  const firstVersion = harness.eventStore.get(calendarEventId);
  assert.equal(firstVersion.summary, `F1資訊通｜${event.name}・${session.label}`);
  assert.deepEqual(firstVersion.reminders, {
    useDefault: false,
    overrides: [{ method: "popup", minutes: 10 }]
  });

  const changedTime = new Date(new Date(session.startsAtUtc).getTime() + 60 * 60 * 1000).toISOString();
  const updatedEvent = {
    ...event,
    sessions: event.sessions.map((item) => item.id === session.id ? { ...item, startsAtUtc: changedTime } : item)
  };
  const updated = await harness.services.calendar.syncSelectedSessions(uid, [session.id], [updatedEvent], accessToken);
  assert.deepEqual(updated, { created: 0, updated: 1, deleted: 0, synced: 1 });
  assert.equal(harness.eventStore.get(calendarEventId).start.dateTime, changedTime);

  const removed = await harness.services.calendar.syncSelectedSessions(uid, [], [updatedEvent], accessToken);
  assert.deepEqual(removed, { created: 0, updated: 0, deleted: 1, synced: 0 });
  assert.equal(harness.eventStore.size, 0);
  assert.deepEqual(harness.firestoreStore.get(`users/${uid}/settings/calendar`).sessionIds, []);
  assert.ok(harness.calls.some((call) => call.method === "POST"));
  assert.ok(harness.calls.some((call) => call.method === "PATCH"));
  assert.ok(harness.calls.some((call) => call.method === "DELETE"));
});

test("Google 登入結果可提供 Calendar access token", async () => {
  const harness = createCalendarHarness();
  harness.omitCredentialExtractor();
  await harness.services.auth.signInWithGoogle();
  const accessToken = await harness.services.calendar.authorize(harness.authUser.uid);
  assert.equal(accessToken, "mock-calendar-access-token");
});

test("Calendar access token 在同一分頁重新載入後仍可重用", async () => {
  const sessionStorage = new MemoryStorage();
  const firstLoad = createCalendarHarness(sessionStorage);
  await firstLoad.services.auth.signInWithGoogle();
  assert.ok(sessionStorage.getItem("f1-google-calendar-token-v1"));

  const reloadedPage = createCalendarHarness(sessionStorage);
  await reloadedPage.signIn();
  const accessToken = await reloadedPage.services.calendar.authorize(reloadedPage.authUser.uid);
  assert.equal(accessToken, "mock-calendar-access-token");
  assert.equal(reloadedPage.signInPopupCount, 0);
  assert.equal(reloadedPage.reauthenticatePopupCount, 0);

  await reloadedPage.services.auth.signOut();
  assert.equal(sessionStorage.getItem("f1-google-calendar-token-v1"), null);
});
