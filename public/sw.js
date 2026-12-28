// Push only. Never cache or intercept financial pages.
self.addEventListener("push", event => {
  const { title, body, lang } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body,
    lang,
    icon: "/barakah-192.png",
    tag: "barakah-payments",
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL("/credits?reminders=1", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const credits = windows.find(client => new URL(client.url).pathname === "/credits");
    if (credits) {
      await credits.focus();
      await credits.navigate(target);
    } else {
      await self.clients.openWindow(target);
    }
  })());
});
