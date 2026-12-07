// Alvey Service Worker
//
// Deliberately minimal and SSR-safe. The fetch handler is registered but is a
// PURE PASS-THROUGH: it never calls event.respondWith and never opens a cache.
// This app relies on Nitro SSR, Firebase Auth (/__/auth/), Firestore, and
// Daily.co WebRTC streams — caching any of those would break authentication,
// realtime data, and calls. The SW exists only so it can deliver FCM push
// notifications and, later, offline shells without ever intercepting traffic.

self.addEventListener("install", (event) => {
  // Activate immediately instead of waiting for old SW instances to die.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Take control of all open pages right away.
  event.waitUntil(self.clients.claim());
});

// PASS-THROUGH fetch handler. Do NOT add respondWith or caching here:
// SSR HTML, /__/auth/*, Firestore/FCM requests, and Daily.co WebRTC
// media must always hit the network untouched.
self.addEventListener("fetch", (event) => {
  // Intentionally empty — the browser's default (network) handles everything.
});

// ─── Push notifications (Firebase Cloud Messaging) ───────────────────────────

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    console.warn("sw: push payload was not JSON", err);
  }

  const notification = payload.notification || {};
  const title = notification.title || "Alvey";
  const body = notification.body || "";
  const icon = notification.icon || "/favicon.ico";
  const badge = notification.badge || "/favicon.ico";

  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: icon,
      badge: badge,
      data: payload.data || {},
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data && event.notification.data.link;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if (link && "navigate" in client) client.navigate(link);
          return client.focus();
        }
      }
      return self.clients.openWindow(link || "/");
    }),
  );
});

// ─── FCM background messages (compat SDK) ─────────────────────────────────────
// Absorbed from the old public/firebase-messaging-sw.js. Config is hardcoded
// because service workers cannot access import.meta.env.

importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyD2wBtozKXsTu7UakF9_VxU6Vb2QDd_zfo",
  authDomain: "alvey-website.firebaseapp.com",
  projectId: "alvey-website",
  storageBucket: "alvey-website.firebasestorage.app",
  messagingSenderId: "1020096383368",
  appId: "1:1020096383368:web:5aacf2315e30648042923d",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  const title = (payload.notification && payload.notification.title) || "Alvey";
  const body = (payload.notification && payload.notification.body) || "";
  const icon = (payload.notification && payload.notification.icon) || "/favicon.ico";

  self.registration.showNotification(title, {
    body: body,
    icon: icon,
    badge: "/favicon.ico",
    data: payload.data || {},
  });
});
