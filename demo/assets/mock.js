/* بک‌اند نمونه: همه‌چیز فقط تو مرورگر خود بازدیدکننده ذخیره می‌شه (localStorage). */
(function () {
  var KEY = "cy-demo-v2", now = function () { return Math.floor(Date.now() / 1000); };
  function seed() {
    var t = now();
    return { seq: 100, role: "", name: "", cls: { name: "کلاس نمونه", code: "DEMO42", notice: "جلسه‌ی چهارشنبه ۱۵ دقیقه دیرتر شروع می‌شه.", closed: null },
      packs: [{ id: 1, ts: t - 7200, title: "راهنمای شروع (درس نمونه)", items: [{ type: "pdf", label: "راهنمای دانش‌آموز (PDF)", mb: 0.03, url: "sample.pdf" }] }],
      notes: [{ id: 1, ts: t - 86400, title: "خلاصه‌ی فصل اول", text: "یه خلاصه‌ی یک‌صفحه‌ای برای مرور قبل از امتحان.", url: "sample.pdf", approved: 0, by_teacher: 0, mine: 0 }],
      qs: [{ id: 1, ts: t - 5000, title: "چطوری سوالم رو با عکس بپرسم؟", tag: "راهنما", text: "می‌خوام عکس سوال کتاب رو بذارم.", img: "", aud: "", approved: 1, pin: 0, mine: 0, answers: [{ id: 1, ts: t - 4000, text: "تو بخش «سوال و جواب» روی «سوال جدید» بزن و بعد «عکس بذار». عکس خودش کوچیک می‌شه که دیتای زیادی نخوره.", img: "", aud: "", approved: 1, best: 1, teacher: 1, mine: 0 }] }],
      helps: [{ id: 2, ts: t - 3000, need: "book", note: "کتاب این ترم رو گیرم نمیاد.", contact: "", reply: "", done: 0 }], students: [{ id: 1, nick: "سارا", created: t - 90000 }] };
  }
  var D; try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!D || !D.cls) D = seed();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  function reply(o, st) { return Promise.resolve(new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } })); }
  function find(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }
  function view() {
    var T = D.role === "teacher", s = JSON.parse(JSON.stringify(D)), cls = { name: s.cls.name, notice: s.cls.notice, notice_ts: now(), closed: s.cls.closed };
    if (T) cls.code = s.cls.code;
    var me = D.role === "student";
    var notes = s.notes.filter(function (n) { return T || n.approved || n.mine; });
    var qs = s.qs.filter(function (q) { return T || q.approved || q.mine; }).map(function (q) { q.answers = q.answers.filter(function (a) { return T || a.approved || a.mine; }); return q; });
    var o = { me: { role: D.role, name: D.name }, cls: cls, packs: s.packs, notes: notes, qs: qs, helps: s.helps };
    if (T) o.students = s.students; return o;
  }
  var A = {
    "question.create": function (b, T) { D.qs.unshift({ id: ++D.seq, ts: now(), title: b.title, tag: b.tag || "", text: b.text || "", img: b.img || "", aud: b.aud || "", approved: T ? 1 : 0, pin: 0, mine: T ? 0 : 1, answers: [] }); },
    "question.approve": function (b) { find(D.qs, b.id).approved = 1; }, "question.pin": function (b) { var q = find(D.qs, b.id); q.pin = q.pin ? 0 : 1; },
    "question.delete": function (b) { D.qs = D.qs.filter(function (q) { return q.id !== b.id; }); },
    "answer.create": function (b, T) { var q = find(D.qs, b.question_id); q.answers.push({ id: ++D.seq, ts: now(), text: b.text || "", img: b.img || "", aud: b.aud || "", approved: T ? 1 : 0, best: 0, teacher: T ? 1 : 0, mine: T ? 0 : 1 }); if (T) q.approved = 1; },
    "answer.best": function (b) { D.qs.forEach(function (q) { var a = find(q.answers, b.id); if (a) q.answers.forEach(function (x) { x.best = x.id === b.id ? 1 : 0; }); }); },
    "answer.approve": function (b) { D.qs.forEach(function (q) { var a = find(q.answers, b.id); if (a) a.approved = 1; }); },
    "answer.delete": function (b) { D.qs.forEach(function (q) { q.answers = q.answers.filter(function (a) { return a.id !== b.id; }); }); },
    "note.create": function (b, T) { D.notes.unshift({ id: ++D.seq, ts: now(), title: b.title, text: b.text || "", url: b.url || "", approved: T ? 1 : 0, by_teacher: T ? 1 : 0, mine: T ? 0 : 1 }); },
    "note.approve": function (b) { find(D.notes, b.id).approved = 1; }, "note.delete": function (b) { D.notes = D.notes.filter(function (n) { return n.id !== b.id; }); },
    "pack.create": function (b) { var it = []; if (b.pdf_url) it.push({ type: "pdf", label: "جزوه (PDF)", mb: b.pdf_mb ? +b.pdf_mb : null, url: b.pdf_url }); if (b.audio_url) it.push({ type: "audio", label: "توضیح صوتی", mb: b.audio_mb ? +b.audio_mb : null, url: b.audio_url }); if (b.video_url) it.push({ type: "video", label: "ویدیوی کلاس", mb: null, url: b.video_url }); if (!it.length) throw new Error("حداقل یه لینک بذار."); D.packs.unshift({ id: ++D.seq, ts: now(), title: b.title, items: it }); },
    "pack.delete": function (b) { D.packs = D.packs.filter(function (p) { return p.id !== b.id; }); },
    "closed.set": function (b) { D.cls.closed = { ts: now(), pack_id: +b.pack_id, ex: (b.ex || []).map(function (x) { return String(x).trim(); }).filter(Boolean), note: b.note || "" }; },
    "closed.clear": function () { D.cls.closed = null; }, "notice.set": function (b) { D.cls.notice = String(b.text || "").slice(0, 300); }, "class.rename": function (b) { D.cls.name = b.name; },
    "help.create": function (b) { D.helps.unshift({ id: ++D.seq, ts: now(), need: b.need, note: b.note, contact: b.contact || "", reply: "", done: 0 }); },
    "help.reply": function (b) { var h = find(D.helps, b.id); h.reply = b.reply; h.done = 1; }, "help.toggle": function (b) { var h = find(D.helps, b.id); h.done = h.done ? 0 : 1; },
    "student.remove": function (b) { D.students = D.students.filter(function (s) { return s.id !== b.id; }); }, "student.reset": function () {}
  };
  var TEACHER_ONLY = /^(question\.(approve|pin)|answer\.(approve|delete)|note\.approve|pack\.|closed\.|notice\.|class\.|student\.|help\.(reply|toggle))/;
  var real = window.fetch.bind(window);
  window.fetch = function (url, opt) {
    var m = /api\/index\.php\?a=([a-z_]+)/.exec(String(url)); if (!m) return real(url, opt);
    var a = m[1], b = {}; try { b = JSON.parse((opt && opt.body) || "{}"); } catch (e) {}
    if (a === "upload") {
      if (D.role !== "teacher") return reply({ error: "این کار فقط برای معلمه." }, 403);
      var fl = opt && opt.body && opt.body.get && opt.body.get("file"); if (!fl) return reply({ error: "فایلی نیومد." }, 400);
      if (!/\.(pdf|mp3|m4a|ogg|wav|webm)$/i.test(fl.name)) return reply({ error: "فقط PDF و صوت قبوله." }, 400);
      if (fl.size > 1500000) return reply({ error: "تو نمونه فقط فایل تا ۱.۵ مگابایت قبول می‌شه. تو برنامه‌ی واقعی تا ۲۵ مگابایته." }, 400);
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(reply({ url: fr.result, mb: Math.max(0.1, Math.round(fl.size / 104857.6) / 10) })); }; fr.readAsDataURL(fl); });
    }
    if (a === "state") return D.role ? reply(view()) : reply({ error: "وارد نشدی." }, 401);
    if (a === "class_info") return /DEMO42/i.test(String(url)) ? reply({ name: D.cls.name }) : reply({ error: "این کد پیدا نشد." }, 404);
    if (a === "logout") { D.role = ""; save(); return reply({ ok: true }); }
    if (a === "login_teacher" || a === "register_teacher") { D.role = "teacher"; D.name = b.user || "معلم"; save(); return reply({ ok: true }); }
    if (a === "login_student" || a === "register_student") { if (!/DEMO42/i.test(b.code || "")) return reply({ error: "این کد پیدا نشد." }, 404); D.role = "student"; D.name = b.nick || "دانش‌آموز"; save(); return reply({ ok: true }); }
    if (a === "change_password") return reply({ ok: true });
    if (a === "act") {
      var T = D.role === "teacher"; if (!D.role) return reply({ error: "وارد نشدی." }, 401);
      if (!T && TEACHER_ONLY.test(b.type)) return reply({ error: "این کار فقط برای معلمه." }, 403);
      try { (A[b.type] || function () { throw new Error("نامعتبر."); })(b, T); } catch (e) { return reply({ error: e.message }, 400); }
      save(); return reply({ ok: true });
    }
    return reply({ error: "پیدا نشد." }, 404);
  };
  window.cyDemoLogin = function (role) { D.role = role; D.name = role === "teacher" ? "استاد نمونه" : "دانش‌آموز نمونه"; save(); location.hash = ""; location.reload(); };
  /* تو نمونه، «تغییر رمز» معنی نداره؛ جاش یه دکمه برای جابه‌جایی بین معلم و دانش‌آموز می‌ذاریم. */
  function swap() { if (!D.role) return; ["pwBtn", "pwBtn2"].forEach(function (id) { var e = document.getElementById(id); if (!e || e.dataset.demo === D.role) return; e.dataset.demo = D.role; e.textContent = "دیدن به‌عنوان " + (D.role === "teacher" ? "دانش‌آموز" : "معلم"); e.onclick = function (ev) { ev.stopImmediatePropagation(); window.cyDemoLogin(D.role === "teacher" ? "student" : "teacher"); }; }); }
  setInterval(swap, 400);
  window.cyDemoReset = function () { localStorage.removeItem(KEY); location.reload(); };
})();
