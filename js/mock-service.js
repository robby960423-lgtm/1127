(function (root) {
  const STORAGE_KEY = "f1-info-demo-v1";
  const DEMO_USER = Object.freeze({
    uid: "demo-google-user",
    displayName: "示範使用者",
    email: "demo@example.com",
    provider: "google-demo"
  });

  function safeRead(storage) {
    try {
      const raw = storage && storage.getItem(STORAGE_KEY);
      if (!raw) return { currentUser: null, subscriptions: {} };
      const parsed = JSON.parse(raw);
      return {
        currentUser: parsed.currentUser || null,
        subscriptions: parsed.subscriptions && typeof parsed.subscriptions === "object" ? parsed.subscriptions : {}
      };
    } catch (_error) {
      return { currentUser: null, subscriptions: {} };
    }
  }

  function createMockServices(storage) {
    const store = storage === undefined ? root.localStorage : storage;
    let state = safeRead(store);
    const authListeners = new Set();

    function emitAuthChange() {
      authListeners.forEach((listener) => listener(state.currentUser ? { ...state.currentUser } : null));
    }

    function persist() {
      if (!store) return;
      try { store.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_error) { /* Demo remains usable for this page view. */ }
    }

    function getUserSettings(uid) {
      if (!state.subscriptions[uid]) state.subscriptions[uid] = { selectedSessionIds: [], pushEnabled: false };
      return state.subscriptions[uid];
    }

    const auth = {
      ready: Promise.resolve(),
      onChange(listener) { authListeners.add(listener); return () => authListeners.delete(listener); },
      getCurrentUser() { return state.currentUser ? { ...state.currentUser } : null; },
      mockSignIn() {
        state.currentUser = { ...DEMO_USER };
        getUserSettings(DEMO_USER.uid);
        persist();
        emitAuthChange();
        return { ...state.currentUser };
      },
      async signInWithGoogle() { return this.mockSignIn(); },
      signOut() {
        state.currentUser = null;
        persist();
        emitAuthChange();
      }
    };

    const repository = {
      listEvents() { return root.F1MockData.events.map((event) => ({ ...event })); },
      listUpcomingEvents(now = new Date()) { return root.F1MockData.getUpcomingEvents(now).map((event) => ({ ...event })); },
      getNextEvent(now = new Date()) { return root.F1MockData.getNextEvent(now); },
      getEvent(eventId) { return root.F1MockData.events.find((event) => event.id === eventId) || null; },
      getHistory(eventId) {
        const event = root.F1MockData.events.find((item) => item.id === eventId);
        return root.F1MockData.resolveHistory(event);
      }
    };

    const preferences = {
      getSelectedSessionIds(uid) {
        if (!uid) return [];
        return [...getUserSettings(uid).selectedSessionIds];
      },
      saveSelectedSessionIds(uid, sessionIds) {
        if (!uid) throw new Error("請先登入再儲存提醒設定。");
        const unique = [...new Set((sessionIds || []).filter((id) => typeof id === "string"))];
        getUserSettings(uid).selectedSessionIds = unique;
        persist();
        return [...unique];
      }
    };

    const notifications = {
      isEnabled(uid) { return Boolean(uid && getUserSettings(uid).pushEnabled); },
      isConfigured() { return false; },
      setEnabled(uid, enabled) {
        if (!uid) throw new Error("請先登入再設定推播。");
        getUserSettings(uid).pushEnabled = Boolean(enabled);
        persist();
        return Boolean(enabled);
      },
      calculateReminderAt(startsAtUtc, minutesBefore = 10) {
        if (!startsAtUtc) return null;
        const start = new Date(startsAtUtc);
        if (Number.isNaN(start.getTime())) return null;
        return new Date(start.getTime() - minutesBefore * 60 * 1000);
      }
    };

    return {
      auth,
      repository,
      preferences,
      notifications,
      reset() {
        state = { currentUser: null, subscriptions: {} };
        if (store) {
          try { store.removeItem(STORAGE_KEY); } catch (_error) { /* Ignore storage restrictions in demo mode. */ }
        }
      },
      storageKey: STORAGE_KEY
    };
  }

  const api = { createMockServices, STORAGE_KEY };
  root.F1MockServices = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
