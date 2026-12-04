(function (root) {
  "use strict";

  function createFirebaseServices(firebase) {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(root.F1FirebaseConfig);
    const authClient = app.auth();
    const db = app.firestore();
    const preferenceCache = new Map();
    const notificationCache = new Map();
    const listeners = new Set();
    const userLoads = new Map();
    let currentUser = null;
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
      notificationCache.clear();
      userLoads.clear();
    }

    function loadUserData(user) {
      if (userLoads.has(user.uid)) return userLoads.get(user.uid);
      let load;
      load = (async () => {
        await ensureProfile(user);
        const [preferences, notification] = await Promise.all([
          db.collection("users").doc(user.uid).collection("sessionPreferences").get(),
          db.collection("users").doc(user.uid).collection("settings").doc("notifications").get()
        ]);
        preferenceCache.set(user.uid, preferences.docs
          .filter((snapshot) => snapshot.data().enabled === true)
          .map((snapshot) => snapshot.id));
        notificationCache.set(user.uid, notification.exists && notification.data().pushEnabled === true);
        return user;
      })().finally(() => {
        // Cache only in-flight reads. A later sign-in must read the latest Firestore values.
        if (userLoads.get(user.uid) === load) userLoads.delete(user.uid);
      });
      userLoads.set(user.uid, load);
      return load;
    }

    authClient.onAuthStateChanged(async (firebaseUser) => {
      currentUser = toPublicUser(firebaseUser);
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
        provider.setCustomParameters({ prompt: "select_account" });
        const credential = await authClient.signInWithPopup(provider);
        await loadUserData(credential.user);
        currentUser = toPublicUser(credential.user);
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
      isEnabled(uid) { return Boolean(uid && notificationCache.get(uid)); },
      async setEnabled(uid, enabled) {
        if (!uid || !currentUser || currentUser.uid !== uid) throw new Error("請先登入再設定推播。");
        const pushEnabled = Boolean(enabled);
        await db.collection("users").doc(uid).collection("settings").doc("notifications").set({
          pushEnabled,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        notificationCache.set(uid, pushEnabled);
        return pushEnabled;
      },
      calculateReminderAt(startsAtUtc, minutesBefore = 10) {
        if (!startsAtUtc) return null;
        const start = new Date(startsAtUtc);
        if (Number.isNaN(start.getTime())) return null;
        return new Date(start.getTime() - minutesBefore * 60 * 1000);
      }
    };

    return { auth, preferences, notifications, repository: root.F1MockServices.createMockServices(root.localStorage).repository };
  }

  root.F1FirebaseServices = { createFirebaseServices };
})(window);
