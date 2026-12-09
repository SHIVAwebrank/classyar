/* کش پوسته‌ی برنامه تا با اینترنت ضعیف هم سریع باز بشه. داده‌ها (API) هیچ‌وقت کش نمی‌شن. */
var V = "cy-shell-v17", FILES = ["./", "index.html", "assets/app.css", "assets/app.js", "assets/fonts.css", "assets/favicon.svg", "assets/fonts/Vazirmatn-Regular.ttf", "assets/fonts/Vazirmatn-Medium.ttf", "assets/fonts/Vazirmatn-Bold.ttf", "assets/fonts/Vazirmatn-ExtraBold.ttf"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.indexOf("/api/") >= 0 || u.search.indexOf("a=") >= 0) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(function (res) { if (res.ok && FILES.some(function (f) { return u.pathname.endsWith(f.replace("./", "")) || f === "./"; })) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); } return res; }, function () { return caches.match(r).then(function (m) { return m || caches.match("index.html"); }); }));
});

/* اعلان گوشی: سرور فقط می‌گه «خبر داری»؛ متنش رو از خود API می‌گیریم (با کوکی همین کاربر). */
self.addEventListener("push", function (e) {
  e.waitUntil(fetch("api/index.php?a=push_pull", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; }).then(function (j) {
    var it = (j && j.items) || []; if (!it.length) it = [{ id: "g", title: "خبر جدید تو کلاس‌یار", body: "برنامه رو باز کن." }];
    return Promise.all(it.slice(0, 3).map(function (n) { return self.registration.showNotification(n.title, { body: n.body, tag: "cy-" + n.id, icon: "assets/icons/icon-192.png", badge: "assets/icons/icon-192.png", dir: "rtl", lang: "fa" }); }));
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) { for (var i = 0; i < l.length; i++) if ("focus" in l[i]) return l[i].focus(); return clients.openWindow("./"); }));
});
