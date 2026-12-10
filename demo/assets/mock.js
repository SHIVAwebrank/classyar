/* بک‌اند نمونه: همه‌چیز فقط تو مرورگر خود بازدیدکننده ذخیره می‌شه (localStorage). */
(function () {
  var KEY = "cy-demo-v9", now = function () { return Math.floor(Date.now() / 1000); };
  function seed() {
    var t = now();
    var c1 = { id: 1, tid: 1, name: "ریاضی دهم", notice: "جلسه‌ی چهارشنبه ۱۵ دقیقه دیرتر شروع می‌شه.", closed: null,
      packs: [{ id: 1, ts: t - 7200, title: "راهنمای شروع (درس نمونه)", items: [{ type: "pdf", label: "راهنمای دانش‌آموز (PDF)", mb: 0.03, url: "sample.pdf" }] }],
      notes: [{ id: 1, ts: t - 86400, title: "خلاصه‌ی فصل اول", text: "یه خلاصه‌ی یک‌صفحه‌ای برای مرور قبل از امتحان.", url: "sample.pdf", approved: 0, by_teacher: 0, uid: 10 }],
      qs: [{ id: 1, ts: t - 5000, title: "چطوری سوالم رو با عکس بپرسم؟", tag: "راهنما", text: "می‌خوام عکس سوال کتاب رو بذارم.", img: "", aud: "", approved: 1, pin: 0, uid: 10, answers: [{ id: 1, ts: t - 4000, text: "تو بخش «سوال و جواب» روی «سوال جدید» بزن و بعد «عکس بذار». عکس خودش کوچیک می‌شه که دیتای زیادی نخوره.", img: "", aud: "", approved: 1, best: 1, teacher: 1, uid: 1 }] }],
      helps: [{ id: 2, ts: t - 3000, need: "book", note: "کتاب این ترم رو گیرم نمیاد.", contact: "", reply: "", done: 0, uid: 10 }],
      asg: [{ id: 20, ts: t - 10000, title: "تمرین‌های ۱ تا ۵ صفحه‌ی ۳۴", text: "راه‌حل رو بنویس یا عکس برگه‌ت رو بفرست.", due: t + 86400, subs: [
        { id: 21, uid: 10, text: "۱) ۱۲  ۲) ۷  ۳) ۱۸  ۴) ۵  ۵) ۲۰", img: "", aud: "", status: "pending", feedback: "", ts: t - 4000 },
        { id: 22, uid: 11, text: "فقط تا تمرین ۳ رسیدم: ۱) ۱۲  ۲) ۹  ۳) ۱۸", img: "", aud: "", status: "pending", feedback: "", ts: t - 2500 }] }] };
    var c2 = { id: 2, tid: 2, name: "ادبیات دهم", notice: "", closed: null,
      packs: [{ id: 3, ts: t - 9000, title: "آرایه‌های ادبی: مرور", items: [{ type: "pdf", label: "جزوه‌ی خلاصه", mb: 0.03, url: "sample.pdf" }] }], notes: [], qs: [], helps: [] };
    return { seq: 100, meId: 0, cur: 0,
      U: { 1: { id: 1, role: "teacher", login: "rezaei", display: "خانم رضایی", email: "", phone: "", status: "active" }, 2: { id: 2, role: "teacher", login: "karimi", display: "آقای کریمی", email: "", phone: "", status: "active" },
        13: { id: 13, role: "student", login: "aliradm", display: "علی رادمنش", email: "", phone: "", status: "pending" }, 3: { id: 3, role: "admin", login: "boss", display: "مدیر", email: "", phone: "", status: "active" }, 10: { id: 10, role: "student", login: "sara", display: "سارا احمدی", email: "", phone: "", status: "active" }, 11: { id: 11, role: "student", login: "amir", display: "امیر محمدی", email: "", phone: "", status: "active" }, 12: { id: 12, role: "student", login: "negar", display: "نگار کاظمی", email: "", phone: "", status: "active" } },
      courses: [{ id: 50, title: "دورهٔ مقدماتی، ترم بهمن", kind: "both", teacher: "آقای کریمی", info: "شروع ۱۵ دی · شنبه و دوشنبه ۱۶ تا ۱۸", cap: 20, open: 1 }, { id: 51, title: "دورهٔ تقویتی", kind: "in", teacher: "خانم رضایی", info: "جمعه‌ها ۹ تا ۱۱", cap: 12, open: 1 }],
      resvs: [{ id: 200, course_id: 50, name: "محمد", family: "حسینی", email: "", phone: "09121234567", message: "", mode: "in", status: "confirmed", ts: t - 86400 }, { id: 201, course_id: 0, name: "نگار", family: "کاظمی", email: "negar@example.com", phone: "09357654321", message: "برای دورهٔ مقدماتی تماس بگیرید، بعدازظهرها در دسترسم.", mode: "in", status: "new", ts: t - 7200 }, { id: 202, course_id: 51, name: "کیان", family: "محمدی", email: "", phone: "09123456780", message: "", mode: "in", status: "new", ts: t - 3000 }],
      C: { 1: c1, 2: c2 }, mem: { 10: [1, 2], 11: [1], 12: [1] }, reqs: [{ id: 90, uid: 13, cid: 1, ts: t - 1800 }] };
  }
  var D; try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!D || !D.C) D = seed();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  function reply(o, st) { return Promise.resolve(new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } })); }
  function held(id) { return (D.resvs || []).filter(function (r) { return r.course_id === id && (r.status === "new" || r.status === "confirmed"); }).length; }
  function pubCourses() { return (D.courses || []).filter(function (c) { return c.open; }).map(function (c) { return { id: c.id, title: c.title, kind: c.kind, teacher: c.teacher, info: c.info, left: c.cap > 0 ? Math.max(0, c.cap - held(c.id)) : null }; }); }
  function find(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }
  function me() { return D.U[D.meId]; }
  function K() { return D.C[D.cur]; }
  function tname(c) { return (D.U[c.tid] || {}).display || ""; }
  function myClasses() { var u = me(); if (!u) return []; if (u.role === "teacher") return Object.keys(D.C).filter(function (i) { return D.C[i].tid === u.id; }).map(Number); if (u.role === "student") return (D.mem[u.id] || []).slice(); return []; }
  function closedList() { return Object.keys(D.C).filter(function (i) { var z = D.C[i].closed; return z && now() - z.ts < 86400; }).map(function (i) { return { name: D.C[i].name, teacher: tname(D.C[i]) }; }); }
  function feed() {
    var f = [], nm = function (id) { var x = D.U[id]; return x ? (x.display || x.login) : ""; };
    Object.keys(D.C).forEach(function (i) { var k = D.C[i], c = { cid: +i, cls: k.name }, tn = tname(k);
      (k.packs || []).forEach(function (p) { f.push({ k: "درس", ts: p.ts, cid: c.cid, cls: c.cls, who: tn, role: "teacher", text: p.title, ok: 1 }); });
      (k.notes || []).forEach(function (n) { f.push({ k: "جزوه", ts: n.ts, cid: c.cid, cls: c.cls, who: nm(n.uid), role: "student", text: n.title, ok: n.approved ? 1 : 0 }); });
      (k.qs || []).forEach(function (q) { f.push({ k: "سوال", ts: q.ts, cid: c.cid, cls: c.cls, who: nm(q.uid), role: "student", text: q.title, ok: q.approved ? 1 : 0 });
        (q.answers || []).forEach(function (a) { f.push({ k: "جواب", ts: a.ts, cid: c.cid, cls: c.cls, who: a.teacher ? tn : nm(a.uid), role: a.teacher ? "teacher" : "student", text: String(a.text || "").slice(0, 140), ok: a.approved ? 1 : 0 }); }); });
      (k.helps || []).forEach(function (h) { f.push({ k: "کمک محرمانه", ts: h.ts, cid: c.cid, cls: c.cls, who: "", role: "student", text: "محتوا فقط برای معلم قابل دیدنه.", ok: 1 }); });
      (k.asg || []).forEach(function (a) { f.push({ k: "تکلیف", ts: a.ts, cid: c.cid, cls: c.cls, who: tn, role: "teacher", text: a.title, ok: 1 });
        (a.subs || []).forEach(function (x) { f.push({ k: "تحویل تکلیف", ts: x.ts, cid: c.cid, cls: c.cls, who: nm(x.uid), role: "student", text: a.title + (x.status === "ok" ? " (تأیید شد)" : x.status === "redo" ? " (برگشت برای اصلاح)" : ""), ok: x.status === "ok" ? 1 : 0 }); }); }); });
    f.sort(function (a, b) { return b.ts - a.ts; }); return f.slice(0, 80);
  }
  function view() {
    var r = view0(); r.notice = D.notice || null; if (D.real && r.me) { r.me.as = true; r.helps = []; }
    if (r.me && r.me.role === "admin") { r.reqs = (D.reqs || []).map(function (q) { var c = D.C[q.cid] || {}; var t = D.U[c.tid] || {}; var u = D.U[q.uid] || {}; return { id: q.id, ts: q.ts || Date.now() / 1000, class: c.name || "", teacher: t.display || "", name: u.display || u.login, login: u.login, phone: u.phone || "" }; }); r.feed = feed(); r.stats = { teachers: r.teachers.length, students: r.students.length }; }
    return r;
  }
  function view0() {
    var u = me(), T = u.role === "teacher", ids = myClasses(), ex = { role: u.role, name: u.display, login: u.login, email: u.email, phone: u.phone };
    if (T) ex.remind = u.remind == null ? 3 : u.remind;
    if (u.role === "admin") {
      var ts = Object.keys(D.U).filter(function (i) { return D.U[i].role === "teacher"; }).map(function (i) { var x = D.U[i]; return { id: x.id, login: x.login, name: x.display, email: x.email, classes: Object.keys(D.C).filter(function (c) { return D.C[c].tid === x.id; }).map(function (c) { var k = D.C[c]; return { id: k.id, name: k.name, n: Object.keys(D.mem).filter(function (m) { return D.mem[m].indexOf(k.id) >= 0; }).length }; }) }; });
      var st = Object.keys(D.U).filter(function (i) { return D.U[i].role === "student"; }).map(function (i) { var x = D.U[i]; return { id: x.id, login: x.login, name: x.display, phone: x.phone, email: x.email, status: x.status, classes: (D.mem[x.id] || []).map(function (c) { return D.C[c].name; }) }; });
      return { me: ex, courses: (D.courses || []).map(function (c) { return { id: c.id, title: c.title, kind: c.kind, teacher: c.teacher, info: c.info, cap: c.cap, open: c.open, held: held(c.id) }; }), resvs: (D.resvs || []).slice().reverse(), classes: [], cls: null, packs: [], notes: [], qs: [], helps: [], teachers: ts, students: st, all_classes: Object.keys(D.C).map(function (c) { return { id: +c, name: D.C[c].name, teacher: tname(D.C[c]) }; }) };
    }
    var reqs = T ? D.reqs.filter(function (r) { return ids.indexOf(r.cid) >= 0; }).map(function (r) { var x = D.U[r.uid]; return { id: r.id, ts: r.ts, class_id: r.cid, class: D.C[r.cid].name, name: x.display, login: x.login, phone: x.phone }; })
      : D.reqs.filter(function (r) { return r.uid === u.id; }).map(function (r) { return { class_id: r.cid, ts: r.ts, class: D.C[r.cid].name, teacher: tname(D.C[r.cid]) }; });
    if (ids.indexOf(D.cur) < 0) D.cur = ids[0] || 0;
    var list = ids.map(function (i) { var c = D.C[i], e = { id: i, name: c.name, teacher: tname(c), active: i === D.cur }; if (T) { e.code = "DEMO" + i; e.wait = c.qs.filter(function (q) { return !q.approved; }).length + c.notes.filter(function (n) { return !n.approved; }).length; e.req = reqs.filter(function (r) { return r.class_id === i; }).length; } return e; });
    var todo = null;
    if (T) {
      var tt = 0;
      todo = { total: 0, oldest: 0, classes: ids.map(function (i) {
        var c = D.C[i], o = { id: i, name: c.name, req: reqs.filter(function (r) { return r.class_id === i; }).length, qwait: c.qs.filter(function (q) { return !q.approved; }).length,
          noans: c.qs.filter(function (q) { return q.approved && !q.answers.some(function (a) { return a.teacher; }); }).length,
          await: c.qs.reduce(function (n, q) { return n + q.answers.filter(function (a) { return !a.approved; }).length; }, 0), nwait: c.notes.filter(function (n) { return !n.approved; }).length, help: c.helps.filter(function (h) { return !h.done; }).length };
        o.wcheck = (c.asg || []).reduce(function (n, a) { return n + a.subs.filter(function (x) { return x.status === "pending"; }).length; }, 0);
        o.late = (c.asg || []).reduce(function (n, a) { if (!a.due || a.due > now()) return n; return n + Object.keys(D.mem).filter(function (m) { return D.mem[m].indexOf(i) >= 0 && !a.subs.some(function (x) { return x.uid === +m; }); }).length; }, 0);
        o.total = o.req + o.qwait + o.noans + o.await + o.nwait + o.help + o.wcheck + o.late; tt += o.total; return o; }) }; todo.total = tt;
      reqs.forEach(function (r) { if (!todo.oldest || r.ts < todo.oldest) todo.oldest = r.ts; });
    }
    if (!D.cur) return { me: ex, classes: list, cls: null, packs: [], notes: [], qs: [], helps: [], requests: reqs, todo: todo };
    var k = JSON.parse(JSON.stringify(K())), cls = { id: D.cur, name: k.name, teacher: tname(k), notice: k.notice, notice_ts: now(), closed: k.closed }; if (T) cls.code = "DEMO" + D.cur;
    var mine = function (x) { return x.uid === u.id; };
    var notes = k.notes.filter(function (n) { return T || n.approved || mine(n); }).map(function (n) { n.mine = mine(n); return n; });
    var qs = k.qs.filter(function (q) { return T || q.approved || mine(q); }).map(function (q) { q.mine = mine(q); q.answers = q.answers.filter(function (a) { return T || a.approved || mine(a); }).map(function (a) { a.mine = mine(a); return a; }); return q; });
    var helps = k.helps.filter(function (h) { return T || mine(h); });
    var asg = (k.asg || []).map(function (a) {
      var e = { id: a.id, title: a.title, text: a.text, due: a.due || 0, ts: a.ts };
      var fm = function (x) { return { id: x.id, uid: x.uid, text: x.text, img: x.img, aud: x.aud, status: x.status, feedback: x.feedback, ts: x.ts }; };
      if (T) { var mem = Object.keys(D.mem).filter(function (m) { return D.mem[m].indexOf(D.cur) >= 0; }); e.subs = []; e.missing = [];
        mem.forEach(function (m) { var sb = a.subs.filter(function (x) { return x.uid === +m; })[0], nm = D.U[m].display; if (sb) { var q = fm(sb); q.name = nm; e.subs.push(q); } else e.missing.push(nm); }); }
      else { var sm = a.subs.filter(function (x) { return x.uid === u.id; })[0]; if (sm) e.mine = fm(sm); }
      return e; }).reverse();
    var o = { me: ex, classes: list, cls: cls, assigns: asg, packs: k.packs, notes: notes, qs: qs, helps: helps, requests: reqs, todo: todo };
    if (T) o.students = Object.keys(D.mem).filter(function (m) { return D.mem[m].indexOf(D.cur) >= 0; }).map(function (m) { var x = D.U[m]; return { id: x.id, nick: x.display, login: x.login, phone: x.phone, created: now() - 86400 }; });
    return o;
  }
  var A = {
    "question.create": function (b, T) { K().qs.unshift({ id: ++D.seq, ts: now(), title: b.title, tag: b.tag || "", text: b.text || "", img: b.img || "", aud: b.aud || "", approved: T ? 1 : 0, pin: 0, uid: D.meId, answers: [] }); },
    "question.approve": function (b) { find(K().qs, b.id).approved = 1; }, "question.pin": function (b) { var q = find(K().qs, b.id); q.pin = q.pin ? 0 : 1; },
    "question.delete": function (b) { K().qs = K().qs.filter(function (q) { return q.id !== b.id; }); },
    "answer.create": function (b, T) { var q = find(K().qs, b.question_id); q.answers.push({ id: ++D.seq, ts: now(), text: b.text || "", img: b.img || "", aud: b.aud || "", approved: T ? 1 : 0, best: 0, teacher: T ? 1 : 0, uid: D.meId }); if (T) q.approved = 1; },
    "answer.best": function (b) { K().qs.forEach(function (q) { var a = find(q.answers, b.id); if (a) q.answers.forEach(function (x) { x.best = x.id === b.id ? 1 : 0; }); }); },
    "answer.approve": function (b) { K().qs.forEach(function (q) { var a = find(q.answers, b.id); if (a) a.approved = 1; }); },
    "answer.delete": function (b) { K().qs.forEach(function (q) { q.answers = q.answers.filter(function (a) { return a.id !== b.id; }); }); },
    "note.create": function (b, T) { K().notes.unshift({ id: ++D.seq, ts: now(), title: b.title, text: b.text || "", url: b.url || "", approved: T ? 1 : 0, by_teacher: T ? 1 : 0, uid: D.meId }); },
    "note.approve": function (b) { find(K().notes, b.id).approved = 1; }, "note.delete": function (b) { K().notes = K().notes.filter(function (n) { return n.id !== b.id; }); },
    "pack.create": function (b) { var it = []; if (b.pdf_url) it.push({ type: "pdf", label: "جزوه (PDF)", mb: b.pdf_mb ? +b.pdf_mb : null, url: b.pdf_url }); if (b.audio_url) it.push({ type: "audio", label: "توضیح صوتی", mb: b.audio_mb ? +b.audio_mb : null, url: b.audio_url }); if (b.video_url) it.push({ type: "video", label: "ویدیوی کلاس", mb: null, url: b.video_url }); if (!it.length) throw new Error("حداقل یه لینک بذار."); K().packs.unshift({ id: ++D.seq, ts: now(), title: b.title, items: it }); },
    "pack.delete": function (b) { K().packs = K().packs.filter(function (p) { return p.id !== b.id; }); },
    "closed.set": function (b) { K().closed = { ts: now(), pack_id: +b.pack_id, ex: (b.ex || []).map(function (x) { return String(x).trim(); }).filter(Boolean), note: b.note || "" }; },
    "closed.clear": function () { K().closed = null; }, "notice.set": function (b) { K().notice = String(b.text || "").slice(0, 300); }, "class.rename": function (b) { K().name = b.name; },
    "help.create": function (b) { K().helps.unshift({ id: ++D.seq, ts: now(), need: b.need, note: b.note, contact: b.contact || "", reply: "", done: 0, uid: D.meId }); },
    "assignment.create": function (b) { var k = K(); (k.asg = k.asg || []).push({ id: ++D.seq, ts: now(), title: b.title, text: b.text || "", due: b.days ? now() + b.days * 86400 : 0, subs: [] }); },
    "assignment.delete": function (b) { var k = K(); k.asg = (k.asg || []).filter(function (a) { return a.id !== b.id; }); },
    "work.submit": function (b) { var a = find(K().asg || [], b.assignment_id); if (!a) throw new Error("این تکلیف پیدا نشد."); var o = a.subs.filter(function (x) { return x.uid === D.meId; })[0];
      if (!(b.text || b.img || b.aud)) throw new Error("یه چیزی بنویس یا عکس/صدا بذار."); if (o && o.status === "ok") throw new Error("این تکلیف تأیید شده و دیگه نمی‌شه عوضش کرد.");
      if (o) { o.text = b.text || ""; o.img = b.img || ""; o.aud = b.aud || ""; o.status = "pending"; o.ts = now(); } else a.subs.push({ id: ++D.seq, uid: D.meId, text: b.text || "", img: b.img || "", aud: b.aud || "", status: "pending", feedback: "", ts: now() }); },
    "work.check": function (b) { (K().asg || []).forEach(function (a) { var x = find(a.subs, b.id); if (x) { if (b.status === "redo" && !String(b.feedback || "").trim()) throw new Error("بنویس چی باید درست بشه."); x.status = b.status; x.feedback = b.feedback || ""; } }); },
    "help.reply": function (b) { var h = find(K().helps, b.id); h.reply = b.reply; h.done = 1; }, "help.toggle": function (b) { var h = find(K().helps, b.id); h.done = h.done ? 0 : 1; },
    "student.remove": function (b) { D.mem[b.id] = (D.mem[b.id] || []).filter(function (c) { return c !== D.cur; }); }, "student.reset": function () {},
    "student.add": function (b) { var id = ++D.seq; D.U[id] = { id: id, role: "student", login: String(b.nick), display: b.name || b.nick, email: "", phone: b.phone || "", status: "active" }; D.mem[id] = [D.cur]; },
    "profile.set": function (b) { var u = me(); u.email = b.email || ""; u.phone = b.phone || ""; if (b.name) u.display = b.name; if (b.remind != null) u.remind = +b.remind; },
    "request.approve": function (b) { var r = find(D.reqs, b.id); if (!r) throw new Error("پیدا نشد."); D.mem[r.uid] = (D.mem[r.uid] || []).concat([r.cid]); D.U[r.uid].status = "active"; D.reqs = D.reqs.filter(function (x) { return x.id !== b.id; }); },
    "request.reject": function (b) { var r = find(D.reqs, b.id); if (!r) throw new Error("پیدا نشد."); D.reqs = D.reqs.filter(function (x) { return x.id !== b.id; }); var u = D.U[r.uid]; if (u.status === "pending" && !D.reqs.some(function (x) { return x.uid === u.id; })) delete D.U[u.id]; },
    "course.save": function (b) { if (String(b.title || "").trim().length < 3) throw new Error("یکی از فیلدها کوتاه‌تر از حد لازم است."); D.courses = D.courses || []; var c = b.id ? find(D.courses, b.id) : null; if (!c) { c = { id: ++D.seq, open: 1 }; D.courses.unshift(c); } c.title = b.title; c.kind = b.kind || "in"; c.teacher = b.teacher || ""; c.info = b.info || ""; c.cap = Math.max(0, +b.cap || 0); },
    "course.open": function (b) { find(D.courses, b.id).open = b.open ? 1 : 0; },
    "course.delete": function (b) { D.courses = D.courses.filter(function (c) { return c.id !== b.id; }); D.resvs = (D.resvs || []).filter(function (r) { return r.course_id !== b.id; }); },
    "resv.set": function (b) { find(D.resvs, b.id).status = b.status; }, "resv.delete": function (b) { D.resvs = D.resvs.filter(function (r) { return r.id !== b.id; }); },
    "teacher.add": function (b) { var id = ++D.seq; D.U[id] = { id: id, role: "teacher", login: String(b.user), display: b.display || b.user, email: b.email || "", phone: "", status: "active" }; if (b.class_name) { var c = ++D.seq; D.C[c] = { id: c, tid: id, name: b.class_name, notice: "", closed: null, packs: [], notes: [], qs: [], helps: [] }; } },
    "teacher.addclass": function (b) { var c = ++D.seq; D.C[c] = { id: c, tid: b.id, name: b.name, notice: "", closed: null, packs: [], notes: [], qs: [], helps: [] }; },
    "teacher.remove": function (b) { Object.keys(D.C).forEach(function (c) { if (D.C[c].tid === b.id) { Object.keys(D.mem).forEach(function (m) { D.mem[m] = D.mem[m].filter(function (x) { return x !== +c; }); }); D.reqs = D.reqs.filter(function (r) { return r.cid !== +c; }); delete D.C[c]; } }); delete D.U[b.id]; },
    "user.add": function (b) { var id = ++D.seq; D.U[id] = { id: id, role: "student", login: String(b.nick), display: b.name || b.nick, email: b.email || "", phone: b.phone || "", status: "active" }; D.mem[id] = [b.class_id]; },
    "admin.as": function (b) { if (!D.U[b.id] || D.U[b.id].role !== "teacher") throw new Error("این معلم پیدا نشد."); D.real = D.meId; D.meId = +b.id; D.cur = 0; }, "admin.back": function () { if (!D.real) throw new Error("الان به‌جای کسی کار نمی‌کنی."); D.meId = D.real; D.real = 0; D.cur = 0; }, "site.notice": function (b) { var t = String(b.text || "").trim().slice(0, 300); D.notice = t ? { text: t, kind: b.kind === "close" ? "close" : "info", ts: now() } : null; }, "user.reset": function () {}, "user.delete": function (b) { delete D.U[b.id]; delete D.mem[b.id]; D.reqs = D.reqs.filter(function (r) { return r.uid !== b.id; }); }
  };
  var ROLE = { teacher: /^(assignment\.|work\.check|question\.(approve|pin)|answer\.(approve|delete)|note\.approve|pack\.|closed\.|notice\.|class\.|student\.|help\.(reply|toggle)|request\.)/, admin: /^(teacher\.|user\.|site\.|admin\.as|course\.|resv\.)/ };
  var real = window.fetch.bind(window);
  window.fetch = function (url, opt) {
    var m = /api\/index\.php\?a=([a-z_]+)/.exec(String(url)); if (!m) return real(url, opt);
    var a = m[1], b = {}; try { b = JSON.parse((opt && opt.body) || "{}"); } catch (e) {}
    var u = me(), role = u ? u.role : "";
    if (a === "directory") return reply({ teachers: Object.keys(D.U).filter(function (i) { return D.U[i].role === "teacher"; }).map(function (i) { var x = D.U[i]; return { teacher_id: x.id, name: x.display, classes: Object.keys(D.C).filter(function (c) { return D.C[c].tid === x.id; }).map(function (c) { return { id: +c, name: D.C[c].name }; }) }; }).filter(function (t) { return t.classes.length; }), needs_admin: false, notice: D.notice || null, closed: closedList(), courses: pubCourses() });
    if (a === "reserve") {
      var cr = +b.course_id ? find(D.courses || [], +b.course_id) : null; if (+b.course_id && (!cr || !cr.open)) return reply({ error: "ثبت‌نام این دوره بسته شده یا پیدا نشد." }, 404);
      var nm0 = String(b.name || "").trim(), fm0 = String(b.family || "").trim(), ph0 = String(b.phone || "").replace(/[\s-]/g, ""); if (nm0.length < 2 || fm0.length < 2) return reply({ error: "یکی از فیلدها کوتاه‌تر از حد لازم است." }, 400); if (!/^\+?\d{10,14}$/.test(ph0)) return reply({ error: "شماره‌ی موبایل درست نیست." }, 400);
      var md0 = cr && cr.kind !== "both" ? cr.kind : String(b.mode || ""); if (md0 !== "in" && md0 !== "online") return reply({ error: "نوع کلاس رو انتخاب کن: حضوری یا آنلاین." }, 400); var em0 = String(b.email || "").trim(); if (em0 && !/^\S+@\S+\.\S+$/.test(em0)) return reply({ error: "ایمیل درست نیست." }, 400);
      D.resvs = D.resvs || []; var cid0 = cr ? cr.id : 0; if (D.resvs.some(function (r) { return r.course_id === cid0 && r.phone === ph0 && r.status !== "cancelled"; })) return reply({ error: "با این شماره قبلاً ثبت‌نام کردی. باهات تماس می‌گیریم." }, 409);
      var stt = cr && cr.cap > 0 && held(cr.id) >= cr.cap ? "wait" : "new"; D.resvs.push({ id: ++D.seq, course_id: cid0, name: nm0, family: fm0, email: em0, phone: ph0, message: String(b.message || "").slice(0, 500), mode: md0, status: stt, ts: now() }); save();
      return reply({ ok: true, status: stt, title: cr ? cr.title : "" });
    }
    if (a === "upload") {
      if (role !== "teacher") return reply({ error: "این کار فقط برای معلمه." }, 403);
      var fl = opt && opt.body && opt.body.get && opt.body.get("file"); if (!fl) return reply({ error: "فایلی نیومد." }, 400);
      if (!/\.(pdf|mp3|m4a|ogg|wav|webm)$/i.test(fl.name)) return reply({ error: "فقط PDF و صوت قبوله." }, 400);
      if (fl.size > 1500000) return reply({ error: "تو نمونه فقط فایل تا ۱.۵ مگابایت قبول می‌شه. تو برنامه‌ی واقعی تا ۲۵ مگابایته." }, 400);
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(reply({ url: fr.result, mb: Math.max(0.1, Math.round(fl.size / 104857.6) / 10) })); }; fr.readAsDataURL(fl); });
    }
    if (a === "state") return u ? reply(view()) : reply({ error: "وارد نشدی." }, 401);
    if (a === "logout") { D.meId = 0; save(); return reply({ ok: true }); }
    if (a === "login") { var lg = String(b.user || "").toLowerCase(); var isT = Object.keys(D.U).some(function (i) { return (D.U[i].role === "teacher" || D.U[i].role === "admin") && D.U[i].login === lg; }); a = isT ? "login_teacher" : "login_student"; b.nick = b.user; }
    if (a === "login_teacher") { var l = String(b.user || "").toLowerCase(), t = Object.keys(D.U).map(function (i) { return D.U[i]; }).filter(function (x) { return (x.role === "teacher" || x.role === "admin") && x.login === l; })[0]; if (!t) return reply({ error: "تو نمونه این نام‌ها کار می‌کنن: rezaei (معلم)، karimi (معلم)، boss (مدیر). رمز: هر چیزی." }, 401); D.meId = t.id; D.cur = 0; save(); return reply({ ok: true }); }
    if (a === "register_student") {
      var cl = D.C[b.class_id]; if (!cl) return reply({ error: "این درس پیدا نشد." }, 404);
      var nk = String(b.nick || "").toLowerCase(); if (Object.keys(D.U).some(function (i) { return D.U[i].role === "student" && D.U[i].login === nk; })) return reply({ error: "این نام کاربری قبلاً گرفته شده. یه اسم دیگه بزن." }, 409);
      var id = ++D.seq; D.U[id] = { id: id, role: "student", login: nk, display: b.name, email: b.email || "", phone: b.phone || "", status: "pending" }; D.reqs.push({ id: ++D.seq, uid: id, cid: cl.id, ts: now() }); save();
      return reply({ ok: true, pending: true, class: cl.name, teacher: tname(cl) });
    }
    if (a === "login_student") {
      var nk2 = String(b.nick || "").toLowerCase(), s = Object.keys(D.U).map(function (i) { return D.U[i]; }).filter(function (x) { return x.role === "student" && x.login === nk2; })[0];
      if (!s) return reply({ error: "نام کاربری یا رمز درست نیست. (تو نمونه، دانش‌آموز تأییدشده: sara، رمز: هر چیزی)" }, 401);
      if (s.status === "pending") return reply({ error: "درخواستت هنوز تأیید نشده. وقتی معلم یا مدیر تأیید کنه می‌تونی وارد بشی. (تو نمونه: با دکمه‌ی «دیدن به‌عنوان معلم» تأییدش کن.)" }, 403);
      D.meId = s.id; D.cur = 0; save(); return reply({ ok: true });
    }
    if (a === "register_admin") return reply({ error: "مدیر قبلاً ساخته شده." }, 403);
    if (a === "change_password") return reply({ ok: true });
    if (!u) return reply({ error: "وارد نشدی." }, 401);
    if (a === "switch_class") { if (myClasses().indexOf(+b.class_id) < 0) return reply({ error: "تو این کلاس نیستی." }, 403); D.cur = +b.class_id; save(); return reply({ ok: true }); }
    if (a === "request_join") { var c3 = D.C[b.class_id]; if (!c3) return reply({ error: "این درس پیدا نشد." }, 404); if (myClasses().indexOf(c3.id) >= 0) return reply({ error: "تو این کلاس هستی." }, 409); if (!D.reqs.some(function (r) { return r.uid === u.id && r.cid === c3.id; })) D.reqs.push({ id: ++D.seq, uid: u.id, cid: c3.id, ts: now() }); save(); return reply({ ok: true }); }
    if (a === "leave_class") { D.mem[u.id] = (D.mem[u.id] || []).filter(function (i) { return i !== b.class_id; }); save(); return reply({ ok: true }); }
    if (a === "create_class") { var cid = ++D.seq; D.C[cid] = { id: cid, tid: u.id, name: String(b.name || "کلاس جدید"), notice: "", closed: null, packs: [], notes: [], qs: [], helps: [] }; D.cur = cid; save(); return reply({ ok: true, class_id: cid }); }
    if (a === "act") {
      if (ROLE.admin.test(b.type) && role !== "admin") return reply({ error: "این کار فقط برای مدیره." }, 403);
      if (ROLE.teacher.test(b.type) && role !== "teacher" && !(role === "admin" && /^request\./.test(b.type))) return reply({ error: "این کار فقط برای معلمه." }, 403);
      if (!/^(profile|teacher\.|user\.|request\.|site\.|admin\.|course\.|resv\.)/.test(b.type) && !D.cur) return reply({ error: "اول باید وارد یه کلاس بشی." }, 409);
      try { (A[b.type] || function () { throw new Error("نامعتبر."); })(b, role === "teacher"); } catch (e) { return reply({ error: e.message }, 400); }
      save(); return reply({ ok: true });
    }
    return reply({ error: "پیدا نشد." }, 404);
  };
  /* تو نمونه، «تغییر رمز» معنی نداره؛ جاش یه دکمه برای جابه‌جایی بین نقش‌ها می‌ذاریم. */
  var CYCLE = [[10, "دانش‌آموز (سارا)"], [1, "معلم (خانم رضایی)"], [2, "معلم (آقای کریمی)"], [3, "مدیر"]];
  function nextOf() { var i = CYCLE.map(function (x) { return x[0]; }).indexOf(D.meId); return CYCLE[(i + 1) % CYCLE.length]; }
  window.cyDemoAs = function (id) { D.meId = id; D.cur = 0; save(); location.hash = ""; location.reload(); };
  function swap() { if (!D.meId || !D.U[D.meId]) return; var nx = nextOf(); ["pwBtn", "pwBtn2"].forEach(function (id) { var e = document.getElementById(id); if (!e || e.dataset.demo === String(D.meId)) return; e.dataset.demo = String(D.meId); e.textContent = "دیدن به‌عنوان " + nx[1]; e.onclick = function (ev) { ev.stopImmediatePropagation(); window.cyDemoAs(nextOf()[0]); }; }); }
  if (!window.CY_SIMPLE) setInterval(swap, 400);
  window.cyDemoOpen = function (role) {
    window.cyOpenLogin();
    setTimeout(function () {
      var $ = function (i) { return document.getElementById(i); };
      $("sNick").value = role === "student" ? "sara" : role === "admin" ? "boss" : "rezaei"; $("sPass").value = "demo1234"; setTimeout(function () { var g = $("sGo"); if (g) g.click(); }, 60);
    }, 30);
  };
  window.cyDemoReset = function () { localStorage.removeItem(KEY); location.reload(); };
})();
