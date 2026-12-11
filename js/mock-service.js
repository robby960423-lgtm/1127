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

    let publicOverrides = new Map();
    function mergeOverride(event) {
      const override = publicOverrides.get(event.id);
      return override ? { ...event, ...override, modeZones: override.modeZones || event.modeZones, dataSources: { ...event.dataSources, ...(override.dataSources || {}) } } : event;
    }
    function eventStart(event) {
      const starts = (event.sessions || []).map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : NaN).filter(Number.isFinite);
      if (starts.length) return Math.min(...starts);
      return event.calendarStartDate ? new Date(event.calendarStartDate + "T12:00:00Z").getTime() : Infinity;
    }
    function eventEnd(event) {
      const explicitEnd = event.endsAtUtc ? new Date(event.endsAtUtc).getTime() : NaN;
      if (Number.isFinite(explicitEnd)) return explicitEnd;
      const starts = (event.sessions || []).map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : NaN).filter(Number.isFinite);
      return starts.length ? Math.max(...starts) + 3 * 60 * 60 * 1000 : -Infinity;
    }
    function listEvents() { return root.F1MockData.events.map(mergeOverride); }
    const repository = {
      ready: Promise.resolve(),
      setPublicOverrides(overrides) {
        publicOverrides = new Map(Object.entries(overrides || {}));
      },
      getPublicOverride(eventId) { return publicOverrides.get(eventId) || null; },
      listEvents() { return listEvents(); },
      listUpcomingEvents(now = new Date()) {
        const nowMs = new Date(now).getTime();
        return listEvents().filter((event) => eventEnd(event) > nowMs).sort((a, b) => eventStart(a) - eventStart(b));
      },
      getNextEvent(now = new Date()) { return this.listUpcomingEvents(now)[0] || null; },
      getEvent(eventId) { const event = root.F1MockData.events.find((item) => item.id === eventId); return event ? mergeOverride(event) : null; },
      getHistory(eventId) {
        const event = this.getEvent(eventId);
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
      admin: { isAllowed() { return false; } },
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
