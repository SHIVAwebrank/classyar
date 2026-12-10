(function () {
  "use strict";
  var API = "api/index.php";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function en(s) { return String(s).replace(/[۰-۹]/g, function (c) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(c); }).replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).replace(/٫/g, "."); }
  function ago(ts) { var d = Math.floor(Date.now() / 1000 - ts); if (d < 60) return "همین حالا"; if (d < 3600) return fa(Math.floor(d / 60)) + " دقیقه پیش"; if (d < 86400) return fa(Math.floor(d / 3600)) + " ساعت پیش"; if (d < 172800) return "دیروز"; return fa(Math.floor(d / 86400)) + " روز پیش"; }
  function svg(path) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = path; return s; }
  var IC = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5"/>', file: '<path d="M6 3h8l5 5v13H6zM14 3v5h5"/>',
    q: '<path d="M4 5h16v11H8l-4 4z"/>', help: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z"/>', check: '<path d="M4 12l5 5L20 6"/>', users: '<path d="M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1a3 3 0 0 0-2-2.8M16 4.2a3.5 3.5 0 0 1 0 6.6"/>'
  };

  /* ---------- شبکه ---------- */
  function api(a, body) {
    var o = { method: body ? "POST" : "GET", credentials: "same-origin", headers: { "X-Requested-With": "classyar" } };
    if (body) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(API + "?a=" + a, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "خطا"); e.status = r.status; throw e; } return j; });
    }, function () { var e = new Error("اینترنت وصل نیست یا سرور جواب نمی‌ده."); e.status = 0; throw e; });
  }
  var tt = null;
  function toast(msg, err) { var t = $("#toast"); t.textContent = msg; t.className = "toast" + (err ? " err" : ""); t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 3200); }
  function ask(text, okLabel) {
    return new Promise(function (res) {
      var d = $("#dlg"); $("#dlgBody").textContent = text; $("#dlgOk").textContent = okLabel || "باشه";
      d.onclose = function () { res(d.returnValue === "ok"); }; d.showModal();
    });
  }

  /* ---------- صفحه‌ی ورود ---------- */
  var sMode = "login", tMode = "login", DIR = null, needsAdmin = false;
  function setMsg(id, t, err) { var m = $(id); m.textContent = t || ""; m.className = "msg" + (err ? " err" : ""); }
  function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = on ? "صبر کن…" : label; }
  function paintNotice(j) {
    var b = $("#lpNotice"), n = j.notice, cl = j.closed || []; b.textContent = ""; b.className = "lp-notice" + ((n && n.kind === "close") || (!n && cl.length) ? " close" : "");
    if (!n && !cl.length) { b.hidden = true; return; }
    if (n) b.appendChild(el("span", "", n.text));
    if (cl.length) b.appendChild(el("small", "", "امروز تعطیله: " + cl.map(function (c) { return c.name + " (" + c.teacher + ")"; }).join("، ")));
    b.hidden = false;
  }
  var CRS = [], KIND = { "in": "حضوری", online: "آنلاین", both: "حضوری یا آنلاین" }, rsvPre = (new URLSearchParams(location.search).get("r") || "");
  var rsvCourse = 0;
  function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function paintCourses() {
    var box = document.getElementById("rgCourses"), list = document.getElementById("rgCList"), see = document.getElementById("rgSee"); if (!box || !list) return;
    list.textContent = ""; box.hidden = !CRS.length; if (see) see.hidden = !CRS.length;
    CRS.forEach(function (c, i) {
      var a = mk("article", "rgc"), top = mk("div", "rgc-top"), full = c.left === 0; top.appendChild(mk("b", "", c.title)); top.appendChild(mk("span", "rgc-k " + c.kind, KIND[c.kind] || ""));
      a.appendChild(top); if (c.teacher) a.appendChild(mk("p", "rgc-t", "مدرس: " + c.teacher)); if (c.info) a.appendChild(mk("p", "rgc-i", c.info));
      var bot = mk("div", "rgc-b"); bot.appendChild(mk("span", "rgc-l" + (full ? " full" : ""), c.left == null ? "" : full ? "ظرفیت پره؛ لیست انتظار" : c.left + " جا مونده"));
      var b = mk("button", "btn", full ? "ثبت‌نام در لیست انتظار" : "ثبت‌نام در این دوره"); b.type = "button"; b.onclick = function () { window.cyReg(c.id); }; bot.appendChild(b); a.appendChild(bot);
      a.style.animationDelay = (i * 80) + "ms"; list.appendChild(a);
    });
  }
  window.cyView = function (v) { var L = document.getElementById("landing"); L.dataset.view = v === "about" ? "about" : "reg"; window.scrollTo(0, 0); try { history.replaceState(null, "", v === "about" ? "#about" : location.pathname + location.search); } catch (e) {} };
  function confetti() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return; var cols = ["#2d7260", "#4fb08f", "#ffd27a", "#e0952b", "#8fd0b8", "#ff8a65"], host = document.querySelector("dialog[open]") || document.body;
    for (var i = 0; i < 46; i++) { var c = document.createElement("i"); c.className = "cfti"; c.style.cssText = "left:" + (Math.random() * 100) + "vw;background:" + cols[i % cols.length] + ";--dx:" + (Math.random() * 120 - 60) + "px;--rot:" + (Math.random() * 900 - 450) + "deg;animation-duration:" + (1.8 + Math.random() * 1.6) + "s;animation-delay:" + (Math.random() * .5) + "s"; host.appendChild(c); (function (n) { setTimeout(function () { n.remove(); }, 4200); })(c); }
  }
  function fillCourseSel() { var sel = $("#rCourseSel"); sel.innerHTML = ""; var o0 = document.createElement("option"); o0.value = "0"; o0.textContent = "فعلاً مطمئن نیستم"; sel.appendChild(o0); CRS.forEach(function (c) { var o = document.createElement("option"); o.value = String(c.id); o.textContent = c.title; sel.appendChild(o); }); sel.value = String(rsvCourse || 0); $("#rCourseBox").hidden = !CRS.length; }
  function syncMode() { var cr = null; CRS.forEach(function (c) { if (c.id === rsvCourse) cr = c; }); $("#rModeBox").hidden = !!(cr && (cr.kind === "in" || cr.kind === "online")); }
  function clearBad() { document.querySelectorAll("#fRsv .f.bad").forEach(function (l) { l.classList.remove("bad"); var e = l.querySelector(".ferr"); if (e) e.remove(); }); setMsg("#rMsg", ""); }
  function badField(sel, text) { clearBad(); var el = $(sel), lb = el.closest(".f"); if (lb) { lb.classList.add("bad"); var e = document.createElement("small"); e.className = "ferr"; e.textContent = text; lb.appendChild(e); } setMsg("#rMsg", text, 1); try { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (x) {} return false; }
  function normPhone(v) { var p = String(v || "").replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[\s\-()._]/g, ""); if (/^(\+98|0098|98)9\d{9}$/.test(p)) p = "0" + p.replace(/^(\+98|0098|98)/, ""); else if (/^9\d{9}$/.test(p)) p = "0" + p; return p; }
  function phoneOk(p) { return /^09\d{9}$/.test(p) || /^\+\d{10,14}$/.test(p); }
  window.cyReg = function (id) { var d = $("#rsvDlg"); rsvCourse = +id || 0; var cr = null; CRS.forEach(function (c) { if (c.id === rsvCourse) cr = c; }); if (!cr) rsvCourse = 0; $("#rCourse").hidden = true; fillCourseSel(); syncMode(); clearBad(); $("#rsvFields").hidden = false; $("#rsvTitle").hidden = false; $("#rDone").hidden = true; $("#rGo").disabled = false; if (!d.open) d.showModal(); };
  function wireReg() {
    $("#regOpen").onclick = function () { window.cyReg(0); }; if ($("#rgSee")) $("#rgSee").onclick = function () { $("#rgCourses").scrollIntoView({ behavior: "smooth", block: "start" }); };
    var md = $("#menuDlg"); $("#menuBtn").onclick = function () { md.showModal(); }; md.addEventListener("click", function (e) { if (e.target === md) md.close(); });
    $("#rDoneBtn").onclick = function () { $("#rsvDlg").close(); };
    $("#rCourseSel").onchange = function () { rsvCourse = +this.value || 0; syncMode(); clearBad(); }; ["#rName", "#rFamily", "#rPhone", "#rMode"].forEach(function (i) { $(i).addEventListener("input", clearBad); });
    $("#fRsv").onsubmit = function (ev) {
      ev.preventDefault(); var nm = $("#rName").value.trim(), fm = $("#rFamily").value.trim(), ph = $("#rPhone").value.trim();
      ph = normPhone(ph); if (nm.length < 2) return badField("#rName", "اسمت رو بنویس."); if (fm.length < 2) return badField("#rFamily", "نام خانوادگیت رو بنویس."); if (!phoneOk(ph)) return badField("#rPhone", "شماره موبایل کامل نیست. باید ۱۱ رقم باشه، مثل 09123456789"); var fixed = ""; CRS.forEach(function (c) { if (c.id === rsvCourse && (c.kind === "in" || c.kind === "online")) fixed = c.kind; }); if (!fixed && !$("#rMode").value) return badField("#rMode", "نوع کلاس رو انتخاب کن: حضوری یا آنلاین."); clearBad();
      var btn = $("#rGo"), label = btn.textContent; busy(btn, true, label); setMsg("#rMsg", "");
      api("reserve", { course_id: rsvCourse, name: nm, family: fm, phone: ph, email: $("#rEmail").value.trim(), message: $("#rMsg2").value.trim(), mode: fixed || $("#rMode").value, website: $("#rWeb").value }).then(function (j) {
        busy(btn, false, label); $("#rsvFields").hidden = true; $("#rCourse").hidden = true; $("#rDone").hidden = false; $("#rsvTitle").hidden = true; if (j.status !== "wait") confetti(); $("#rDoneTitle").textContent = j.status === "wait" ? "تو لیست انتظار هستی" : "ثبت‌نامت انجام شد";
        $("#rDoneText").textContent = j.status === "wait" ? "ظرفیت «" + j.title + "» پر شده. اسمت تو لیست انتظار ثبت شد و اگه جا باز بشه باهات تماس می‌گیریم." : nm + " عزیز، ثبت‌نامت" + (j.title ? " برای «" + j.title + "»" : "") + " ثبت شد. به‌زودی با همین شماره باهات تماس می‌گیریم.";
        ["#rName", "#rFamily", "#rPhone", "#rEmail", "#rMsg2"].forEach(function (i) { $(i).value = ""; }); $("#rMode").value = ""; rsvCourse = 0; loadDir();
      }, function (e) { busy(btn, false, label); setMsg("#rMsg", e.message, 1); });
    };
  }
  function loadDir() { return api("directory").then(function (j) { DIR = j.teachers || []; needsAdmin = !!j.needs_admin; CRS = j.courses || []; paintNotice(j); fillTeachers(); paintTeacher(); paintCourses(); }, function () {}); }
  function fillSel(tSel, cSel, keep) {
    var tv = tSel.value; tSel.textContent = ""; var o0 = el("option", "", DIR && DIR.length ? "معلم رو انتخاب کن" : "هنوز معلمی ثبت نشده"); o0.value = ""; tSel.appendChild(o0);
    (DIR || []).forEach(function (x) { var o = el("option", "", x.name); o.value = x.teacher_id; tSel.appendChild(o); }); if (tv) tSel.value = tv; fillCls(tSel, cSel);
  }
  function fillCls(tSel, cSel) {
    var t = tSel.value; cSel.textContent = ""; var o0 = el("option", "", t ? "درس رو انتخاب کن" : "اول معلم رو انتخاب کن"); o0.value = ""; cSel.appendChild(o0);
    var x = (DIR || []).filter(function (y) { return String(y.teacher_id) === t; })[0];
    if (x) { x.classes.forEach(function (k) { var o = el("option", "", k.name); o.value = k.id; cSel.appendChild(o); }); if (x.classes.length === 1) cSel.value = x.classes[0].id; }
  }
  function fillTeachers() { fillSel($("#sTeacher"), $("#sClassSel")); }
  function landing() {
    $("#boot").hidden = true; $("#app").hidden = true; $("#landing").hidden = false;
    loadDir(); sMode = "login"; tMode = "login"; paintStudent(); paintTeacher(); $("#sPass").value = ""; $("#tPass").value = ""; $("#sGo").disabled = false; $("#tGo").disabled = false;
    try { if (!$("#sNick").value) $("#sNick").value = localStorage.getItem("cy-nick") || ""; } catch (e) {}
    loadDir(); if (location.hash === "#about") cyView("about"); if (new URLSearchParams(location.search).get("c") !== null) cyOpenLogin("register");
  }
  function showForm(adminSetup) { $("#fStudent").hidden = !!adminSetup; $("#fTeacher").hidden = !adminSetup; }
  function paintStudent() {
    var r = sMode === "register"; $("#sTitle").textContent = r ? "ثبت‌نام دانش‌آموز جدید" : "ورود"; $("#sNickLbl").textContent = r ? "یه نام کاربری برای خودت انتخاب کن (بدون فاصله)" : "نام کاربری"; $("#adminBox").hidden = r || !needsAdmin; $("#sReg").hidden = !r; $("#sFields").hidden = false; $("#sDone").hidden = true;
    $("#sGo").textContent = r ? "ارسال درخواست ثبت‌نام" : "ورود"; $("#sSwap").textContent = r ? "قبلاً ثبت‌نام کردم — ورود" : "ثبت‌نام دانش‌آموز جدید"; $("#sSwap").parentNode.querySelector(".orline span").textContent = r ? "حساب داری؟" : "اولین باره؟";
    $("#sPassHint").hidden = !r; $("#sPass").autocomplete = r ? "new-password" : "current-password"; setMsg("#sMsg", "");
  }
  function paintTeacher() {
    if (!needsAdmin) tMode = "login"; var r = tMode === "register";
    $("#tNew").hidden = false; $("#tHint").hidden = true; setMsg("#tMsg", ""); $("#adminBox").hidden = $("#sTitle").textContent !== "ورود" || !needsAdmin; showForm(r);
  }
  window.cyOpenLogin = function (mode) { var d = document.getElementById("loginDlg"); sMode = mode === "register" ? "register" : "login"; tMode = "login"; paintStudent(); paintTeacher(); if (d && !d.open) d.showModal(); };
  function wireLanding() {
    wireReg();
    $("#adminGo").onclick = function () { tMode = "register"; paintTeacher(); };
    $("#sSwap").onclick = function () { sMode = sMode === "login" ? "register" : "login"; paintStudent(); };
    $("#tSwap").onclick = function () { tMode = "login"; paintTeacher(); };
    $("#sTeacher").onchange = function () { fillCls($("#sTeacher"), $("#sClassSel")); };
    $("#sDoneBtn").onclick = function () { sMode = "login"; paintStudent(); };
    $("#fStudent").onsubmit = function (ev) {
      ev.preventDefault(); var nick = $("#sNick").value.trim(), pass = $("#sPass").value, reg = sMode === "register";
      if (reg) {
        if (!$("#sTeacher").value || !$("#sClassSel").value) return setMsg("#sMsg", "معلم و درس رو انتخاب کن.", 1);
        if ($("#sName").value.trim().length < 2) return setMsg("#sMsg", "اسم و فامیلت رو بنویس.", 1);
      }
      if (nick.length < 3) return setMsg("#sMsg", "نام کاربری حداقل ۳ حرف باشه.", 1); if (!pass) return setMsg("#sMsg", "رمز رو بنویس.", 1);
      var btn = $("#sGo"), label = btn.textContent; busy(btn, true, label); setMsg("#sMsg", "");
      if (!reg) return api("login", { user: nick, pass: pass }).then(function (j) { try { localStorage.setItem("cy-nick", nick); } catch (e) {} return enter(j); }, function (e) { busy(btn, false, label); setMsg("#sMsg", e.message, 1); });
      var email = $("#sEmail").value.trim();
      api("register_student", { class_id: +$("#sClassSel").value, name: $("#sName").value.trim(), nick: nick, pass: pass, phone: $("#sPhone").value.trim(), email: email }).then(function (j) {
        busy(btn, false, label); try { localStorage.setItem("cy-nick", nick); } catch (e) {}
        $("#sFields").hidden = true; $("#sDone").hidden = false; $("#sTitle").textContent = "درخواستت رفت";
        $("#sDoneText").textContent = "درخواستت برای «" + j.class + "» (معلم: " + j.teacher + ") فرستاده شد. تا معلم تأیید نکنه نمی‌تونی وارد بشی. بعد از تأیید، با نام کاربری «" + nick + "» و رمزت وارد شو." + (email ? " خبر تأیید رو ایمیل هم می‌کنیم." : " (اگه ایمیل می‌دادی، خبر تأیید رو برات می‌فرستادیم.)");
      }, function (e) { busy(btn, false, label); setMsg("#sMsg", e.message, 1); });
    };
    $("#fTeacher").onsubmit = function (ev) {
      ev.preventDefault(); var u = $("#tUser").value.trim(), p = $("#tPass").value, reg = tMode === "register";
      if (!u || !p) return setMsg("#tMsg", "نام کاربری و رمز رو بنویس.", 1);
      var btn = $("#tGo"), label = btn.textContent; busy(btn, true, label); setMsg("#tMsg", "");
      api(reg ? "register_admin" : "login_teacher", reg ? { user: u, pass: p, display: $("#tDisplay").value.trim(), invite: $("#tInvite").value.trim() } : { user: u, pass: p }).then(enter, function (e) { busy(btn, false, label); setMsg("#tMsg", e.message, 1); });
    };
  }

  /* ---------- برنامه ---------- */
  var S = null, view = "home", poll = null;
  function T() { return S.me.role === "teacher"; }
  function A() { return S.me.role === "admin"; }
  var ALIAS = { notes: "packs", help: "qa" };
  function fixView() { if (ALIAS[view]) view = ALIAS[view]; if (!navItems().some(function (x) { return x[0] === view; })) view = navItems()[0][0]; }
  function navItems() {
    if (A()) return window.CY_SIMPLE ? [["courses", "ثبت‌نام‌ها", "book"]] : [["ahome", "خانه", "home"], ["teachers", "معلم‌ها", "users"], ["astudents", "دانش‌آموزها", "file"], ["courses", "ثبت‌نام‌ها", "book"]];
    var t = T(), n = [["home", "خانه", "home"], ["packs", "درس و جزوه", "book"], ["qa", "سوال و کمک", "q"], ["work", "تکلیف", "check"]];
    if (t) n.push(["students", "بچه‌ها", "users"]); return n;
  }
  function counts() {
    if (A()) return { wcheck: 0, todoWork: 0, wait: { all: 0 }, notes: 0, qa: 0, help: 0, req: 0 };
    var wch = 0, tw = 0; (S.assigns || []).forEach(function (a) { if (T()) wch += (a.subs || []).filter(function (x) { return x.status === "pending"; }).length; else if (!a.mine || a.mine.status === "redo") tw++; });
    var pa = 0; S.qs.forEach(function (q) { q.answers.forEach(function (a) { if (!a.approved) pa++; }); });
    var wq = S.qs.filter(function (q) { return q.mine && !q.approved; }).length, wa = 0; S.qs.forEach(function (q) { q.answers.forEach(function (a) { if (a.mine && !a.approved) wa++; }); });
    var wn = S.notes.filter(function (n) { return n.mine && !n.approved; }).length;
    return { wcheck: wch, todoWork: tw, wait: { notes: wn, qa: wq + wa, qs: wq, as: wa, all: wn + wq + wa }, notes: S.notes.filter(function (n) { return !n.approved; }).length, qa: S.qs.filter(function (q) { return !q.approved; }).length + pa, help: S.helps.filter(function (h) { return !h.done; }).length, req: (S.requests || []).length };
  }
  function enter() {
    var ld = document.getElementById("loginDlg"); if (ld && ld.open) ld.close();
    return api("state").then(function (j) {
      S = j; view = (location.hash || "").slice(1) || "home"; fixView();
      $("#boot").hidden = true; $("#landing").hidden = true; $("#app").hidden = false; renderApp(); startPoll();
    });
  }
  function startPoll() { clearInterval(poll); poll = setInterval(function () { if (document.hidden || !S) return; if (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return; if ($(".recbar:not([hidden])") || $("#main details.nw[open]") || Array.prototype.some.call(document.querySelectorAll("#main input:not([type=checkbox]), #main textarea"), function (x) { return x.value; })) return; refresh(true); }, 30000); }
  function refresh(quiet) {
    return api("state").then(function (j) { var js = JSON.stringify(j); if (quiet && js === window.__cyJs) return; window.__cyJs = js; S = j; if (quiet && document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.value) return; renderApp(); }, function (e) { if (e.status === 401) { S = null; landing(); } else if (!quiet) toast(e.message, 1); });
  }
  function act(obj, okMsg) {
    return api("act", obj).then(function () { if (okMsg) toast(okMsg); return refresh(); }, function (e) { toast(e.message, 1); throw e; });
  }
  function go(v) { view = ALIAS[v] || v; try { history.replaceState(null, "", "#" + v); } catch (e) {} renderApp(); window.scrollTo(0, 0); refresh(true); }
  function renderApp() {
    var c = counts(), items = navItems(), nav = $("#nav"), bot = $("#bottom"); nav.textContent = ""; bot.textContent = ""; if (!S.cls && !A()) { items = []; }
    items.forEach(function (x) {
      var n = 0, w = 0; if (T()) n = x[0] === "packs" ? c.notes : x[0] === "qa" ? c.qa + c.help : x[0] === "students" ? c.req : x[0] === "work" ? c.wcheck : 0; else w = x[0] === "packs" ? c.wait.notes : x[0] === "qa" ? c.wait.qa : x[0] === "work" ? c.todoWork : 0;
      [["ni", nav], ["bi", bot]].forEach(function (p) {
        var b = el("button", p[0]); b.type = "button"; b.appendChild(svg(IC[x[2]])); b.appendChild(el("span", "", x[1])); if (n) b.appendChild(el("span", "bdg", fa(n))); else if (w) { var wb = el("span", "bdg wait", fa(w)); wb.title = "منتظر تأیید معلم"; b.appendChild(wb); }
        if (x[0] === view) b.setAttribute("aria-current", "page"); b.onclick = function () { go(x[0]); }; p[1].appendChild(b);
      });
    });
    paintHead(); $("#who").textContent = (A() ? "مدیر: " : T() ? "معلم: " : "دانش‌آموز: ") + S.me.name;
    var m = $("#main"); var keep = window.scrollY; m.textContent = ""; if (S.me.as) { var ib = el("div", "asbar"); ib.appendChild(el("span", "", "داری به‌جای «" + S.me.name + "» کار می‌کنی.")); ib.appendChild(btn("برگشت به مدیر", "sm", function () { view = "ahome"; act({ type: "admin.back" }); })); m.appendChild(ib); } if (!A()) noticeCard(m); if (A()) (VIEWS[view] || VIEWS.ahome)(m); else if (!S.cls) noClass(m); else (VIEWS[view] || home)(m); m.appendChild(verRow()); if (keep) window.scrollTo(0, keep);
  }
  function paintHead() {
    document.documentElement.classList.toggle("simple", !!window.CY_SIMPLE && A());
    if (A()) { $("#clsName").textContent = "پنل مدیر"; $("#roleChip").textContent = S.me.name; $("#clsBtn").disabled = true; $("#clsBdg").hidden = true; return; }
    $("#clsBtn").disabled = false;
    $("#clsName").textContent = S.cls ? S.cls.name : "هنوز کلاسی نداری";
    $("#roleChip").textContent = T() ? "پنل معلم" : (S.cls && S.cls.teacher ? "معلم: " + S.cls.teacher : "پنل دانش‌آموز");
    var other = 0; (S.classes || []).forEach(function (c) { if (!c.active) other += (c.wait || 0) + (c.req || 0); });
    var b = $("#clsBdg"); b.hidden = !other; b.textContent = fa(other);
  }
  function addForm(done) {
    if (T()) {
      var f = el("form", "acts"); f.noValidate = true; var i = inp("text", 60, "اسم کلاس جدید (درس)"); i.style.flex = "1";
      var b = btn("ساخت کلاس", "", null); b.type = "submit"; f.append(i, b);
      f.onsubmit = function (ev) { ev.preventDefault(); var v = i.value.trim(); if (!v) return; api("create_class", { name: v }).then(function () { done(); view = "home"; return refresh(); }, function (e) { toast(e.message, 1); }); };
      return f;
    }
    var g = el("form", "form"); g.noValidate = true; var ts = el("select"), cs = el("select"); ts.setAttribute("aria-label", "معلم"); cs.setAttribute("aria-label", "درس");
    ts.onchange = function () { fillCls(ts, cs); }; (DIR ? Promise.resolve() : loadDir()).then(function () { fillSel(ts, cs); });
    var sb = btn("درخواست عضویت", "", null); sb.type = "submit"; g.append(field("معلم", ts), field("درس", cs), sb);
    g.onsubmit = function (ev) { ev.preventDefault(); if (!cs.value) return toast("معلم و درس رو انتخاب کن.", 1); api("request_join", { class_id: +cs.value }).then(function () { toast("درخواستت رفت. بعد از تأیید معلم، کلاس به لیستت اضافه می‌شه."); done(); return refresh(); }, function (e) { toast(e.message, 1); }); };
    return g;
  }
  function noClass(m) {
    var c = el("section", "card"); c.appendChild(el("h2", "", T() ? "یه کلاس بساز" : "هنوز تو هیچ کلاسی نیستی"));
    if (!T() && (S.requests || []).length) { c.appendChild(el("p", "hint", "درخواست‌هات منتظر تأیید معلمه:")); S.requests.forEach(function (r) { c.appendChild(el("div", "note info", "«" + r.class + "» — معلم: " + (r.teacher || "—"))); }); c.appendChild(el("p", "hint", "اگه درس دیگه‌ای هم می‌خوای، از پایین درخواست بده.")); }
    else c.appendChild(el("p", "hint", T() ? "هر کلاس = یک درس." : "معلم و درس رو انتخاب کن و درخواست عضویت بده."));
    c.appendChild(addForm(function () {})); m.appendChild(c);
  }
  function classDialog() {
    if (A()) return;
    var d = $("#clsDlg"), body = $("#clsBody"); body.textContent = ""; body.appendChild(el("h3", "", "کلاس‌های من"));
    body.appendChild(el("p", "hint", T() ? "هر کلاس یک درس جداست و سوال‌هاش فقط تو همون کلاس می‌آد." : "هر کلاس یک درس و یک معلمه. سوالت فقط به معلمِ کلاسی که الان بازه می‌رسه."));
    (S.classes || []).forEach(function (c) {
      var r = el("button", "crow"); r.type = "button"; r.setAttribute("aria-current", c.active ? "true" : "false");
      var l = el("span"); l.appendChild(el("b", "", c.name)); l.appendChild(el("small", "", T() ? fa(c.req || 0) + " درخواست عضویت" : "معلم: " + (c.teacher || "—"))); r.appendChild(l);
      var wt = (c.wait || 0) + (c.req || 0); var rt = el("span", wt && !c.active ? "bdg" : "hint", c.active ? "الان اینجایی" : (wt ? fa(wt) + " مورد منتظر" : "رفتن")); r.appendChild(rt);
      r.onclick = function () { if (c.active) { d.close(); return; } api("switch_class", { class_id: c.id }).then(function () { d.close(); view = "home"; return refresh(); }, function (e) { toast(e.message, 1); }); };
      body.appendChild(r);
    });
    if (!T()) { (S.requests || []).forEach(function (q) { body.appendChild(el("div", "note info", "منتظر تأیید: «" + q.class + "» — معلم " + (q.teacher || "—"))); }); body.appendChild(el("h3", "", "درخواست کلاس جدید")); }
    body.appendChild(addForm(function () { d.close(); }));
    if (!T() && S.cls) body.appendChild(btn("خروج از کلاس «" + S.cls.name + "»", "danger", function () { ask("از کلاس «" + S.cls.name + "» بیرون بیای؟ دیگه این کلاس رو نمی‌بینی.", "بیرون می‌آم").then(function (y) { if (y) api("leave_class", { class_id: S.cls.id }).then(function () { d.close(); return refresh(); }, function (e) { toast(e.message, 1); }); }); }));
    d.showModal();
  }
  var VER = 25;
  function doUpdate() {
    toast("دارم نسخه‌ی جدید رو می‌گیرم…");
    var jobs = [];
    try { if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
    try { if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
    Promise.all(jobs).catch(function () {}).then(function () { location.replace(location.pathname + "?u=" + Date.now() + (location.hash || "")); });
  }
  function verRow() {
    var r = el("div", "verrow"); r.appendChild(el("span", "hint", "نسخه‌ی برنامه: " + fa(VER)));
    r.appendChild(btn("به‌روزرسانی برنامه", "ghost", doUpdate)); return r;
  }
  function checkVersion() {
    fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.v > VER && !$("#updBar")) {
        var b = el("div", "updbar"); b.id = "updBar"; b.appendChild(el("span", "", "نسخه‌ی جدید برنامه اومده."));
        b.appendChild(btn("به‌روز کن", "", doUpdate)); document.body.appendChild(b);
      }
    }).catch(function () {});
  }
  function logout() { api("logout", {}).then(function () { S = null; clearInterval(poll); history.replaceState(null, "", location.pathname); landing(); }, function () { landing(); }); }
  function changePw() {
    var d = $("#dlg"), body = $("#dlgBody"); body.textContent = ""; body.appendChild(el("h3", "", "تغییر رمز"));
    var o = el("input"); o.type = "password"; o.autocomplete = "current-password"; o.setAttribute("aria-label", "رمز فعلی"); o.placeholder = "رمز فعلی"; var n = el("input"); n.type = "password"; n.autocomplete = "new-password"; n.setAttribute("aria-label", "رمز جدید"); n.placeholder = "رمز جدید (حداقل ۶ حرف)"; var m = el("p", "msg");
    body.append(o, n, m); $("#dlgOk").textContent = "تغییر بده";
    d.onclose = function () { if (d.returnValue !== "ok") return; api("change_password", { old: o.value, new: n.value }).then(function () { toast("رمز عوض شد."); }, function (e) { toast(e.message, 1); }); };
    d.showModal();
  }

  /* ---------- اجزای مشترک ---------- */
  function field(label, node, opt) { var l = el("label", "f"); l.append(label + (opt ? " " : "")); if (opt) l.appendChild(el("em", "", "(اختیاری)")); l.appendChild(node); return l; }
  function inp(type, max, ph) { var i = el("input"); i.type = type || "text"; if (max) i.maxLength = max; if (ph) i.placeholder = ph; return i; }
  function btn(text, cls, fn) { var b = el("button", "btn sm " + (cls || ""), text); b.type = "button"; if (fn) b.onclick = fn; return b; }
  var SUBH = false;
  function head(p, title, sub) { var h = el("div", SUBH ? "pagehead sech" : "pagehead"); h.appendChild(el(SUBH ? "h2" : "h1", "", title)); if (sub) h.appendChild(el("p", "", sub)); p.appendChild(h); }
  function copy(text, label) {
    var done = function () { toast(label || "کپی شد"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var ta = el("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { toast("کپی نشد؛ خودت انتخاب کن.", 1); } ta.remove(); }
  }
  function shareText(text, title) {
    if (navigator.share) { navigator.share({ text: text, title: title || "کلاس‌یار" }).catch(function () {}); return; }
    copy(text, "پیام کپی شد؛ تو گروه بذارش");
  }
  var installEv = null; window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEv = e; });
  function installCard(p) {
    try { if (localStorage.getItem("cy-noinstall") || (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone) return; } catch (e) {}
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent), c = el("section", "card"); c.style.cssText = "display:grid;gap:8px";
    c.appendChild(el("h2", "", "با یه لمس بازش کن")); c.appendChild(el("p", "hint", ios ? "تو سافاری دکمه‌ی «اشتراک‌گذاری» رو بزن و «Add to Home Screen» رو انتخاب کن. بعدش آیکن کلاس‌یار رو صفحه‌ی گوشیته." : "کلاس‌یار رو به صفحه‌ی اصلی گوشی اضافه کن تا مثل یه برنامه بازش کنی و لازم نباشه لینک رو دنبال کنی."));
    var r = el("div", "acts"); if (!ios) r.appendChild(btn("افزودن به صفحه‌ی اصلی", "", function () { if (installEv) { installEv.prompt(); installEv = null; c.remove(); } else toast("از منوی مرورگر، «Add to Home screen» رو بزن."); }));
    r.appendChild(btn("بعداً", "ghost", function () { try { localStorage.setItem("cy-noinstall", "1"); } catch (e) {} c.remove(); })); c.appendChild(r); p.appendChild(c);
  }
  function tiles(p, list) {
    var g = el("div", "tiles");
    list.forEach(function (t) {
      var b = el("button", "tile" + (t.k ? " " + t.k : "")); b.type = "button"; var i = el("span", "ti"); i.appendChild(svg(IC[t.ic || "check"]));
      var x = el("span", "tt"); x.appendChild(el("b", "", t.t)); if (t.s) x.appendChild(el("small", "", t.s)); b.append(i, x);
      if (t.n) b.appendChild(el("span", "bdg", fa(t.n))); b.onclick = t.go; g.appendChild(b);
    });
    p.appendChild(g);
  }
  function goOpen(v) { go(v); setTimeout(function () { var d = document.querySelector("#main details:not(.setbox)"); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } }, 30); }
  function stats(p, arr) { var w = el("div", "stats"); arr.forEach(function (x) { var d = el("div", "stat"), i = el("span", "si"); i.appendChild(svg(IC[x[0]])); var t = el("div"); t.append(el("b", "", fa(x[1])), el("small", "", x[2])); d.append(i, t); w.appendChild(d); }); p.appendChild(w); }
  function mediaView(x, host) {
    if (x.img) { var i = el("img", "qimg"); i.src = x.img; i.alt = "عکس پیوست"; host.appendChild(i); }
    if (x.aud) { var a = el("audio"); a.controls = true; a.src = x.aud; host.appendChild(a); }
  }
  function linkBtn(text, url) {
    var a = el("a", "btn sm ghost", text); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
    if (url.indexOf("data:") === 0) a.addEventListener("click", function (ev) { ev.preventDefault(); var w = window.open("", "_blank"); fetch(url).then(function (r) { return r.blob(); }).then(function (b) { var u = URL.createObjectURL(b); if (w) w.location.href = u; else location.href = u; }); });
    return a;
  }
  function upload(file) {
    var fd = new FormData(); fd.append("file", file);
    return fetch(API + "?a=upload", { method: "POST", credentials: "same-origin", headers: { "X-Requested-With": "classyar" }, body: fd }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "آپلود نشد."); return j; });
    }, function () { throw new Error("اینترنت وصل نیست یا سرور جواب نمی‌ده."); });
  }

  /* عکس و صدا */
  function attach() {
    var st = { img: "", aud: "" }, w = el("div", "att"), rec = null, chunks = [], tm = null, iv = null, cancelled = false, t0 = 0, top = null;
    var ph = el("input"); ph.type = "file"; ph.accept = "image/*"; ph.hidden = true; ph.setAttribute("aria-label", "عکس");
    var pv = el("div", "pv"), msg = el("p", "msg"), row = el("div", "acts");
    var bp = btn("عکس بذار", "ghost", function () { ph.click(); }), br = btn("ضبط صدا", "ghost", null);
    function show() {
      pv.textContent = "";
      if (st.img) { var i = el("img", "qimg"); i.src = st.img; i.alt = "عکس پیوست"; pv.append(i, btn("حذف عکس", "ghost", function () { st.img = ""; show(); })); }
      if (st.aud) { var a = el("audio"); a.controls = true; a.src = st.aud; pv.append(a, btn("حذف صدا", "ghost", function () { st.aud = ""; show(); })); }
    }
    ph.onchange = function () {
      var f = ph.files && ph.files[0]; if (!f) return; if (!/^image\//.test(f.type)) { msg.className = "msg err"; msg.textContent = "فقط عکس."; return; }
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function () { var k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); st.img = c.toDataURL("image/jpeg", 0.7); URL.revokeObjectURL(u); msg.textContent = ""; show(); };
      im.onerror = function () { msg.className = "msg err"; msg.textContent = "این عکس باز نشد."; }; im.src = u; ph.value = "";
    };
    var ok = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    if (!ok) { br.disabled = true; br.title = "ضبط صدا تو این مرورگر نمی‌شه"; }
    var bar = el("div", "recbar"); bar.hidden = true;
    var dot = el("i", "recdot"), tm2 = el("b", "rect", "۰۰:۰۰"), wv = el("span", "wave"); for (var q = 0; q < 14; q++) { var sp = el("span"); sp.style.animationDelay = (q * 0.07) + "s"; wv.appendChild(sp); }
    function stop() { clearTimeout(tm); clearInterval(iv); if (rec && rec.state !== "inactive") rec.stop(); }
    bar.append(dot, tm2, wv, btn("لغو", "ghost", function () { cancelled = true; stop(); }), btn("تموم شد", "", function () { stop(); }));
    function topBar(on) { if (on) { if (!top) { top = el("div", "rectop"); top.setAttribute("role", "status"); document.body.appendChild(top); } top.textContent = "در حال ضبط صدا… " + tm2.textContent; top.hidden = false; } else if (top) top.hidden = true; }
    function tick() { var s = Math.floor((Date.now() - t0) / 1000); tm2.textContent = fa(("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2)); topBar(true); }
    br.onclick = function () {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        chunks = []; cancelled = false; rec = new MediaRecorder(stream); rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); }); bar.hidden = true; row.hidden = false; topBar(false); if (cancelled) { msg.textContent = ""; return; }
          var fr = new FileReader(); fr.onload = function () { if (fr.result.length > 600000) { msg.className = "msg err"; msg.textContent = "صدا طولانی شد. کوتاه‌تر بگو."; return; } st.aud = fr.result; msg.textContent = ""; show(); };
          fr.readAsDataURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
        };
        rec.start(); t0 = Date.now(); tm2.textContent = "۰۰:۰۰"; row.hidden = true; bar.hidden = false; iv = setInterval(tick, 500); tick(); tm = setTimeout(stop, 60000);
      }).catch(function () { msg.className = "msg err"; msg.textContent = "اجازه‌ی میکروفون داده نشد."; });
    };
    row.append(bp, br); w.append(row, bar, ph, pv, msg);
    return { node: w, st: st, reset: function () { st.img = ""; st.aud = ""; show(); } };
  }

  /* ---------- صفحه‌ها ---------- */
  var VIEWS = {};
  function homeT(p) {
    pushBanner(p);
    var c = counts(), k = ((S.todo && S.todo.classes) || []).filter(function (x) { return S.cls && x.id === S.cls.id; })[0] || {};
    var h = el("section", "card hd"); h.appendChild(el("h2", "", "سلام " + S.me.name)); h.appendChild(el("p", "hint", "کلاس «" + S.cls.name + "» · " + fa(S.students.length) + " دانش‌آموز")); p.appendChild(h);
    tiles(p, [
      { t: "درس جدید", s: "جزوه یا صوت", ic: "book", k: "pri", go: function () { goOpen("packs"); } },
      { t: "تکلیف جدید", s: "مهلت هم می‌تونی بذاری", ic: "check", k: "pri", go: function () { goOpen("work"); } },
      { t: "تکلیف‌های چک‌نشده", s: c.wcheck ? "منتظر بررسی توئه" + (k.late ? " · " + fa(k.late) + " نفر تحویل ندادن" : "") : (k.late ? fa(k.late) + " نفر تحویل ندادن" : "چیزی منتظر نیست"), n: c.wcheck, ic: "file", go: function () { go("work"); } },
      { t: "سوال و کمک", s: (c.qa + c.help) ? "منتظر جواب توئه" : "چیزی منتظر نیست", n: c.qa + c.help, ic: "q", go: function () { go("qa"); } },
      { t: "بچه‌ها", s: c.req ? fa(c.req) + " درخواست عضویت" : fa(S.students.length) + " نفر", n: c.req, ic: "users", go: function () { go("students"); } },
      { t: "امروز تعطیلیم", s: "تمرین بذار، درس نخوابه", ic: "home", go: function () { var d = document.getElementById("toolsBox"); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } } }
    ]);
    if (S.todo && S.todo.classes && S.todo.classes.length > 1) todoCard(p);
    var d = el("details", "card setbox"); d.id = "toolsBox"; d.open = !!window.__cyTools; d.ontoggle = function () { window.__cyTools = d.open; }; d.appendChild(el("summary", "", "تعطیلی کلاس، اطلاعیه، دعوت دانش‌آموزها")); var inner = el("div"); homeT0(inner); d.appendChild(inner); p.appendChild(d);
  }
  function home(p) { if (T()) homeT(p); else homeS(p); settingsBox(p); }
  function settingsBox(p) {
    var d = el("details", "card setbox"); d.open = !!window.__cySet; d.ontoggle = function () { window.__cySet = d.open; }; d.appendChild(el("summary", "", "تنظیمات: اعلان روی گوشی، ایمیل، افزودن به صفحه‌ی اصلی")); var inner = el("div"); installCard(inner); profileCard(inner); d.appendChild(inner); p.appendChild(d);
  }
  VIEWS.home = home;

  function noticeCard(p) {
    var n = S.notice; if (!n) return; var c = el("section", "notice" + (n.kind === "close" ? " close" : ""));
    c.appendChild(el("b", "", n.kind === "close" ? "اطلاعیه‌ی تعطیلی کلاس" : "اطلاعیه‌ی کلاس")); c.appendChild(el("span", "", n.text)); c.appendChild(el("small", "", " · " + ago(n.ts))); p.appendChild(c);
  }
  function closedCard(p) {
    var z = S.cls.closed; if (!z) return; var k = S.packs.filter(function (x) { return x.id === z.pack_id; })[0];
    var c = el("section", "card"); c.style.borderColor = "#8fc4b3"; c.appendChild(el("h2", "", "امروز کلاس تعطیله، ولی درس جا نمی‌مونه"));
    if (z.note) c.appendChild(el("p", "", z.note));
    var g = el("div"); g.style.cssText = "display:grid;gap:10px;margin-top:10px";
    if (k) { g.appendChild(el("h3", "", "۱. درس امروز: " + k.title)); packItems(k, g); }
    if (z.ex && z.ex.length) {
      g.appendChild(el("h3", "", "۲. تمرین‌ها"));
      var key = "cy-done-" + z.ts;
      var done = {}; try { done = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) {}
      z.ex.forEach(function (t, i) { var l = el("label", "check"), cb = el("input"); cb.type = "checkbox"; cb.checked = !!done[i]; cb.onchange = function () { done[i] = cb.checked; try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) {} }; l.append(cb, t); g.appendChild(l); });
    }
    if (!T()) {
      g.appendChild(el("h3", "", "۳. سوال برای معلم"));
      var f = el("form", "form"); f.noValidate = true; var qi = inp("text", 120, "سوالت رو بنویس"); qi.setAttribute("aria-label", "سوال برای معلم"); var sb = btn("ثبت سوال", "", null); sb.type = "submit"; f.append(qi, sb);
      f.onsubmit = function (ev) { ev.preventDefault(); if (qi.value.trim().length < 4) return toast("سوالت خیلی کوتاهه.", 1); sb.disabled = true; act({ type: "question.create", title: qi.value.trim(), tag: "تعطیلی" }, "فرستاده شد. بعد از تأیید معلم دیده می‌شه.").catch(function () { sb.disabled = false; }); };
      g.appendChild(f);
    }
    c.appendChild(g); p.appendChild(c);
  }
  function packItems(k, host) {
    k.items.forEach(function (x) {
      var r = el("div", "fi"), d = el("div"); d.appendChild(el("b", "", x.label)); d.appendChild(el("small", "", { pdf: "جزوه (PDF)", audio: "صوت", video: "ویدیو، تو پلتفرم کلاس" }[x.type] + (x.mb ? " · " + fa(x.mb) + " مگابایت" : "")));
      r.append(d, linkBtn(x.type === "video" ? "دیدن ویدیو" : "باز کردن / دانلود", x.url)); host.appendChild(r);
    });
  }

  function guide(p, title, steps) {
    var c = el("section", "card guide"); c.appendChild(el("h2", "", title)); var ol = el("ol", "gsteps");
    steps.forEach(function (x, i) {
      var li = el("li", x.done ? "done" : ""), n = el("span", "gn", x.done ? "✓" : fa(i + 1)), t = el("div", "gt"); t.appendChild(el("b", "", x.t)); if (x.s) t.appendChild(el("small", "", x.s));
      li.append(n, t); if (x.go) { var b = btn(x.b || "برو", x.done ? "ghost" : "", x.go); li.appendChild(b); } ol.appendChild(li);
    });
    c.appendChild(ol); p.appendChild(c);
  }
  /* اعلان روی گوشی */
  function u8(b64) { var p = "=".repeat((4 - b64.length % 4) % 4), r = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function pushEnable() {
    return navigator.serviceWorker.ready.then(function (reg) { return Notification.requestPermission().then(function (pm) { if (pm !== "granted") throw new Error("اجازه نداده شد."); return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(S.me.push) }); }); })
      .then(function (sb) { return api("push_subscribe", { endpoint: sb.endpoint }).then(function () { return sb; }); });
  }
  /** بالای خونه: همون اول می‌پرسه «اعلان بدیم؟»، مثل بقیه‌ی اپ‌ها. */
  function pushBanner(p) {
    var ok = S.me.push && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    try { if (!ok || Notification.permission !== "default" || localStorage.getItem("cy-push-no")) return; } catch (e) { return; }
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sb) {
      if (sb || !p.isConnected) return;
      var c = el("section", "card"); c.appendChild(el("h2", "", "خبرها رو همون لحظه بگیر"));
      c.appendChild(el("p", "hint", T() ? "وقتی سوال، درخواست یا تکلیف تازه‌ای برسه، مثل بقیه‌ی برنامه‌ها یه اعلان رو گوشی‌ات می‌آد." : "وقتی تکلیف، جواب یا تعطیلی برسه، مثل بقیه‌ی برنامه‌ها یه اعلان رو گوشی‌ات می‌آد."));
      var a = el("div", "acts");
      a.append(btn("روشن کن", "", function () { pushEnable().then(function () { c.remove(); toast("روشن شد."); }, function (e) { toast(e && e.message ? e.message : "نشد روشن کنم.", 1); }); }), btn("بعداً", "ghost", function () { try { localStorage.setItem("cy-push-no", "1"); } catch (e) {} c.remove(); }));
      c.appendChild(a); p.insertBefore(c, p.firstChild);
    }, function () {});
  }
  function pushBlock(c) {
    var box = el("div", "pushbox"); box.appendChild(el("h3", "", "اعلان روی این گوشی")); var st = el("p", "hint", ""); box.appendChild(st); var row = el("div", "acts"); box.appendChild(row); c.appendChild(box);
    var key = S.me.push, ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    function rerender(sub) {
      row.textContent = "";
      if (!key) { st.textContent = "اعلان روی گوشی تو این نسخه نیست (نسخه‌ی نمونه یا سروری که این قابلیت رو نداره). خبرها با ایمیل می‌رسن."; return; }
      if (!ok) { st.textContent = ios ? "تو آیفون اول باید کلاس‌یار رو به صفحه‌ی اصلی اضافه کنی (دکمه‌ی اشتراک ← افزودن به صفحه‌ی اصلی) و از همون آیکون بازش کنی." : "این مرورگر اعلان نمی‌ده. با کروم یا فایرفاکس امتحان کن."; return; }
      if (Notification.permission === "denied") { st.textContent = "اعلان برای این سایت بسته شده. از تنظیمات مرورگر بازش کن و دوباره بیا اینجا."; return; }
      if (sub) {
        st.textContent = "اعلان روی این گوشی روشنه. بدون اینکه برنامه باز باشه خبر می‌رسه، مگه اینکه اینترنت یا سرویس اعلان گوشی در دسترس نباشه؛ اون‌موقع خبر با ایمیل می‌رسه.";
        row.append(btn("فرستادن اعلان آزمایشی", "", function () { act({ type: "push.test" }, "فرستاده شد. چند ثانیه صبر کن."); }), btn("خاموش کن", "ghost", function () { sub.unsubscribe().then(function () { return api("push_unsubscribe", { endpoint: sub.endpoint }); }).then(function () { rerender(null); toast("اعلان این گوشی خاموش شد."); }, function () { toast("نشد خاموش کنم.", 1); }); }));
      } else {
        st.textContent = "روشن کن تا مثل پیام‌رسان، تکلیف و جواب و تعطیلی رو همون لحظه ببینی. رسیدنش به سرویس اعلان گوشی بستگی داره و صد در صد تضمین نیست.";
        row.appendChild(btn("روشن کردن اعلان", "", function () {
          pushEnable().then(function (sb) { rerender(sb); toast("روشن شد. می‌تونی یه اعلان آزمایشی بفرستی."); })
            .catch(function (e) { toast(e && e.message ? e.message : "نشد روشن کنم.", 1); rerender(null); });
        }));
      }
    }
    rerender(null);
    if (key && ok) navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sb) { if (sb) rerender(sb); }, function () {});
  }
  function profileCard(p) {
    var c = el("section", "card"); c.appendChild(el("h2", "", "اعلان‌ها"));
    c.appendChild(el("p", "hint", S.me.email ? "خبرها رو به «" + S.me.email + "» می‌فرستیم." : "ایمیلت رو بنویس تا خبر تأیید، جواب‌ها، درس جدید و تعطیلی رو برات بفرستیم. (پوشه‌ی اسپم رو هم نگاه کن.)"));
    var f = el("form", "form"); f.noValidate = true; var em = inp("email", 120, "ایمیل"); em.dir = "ltr"; em.value = S.me.email || ""; var ph = inp("tel", 20, "موبایل (برای پیامک در آینده)"); ph.dir = "ltr"; ph.value = S.me.phone || "";
    var rm = null;
    if (T()) {
      var HRS = { 1: "۹", 2: "۹ و ۱۷", 3: "۹ و ۱۳ و ۱۸", 4: "۹ و ۱۲ و ۱۵ و ۱۹" };
      rm = el("select"); [0, 1, 2, 3, 4].forEach(function (n) { var o = el("option", "", n ? "روزی " + fa(n) + " بار" : "یادآوری نمی‌خوام"); o.value = n; rm.appendChild(o); });
      rm.value = S.me.remind == null ? 3 : S.me.remind; rm.setAttribute("aria-label", "تعداد یادآوری در روز");
    }
    var sb = btn("ذخیره", "", null); sb.type = "submit"; f.append(field("ایمیل", em, 1)); if (!T()) f.appendChild(field("موبایل", ph, 1));
    if (rm) { f.appendChild(field("یادآوری پیگیری", rm, 1)); var rh = el("p", "hint", ""); var upd = function () { rh.textContent = +rm.value ? "ایمیل یادآوری ساعت‌های " + HRS[rm.value] + " (به وقتِ تنظیم‌شده‌ی سرور) می‌رسه؛ فقط وقتی کاری منتظرته. نیاز به ایمیل ثبت‌شده داره و مدیرِ هاست باید کرون رو راه انداخته باشه." : "یادآوری خاموشه. کارهای باز رو همیشه تو خونه می‌بینی."; }; rm.onchange = upd; upd(); f.appendChild(rh); }
    f.appendChild(sb);
    f.onsubmit = function (ev) { ev.preventDefault(); var o = { type: "profile.set", name: S.me.name, email: em.value.trim(), phone: T() ? "" : ph.value.trim() }; if (rm) o.remind = +rm.value; act(o, "ذخیره شد."); }; c.appendChild(f); pushBlock(c); p.appendChild(c);
  }
  function homeS(p) {
    pushBanner(p);
    var h = el("section", "card hd"); h.appendChild(el("h2", "", "سلام " + S.me.name)); h.appendChild(el("p", "hint", "الان تو کلاس «" + S.cls.name + "» هستی" + (S.cls.teacher ? " (معلم: " + S.cls.teacher + ")" : "") + "." + ((S.classes || []).length > 1 ? " تو " + fa(S.classes.length) + " تا کلاس هستی. از بالا عوضش کن." : ""))); if ((S.classes || []).length < 2) h.appendChild(btn("افزودن کلاس با کد", "ghost", classDialog)); p.appendChild(h);
    if (S.cls.notice) { var n = el("div", "note info"); n.appendChild(el("b", "", "اطلاعیه‌ی معلم: ")); n.append(S.cls.notice); p.appendChild(n); }
    closedCard(p);
    var todo = (S.assigns || []).filter(function (a) { return !a.mine || a.mine.status === "redo"; }).length;
    tiles(p, [
      { t: "تکلیف‌ها", s: todo ? fa(todo) + " تا باید انجام بدی" : "همه انجام شده", n: todo, ic: "check", go: function () { go("work"); } },
      { t: "درس‌ها و جزوه‌ها", s: S.packs.length ? fa(S.packs.length) + " درس" : "هنوز درسی نیست", ic: "book", go: function () { go("packs"); } },
      { t: "سوال بپرس", s: "نوشته، عکس یا صدا", ic: "q", go: function () { goOpen("qa"); } }
    ]);
    var hb = el("p", "hint helplink"); hb.appendChild(btn("چیزی داری که فقط به معلم بگی؟ کمک خصوصی", "ghost", function () { go("qa"); })); p.appendChild(hb);
    if ((S.requests || []).length) { var rq = el("section", "card wait-card"); rq.appendChild(el("h2", "", "درخواست کلاس منتظر تأییده")); S.requests.forEach(function (r) { rq.appendChild(el("p", "hint", "«" + r.class + "» — معلم: " + (r.teacher || "—"))); }); p.appendChild(rq); }
    var cw = counts().wait;
    if (cw.all) {
      var wc = el("section", "card wait-card"); wc.appendChild(el("h2", "", fa(cw.all) + " مورد منتظر معلمه"));
      var parts = []; if (cw.qs) parts.push(fa(cw.qs) + " سوال"); if (cw.as) parts.push(fa(cw.as) + " جواب"); if (cw.notes) parts.push(fa(cw.notes) + " جزوه");
      wc.appendChild(el("p", "hint", parts.join("، ") + " از تو. تا معلم نبینه، فقط خودت می‌بینی."));
      var wr = el("div", "acts"); if (cw.qa) wr.appendChild(btn("دیدن سوال‌هام", "", function () { go("qa"); })); if (cw.notes) wr.appendChild(btn("دیدن جزوه‌هام", "ghost", function () { go("notes"); })); wc.appendChild(wr); p.appendChild(wc);
    }
    var last = S.packs[0]; if (last) { var c = el("section", "card"); c.appendChild(el("h2", "", "آخرین درس")); c.appendChild(el("h3", "", last.title)); c.appendChild(el("p", "hint", ago(last.ts))); var g = el("div"); g.style.cssText = "display:grid;gap:8px;margin-top:10px"; packItems(last, g); c.appendChild(g); p.appendChild(c); }
  }

  function openClass(cid, v) {
    var cur = (S.classes || []).filter(function (c) { return c.active; })[0];
    if (cur && cur.id === cid) { go(v); return; }
    api("switch_class", { class_id: cid }).then(function () { view = v; return refresh(); }, function (e) { toast(e.message, 1); });
  }
  function todoCard(p) {
    var t = S.todo; if (!t) return;
    var c = el("section", "card" + (t.total ? " wait-card" : ""));
    c.appendChild(el("h2", "", t.total ? fa(t.total) + " کار باز منتظر توئه" : "همه‌ی کارها رسیدگی شده"));
    if (!t.total) c.appendChild(el("p", "good", "فعلاً درخواست، سوال یا جوابی منتظر تو نیست. هر چند ساعت یه بار سر بزن."));
    else if (t.oldest) c.appendChild(el("p", "hint", "قدیمی‌ترین‌شون " + ago(t.oldest) + " ثبت شده."));
    t.classes.forEach(function (k) {
      if (!k.total) return;
      var row = el("div", "todo-row"); row.appendChild(el("b", "", k.name));
      var ch = el("div", "acts");
      [["req", "درخواست عضویت", "students"], ["help", "درخواست کمک", "help"], ["wcheck", "تکلیف منتظر بررسی", "work"], ["late", "تکلیفِ ارسال‌نشده (مهلت گذشته)", "work"], ["noans", "سوال بدون جواب", "qa"], ["qwait", "سوال منتظر تأیید", "qa"], ["await", "جواب منتظر تأیید", "qa"], ["nwait", "جزوه منتظر تأیید", "notes"]].forEach(function (x) {
        if (k[x[0]]) ch.appendChild(btn(fa(k[x[0]]) + " " + x[1], "ghost sm", function () { openClass(k.id, x[2]); }));
      });
      row.appendChild(ch); c.appendChild(row);
    });
    var r = el("div", "acts"); r.appendChild(btn("بازخوانی", "ghost", function () { refresh().then(function () { toast("به‌روز شد."); }); })); c.appendChild(r);
    p.appendChild(c);
  }
  function homeT0(p) {
    var inviteLink = location.origin + location.pathname.replace(/[^/]*$/, "");
    var invMsg = "برای ورود به «" + S.cls.name + "» این لینک رو باز کن:\n" + inviteLink + "\n«من دانش‌آموزم» رو بزن، معلم و درس رو انتخاب کن و درخواست عضویت بده. معلم تأییدت می‌کنه.";
    var cb = el("section", "card"); cb.appendChild(el("h2", "", "دعوت دانش‌آموزها")); cb.appendChild(el("p", "hint", "بچه‌ها خودشون از لیست، معلم و درس رو انتخاب می‌کنن و درخواست می‌دن. تو از بخش «بچه‌ها» تأیید می‌کنی."));
    var a = el("div", "acts"); a.append(btn("فرستادن تو پیام‌رسان", "", function () { shareText(invMsg); }), btn("کپی پیام دعوت", "ghost", function () { copy(invMsg, "پیام دعوت کپی شد"); }));
    if ((S.requests || []).length) a.appendChild(btn(fa(S.requests.length) + " درخواست منتظر توئه", "", function () { go("students"); }));
    cb.appendChild(a);
    var c = counts();
    var pend = c.qa + c.notes;
    var cols = el("div", "cols");

    var cl = el("section", "card"); cl.appendChild(el("h2", "", "امروز تعطیلیم"));
    if (S.cls.closed) {
      cl.appendChild(el("p", "good", "تعطیلی فعاله. بچه‌ها بالای صفحه‌شون درس و تمرین رو می‌بینن."));
      var msg = closeMsg(inviteLink); var box = el("p", "note info", msg); box.style.whiteSpace = "pre-wrap"; cl.appendChild(box);
      var ac = el("div", "acts"); ac.append(btn("فرستادن به گروه", "", function () { shareText(msg); }), btn("کپی پیام گروه", "ghost", function () { copy(msg, "پیام کپی شد"); }), btn("لغو تعطیلی", "ghost", function () { act({ type: "closed.clear" }, "تعطیلی لغو شد."); })); cl.appendChild(ac);
    } else if (!S.packs.length) cl.appendChild(el("p", "hint", "اول از بخش «درس‌ها» یه درس بذار."));
    else {
      cl.appendChild(el("p", "hint", "درس امروز و چندتا تمرین رو برای بچه‌ها می‌ذاری و یه پیام آماده برای گروه ساخته می‌شه."));
      var f = el("form", "form"); f.noValidate = true; var ps = el("select"); S.packs.forEach(function (k) { var o = el("option", "", k.title); o.value = k.id; ps.appendChild(o); });
      var ex = el("textarea"); ex.placeholder = "هر تمرین تو یه خط"; ex.style.minHeight = "70px"; var nn = inp("text", 140, "مثلاً: امروز تعطیله و کلاس نداریم"); var sb = btn("اعلام تعطیلی", "", null); sb.type = "submit";
      f.append(field("درسی که بچه‌ها بخونن", ps), field("تمرین‌ها", ex, 1), field("یه جمله برای بچه‌ها", nn, 1), sb);
      f.onsubmit = function (ev) { ev.preventDefault(); act({ type: "closed.set", pack_id: +ps.value, ex: ex.value.split("\n"), note: nn.value }, "تعطیلی اعلام شد."); };
      cl.appendChild(f);
    }
    cols.appendChild(cl);

    var nt = el("section", "card"); nt.appendChild(el("h2", "", "اطلاعیه برای بچه‌های کلاس")); nt.appendChild(el("p", "hint", "یه بار بنویس تا بالای صفحه‌ی بچه‌ها دیده بشه."));
    var nf = el("form", "form"); nf.noValidate = true; var ta = el("textarea"); ta.maxLength = 300; ta.value = S.cls.notice; ta.style.minHeight = "80px"; ta.setAttribute("aria-label", "اطلاعیه");
    var nr = el("div", "acts"), ns = btn("انتشار", "", null); ns.type = "submit"; nr.append(ns, btn("پاک کردن", "ghost", function () { act({ type: "notice.set", text: "" }, "اطلاعیه پاک شد."); })); nf.append(ta, nr);
    nf.onsubmit = function (ev) { ev.preventDefault(); act({ type: "notice.set", text: ta.value }, "اطلاعیه منتشر شد."); }; nt.appendChild(nf); cols.appendChild(nt);
    p.appendChild(cols); p.appendChild(cb);

    var rn = el("section", "card"); rn.appendChild(el("h2", "", "اسم کلاس")); var rf = el("form", "acts"); rf.noValidate = true; var ri = inp("text", 60); ri.value = S.cls.name; ri.style.flex = "1"; ri.setAttribute("aria-label", "اسم کلاس"); var rb = btn("ذخیره", "", null); rb.type = "submit"; rf.append(ri, rb);
    rf.onsubmit = function (ev) { ev.preventDefault(); if (ri.value.trim().length < 3) return toast("اسم کلاس خیلی کوتاهه.", 1); act({ type: "class.rename", name: ri.value }, "اسم کلاس عوض شد."); }; rn.appendChild(rf); p.appendChild(rn);
  }
  function closeMsg(link) {
    var z = S.cls.closed, k = S.packs.filter(function (x) { return x.id === z.pack_id; })[0];
    return "امروز کلاس تعطیله (" + S.cls.name + ")" + (z.note ? "\n" + z.note : "") + (k ? "\n\nدرس امروز: " + k.title : "") + (z.ex && z.ex.length ? "\n\nتمرین‌ها:\n" + z.ex.map(function (t) { return "- " + t; }).join("\n") : "") + "\n\nدرس و تمرین و جای سوال اینجاست:\n" + link;
  }

  /* درس‌ها */
  VIEWS.packs = function (p) {
    head(p, "درس‌ها", T() ? "جزوه و صوت سبک رو با لینک بذار. ویدیو همون‌جا که هست می‌مونه و فقط لینکش رو می‌ذاری." : "جزوه و صوت درس‌ها. ویدیوها تو کلاس آنلاین هست.");
    if (T()) {
      var d = el("details", "nw"); d.appendChild(el("summary", "", "درس جدید"));
      var f = el("form", "form"); f.noValidate = true; var ti = inp("text", 80), pu = inp("url", 400, "https://..."), pm = inp("text", 6, "مثلاً ۱.۵"), au = inp("url", 400, "https://..."), am = inp("text", 6, "مثلاً ۸"), vu = inp("url", 400, "https://...");
      [pu, au, vu].forEach(function (i) { i.dir = "ltr"; }); [pm, am].forEach(function (i) { i.inputMode = "decimal"; });
      var sb = btn("انتشار درس", "", null); sb.type = "submit"; var busy = 0, got = { pdf: null, audio: null };
      function picker(kind, accept, linkI, mbI) {
        var w = el("div", "upl"), b = btn("انتخاب فایل", "ghost", null), fi = el("input"), st = el("small", "hint", ""); b.type = "button"; fi.type = "file"; fi.accept = accept; fi.hidden = true;
        b.onclick = function () { fi.click(); };
        linkI.addEventListener("input", function () { if (linkI.value) { got[kind] = null; st.textContent = ""; } });
        fi.onchange = function () {
          var x = fi.files && fi.files[0]; if (!x) return; if (x.size > 25 * 1048576) { toast("فایل بزرگ‌تر از ۲۵ مگابایته.", 1); fi.value = ""; return; }
          b.disabled = true; busy++; sb.disabled = true; st.textContent = "در حال آپلود «" + x.name + "»...";
          upload(x).then(function (j) { got[kind] = j.url; mbI.value = String(j.mb); linkI.value = ""; st.textContent = "✓ آپلود شد: " + x.name; }, function (e) { got[kind] = null; st.textContent = ""; toast(e.message, 1); })
            .then(function () { b.disabled = false; fi.value = ""; if (--busy === 0) sb.disabled = false; });
        };
        w.append(b, fi, st); return w;
      }
      var r1 = el("div", "row2"); r1.append(field("یا لینک جزوه", pu, 1), field("حجم جزوه (مگابایت)", pm, 1)); var r2 = el("div", "row2"); r2.append(field("یا لینک صوت", au, 1), field("حجم صوت (مگابایت)", am, 1));
      var h1 = el("div", "fl"); h1.appendChild(el("span", "", "جزوه (PDF)")); h1.appendChild(picker("pdf", ".pdf,application/pdf", pu, pm));
      var h2 = el("div", "fl"); h2.appendChild(el("span", "", "صوت")); h2.appendChild(picker("audio", "audio/*,.mp3,.m4a,.ogg,.wav", au, am));
      f.append(field("اسم درس", ti), h1, r1, h2, r2, field("لینک ویدیو (جایی که کلاس آنلاینه)", vu, 1), el("p", "hint", "فایل رو از گوشی یا کامپیوترت انتخاب کن (تا ۲۵ مگابایت) یا لینکش رو بنویس. ویدیو فقط با لینک. حداقل یه مورد لازمه."), sb);
      f.onsubmit = function (ev) { ev.preventDefault(); if (busy) return; if (ti.value.trim().length < 3) return toast("اسم درس رو بنویس.", 1); sb.disabled = true; act({ type: "pack.create", title: ti.value, pdf_url: got.pdf || pu.value, pdf_mb: en(pm.value), audio_url: got.audio || au.value, audio_mb: en(am.value), video_url: vu.value }, "درس منتشر شد.").catch(function () { sb.disabled = false; }); };
      d.appendChild(f); p.appendChild(d);
    }
    if (!S.packs.length) p.appendChild(el("div", "empty", T() ? "هنوز درسی نذاشتی. از «درس جدید» شروع کن." : "هنوز درسی گذاشته نشده."));
    var cols = el("div", "cols");
    S.packs.forEach(function (k) {
      var c = el("article", "item"); c.appendChild(el("h3", "", k.title)); c.appendChild(el("div", "meta", ago(k.ts))); packItems(k, c);
      if (T()) c.appendChild(btn("حذف درس", "danger", function () { ask("«" + k.title + "» حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "pack.delete", id: k.id }, "حذف شد."); }); }));
      cols.appendChild(c);
    });
    p.appendChild(cols);
  };

  /* جزوه‌ها */
  VIEWS.notes = function (p) {
    head(p, "جزوه‌ها", "جزوه‌های معلم و پیشنهاد بچه‌ها. اول معلم می‌بینه.");
    var d = el("details", "nw"); d.appendChild(el("summary", "", T() ? "گذاشتن جزوه" : "پیشنهاد جزوه"));
    var f = el("form", "form"); f.noValidate = true; var ti = inp("text", 80), tx = el("textarea"); tx.maxLength = 300; tx.style.minHeight = "60px"; var lk = inp("url", 400, "https://..."); lk.dir = "ltr"; var sb = btn(T() ? "گذاشتن جزوه" : "فرستادن برای معلم", "", null); sb.type = "submit";
    f.append(field("اسم جزوه", ti), field("چند کلمه درباره‌ش", tx, 1), field("لینک جزوه (جایی که فایل هست)", lk, 1), sb);
    f.onsubmit = function (ev) { ev.preventDefault(); if (ti.value.trim().length < 3) return toast("اسم جزوه رو بنویس.", 1); sb.disabled = true; act({ type: "note.create", title: ti.value, text: tx.value, url: lk.value }, T() ? "گذاشته شد." : "فرستاده شد. بعد از تأیید معلم برای همه می‌ذاره.").catch(function () { sb.disabled = false; }); };
    d.appendChild(f); p.appendChild(d);
    if (!S.notes.length) p.appendChild(el("div", "empty", "هنوز جزوه‌ای نیست."));
    var cols = el("div", "cols");
    S.notes.forEach(function (n) {
      var a = el("article", "item"); a.appendChild(el("h3", "", n.title)); var m = el("div", "meta"); m.appendChild(el("span", "tag" + (n.by_teacher ? " t" : ""), n.by_teacher ? "از طرف معلم" : "پیشنهاد بچه‌ها")); if (!n.approved) m.appendChild(el("span", "tag new", "منتظر تأیید معلم")); m.appendChild(el("span", "", ago(n.ts))); a.appendChild(m);
      if (n.text) a.appendChild(el("p", "", n.text)); var ac = el("div", "acts");
      if (n.url && (n.approved || T() || n.mine)) ac.appendChild(linkBtn("باز کردن جزوه", n.url));
      if (T() && !n.approved) ac.appendChild(btn("تأیید", "", function () { act({ type: "note.approve", id: n.id }, "تأیید شد."); }));
      if (T() || n.mine) ac.appendChild(btn(T() && !n.approved ? "رد" : "حذف", "danger", function () { ask("این جزوه حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "note.delete", id: n.id }, "حذف شد."); }); }));
      if (ac.children.length) a.appendChild(ac); cols.appendChild(a);
    });
    p.appendChild(cols);
  };

  /* سوال و جواب */
  VIEWS.qa = function (p) {
    head(p, T() ? "سوال‌ها" : "سوال و جواب", T() ? "سوال‌ها و جواب‌های بچه‌ها اول به تو می‌رسه. تأیید کن تا برای همه دیده بشه." : "سوالت رو بنویس، عکس بذار یا صدا بفرست. معلم جواب می‌ده.");
    var af = el("div", "askfor"); var al = el("span"); al.appendChild(el("small", "hint", T() ? "سوال‌های این کلاس:" : "سوالت برای این کلاسه:")); al.appendChild(el("b", "", "«" + S.cls.name + "»" + (!T() && S.cls.teacher ? " — معلم: " + S.cls.teacher : ""))); af.appendChild(al);
    if ((S.classes || []).length > 1) af.appendChild(btn("عوض کردن کلاس", "ghost", classDialog)); p.appendChild(af);
    var d = el("details", "nw"); d.appendChild(el("summary", "", "سوال جدید"));
    var f = el("form", "form"); f.noValidate = true; var ti = inp("text", 120), tg = inp("text", 30, "مثلاً ریاضی"), tx = el("textarea"); tx.maxLength = 600; tx.style.minHeight = "70px";
    var sim = el("div"); sim.style.cssText = "display:grid;gap:6px";
    ti.oninput = function () { sim.textContent = ""; var t = ti.value.trim(); if (t.length < 4) return; var words = t.split(/\s+/).filter(function (w) { return w.length > 2; }); var hit = S.qs.filter(function (x) { return x.approved && words.some(function (w) { return x.title.indexOf(w) >= 0; }); }).slice(0, 3); if (hit.length) { sim.appendChild(el("p", "hint", "شاید قبلاً یکی پرسیده:")); hit.forEach(function (h) { sim.appendChild(el("div", "note info", h.title)); }); } };
    var at = attach(), sb = btn("ثبت سوال", "", null); sb.type = "submit"; var r = el("div", "row2"); r.append(field("درس یا موضوع", tg, 1), field("عنوان سوال", ti));
    f.append(r, sim, field("توضیح", tx, 1), at.node, sb);
    f.onsubmit = function (ev) { ev.preventDefault(); if (ti.value.trim().length < 4) return toast("سوالت خیلی کوتاهه.", 1); sb.disabled = true; act({ type: "question.create", title: ti.value, tag: tg.value, text: tx.value, img: at.st.img, aud: at.st.aud }, T() ? "ثبت شد." : "برای «" + S.cls.name + "» فرستاده شد. بعد از تأیید معلم دیده می‌شه.").catch(function () { sb.disabled = false; }); };
    d.appendChild(f); p.appendChild(d);
    if (!S.qs.length) p.appendChild(el("div", "empty", "هنوز سوالی نیست."));
    S.qs.forEach(function (x) { p.appendChild(qCard(x)); });
  };
  function qCard(x) {
    var c = el("article", "item"); c.appendChild(el("h3", "", x.title)); var m = el("div", "meta");
    if (x.pin) m.appendChild(el("span", "tag ok", "پرسش پرتکرار")); if (x.tag) m.appendChild(el("span", "tag", x.tag)); m.appendChild(el("span", "", ago(x.ts)));
    var ap = x.answers.filter(function (a) { return a.approved; }).length; m.appendChild(el("span", ap ? "good" : "", ap ? fa(ap) + " جواب" : "بی‌جواب")); if (!x.approved) m.appendChild(el("span", "tag new", "منتظر تأیید معلم")); c.appendChild(m);
    if (x.text) c.appendChild(el("p", "", x.text)); mediaView(x, c);
    x.answers.forEach(function (a) {
      var w = el("div", "ans" + (a.best ? " best" : "")); if (a.best) w.appendChild(el("div", "good", "جواب برتر")); if (a.teacher) w.appendChild(el("div", "good", "پاسخ معلم")); if (!a.approved) w.appendChild(el("span", "tag new", "منتظر تأیید معلم"));
      if (a.text) w.appendChild(el("p", "", a.text)); mediaView(a, w); var ac = el("div", "acts");
      if (T() && !a.approved) ac.appendChild(btn("تأیید جواب", "", function () { act({ type: "answer.approve", id: a.id }, "تأیید شد."); }));
      if (a.approved && !a.best && (x.mine || T())) ac.appendChild(btn("این جواب برتره", "ghost", function () { act({ type: "answer.best", id: a.id }); }));
      if (T()) ac.appendChild(btn("حذف جواب", "danger", function () { ask("این جواب حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "answer.delete", id: a.id }); }); }));
      if (ac.children.length) w.appendChild(ac); c.appendChild(w);
    });
    if (x.approved || T() || x.mine) {
      var f = el("form", "form"); f.noValidate = true; var ta = el("textarea"); ta.placeholder = T() ? "جواب معلم" : "جواب بده"; ta.style.minHeight = "56px"; ta.maxLength = 600; ta.setAttribute("aria-label", "جواب");
      var at = attach(), sb = btn("ارسال جواب", "ghost", null); sb.type = "submit"; f.append(ta, at.node, sb);
      f.onsubmit = function (ev) { ev.preventDefault(); if (ta.value.trim().length < 2 && !at.st.img && !at.st.aud) return; sb.disabled = true; act({ type: "answer.create", question_id: x.id, text: ta.value, img: at.st.img, aud: at.st.aud }, T() ? "جواب ثبت شد." : "فرستاده شد. بعد از تأیید معلم دیده می‌شه.").catch(function () { sb.disabled = false; }); };
      c.appendChild(f);
    }
    if (T()) { var ac2 = el("div", "acts"); if (!x.approved) ac2.appendChild(btn("تأیید سوال", "", function () { act({ type: "question.approve", id: x.id }, "تأیید شد."); })); else ac2.appendChild(btn(x.pin ? "برداشتن سنجاق" : "سنجاق (پرسش پرتکرار)", "ghost", function () { act({ type: "question.pin", id: x.id }); }));
      ac2.appendChild(btn(x.approved ? "حذف سوال" : "رد", "danger", function () { ask("این سوال حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "question.delete", id: x.id }, "حذف شد."); }); })); c.appendChild(ac2); }
    else if (x.mine) c.appendChild(btn("حذف سوال من", "danger", function () { ask("سوالت حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "question.delete", id: x.id }, "حذف شد."); }); }));
    return c;
  }

  /* کمک */
  var NEEDS = { book: "کتاب یا جزوه", data: "اینترنت یا دیتا", fee: "هزینه‌ی کلاس", other: "چیز دیگه" };
  var TPL = ["قبول شد. بهم پیام بده تا هماهنگ کنیم.", "فعلاً امکانش نیست. اگه چیز دیگه‌ای لازم داشتی بگو.", "بذار ببینم چی می‌شه کرد. بهت خبر می‌دم."];

  /* تکلیف و بررسی */
  var WST = { pending: ["منتظر بررسی", "new"], ok: ["درسته ✓", "ok"], redo: ["باید اصلاح بشه", "new"] };
  function dueText(a) { if (!a.due) return ""; var d = Math.ceil((a.due * 1000 - Date.now()) / 86400000); return d < 0 ? "مهلت گذشته" : d === 0 ? "مهلت: امروز" : "مهلت: " + fa(d) + " روز دیگه"; }
  VIEWS.work = function (p) {
    var list = S.assigns || [];
    if (T()) {
      head(p, "تکلیف و بررسی", "تکلیف بذار، ببین کی انجامش داده و درست یا غلط بودنش رو علامت بزن. هر وقت خواستی سر بزن.");
      var c = el("section", "card"); c.appendChild(el("h2", "", "تکلیف جدید"));
      var f = el("form", "form"); f.noValidate = true; var ti = inp("text", 100, "مثلاً: تمرین‌های ۱ تا ۵ صفحه‌ی ۳۴"); var ta = el("textarea"); ta.maxLength = 800; ta.style.minHeight = "60px"; ta.placeholder = "توضیح (اختیاری)";
      var dy = el("select"); [[0, "بدون مهلت"], [1, "۱ روز"], [2, "۲ روز"], [3, "۳ روز"], [7, "۷ روز"], [14, "۱۴ روز"]].forEach(function (x) { var o = el("option", "", x[1]); o.value = x[0]; dy.appendChild(o); });
      var sb = btn("گذاشتن تکلیف", "", null); sb.type = "submit"; f.append(field("عنوان", ti), field("توضیح", ta, 1), field("مهلت", dy, 1), sb);
      f.onsubmit = function (ev) { ev.preventDefault(); if (ti.value.trim().length < 3) return toast("عنوان خیلی کوتاهه.", 1); act({ type: "assignment.create", title: ti.value, text: ta.value, days: +dy.value }, "تکلیف گذاشته شد و به بچه‌ها خبر رسید."); };
      c.appendChild(f); p.appendChild(c);
      if (!list.length) { p.appendChild(el("div", "empty", "هنوز تکلیفی نذاشتی.")); return; }
      list.forEach(function (a) {
        var k = el("article", "item"); k.appendChild(el("h3", "", a.title)); if (a.text) k.appendChild(el("p", "", a.text));
        var pend = a.subs.filter(function (x) { return x.status === "pending"; }).length, tot = a.subs.length + a.missing.length;
        var m = el("div", "meta"); m.append(el("span", "", ago(a.ts)), el("span", "tag", fa(a.subs.length) + " از " + fa(tot) + " فرستادن")); if (pend) m.appendChild(el("span", "tag new", fa(pend) + " منتظر بررسی")); var dt = dueText(a); if (dt) m.appendChild(el("span", dt === "مهلت گذشته" ? "tag new" : "tag", dt)); k.appendChild(m);
        if (a.missing.length) k.appendChild(el("p", "hint", "هنوز نفرستادن: " + a.missing.join("، ")));
        a.subs.slice().sort(function (x, y) { return (x.status === "pending" ? 0 : 1) - (y.status === "pending" ? 0 : 1) || y.ts - x.ts; }).forEach(function (x) {
          var r = el("div", "sub"); var mm = el("div", "meta"); mm.append(el("b", "", x.name), el("span", "", ago(x.ts)), el("span", "tag " + WST[x.status][1], WST[x.status][0])); r.appendChild(mm);
          if (x.text) r.appendChild(el("p", "", x.text)); mediaView(x, r);
          if (x.feedback) r.appendChild(el("p", "good", "نظر شما: " + x.feedback));
          var fb = inp("text", 400, "نظر برای دانش‌آموز (برای «اصلاح» لازمه)"); fb.setAttribute("aria-label", "نظر"); fb.value = x.feedback || "";
          var ac = el("div", "acts"); ac.append(btn("درسته ✓", x.status === "ok" ? "ghost" : "", function () { act({ type: "work.check", id: x.id, status: "ok", feedback: fb.value }, "تأیید شد و به دانش‌آموز خبر رسید."); }), btn("باید اصلاح بشه", "ghost", function () { if (!fb.value.trim()) return toast("بنویس چی باید درست بشه.", 1); act({ type: "work.check", id: x.id, status: "redo", feedback: fb.value }, "برای اصلاح برگشت."); }));
          r.append(fb, ac); k.appendChild(r);
        });
        k.appendChild(btn("حذف تکلیف", "ghost", function () { if (confirm("تکلیف و کارهای فرستاده‌شده پاک بشه؟")) act({ type: "assignment.delete", id: a.id }, "حذف شد."); })); p.appendChild(k);
      }); return;
    }
    head(p, "تکلیف", "تکلیف‌ها رو اینجا انجام بده. بنویس یا عکس بذار؛ معلم نگاه می‌کنه.");
    if (!list.length) { p.appendChild(el("div", "empty", "فعلاً تکلیفی نیست.")); return; }
    list.forEach(function (a) {
      var k = el("article", "item"); k.appendChild(el("h3", "", a.title)); if (a.text) k.appendChild(el("p", "", a.text));
      var mi = a.mine, m = el("div", "meta"); m.appendChild(el("span", "", ago(a.ts))); var dt = dueText(a); if (dt) m.appendChild(el("span", dt === "مهلت گذشته" && !mi ? "tag new" : "tag", dt));
      m.appendChild(el("span", "tag " + (mi ? WST[mi.status][1] : "new"), mi ? WST[mi.status][0] : "هنوز نفرستادی")); k.appendChild(m);
      if (mi) { if (mi.text) k.appendChild(el("p", "hint", "کار تو: " + mi.text)); mediaView(mi, k); if (mi.feedback) k.appendChild(el("p", mi.status === "ok" ? "good" : "note info", "نظر معلم: " + mi.feedback)); }
      if (!mi || mi.status !== "ok") {
        var f = el("form", "form"); f.noValidate = true; var ta = el("textarea"); ta.maxLength = 1500; ta.style.minHeight = "70px"; ta.placeholder = mi ? "کارِ اصلاح‌شده رو بنویس" : "جوابت رو بنویس"; ta.setAttribute("aria-label", "کار");
        var at = attach(), sb = btn(mi ? "فرستادن دوباره" : "فرستادن برای معلم", "", null); sb.type = "submit"; f.append(ta, at.node, sb);
        f.onsubmit = function (ev) { ev.preventDefault(); if (!ta.value.trim() && !at.st.img && !at.st.aud) return toast("یه چیزی بنویس یا عکس/صدا بذار.", 1); sb.disabled = true; act({ type: "work.submit", assignment_id: a.id, text: ta.value, img: at.st.img, aud: at.st.aud }, "فرستاده شد. معلم نگاه می‌کنه.").catch(function () { sb.disabled = false; }); };
        k.appendChild(f);
      }
      p.appendChild(k);
    });
  };
  VIEWS.help = function (p) {
    if (T()) {
      head(p, "درخواست‌های کمک", "فقط تو می‌بینی. با یه دکمه جواب بده؛ بچه‌ها جواب رو تو پنل خودشون می‌بینن.");
      if (!S.helps.length) p.appendChild(el("div", "empty", "هنوز درخواستی نیست."));
      S.helps.forEach(function (h) {
        var c = el("article", "item"); var m = el("div", "meta"); m.append(el("span", "tag t", NEEDS[h.need] || "چیز دیگه"), el("span", "", ago(h.ts)), el("span", "tag " + (h.done ? "ok" : "new"), h.done ? "رسیدگی شد" : "باز")); c.appendChild(m); c.appendChild(el("p", "", h.note));
        if (h.contact) c.appendChild(el("p", "hint", "راه تماس: " + h.contact)); if (h.reply) c.appendChild(el("p", "good", "پاسخ شما: " + h.reply));
        var ac = el("div", "acts"); if (!h.done) TPL.forEach(function (t, i) { ac.appendChild(btn("پاسخ آماده " + fa(i + 1), "ghost", function () { act({ type: "help.reply", id: h.id, reply: t }, "پاسخ فرستاده شد."); })); });
        ac.appendChild(btn(h.done ? "باز کن" : "رسیدگی شد", "ghost", function () { act({ type: "help.toggle", id: h.id }); })); c.appendChild(ac);
        if (!h.done) { var f = el("form", "acts"); f.noValidate = true; var ri = inp("text", 400, "پاسخ دلخواه"); ri.style.flex = "1"; ri.setAttribute("aria-label", "پاسخ"); var rb = btn("ارسال", "", null); rb.type = "submit"; f.append(ri, rb); f.onsubmit = function (ev) { ev.preventDefault(); if (ri.value.trim()) act({ type: "help.reply", id: h.id, reply: ri.value }, "پاسخ فرستاده شد."); }; c.appendChild(f); }
        p.appendChild(c);
      }); return;
    }
    head(p, "کمک خصوصی", "فقط معلم می‌بینه. اسم و شماره لازم نیست. معلم تصمیم می‌گیره؛ سایت پول نگه نمی‌داره.");
    var c = el("section", "card"), f = el("form", "form"); f.noValidate = true; var n = el("select"); Object.keys(NEEDS).forEach(function (k) { var o = el("option", "", NEEDS[k]); o.value = k; n.appendChild(o); });
    var note = el("textarea"); note.maxLength = 400; note.placeholder = "چی لازم داری؟ مثلاً «کتاب درسی یا جزوه» یا «دیتا برای کلاس آنلاین»"; var ct = inp("text", 60); var sb = btn("ارسال به معلم", "", null); sb.type = "submit";
    f.append(field("نوع کمک", n), field("توضیح کوتاه", note), field("اگه می‌خوای جوابتو بگیری، راه تماس", ct, 1), sb);
    f.onsubmit = function (ev) { ev.preventDefault(); if (note.value.trim().length < 3) return toast("یکم توضیح بنویس.", 1); sb.disabled = true; act({ type: "help.create", need: n.value, note: note.value, contact: ct.value }, "فرستاده شد. معلم خودش تصمیم می‌گیره.").catch(function () { sb.disabled = false; }); };
    c.appendChild(f); p.appendChild(c);
    if (S.helps.length) { p.appendChild(el("h2", "", "درخواست‌های من")); S.helps.forEach(function (h) { var it = el("article", "item"), m = el("div", "meta"); m.append(el("span", "tag", NEEDS[h.need] || "چیز دیگه"), el("span", "", ago(h.ts))); it.append(m, el("p", "", h.note)); it.appendChild(h.reply ? el("p", "good", "پاسخ معلم: " + h.reply) : el("p", "hint", "هنوز جوابی نیومده.")); p.appendChild(it); }); }
  };

  /* بچه‌ها (معلم) */
  VIEWS.students = function (p) {
    head(p, "بچه‌ها", "درخواست‌های عضویت، افزودن دانش‌آموز و لیست بچه‌های کلاس «" + S.cls.name + "».");
    var rq = S.requests || [];
    if (rq.length) {
      var sec = el("section", "card wait-card"); sec.appendChild(el("h2", "", fa(rq.length) + " درخواست عضویت"));
      rq.forEach(function (r) {
        var row = el("div", "item"); var l = el("div"); l.appendChild(el("b", "", r.name)); l.appendChild(el("div", "hint", "نام کاربری: " + r.login + " · برای «" + r.class + "»" + (r.phone ? " · " + r.phone : "") + " · " + ago(r.ts))); row.appendChild(l);
        var ac = el("div", "acts"); ac.append(btn("تأیید", "", function () { act({ type: "request.approve", id: r.id }, "تأیید شد؛ حالا می‌تونه وارد بشه."); }), btn("رد", "danger", function () { ask("درخواست «" + r.name + "» رد بشه؟", "رد کن").then(function (y) { if (y) act({ type: "request.reject", id: r.id }, "رد شد."); }); })); row.appendChild(ac); sec.appendChild(row);
      }); p.appendChild(sec);
    }
    var d = el("details", "nw"); d.appendChild(el("summary", "", "افزودن دانش‌آموز به این کلاس"));
    var f = el("form", "form"); f.noValidate = true; var nm = inp("text", 40), un = inp("text", 20), pw = inp("text", 100), ph = inp("tel", 20); un.dir = "ltr"; pw.dir = "ltr"; ph.dir = "ltr";
    var sb = btn("افزودن", "", null); sb.type = "submit"; f.append(field("اسم و فامیل", nm), field("نام کاربری", un), field("رمز اولیه (به خودش بده)", pw), field("موبایل", ph, 1), sb);
    f.onsubmit = function (ev) { ev.preventDefault(); act({ type: "student.add", name: nm.value, nick: un.value, pass: pw.value, phone: ph.value }, "اضافه شد."); }; d.appendChild(f); p.appendChild(d);
    if (!S.students.length) p.appendChild(el("div", "empty", "هنوز کسی عضو این کلاس نیست."));
    S.students.forEach(function (s) {
      var c = el("article", "item"); var r = el("div", "acts"); r.style.justifyContent = "space-between"; var dd = el("div"); dd.appendChild(el("b", "", s.nick)); dd.appendChild(el("div", "hint", "نام کاربری: " + s.login + (s.phone ? " · " + s.phone : "") + " · عضو شده: " + ago(s.created))); r.appendChild(dd);
      var a = el("div", "acts"); a.append(btn("رمز جدید", "ghost", function () { newPw(s); }), btn("حذف از کلاس", "danger", function () { ask("«" + s.nick + "» از این کلاس حذف بشه؟ (حسابش می‌مونه)", "حذف کن").then(function (y) { if (y) act({ type: "student.remove", id: s.id }, "حذف شد."); }); })); r.appendChild(a); c.appendChild(r); p.appendChild(c);
    });
  };

  function newPw(s) {
    var d = $("#dlg"), b = $("#dlgBody"); b.textContent = ""; b.appendChild(el("h3", "", "رمز جدید برای " + s.nick)); var i = el("input"); i.type = "text"; i.placeholder = "رمز جدید (حداقل ۶ حرف)"; i.setAttribute("aria-label", "رمز جدید"); i.dir = "ltr"; b.append(i, el("p", "hint", "رمز رو به خود بچه بگو. با این کار از همه‌ی دستگاه‌هاش خارج می‌شه.")); $("#dlgOk").textContent = "عوض کن";
    d.onclose = function () { if (d.returnValue === "ok") act({ type: "student.reset", id: s.id, pass: i.value }, "رمز عوض شد.").catch(function () {}); }; d.showModal();
  }

  /* منوی ساده: «درس و جزوه» و «سوال و کمک» هر کدوم دو بخش رو یک‌جا نشون می‌دن */
  (function () {
    var P = VIEWS.packs, N = VIEWS.notes, Q = VIEWS.qa, H = VIEWS.help;
    function both(a, b) { return function (p) { a(p); var d = el("div", "secdiv"); p.appendChild(d); SUBH = true; try { b(p); } finally { SUBH = false; } }; }
    VIEWS.packs = both(P, N); VIEWS.qa = both(Q, H);
  })();

  /* ---------- پنل مدیر ---------- */
  function inl(label, ph, type, fn) {
    var d = el("details", "nw"); d.appendChild(el("summary", "", label)); var f = el("form", "acts"); f.noValidate = true; var i = inp(type || "text", 100, ph); i.style.flex = "1"; i.dir = "ltr";
    var b = btn("ثبت", "", null); b.type = "submit"; f.append(i, b); f.onsubmit = function (ev) { ev.preventDefault(); if (i.value.trim()) fn(i.value.trim()); }; d.appendChild(f); return d;
  }
  VIEWS.ahome = function (p) {
    var h = el("section", "card hd"); h.appendChild(el("h2", "", "سلام " + S.me.name)); h.appendChild(el("p", "hint", fa(S.teachers.length) + " معلم · " + fa(S.students.length) + " دانش‌آموز")); p.appendChild(h);
    var wr = S.reqs || [];
    if (wr.length) {
      var ws = el("section", "card wait-card"); ws.id = "reqBox"; ws.appendChild(el("h2", "", fa(wr.length) + " دانش‌آموز منتظر تأییده")); ws.appendChild(el("p", "hint", "خود معلم هم می‌تونه تأیید کنه؛ تو هم می‌تونی همین‌جا تأیید یا رد کنی."));
      wr.forEach(function (r) {
        var row = el("div", "item"); var l = el("div"); l.appendChild(el("b", "", r.name)); l.appendChild(el("div", "hint", "نام کاربری: " + r.login + " · «" + r.class + "»" + (r.teacher ? " · معلم " + r.teacher : "") + (r.phone ? " · " + r.phone : "") + " · " + ago(r.ts))); row.appendChild(l);
        var ac = el("div", "acts"); ac.append(btn("تأیید", "", function () { act({ type: "request.approve", id: r.id }, "تأیید شد؛ حالا می‌تونه وارد بشه."); }), btn("رد", "danger", function () { ask("درخواست «" + r.name + "» رد بشه؟", "رد کن").then(function (y) { if (y) act({ type: "request.reject", id: r.id }, "رد شد."); }); })); row.appendChild(ac); ws.appendChild(row);
      }); p.appendChild(ws);
    }
    tiles(p, [
      { t: "معلم جدید", s: "نام کاربری و رمز می‌سازی", ic: "users", k: "pri", go: function () { goOpen("teachers"); } },
      { t: "دانش‌آموز جدید", s: "یا بچه‌ها خودشون ثبت‌نام کنن", ic: "users", k: "pri", go: function () { goOpen("astudents"); } },
      { t: "ثبت‌نام‌ها", s: "فرم صفحهٔ اول", ic: "book", n: (S.resvs || []).filter(function (r) { return r.status === "new"; }).length, go: function () { go("courses"); } },
      { t: "اعلان برای همه", s: "تعطیلی و خبر مهم", ic: "q", go: function () { var e = document.getElementById("noticeBox"); if (e) { e.scrollIntoView({ block: "start" }); var t = e.querySelector("textarea"); if (t) t.focus(); } } },
      { t: "چی گذاشته شده؟", s: "فعالیت همه‌ی کلاس‌ها", ic: "file", go: function () { var e = document.getElementById("feedBox"); if (e) e.scrollIntoView({ block: "start" }); } }
    ]);
    var tr = el("section", "card"); tr.appendChild(el("h2", "", "وارد کلاس معلم بشو")); tr.appendChild(el("p", "hint", "برای گذاشتن درس، تکلیف یا جواب دادن به‌جای معلم. هر وقت خواستی با دکمه‌ی «برگشت به مدیر» برمی‌گردی."));
    if (!S.teachers.length) tr.appendChild(el("p", "empty", "هنوز معلمی نیست. از «معلم جدید» بساز."));
    S.teachers.forEach(function (t) {
      var row = el("div", "todo-row"); row.appendChild(el("b", "", t.name || t.login)); row.appendChild(el("small", "", (t.classes || []).map(function (c) { return c.name; }).join("، ") || "بدون کلاس"));
      var ac = el("div", "acts"); ac.appendChild(btn("ورود به کلاسش", "ghost sm", function () { view = "home"; act({ type: "admin.as", id: t.id }); })); row.appendChild(ac); tr.appendChild(row);
    });
    p.appendChild(tr);
    var c = el("section", "card"); c.id = "noticeBox"; c.style.cssText = "display:grid;gap:8px"; c.appendChild(el("h2", "", "اعلان برای همه"));
    c.appendChild(el("p", "hint", "تو صفحه‌ی اول (حتی بدون ورود) و تو برنامه‌ی همه‌ی معلم‌ها و دانش‌آموزها نشون داده می‌شه و برای همه اعلان هم می‌ره."));
    if (S.notice) { var cur = el("div", "notice" + (S.notice.kind === "close" ? " close" : "")); cur.appendChild(el("b", "", "الان نمایش داده می‌شه:")); cur.appendChild(el("span", "", S.notice.text)); cur.appendChild(el("small", "", " · " + ago(S.notice.ts))); c.appendChild(cur); }
    var ta = el("textarea"); ta.maxLength = 300; ta.style.minHeight = "70px"; ta.placeholder = "مثلاً: فردا به‌خاطر شرایط جوی کلاس تعطیله."; ta.setAttribute("aria-label", "متن اعلان");
    var q = el("div", "acts"); q.appendChild(btn("متن آماده: تعطیلی", "ghost", function () { ta.value = "امروز کلاس تعطیله. درس‌ها و تمرین‌ها تو کلاس‌یار هست."; ta.focus(); }));
    var go1 = btn("ثبت اعلان", "", function () { send("info"); }), go2 = btn("ثبت به‌عنوان تعطیلی", "danger", function () { send("close"); });
    function send(kind) { var t = ta.value.trim(); if (t.length < 4) return toast("متن اعلان رو بنویس.", 1); ask("این اعلان برای همه‌ی معلم‌ها و دانش‌آموزها فرستاده بشه؟", "بفرست").then(function (y) { if (y) act({ type: "site.notice", text: t, kind: kind }, "اعلان ثبت شد."); }); }
    var ac = el("div", "acts"); ac.append(go1, go2); if (S.notice) ac.appendChild(btn("برداشتن اعلان", "ghost", function () { act({ type: "site.notice", text: "" }, "اعلان برداشته شد."); }));
    c.append(ta, q, ac); p.appendChild(c);
    var fh = el("div", "pagehead sech"); fh.id = "feedBox"; fh.appendChild(el("h2", "", "چی گذاشته شده؟")); fh.appendChild(el("p", "", "آخرین فعالیت‌ها تو همه‌ی کلاس‌ها. متن درخواست‌های کمک محرمانه فقط برای معلمه.")); p.appendChild(fh);
    var sel = 0, chips = el("div", "chips"), box = el("div", "feed"); p.append(chips, box);
    function paint() {
      chips.textContent = ""; var all = [{ id: 0, name: "همه" }].concat(S.all_classes || []);
      all.forEach(function (k) { var b = el("button", "", k.name); b.type = "button"; b.setAttribute("aria-pressed", String(sel === k.id)); b.onclick = function () { sel = k.id; paint(); }; chips.appendChild(b); });
      box.textContent = ""; var n = 0;
      (S.feed || []).forEach(function (x) {
        if (sel && x.cid !== sel) return; n++; var e = el("article", "fe"), t = el("div", "ftop");
        t.appendChild(el("span", "kd", x.k)); t.appendChild(el("span", "fcl", x.cls)); if (x.who) t.appendChild(el("span", "", x.who + (x.role === "teacher" ? " (معلم)" : x.role === "student" ? "" : ""))); if (!x.ok) t.appendChild(el("span", "bdg wait", "منتظر تأیید معلم"));
        e.appendChild(t); if (x.text) e.appendChild(el("div", "ftx", x.text)); e.appendChild(el("small", "", ago(x.ts))); box.appendChild(e);
      });
      if (!n) box.appendChild(el("div", "empty", "هنوز فعالیتی ثبت نشده."));
    }
    paint();
  };
  VIEWS.teachers = function (p) {
    head(p, "معلم‌ها", "معلم‌ها رو اینجا اضافه یا حذف کن. هر معلم خودش درس و بچه‌هاش رو مدیریت می‌کنه.");
    var d = el("details", "nw"); d.appendChild(el("summary", "", "افزودن معلم"));
    var f = el("form", "form"); f.noValidate = true; var u = inp("text", 30), pw = inp("text", 100), nm = inp("text", 40, "مثلاً خانم رضایی"), em = inp("email", 120), cl = inp("text", 60, "مثلاً ریاضی دهم"); u.dir = "ltr"; pw.dir = "ltr"; em.dir = "ltr";
    var sb = btn("افزودن معلم", "", null); sb.type = "submit";
    f.append(field("نام کاربری (انگلیسی)", u), field("رمز اولیه (به معلم بده)", pw), field("اسمی که بچه‌ها می‌بینن", nm), field("ایمیل", em, 1), field("اسم اولین درس (لازمه؛ بدونش معلم تو لیست دانش‌آموزها نمیاد)", cl), sb);
    f.onsubmit = function (ev) { ev.preventDefault(); if (cl.value.trim().length < 3) return toast("اسم اولین درس رو بنویس تا بچه‌ها معلم رو تو لیست ببینن.", 1); act({ type: "teacher.add", user: u.value.trim(), pass: pw.value, display: nm.value, email: em.value, class_name: cl.value }, "معلم اضافه شد. نام کاربری و رمز رو بهش بده."); };
    d.appendChild(f); p.appendChild(d);
    if (!S.teachers.length) p.appendChild(el("div", "empty", "هنوز معلمی اضافه نکردی."));
    S.teachers.forEach(function (t) {
      var c = el("article", "item"); c.style.display = "grid"; c.style.gap = "8px";
      var h = el("div"); h.appendChild(el("b", "", t.name)); h.appendChild(el("div", "hint", "نام کاربری: " + t.login + (t.email ? " · " + t.email : ""))); c.appendChild(h);
      if (!t.classes.length) c.appendChild(el("p", "note info", "این معلم هنوز درسی نداره، برای همین بچه‌ها تو لیست معلم‌ها نمی‌بیننش. یه درس براش اضافه کن."));
      t.classes.forEach(function (k) { c.appendChild(el("div", "hint", "• " + k.name + " — " + fa(k.n) + " دانش‌آموز")); });
      c.appendChild(inl("درس جدید برای این معلم", "اسم درس", "text", function (v) { act({ type: "teacher.addclass", id: t.id, name: v }, "درس اضافه شد."); }));
      c.appendChild(inl("رمز جدید برای معلم", "رمز جدید (حداقل ۶ حرف)", "text", function (v) { act({ type: "user.reset", id: t.id, pass: v }, "رمز عوض شد."); }));
      var ac = el("div", "acts"); ac.appendChild(btn("حذف معلم", "danger", function () { ask("«" + t.name + "» حذف بشه؟ همه‌ی کلاس‌ها، درس‌ها و سوال‌های این معلم هم پاک می‌شه و برنمی‌گرده.", "حذف کن").then(function (y) { if (y) act({ type: "teacher.remove", id: t.id }, "معلم حذف شد."); }); })); c.appendChild(ac);
      p.appendChild(c);
    });
  };

  function simpleNotice(p) {
    var c = el("section", "card"); c.style.cssText = "display:grid;gap:8px"; c.appendChild(el("h2", "", "اعلان برای صفحهٔ ثبت‌نام"));
    c.appendChild(el("p", "hint", "این متن بالای صفحهٔ ثبت‌نام نشون داده می‌شه؛ مثلاً وقتی کلاس‌ها تعطیل یا آنلاین می‌شن."));
    if (S.notice) { var cur = el("div", "notice" + (S.notice.kind === "close" ? " close" : "")); cur.appendChild(el("b", "", "الان نمایش داده می‌شه: ")); cur.appendChild(el("span", "", S.notice.text)); c.appendChild(cur); }
    var ta = el("textarea"); ta.maxLength = 300; ta.style.minHeight = "64px"; ta.placeholder = "مثلاً: این هفته کلاس‌ها آنلاین برگزار می‌شه."; ta.setAttribute("aria-label", "متن اعلان");
    var q = btn("متن آماده: کلاس‌ها آنلاینه", "ghost", function () { ta.value = "به‌خاطر تعطیلی، این هفته کلاس‌ها آنلاین برگزار می‌شه. همین‌جا ثبت‌نام کن."; ta.focus(); });
    var ac = el("div", "acts"); ac.appendChild(btn("نمایش در صفحهٔ ثبت‌نام", "", function () { var t = ta.value.trim(); if (t.length < 4) return toast("متن اعلان رو بنویس.", 1); act({ type: "site.notice", text: t, kind: "close" }, "اعلان نمایش داده شد."); }));
    if (S.notice) ac.appendChild(btn("برداشتن اعلان", "ghost", function () { act({ type: "site.notice", text: "" }, "اعلان برداشته شد."); }));
    c.append(ta, q, ac); p.appendChild(c);
  }
  VIEWS.courses = function (p) {
    head(p, "ثبت‌نام‌ها", "هر کسی فرم ثبت‌نام صفحهٔ اول رو پر کنه، همین‌جا می‌بینیش و می‌تونی تماس بگیری.");
    var lk = el("section", "card"); lk.style.cssText = "display:grid;gap:8px"; lk.appendChild(el("h2", "", "لینک ثبت‌نام"));
    lk.appendChild(el("p", "hint", "این لینک رو تو بایو اینستاگرام، پاسخ خودکار واتساپ یا کانال بذار تا همه به‌جای دایرکت، همین فرم رو پر کنن."));
    var url = location.origin + location.pathname, ub = el("input", "urlbox"); ub.readOnly = true; ub.value = url; ub.onfocus = function () { ub.select(); }; ub.setAttribute("aria-label", "لینک ثبت‌نام");
    var cb = btn("کپی لینک", "", function () { function ok() { toast("لینک کپی شد."); } try { navigator.clipboard.writeText(url).then(ok, function () { ub.select(); toast("لینک انتخاب شد؛ کپی کن."); }); } catch (e) { ub.select(); toast("لینک انتخاب شد؛ کپی کن."); } });
    lk.append(ub, cb); if (window.CY_SIMPLE) simpleNotice(p); else p.appendChild(lk);
    var courses = S.courses || [], resvs = S.resvs || [], CN = {}; courses.forEach(function (c) { CN[c.id] = c.title; });
    var SL = { "new": "جدید", confirmed: "تماس گرفته شد", wait: "لیست انتظار", cancelled: "لغو شد" };
    var rh = el("div", "pagehead sech"); rh.appendChild(el("h2", "", "ثبت‌نام‌ها (" + fa(resvs.length) + ")")); p.appendChild(rh);
    if (!resvs.length) p.appendChild(el("div", "empty", "هنوز کسی ثبت‌نام نکرده."));
    resvs.forEach(function (r) {
      var card = el("article", "item rv-row" + (r.status === "cancelled" ? " off" : "")), t = el("div"); t.appendChild(el("b", "", (r.name + " " + (r.family || "")).trim()));
      t.appendChild(el("span", "bdg " + (r.status === "confirmed" ? "ok" : r.status === "cancelled" ? "gray" : r.status === "wait" ? "wait" : ""), SL[r.status] || r.status));
      var ph = el("div", "hint", r.phone + (r.email ? " · " + r.email : "") + " · " + ago(r.ts)); t.appendChild(ph);
      t.appendChild(el("div", "hint", "کلاس " + (r.mode === "online" ? "آنلاین" : "حضوری") + (r.course_id && CN[r.course_id] ? " · دوره: " + CN[r.course_id] : "")));
      if (r.message) t.appendChild(el("p", "rv-msg", "«" + r.message + "»"));
      card.appendChild(t);
      var a2 = el("div", "acts"), tel = el("a", "btn sm ghost", "تماس"); tel.href = "tel:" + r.phone;
      var wa = el("a", "btn sm ghost", "واتساپ"); wa.href = "https://wa.me/" + r.phone.replace(/^\+/, "").replace(/^0/, "98"); wa.target = "_blank"; wa.rel = "noopener noreferrer"; a2.append(tel, wa);
      if (r.status !== "confirmed") a2.appendChild(btn("تماس گرفتم", "", function () { act({ type: "resv.set", id: r.id, status: "confirmed" }, "ثبت شد."); }));
      if (r.status !== "cancelled") a2.appendChild(btn("لغو", "ghost", function () { act({ type: "resv.set", id: r.id, status: "cancelled" }); }));
      a2.appendChild(btn("حذف", "danger", function () { ask("ثبت‌نام «" + r.name + "» حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "resv.delete", id: r.id }); }); }));
      card.appendChild(a2); p.appendChild(card);
    });
  };
  VIEWS.astudents = function (p) {
    head(p, "دانش‌آموزها", "همه‌ی دانش‌آموزهای کلاس. می‌تونی اضافه‌شون کنی یا رمزشون رو عوض کنی.");
    var d = el("details", "nw"); d.appendChild(el("summary", "", "افزودن دانش‌آموز"));
    var f = el("form", "form"); f.noValidate = true; var cs = el("select"); (S.all_classes || []).forEach(function (k) { var o = el("option", "", k.name + " — " + k.teacher); o.value = k.id; cs.appendChild(o); });
    var nm = inp("text", 40), un = inp("text", 20), pw = inp("text", 100), ph = inp("tel", 20), em = inp("email", 120); un.dir = "ltr"; pw.dir = "ltr"; ph.dir = "ltr"; em.dir = "ltr";
    var sb = btn("افزودن", "", null); sb.type = "submit"; f.append(field("درس", cs), field("اسم و فامیل", nm), field("نام کاربری", un), field("رمز اولیه", pw), field("موبایل", ph, 1), field("ایمیل", em, 1), sb);
    f.onsubmit = function (ev) { ev.preventDefault(); act({ type: "user.add", class_id: +cs.value, name: nm.value, nick: un.value, pass: pw.value, phone: ph.value, email: em.value }, "دانش‌آموز اضافه شد."); }; d.appendChild(f); p.appendChild(d);
    var q = inp("search", 40, "جستجو بین اسم‌ها"); q.style.cssText = "width:100%"; p.appendChild(q); var box = el("div"); box.style.cssText = "display:grid;gap:10px"; p.appendChild(box);
    function paint() {
      box.textContent = ""; var t = q.value.trim(), n = 0;
      S.students.forEach(function (s) {
        if (t && (s.name + " " + s.login + " " + s.phone).indexOf(t) < 0) return; n++;
        var c = el("article", "item"); c.style.display = "grid"; c.style.gap = "6px"; var h = el("div"); h.appendChild(el("b", "", s.name || s.login)); if (s.status === "pending") h.appendChild(el("span", "bdg wait", "منتظر تأیید معلم"));
        h.appendChild(el("div", "hint", "نام کاربری: " + s.login + (s.phone ? " · " + s.phone : "") + (s.email ? " · " + s.email : ""))); h.appendChild(el("div", "hint", s.classes.length ? "کلاس‌ها: " + s.classes.join("، ") : "هنوز تو هیچ کلاسی نیست")); c.appendChild(h);
        c.appendChild(inl("رمز جدید", "رمز جدید (حداقل ۶ حرف)", "text", function (v) { act({ type: "user.reset", id: s.id, pass: v }, "رمز عوض شد."); }));
        var ac = el("div", "acts"); ac.appendChild(btn("حذف از برنامه", "danger", function () { ask("«" + (s.name || s.login) + "» کلا از برنامه حذف بشه؟", "حذف کن").then(function (y) { if (y) act({ type: "user.delete", id: s.id }, "حذف شد."); }); })); c.appendChild(ac); box.appendChild(c);
      });
      if (!n) box.appendChild(el("div", "empty", "دانش‌آموزی پیدا نشد."));
    }
    q.oninput = paint; paint();
  };

  /* ---------- شروع ---------- */
  function init() {
    wireLanding(); paintStudent(); paintTeacher();
    $("#clsBtn").onclick = classDialog; $("#clsClose").onclick = function () { $("#clsDlg").close(); }; $("#outBtn").onclick = logout; $("#outBtn2").onclick = logout; $("#pwBtn").onclick = changePw; $("#pwBtn2").onclick = changePw;
    window.addEventListener("hashchange", function () { if (!S) return; var h = location.hash.slice(1); if (h !== view && navItems().some(function (x) { return x[0] === h; })) go(h); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { checkVersion(); if (S) refresh(true); } });
    checkVersion(); var lf = el("p", "hint lp-upd"); lf.style.cssText = "text-align:center;padding:14px"; lf.append("نسخه " + fa(VER) + " · "); var lb = el("button", "link", "به‌روزرسانی برنامه"); lb.type = "button"; lb.onclick = doUpdate; lf.appendChild(lb); $("#landing").appendChild(lf);
    api("state").then(function (j) { S = j; view = (location.hash || "").slice(1) || "home"; fixView(); $("#boot").hidden = true; $("#landing").hidden = true; $("#app").hidden = false; renderApp(); startPoll(); },
      function (e) { if (e.status === 401) landing(); else { $("#boot").textContent = e.message + " صفحه رو دوباره باز کن."; } });
  }
  init();
})();
