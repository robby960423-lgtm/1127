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
    let currentDeviceId = null;
    let readyResolve;
    let initialAuthResolved = false;
    const ready = new Promise((resolve) => { readyResolve = resolve; });

    async function toPublicUser(user) {
      if (!user) return null;
      let isAdmin = false;
      try {
        const token = await user.getIdTokenResult();
        isAdmin = token.claims.admin === true;
      } catch (_error) { /* Keep administrative access denied when claims cannot be read. */ }
      return {
        uid: user.uid,
        displayName: user.displayName || "Google 使用者",
        email: user.email || "",
        photoURL: user.photoURL || null,
        provider: "google",
        isAdmin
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

    function getMessaging() {
      if (!firebase.messaging || !firebase.messaging.isSupported) throw new Error("這個瀏覽器不支援網頁推播。");
      return app.messaging();
    }

    if (firebase.messaging?.isSupported) {
      Promise.resolve().then(() => firebase.messaging.isSupported()).then((supported) => {
        if (!supported) return;
        getMessaging().onMessage((payload) => {
          const notification = payload.notification;
          if (!notification || !root.navigator?.serviceWorker) return;
          root.navigator.serviceWorker.ready.then((registration) => registration.showNotification(notification.title || "F1 賽事提醒", {
            body: notification.body || "賽事即將開始。",
            icon: `${root.location.origin}${root.location.pathname.replace(/[^/]*$/, "")}icons/f1-icon.svg`,
            tag: notification.tag || "f1-race-reminder"
          })).catch((error) => console.warn("Unable to show a foreground FCM notification.", error));
        });
      }).catch((error) => console.warn("FCM foreground listener is unavailable.", error));
    }

    async function deviceDocumentId(token) {
      if (!root.crypto?.subtle) throw new Error("此瀏覽器無法安全註冊推播裝置。");
      const bytes = await root.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
    }

    async function registerPushDevice(uid) {
      if (!root.F1FirebaseConfig.vapidKey) throw new Error("Firebase 尚未設定 Web Push 公開金鑰。");
      if (!root.isSecureContext || !root.navigator?.serviceWorker || !root.Notification) {
        throw new Error("目前環境不支援安全的網頁推播。");
      }
      const userAgent = root.navigator.userAgent || "";
      const appleDevice = /iPhone|iPad|iPod/i.test(userAgent) || (userAgent.includes("Mac") && "ontouchend" in root.document);
      if (appleDevice && !root.navigator.standalone && !root.matchMedia("(display-mode: standalone)").matches) {
        throw new Error("請先將 F1資訊通加入主畫面，再從主畫面開啟並允許通知。");
      }
      const permission = root.Notification.permission === "granted"
        ? "granted"
        : await root.Notification.requestPermission();
      if (permission !== "granted") throw new Error("尚未允許通知權限，因此沒有開啟推播。");
      const support = await firebase.messaging.isSupported();
      if (!support) throw new Error("此瀏覽器或裝置不支援 Firebase 網頁推播。");
      const registration = await root.navigator.serviceWorker.register("./firebase-messaging-sw.js", { scope: "./" });
      const messaging = getMessaging();
      const token = await messaging.getToken({ vapidKey: root.F1FirebaseConfig.vapidKey, serviceWorkerRegistration: registration });
      if (!token) throw new Error("無法取得這部裝置的推播識別碼。");
      const deviceId = await deviceDocumentId(token);
      const ref = db.collection("users").doc(uid).collection("devices").doc(deviceId);
      const old = await ref.get();
      const timestamp = firebase.firestore.FieldValue.serverTimestamp();
      await ref.set({
        token,
        platform: appleDevice ? "apple-web" : "web",
        createdAt: old.exists ? old.data().createdAt : timestamp,
        updatedAt: timestamp
      });
      currentDeviceId = deviceId;
      return { messaging, token, deviceId };
    }

    async function removePushDevice(uid) {
      if (!uid || !root.F1FirebaseConfig.vapidKey || !root.navigator?.serviceWorker || !firebase.messaging?.isSupported) return;
      try {
        if (!root.Notification || root.Notification.permission !== "granted") return;
        const support = await firebase.messaging.isSupported();
        if (!support) return;
        const registration = await root.navigator.serviceWorker.getRegistration("./");
        if (!registration) return;
        const messaging = getMessaging();
        const token = await messaging.getToken({ vapidKey: root.F1FirebaseConfig.vapidKey, serviceWorkerRegistration: registration });
        const deviceId = currentDeviceId || (token ? await deviceDocumentId(token) : null);
        if (deviceId) await db.collection("users").doc(uid).collection("devices").doc(deviceId).delete();
        currentDeviceId = null;
        if (token) await messaging.deleteToken();
      } catch (error) {
        console.warn("Could not remove this browser's FCM registration.", error);
      }
    }

    authClient.onAuthStateChanged(async (firebaseUser) => {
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
        provider.setCustomParameters({ prompt: "select_account" });
        const credential = await authClient.signInWithPopup(provider);
        await loadUserData(credential.user);
        currentUser = await toPublicUser(credential.user);
        emitAuthChange();
        return currentUser;
      },
      async signOut() {
        if (currentUser) await removePushDevice(currentUser.uid);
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
      isConfigured() { return Boolean(root.F1FirebaseConfig.vapidKey); },
      async setEnabled(uid, enabled) {
        if (!uid || !currentUser || currentUser.uid !== uid) throw new Error("請先登入再設定推播。");
        const pushEnabled = Boolean(enabled);
        if (pushEnabled) await registerPushDevice(uid);
        else await removePushDevice(uid);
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

    const repository = root.F1MockServices.createMockServices(root.localStorage).repository;
    async function refreshPublicOverrides() {
      const snapshot = await db.collection("publicEventOverrides").get();
      const overrides = {};
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (data && data.payload && typeof data.payload === "object") {
          const payload = { ...data.payload };
          if (!payload.trackInfoUpdatedAt && data.updatedAt && typeof data.updatedAt.toDate === "function") {
            payload.trackInfoUpdatedAt = data.updatedAt.toDate().toISOString().slice(0, 10);
          }
          overrides[doc.id] = payload;
        }
      });
      repository.setPublicOverrides(overrides);
      return overrides;
    }
    repository.refreshPublicOverrides = refreshPublicOverrides;
    repository.ready = refreshPublicOverrides().catch((error) => {
      console.warn("Published event overrides could not be loaded.", error);
    });

    function requireAdmin() {
      if (!currentUser || currentUser.isAdmin !== true) throw new Error("此功能只開放給已授權的管理者。");
      return currentUser;
    }
    const admin = {
      isAllowed() { return Boolean(currentUser && currentUser.isAdmin === true); },
      async getDraft(eventId) {
        requireAdmin();
        const snapshot = await db.collection("adminEventDrafts").doc(eventId).get();
        return snapshot.exists ? snapshot.data() : null;
      },
      async saveDraft(eventId, payload) {
        const user = requireAdmin();
        await db.collection("adminEventDrafts").doc(eventId).set({
          eventId, payload, updatedBy: user.uid, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      },
      async publishEvent(eventId, payload) {
        const user = requireAdmin();
        const serverTime = firebase.firestore.FieldValue.serverTimestamp();
        const batch = db.batch();
        batch.set(db.collection("adminEventDrafts").doc(eventId), {
          eventId, payload, updatedBy: user.uid, updatedAt: serverTime
        });
        batch.set(db.collection("publicEventOverrides").doc(eventId), {
          eventId, payload, updatedBy: user.uid, updatedAt: serverTime, publishedAt: serverTime
        });
        await batch.commit();
        await refreshPublicOverrides();
      },
      async unpublishEvent(eventId) {
        requireAdmin();
        await db.collection("publicEventOverrides").doc(eventId).delete();
        await refreshPublicOverrides();
      },
      async getDispatchLogs() {
        requireAdmin();
        const snapshot = await db.collection("notificationDispatchLogs").orderBy("updatedAt", "desc").limit(50).get();
        return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      }
    };

    return { auth, preferences, notifications, repository, admin };
  }

  root.F1FirebaseServices = { createFirebaseServices };
})(window);
