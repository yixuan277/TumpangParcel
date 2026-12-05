/* TumpangParcel service worker — web push only. */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = { title: "TumpangParcel", body: "", url: "/notifications" };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      sound: "/notification-sound.mp3",
      data: { url: data.url || "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const full = new URL(url, self.location.origin).href;
      for (const client of clients) {
        if (client.url === full && "focus" in client) return client.focus();
      }
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(full);
          return client.focus();
        }
      }
      return self.clients.openWindow(full);
    }),
  );
});
