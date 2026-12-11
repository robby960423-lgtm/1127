/* Firebase Cloud Messaging worker. It is scoped to the GitHub Pages project path. */
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyC3-1FQYKg8dYMEt2thjAma6Hb-0-0jgEw8",
  authDomain: "f1-info-1127.firebaseapp.com",
  projectId: "f1-info-1127",
  storageBucket: "f1-info-1127.firebasestorage.app",
  messagingSenderId: "720765125084",
  appId: "1:720765125084:web:e498b639626b039c0b0f19"
});

firebase.messaging();

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
