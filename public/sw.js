// Push only. Never cache or intercept financial pages.
self.addEventListener("push", event => {
  const { title, body, lang, nisab } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body,
    lang,
    icon: "/barakah-192.png",
    tag: nisab ? "barakah-nisab" : "barakah-payments",
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.tag === "barakah-nisab" ? "/zakat" : "/credits?reminders=1", self.location.origin);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).pathname === target.pathname);
    if (existing) {
      await existing.focus();
      await existing.navigate(target.href);
    } else {
      await self.clients.openWindow(target.href);
    }
  })());
});
