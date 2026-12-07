/* کش پوسته‌ی برنامه تا با اینترنت ضعیف هم سریع باز بشه. داده‌ها (API) هیچ‌وقت کش نمی‌شن. */
var V = "cy-shell-v10", FILES = ["./", "index.html", "assets/app.css", "assets/app.js", "assets/fonts.css", "assets/favicon.svg", "assets/fonts/Vazirmatn-Regular.ttf", "assets/fonts/Vazirmatn-Medium.ttf", "assets/fonts/Vazirmatn-Bold.ttf", "assets/fonts/Vazirmatn-ExtraBold.ttf"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.indexOf("/api/") >= 0 || u.search.indexOf("a=") >= 0) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(function (res) { if (res.ok && FILES.some(function (f) { return u.pathname.endsWith(f.replace("./", "")) || f === "./"; })) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); } return res; }, function () { return caches.match(r).then(function (m) { return m || caches.match("index.html"); }); }));
});
