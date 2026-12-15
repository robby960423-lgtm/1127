(function (root) {
  "use strict";

  function createFirebaseServices(firebase) {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(root.F1FirebaseConfig);
    const authClient = app.auth();
    const db = app.firestore();
    const calendarScope = "https://www.googleapis.com/auth/calendar.events.owned";
    const calendarTokenStorageKey = "f1-google-calendar-token-v1";
    const calendarTokenLifetimeMs = 50 * 60 * 1000;
    const preferenceCache = new Map();
    const listeners = new Set();
    const userLoads = new Map();
    let currentUser = null;
    let calendarAccessToken = null;
    let calendarAccessTokenUid = null;
    let calendarAccessTokenExpiresAt = 0;
    let readyResolve;
    let initialAuthResolved = false;
    const ready = new Promise((resolve) => { readyResolve = resolve; });

    function toPublicUser(user) {
      if (!user) return null;
      return {
        uid: user.uid,
        displayName: user.displayName || "Google 使用者",
        email: user.email || "",
        photoURL: user.photoURL || null,
        provider: "google"
      };
    }

    function emitAuthChange() {
      listeners.forEach((listener) => listener(currentUser));
    }

    async function ensureProfile(user) {
      const profileRef = db.collection("users").doc(user.uid);
      const profile = await profileRef.get();
      if (!profile.exists) {
        const serverTime = firebase.firestore.FieldValue.serverTimestamp();
        await profileRef.set({ uid: user.uid, createdAt: serverTime, updatedAt: serverTime });
      }
    }

    function clearUserCaches() {
      preferenceCache.clear();
      userLoads.clear();
      clearCalendarAccessToken();
    }

    function clearCalendarAccessToken() {
      calendarAccessToken = null;
      calendarAccessTokenUid = null;
      calendarAccessTokenExpiresAt = 0;
      try { root.sessionStorage?.removeItem(calendarTokenStorageKey); } catch (_error) { /* Storage may be unavailable. */ }
    }

    function storeCalendarAccessToken(uid, token) {
      calendarAccessToken = token;
      calendarAccessTokenUid = uid;
      calendarAccessTokenExpiresAt = Date.now() + calendarTokenLifetimeMs;
      try {
        root.sessionStorage?.setItem(calendarTokenStorageKey, JSON.stringify({
          uid,
          token,
          expiresAt: calendarAccessTokenExpiresAt
        }));
      } catch (_error) { /* Keep the token in memory when storage is unavailable. */ }
    }

    function getCalendarAccessToken(uid) {
      if (calendarAccessToken && calendarAccessTokenUid === uid && calendarAccessTokenExpiresAt > Date.now()) {
        return calendarAccessToken;
      }
      try {
        const cached = JSON.parse(root.sessionStorage?.getItem(calendarTokenStorageKey) || "null");
        if (cached?.uid === uid && typeof cached.token === "string" && cached.expiresAt > Date.now()) {
          calendarAccessToken = cached.token;
          calendarAccessTokenUid = cached.uid;
          calendarAccessTokenExpiresAt = cached.expiresAt;
          return calendarAccessToken;
        }
      } catch (_error) { /* Ignore invalid or unavailable session storage. */ }
      clearCalendarAccessToken();
      return null;
    }

    function getCalendarCredential(authResult) {
      return firebase.auth.GoogleAuthProvider.credentialFromResult(authResult) || authResult?.credential || null;
    }

    function loadUserData(user) {
      if (userLoads.has(user.uid)) return userLoads.get(user.uid);
      let load;
      load = (async () => {
        await ensureProfile(user);
        const preferences = await db.collection("users").doc(user.uid).collection("sessionPreferences").get();
        preferenceCache.set(user.uid, preferences.docs
          .filter((snapshot) => snapshot.data().enabled === true)
          .map((snapshot) => snapshot.id));
        return user;
      })().finally(() => {
        // Cache only in-flight reads. A later sign-in must read the latest Firestore values.
        if (userLoads.get(user.uid) === load) userLoads.delete(user.uid);
      });
      userLoads.set(user.uid, load);
      return load;
    }

    authClient.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser || (calendarAccessTokenUid && calendarAccessTokenUid !== firebaseUser.uid)) {
        clearCalendarAccessToken();
      }
      currentUser = await toPublicUser(firebaseUser);
      if (!firebaseUser) {
        clearUserCaches();
        if (!initialAuthResolved) {
          initialAuthResolved = true;
          readyResolve();
        }
        emitAuthChange();
        return;
      }
      try {
        await loadUserData(firebaseUser);
      } catch (error) {
        console.error("Firebase profile/preferences could not be loaded.", error);
      }
      if (!initialAuthResolved) {
        initialAuthResolved = true;
        readyResolve();
      }
      emitAuthChange();
    });

    const auth = {
      ready,
      getCurrentUser() { return currentUser ? { ...currentUser } : null; },
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      async signInWithGoogle() {
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.addScope(calendarScope);
        provider.setCustomParameters({ prompt: "select_account" });
        const authResult = await authClient.signInWithPopup(provider);
        const oauthCredential = getCalendarCredential(authResult);
        if (oauthCredential?.accessToken) storeCalendarAccessToken(authResult.user.uid, oauthCredential.accessToken);
        else clearCalendarAccessToken();
        await loadUserData(authResult.user);
        currentUser = await toPublicUser(authResult.user);
        emitAuthChange();
        return currentUser;
      },
      async signOut() {
        await authClient.signOut();
        currentUser = null;
        clearUserCaches();
        emitAuthChange();
      }
    };

    const preferences = {
      getSelectedSessionIds(uid) { return [...(preferenceCache.get(uid) || [])]; },
      async saveSelectedSessionIds(uid, sessionIds) {
        if (!uid || !currentUser || currentUser.uid !== uid) throw new Error("請先登入再儲存提醒設定。");
        const selectedIds = [...new Set((sessionIds || []).filter((id) => typeof id === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(id)))];
        const userRef = db.collection("users").doc(uid);
        const preferencesRef = userRef.collection("sessionPreferences");
        const oldPreferences = await preferencesRef.get();
        const oldById = new Map(oldPreferences.docs.map((snapshot) => [snapshot.id, snapshot.data()]));
        const selectedSet = new Set(selectedIds);
        const batch = db.batch();
        selectedIds.forEach((sessionId) => {
          const oldData = oldById.get(sessionId);
          const serverTime = firebase.firestore.FieldValue.serverTimestamp();
          batch.set(preferencesRef.doc(sessionId), {
            sessionId,
            enabled: true,
            createdAt: oldData && oldData.createdAt ? oldData.createdAt : serverTime,
            updatedAt: serverTime
          });
        });
        oldPreferences.docs.forEach((snapshot) => {
          if (!selectedSet.has(snapshot.id)) batch.delete(snapshot.ref);
        });
        await batch.commit();
        preferenceCache.set(uid, selectedIds);
        return [...selectedIds];
      }
    };

    const notifications = {
      calculateReminderAt(startsAtUtc, minutesBefore = 10) {
        if (!startsAtUtc) return null;
        const start = new Date(startsAtUtc);
        if (Number.isNaN(start.getTime())) return null;
        return new Date(start.getTime() - minutesBefore * 60 * 1000);
      }
    };

    const calendar = {
      authorize(uid) {
        if (!uid || !currentUser || currentUser.uid !== uid) throw new Error("請先登入再同步 Google 行事曆。");
        if (!authClient.currentUser) throw new Error("登入狀態已失效，請重新登入後再試。");
        const accessToken = getCalendarAccessToken(uid);
        if (!accessToken) {
          throw new Error("請登出後重新登入一次 Google，並在登入時允許行事曆存取；之後儲存提醒不需再次登入。");
        }
        return Promise.resolve(accessToken);
      },

      async syncSelectedSessions(uid, selectedSessionIds, events, accessToken) {
        if (!uid || !currentUser || currentUser.uid !== uid) throw new Error("請先登入再同步 Google 行事曆。");
        if (!accessToken) throw new Error("未取得 Google 行事曆授權，請重新同步並完成授權。");

        const apiBase = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
        async function request(url, options = {}) {
          const response = await root.fetch(url, {
            ...options,
            headers: {
              Authorization: `Bearer ${accessToken}`,
              ...(options.body ? { "Content-Type": "application/json" } : {}),
              ...options.headers
            }
          });
          if (response.status === 404 || response.status === 410) return null;
          let body = null;
          try { body = await response.json(); } catch (_error) { /* Empty API response. */ }
          if (!response.ok) {
            if (response.status === 401) {
              clearCalendarAccessToken();
              throw new Error("Google 行事曆授權已過期，請登出後重新登入一次再儲存提醒。");
            }
            const apiMessage = body?.error?.message;
            if (response.status === 403 && /not been used|disabled|accessNotConfigured/i.test(apiMessage || "")) {
              throw new Error("Google Calendar API 尚未在 F1資訊通的 Google Cloud 專案啟用。請先依 README 的步驟啟用，再重試。");
            }
            throw new Error(apiMessage || `Google 行事曆同步失敗（HTTP ${response.status}）。`);
          }
          return body;
        }

        function eventIdFor(sessionId) {
          const bytes = new TextEncoder().encode(sessionId);
          return `f1${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
        }

        const sessionById = new Map();
        (events || []).forEach((event) => (event.sessions || []).forEach((session) => {
          sessionById.set(session.id, { event, session });
        }));
        const now = Date.now();
        const desired = [...new Set(selectedSessionIds || [])]
          .map((sessionId) => sessionById.get(sessionId))
          .filter((entry) => entry?.session?.startsAtUtc && new Date(entry.session.startsAtUtc).getTime() > now);
        const desiredIds = desired.map(({ session }) => session.id);
        const settingsRef = db.collection("users").doc(uid).collection("settings").doc("calendar");
        const previousSnapshot = await settingsRef.get();
        const previousIds = previousSnapshot.exists && Array.isArray(previousSnapshot.data().sessionIds)
          ? previousSnapshot.data().sessionIds
          : [];

        let deleted = 0;
        for (const sessionId of previousIds.filter((id) => !desiredIds.includes(id))) {
          const eventId = eventIdFor(sessionId);
          if (await request(`${apiBase}/${eventId}`)) {
            await request(`${apiBase}/${eventId}`, { method: "DELETE" });
            deleted += 1;
          }
        }

        let created = 0;
        let updated = 0;
        for (const { event, session } of desired) {
          const eventId = eventIdFor(session.id);
          const startsAt = new Date(session.startsAtUtc);
          const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
          const resource = {
            summary: `F1資訊通｜${event.name}・${session.label}`,
            description: `由 F1資訊通同步。賽道：${event.circuitName || event.circuitShortName || ""}\n賽事時間以台北時間顯示。\n${root.location.origin}${root.location.pathname}`,
            location: event.circuitName || event.circuitShortName || undefined,
            start: { dateTime: startsAt.toISOString(), timeZone: "Asia/Taipei" },
            end: { dateTime: endsAt.toISOString(), timeZone: "Asia/Taipei" },
            reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 10 }] }
          };
          const existing = await request(`${apiBase}/${eventId}`);
          if (existing) {
            await request(`${apiBase}/${eventId}`, { method: "PATCH", body: JSON.stringify(resource) });
            updated += 1;
          } else {
            await request(apiBase, { method: "POST", body: JSON.stringify({ ...resource, id: eventId }) });
            created += 1;
          }
        }

        await settingsRef.set({
          sessionIds: desiredIds,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        return { created, updated, deleted, synced: desired.length };
      }
    };

    const repository = root.F1MockServices.createMockServices(root.localStorage).repository;
    return { auth, preferences, notifications, calendar, repository };
  }

  root.F1FirebaseServices = { createFirebaseServices };
})(window);
