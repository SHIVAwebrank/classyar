// داده‌ی مشترک دمو (چند معلم، هر کدام با پنل خودش).
// همه‌چیز فقط در localStorage همین مرورگر می‌ماند.
(function () {
  let KEY = "cy_v3";
  const M = 6e4, H = 36e5, D = 864e5;
  const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => map[c]);

  // قالب HTML امن: هر مقدار به‌صورت پیش‌فرض escape می‌شود.
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const raw = (s) => new Raw(String(s));
  const one = (v) => (v instanceof Raw ? v.s : v == null ? "" : esc(v));
  const h = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? (Array.isArray(v[i]) ? v[i].map(one).join("") : one(v[i])) : ""), ""));

  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z"/>',
    archive: '<path d="M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    clip: '<path d="m21 11-9 9a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    back: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h0"/>',
    result: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    pay: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
    other: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1-4.5A8 8 0 1 1 21 12z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mega: '<path d="M3 11v2a1 1 0 0 0 1 1h3l8 5V5L7 10H4a1 1 0 0 0-1 1zM18 9a4 4 0 0 1 0 6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5"/>'
  };
  const icon = (n, size) => raw('<svg class="ic" width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || "") + "</svg>");

  const kinds = {
    q: { label: "سوال درسی", hint: "یه سوال از درس یا تمرین" },
    result: { label: "کارنامه و نتیجه", hint: "نمره، مدرک یا پیشرفتت" },
    pay: { label: "ثبت‌نام و پرداخت", hint: "راهنمای ثبت‌نام، شهریه، رسید" },
    other: { label: "پیام", hint: "هر چیز دیگه" }
  };
  const grades = ["مبتدی", "متوسط", "پیشرفته"];
  const days = ["ی", "د", "س", "چ", "پ", "ج", "ش"];

  const defFaq = () => [
    { q: "هزینه‌ی کلاس چقدره و قسطی هم می‌شه؟", a: "شهریه‌ی هر دوره توی صفحه‌ی ثبت‌نام نوشته شده. پرداخت نقدی، دو قسط و سه قسط داریم." },
    { q: "ثبت‌نام تا کی بازه؟", a: "تا شروع جلسه‌ی سوم هر دوره می‌تونی ثبت‌نام کنی. جلسه‌های قبلی ضبط‌شده در اختیارت قرار می‌گیره." },
    { q: "کلاس آنلاینه یا حضوری؟", a: "هر دو. لینک کلاس آنلاین قبل از هر جلسه فرستاده می‌شه." }
  ];
  // راهنمای ثبت‌نام: شاگرد نوع دوره رو انتخاب می‌کنه و همون لحظه این متن رو می‌بینه.
  const modes = { on: "آنلاین", off: "آفلاین" };
  const defEnroll = () => ({
    on: "کلاس‌ها زنده برگزار می‌شن و ضبط هر جلسه هم برات می‌مونه.\n۱. از صفحه‌ی ثبت‌نام، دوره‌ی آنلاینِ سطح خودت رو انتخاب کن.\n۲. شهریه رو نقدی یا قسطی پرداخت کن.\n۳. رسید رو از همین صفحه بفرست تا دسترسی‌ت باز بشه.",
    off: "جلسه‌های ضبط‌شده رو هر وقت خواستی می‌بینی و می‌تونی با سرعت دلخواه پخششون کنی.\n۱. از صفحه‌ی ثبت‌نام، دوره‌ی آفلاینِ سطح خودت رو انتخاب کن.\n۲. شهریه رو نقدی یا قسطی پرداخت کن.\n۳. رسید رو از همین صفحه بفرست تا دسترسی‌ت باز بشه."
  });
  const enroll = (t) => Object.assign(defEnroll(), t.enroll || {});
  const defQuick = () => [
    "این رو اول جلسه‌ی بعد با هم حل می‌کنیم.",
    "جوابش توی جزوه‌ی همین مبحث هست؛ بخش تمرین‌های حل‌شده رو ببین.",
    "آفرین، خیلی خوشحال شدم. همین مسیر رو ادامه بده.",
    "رسیدت رسید و ثبت‌نامت تأیید شد."
  ];

  function seed() {
    const now = Date.now();
    let id = 1000;
    const msgs = [];
    const add = (tid, kind, name, grade, back, text, x) => {
      x = x || {};
      const at = now - back;
      const thread = [{ f: "s", t: text, at }];
      if (x.reply) thread.push({ f: "t", t: x.reply[0], at: at + x.reply[1] });
      msgs.push({ id: ++id, tid, kind, name, grade, at, topic: x.topic || "", exam: x.exam || "", score: x.score || "", file: x.file || "", status: x.reply ? "answered" : "new", nt: !x.reply && back < 2 * H, ns: false, readAt: 0, spam: false, star: !!x.star, wall: !!x.wall, pub: !!x.pub, me: !!x.me, thread });
    };
    const W = "رایتینگ", G = "گرامر";
    add("t1", "q", "سارا احمدی", "متوسط", 12 * M, "توی تمرین ۴ این هفته، مقدمه رو باید با نظر خودم شروع کنم یا با بازنویسی صورت سوال؟", { topic: W });
    add("t1", "q", "امیرحسین کریمی", "متوسط", 25 * M, "تمرین ۴ رو نوشتم ولی به ۲۵۰ کلمه نمی‌رسه. عکسش رو فرستادم.", { topic: W, file: "tamrin-4.jpg", star: true });
    add("t1", "result", "نیلوفر حسینی", "پیشرفته", 40 * M, "از ۵٫۵ رسیدم به ۷. ممنونم بابت جلسه‌های مرور.", { exam: "آزمون آزمایشی این ماه", score: "نمره‌ی ۷", file: "karname.jpg" });
    add("t1", "q", "مهسا رضایی", "متوسط", 55 * M, "برای تمرین ۴ می‌شه یه نمونه‌ی مقدمه بذارید؟ نمی‌دونم از کجا شروع کنم.", { topic: W });
    add("t1", "pay", "علی اکبری", "مبتدی", 2 * H, "قسط دوم رو واریز کردم. رسید پیوسته.", { file: "resid.jpg" });
    add("t1", "q", "زهرا مرادی", "مبتدی", 3 * H, "فرق حال کامل و گذشته‌ی ساده رو با یه مثال می‌گید؟", { topic: G });
    add("t1", "q", "محمد رحیمی", "متوسط", 4 * H, "تمرین ۴: نتیجه‌گیری باید چند جمله باشه؟", { topic: W });
    add("t1", "result", "پارسا نوری", "پیشرفته", 5 * H, "", { exam: "آزمون پایان دوره", score: "۹۲ از ۱۰۰", file: "karname.pdf" });
    add("t1", "other", "فاطمه صادقی", "مبتدی", 7 * H, "ویدیوی جلسه‌ی چهارم برای من باز نمی‌شه.");
    add("t1", "q", "رضا قاسمی", "مبتدی", 9 * H, "جمله‌های شرطی نوع دوم رو کی باید استفاده کنیم؟", { topic: G });
    add("t1", "q", "شما (نمونه)", "متوسط", D + 2 * H, "لغت‌های جدید رو چطور مرور کنم که یادم نره؟", { topic: "لغت", me: true, pub: true, reply: ["هر لغت رو توی یه جمله‌ی خودت بنویس و با فاصله مرورش کن: فردا، سه روز بعد، یک هفته بعد. فهرست مرور هر جلسه توی جزوه هست.", 3 * H] });
    add("t1", "result", "هانیه شریفی", "پیشرفته", D + 6 * H, "بالاخره نمره‌ای که می‌خواستم رو گرفتم.", { exam: "آزمون اصلی", score: "نمره‌ی ۷٫۵", wall: true, file: "karname.jpg", reply: ["آفرین، خیلی خوشحال شدم.", 40 * M] });
    add("t1", "q", "کیان موسوی", "متوسط", 2 * D + H, "برای مکالمه، حفظ کردن جمله‌های آماده خوبه؟", { topic: "مکالمه", pub: true, reply: ["حفظ کردن جمله‌ی کامل نه؛ ولی الگوها و عبارت‌های کوتاه رو یاد بگیر و با حرف‌های خودت پرشون کن. این‌طوری طبیعی‌تر حرف می‌زنی.", 5 * H] });
    add("t1", "pay", "یاسمن طاهری", "مبتدی", 2 * D + 4 * H, "می‌شه شهریه رو سه قسط بدم؟", { reply: ["بله، از صفحه‌ی ثبت‌نام طرح سه قسط رو انتخاب کن.", 2 * H] });
    add("t1", "q", "آرش نیک‌پور", "مبتدی", 3 * D + 2 * H, "برای تقویت شنیداری از کجا شروع کنم؟", { topic: "شنیداری", pub: true, reply: ["با فایل‌های کوتاه هم‌سطح خودت شروع کن. بار اول بدون متن گوش بده، بار دوم با متن، بار سوم هم‌زمان باهاش تکرار کن.", 6 * H] });
    add("t1", "result", "ملیکا جعفری", "متوسط", 3 * D + 5 * H, "", { exam: "آزمون تعیین سطح", score: "از مبتدی به متوسط", wall: true, reply: ["عالیه، ادامه بده.", H] });
    add("t1", "other", "سینا عباسی", "متوسط", 4 * D + 3 * H, "جزوه‌ی فصل سه رو از کجا بگیرم؟", { reply: ["توی صفحه‌ی درس‌ها، بخش فایل‌ها.", 90 * M] });
    add("t1", "q", "ترانه کاظمی", "مبتدی", 5 * D + H, "زمان آینده‌ی کامل توی آزمون میاد؟", { topic: G, reply: ["در حد تشخیص بله؛ ساختنش رو توی سطح بعد کار می‌کنیم.", 4 * H] });
    add("t1", "q", "بهراد سلیمانی", "پیشرفته", 6 * D + 2 * H, "برای متن‌های طولانی وقت کم میارم. چی کار کنم؟", { topic: "درک مطلب", reply: ["اول سوال‌ها رو بخون، بعد متن رو. جلسه‌ی بعد روش مرور سریع رو با هم تمرین می‌کنیم.", 7 * H] });

    add("t2", "q", "نگار فتحی", "یازدهم", 30 * M, "حد تابع کسری وقتی صورت و مخرج هر دو صفر می‌شن رو چطور حل کنیم؟", { topic: "حد و پیوستگی" });
    add("t2", "result", "امید صالحی", "دوازدهم", 3 * H, "", { exam: "آزمون آزمایشی این ماه", score: "ریاضی ۵۸٪" });
    add("t2", "q", "دنیا رستمی", "دوازدهم", D, "مشتق تابع مرکب رو با مثال می‌گید؟", { topic: "مشتق", pub: true, reply: ["مشتق بیرونی ضرب در مشتق درونی. مثال‌هاش توی جزوه‌ی مشتق هست.", 2 * H] });

    add("t3", "q", "مانی شکوهی", "مبتدی", 50 * M, "موقع عوض کردن آکورد دستم جا می‌مونه. تمرین خاصی داره؟", { topic: "آکورد" });
    add("t3", "other", "الناز پاکزاد", "متوسط", 6 * H, "می‌شه جلسه‌ی این هفته رو جابه‌جا کنیم؟");
    add("t3", "result", "سپهر دانش", "متوسط", 2 * D, "قطعه‌ی این ماه رو کامل زدم.", { exam: "اجرای پایان ماه", score: "قطعه‌ی کامل، بدون توقف", wall: true, file: "ejra.mp4", reply: ["خیلی خوب بود. ماه بعد یه قطعه‌ی سخت‌تر برمی‌داریم.", 3 * H] });

    const bio = "سوال، نتیجه یا هر چیزی درباره‌ی کلاس رو از همین‌جا بفرست تا گم نشه.";
    return {
      v: 3,
      session: null,
      teachers: [
        { id: "t1", slug: "zaban", name: "کلاس نمونه", subject: "زبان انگلیسی", bio, topics: [W, G, "لغت", "مکالمه", "شنیداری", "درک مطلب"], levels: ["مبتدی", "متوسط", "پیشرفته"], faq: defFaq(), quick: defQuick(), from: 10, to: 22, quiet: false, saved: 14, created: now - 30 * D },
        { id: "t2", slug: "riazi", name: "خانم نمونه", subject: "ریاضی", bio, topics: ["حد و پیوستگی", "مشتق", "انتگرال", "احتمال"], levels: ["دهم", "یازدهم", "دوازدهم"], faq: defFaq(), quick: defQuick(), from: 9, to: 20, quiet: false, saved: 3, created: now - 12 * D },
        { id: "t3", slug: "gitar", name: "آقای نمونه", subject: "گیتار", bio, topics: ["آکورد", "ریتم", "نت‌خوانی"], levels: ["مبتدی", "متوسط", "پیشرفته"], faq: defFaq(), quick: defQuick(), from: 12, to: 21, quiet: false, saved: 1, created: now - 5 * D }
      ],
      msgs
    };
  }

  // کانال و گروه: هر معلم از اول یک کانال و یک گروه داره.
  function seedRooms(teachers, now) {
    const rooms = []; let pid = 5000 + Math.floor(now % 1e6);
    teachers.forEach((t) => {
      const demo = /^t[123]$/.test(t.id);
      const p = (by, name, text, back, x) => Object.assign({ id: ++pid, by, name, text, at: now - back, file: "", price: 0 }, x || {});
      rooms.push({ id: t.id + "-c", tid: t.id, type: "channel", name: "اطلاعیه‌های کلاس", seenT: now, posts: demo ? [
        p("t", t.name, "سلام به همه. برنامه‌ی هر هفته و فایل‌ها رو همین‌جا می‌ذارم.", 2 * D),
        p("t", t.name, "جزوه‌ی کامل این ماه آماده شد.", 5 * H, { file: "jozve.pdf", price: 120000 }),
        p("t", t.name, "تمرین‌های حل‌شده‌ی جلسه‌ی قبل.", 2 * H, { file: "tamrin.pdf" })] : [] });
      rooms.push({ id: t.id + "-g", tid: t.id, type: "group", name: "گروه کلاس", seenT: now, posts: demo ? [
        p("s", "سارا احمدی", "بچه‌ها کسی تمرین این هفته رو حل کرده؟", 3 * H),
        p("s", "علی اکبری", "من تا نصفه رفتم، سوال آخرش سخته.", 170 * M),
        p("t", t.name, "سوال آخر رو اول جلسه‌ی بعد با هم حل می‌کنیم.", 2 * H)] : [] });
    });
    return rooms;
  }
  function fix(d) {
    if (!d.rooms) { d.rooms = seedRooms(d.teachers, Date.now()); d.bought = []; save(d); }
    const old = "\u0627\u0633\u062a\u0627\u062f \u0646\u0645\u0648\u0646\u0647", nw = "\u06a9\u0644\u0627\u0633 \u0646\u0645\u0648\u0646\u0647";
    if (d.teachers.some((t) => t.name === old)) { d.teachers.forEach((t) => { if (t.name === old) t.name = nw; }); d.rooms.forEach((r) => r.posts.forEach((p) => { if (p.name === old) p.name = nw; })); save(d); }
    return d;
  }
  function db() {
    try {
      const r = localStorage.getItem(KEY);
      if (r) { const d = JSON.parse(r); if (d && d.v === 3) return fix(d); }
    } catch (e) {}
    const d = seed();
    return fix(d);
  }
  function post(d, rid, o) {
    const r = d.rooms.find((x) => x.id === rid); if (!r) return null;
    const p = Object.assign({ id: Date.now() * 1000 + Math.floor(Math.random() * 1000), by: "s", name: "", text: "", file: "", price: 0, at: Date.now() }, o);
    r.posts.push(p); save(d); return p;
  }
  function mkRoom(d, tid, type, name) {
    const r = { id: tid + "-" + Date.now().toString(36), tid, type, name, seenT: Date.now(), posts: [] };
    d.rooms.push(r); save(d); return r;
  }
  const toman = (n) => fa(Number(n).toLocaleString("en-US")).replace(/,/g, "٬") + " تومان";
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} if (sync.mode) kick(); }
  function reset() { logoutSrv(); try { localStorage.removeItem(KEY); } catch (e) {} }

  // رمز هیچ‌وقت خام ذخیره نمی‌شه؛ فقط هشِ نمک‌دارش توی همین مرورگر می‌مونه.
  const hex = (u) => Array.from(u).map((x) => x.toString(16).padStart(2, "0")).join("");
  const salt = () => hex(crypto.getRandomValues(new Uint8Array(8)));
  async function hash(pw, s) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s + ":" + pw)))); }
  function signup(d, o) {
    const t = { id: "t" + Date.now().toString(36), slug: o.slug, salt: o.salt || "", pass: o.pass || "", fresh: true, name: o.name, subject: o.subject, bio: "سوال، نتیجه یا هر چیزی درباره‌ی کلاس رو از همین‌جا بفرست.", topics: o.topics || [], levels: grades.slice(), faq: defFaq(), quick: defQuick(), from: 10, to: 22, quiet: false, saved: 0, created: Date.now() };
    d.teachers.push(t);
    d.rooms.push(...seedRooms([t], Date.now()));
    d.session = t.id;
    save(d);
    return t;
  }
  function send(d, tid, o) {
    const at = Date.now();
    const m = Object.assign({ id: sync.mode === "s" ? 1e8 + Math.floor(Math.random() * 9e8) : d.msgs.reduce((a, x) => Math.max(a, x.id), 1000) + 1, tid, at, topic: "", exam: "", score: "", file: "", status: "new", nt: true, ns: false, readAt: 0, spam: false, star: false, wall: false, pub: false, me: true }, o, { thread: [{ f: "s", t: o.text || "", at }] });
    delete m.text;
    d.msgs.push(m);
    save(d);
    return m;
  }
  function reply(d, ids, text) {
    const at = Date.now();
    d.msgs.forEach((m) => { if (ids.includes(m.id)) { m.thread.push({ f: "t", t: text, at }); m.status = "answered"; m.nt = false; m.ns = true; if (!m.readAt) m.readAt = at; } });
    save(d);
  }

  const first = (m) => m.thread[0].t;
  const lastT = (m) => { for (let i = m.thread.length - 1; i >= 0; i--) if (m.thread[i].f === "t") return m.thread[i]; return null; };
  // وضعیت پاسخ‌گویی، همون‌طور که شاگرد می‌بینه.
  // اگه معلم همین الان توی پنل باشه، ساعت کاری نادیده گرفته می‌شه.
  const LIVE = 5 * M;
  function status(t) {
    if (t.quiet) return { on: false, live: false, label: "فعلاً پاسخ‌گو نیست", note: t.name + " فعلاً پاسخ‌گو نیست. پیامت ثبت می‌شه و وقتی برگرده جواب می‌گیری." };
    if (t.seen && Date.now() - t.seen < LIVE) return { on: true, live: true, label: "آنلاین · الان پاسخ‌گو", note: "" };
    const hr = new Date().getHours();
    if (hr >= t.from && hr < t.to) return { on: true, live: false, label: "پاسخ‌گو · ساعت " + fa(t.from) + " تا " + fa(t.to), note: "" };
    return { on: false, live: false, label: "خارج از ساعت پاسخ‌گویی", note: "الان خارج از ساعت پاسخ‌گوییه (" + fa(t.from) + " تا " + fa(t.to) + "). پیامت ثبت می‌شه و توی اولین فرصت جواب می‌گیری." };
  }
  const away = (t) => status(t).note;

  // سپر ساده‌ی ضدهرزنامه. توی دمو فقط سمت مرورگر اجرا می‌شه.
  const LIMIT = { n: 5, win: 10 * M, minMs: 2500, text: 1500, file: 5 * 1024 * 1024 };
  const links = (s) => (String(s).match(/(https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{4,})/gi) || []).length;
  function guard(d, tid, o) {
    const now = Date.now(), mineRecent = d.msgs.filter((m) => m.me && m.at > now - LIMIT.win);
    if (o.trap) return { stop: "ارسال انجام نشد. صفحه رو تازه کن و دوباره امتحان کن." };
    if (now - o.t0 < LIMIT.minMs) return { stop: "خیلی سریع بود. یه لحظه صبر کن و دوباره بفرست." };
    if (mineRecent.length >= LIMIT.n) return { stop: "توی ده دقیقه‌ی اخیر " + fa(LIMIT.n) + " پیام فرستادی. چند دقیقه‌ی دیگه دوباره امتحان کن." };
    if (o.text && mineRecent.some((m) => m.tid === tid && m.thread[0].t === o.text)) return { stop: "همین پیام رو چند لحظه پیش فرستادی. جوابش توی «پیام‌های من» میاد." };
    if (o.file && o.file.size > LIMIT.file) return { stop: "حجم فایل باید کمتر از ۵ مگابایت باشه." };
    if (o.file && !/^image\/|pdf$/.test(o.file.type)) return { stop: "فقط عکس یا PDF قبول می‌شه." };
    return { spam: links(o.text) >= 2 };
  }

  // اعلان مرورگر (فقط اگه کاربر خودش اجازه داده باشه و صفحه جلوی چشمش نباشه).
  const canNotify = () => ("Notification" in window ? Notification.permission : "none");
  function ping(title, body) {
    try { if (canNotify() === "granted" && document.hidden) new Notification(title, { body }); } catch (e) {}
  }
  function askNotify(done) {
    try { Notification.requestPermission().then(done, done); } catch (e) { done(); }
  }
  function badge(n) { document.title = (n ? "(" + fa(n) + ") " : "") + document.title.replace(/^\([^)]*\)\s*/, ""); }

  function ago(t) {
    const m = Math.max(1, Math.round((Date.now() - t) / M));
    if (m < 60) return fa(m) + " دقیقه پیش";
    const hh = Math.round(m / 60);
    if (hh < 24) return fa(hh) + " ساعت پیش";
    const dd = Math.round(hh / 24);
    return dd === 1 ? "دیروز" : fa(dd) + " روز پیش";
  }
  function dur(ms) {
    const m = Math.round(ms / M);
    if (m < 60) return fa(Math.max(1, m)) + " دقیقه";
    const hh = ms / H;
    return fa(hh < 10 ? Math.round(hh * 10) / 10 : Math.round(hh)).replace(".", "٫") + " ساعت";
  }
  const code = (id) => "ک-" + fa(id);
  const initials = (n) => n.replace(/[()]/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("‌");
  const hue = (s) => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
  const avatar = (name, size) => h`<span class="av" style="--h:${hue(name)};--s:${size || 36}px">${initials(name)}</span>`;
  const words = (s) => String(s).split(/[^؀-ۿ0-9a-zA-Z]+/).filter((w) => w.length > 2);
  function toast(text) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = text; t.className = "show";
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.className = ""; }, 2600);
  }

  // ---- همگام‌سازی با سرور ----
  // localStorage فقط حافظه‌ی موقته؛ حساب‌ها و پیام‌های واقعی روی سرور می‌مونن.
  const API = "https://classyar-api.shiva-7c6.workers.dev";
  const TOK = "cy_tok", KEYS = "cy_keys", J = JSON.stringify;
  const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, J(v)); } catch (e) {} return null; };
  const sync = { mode: "", slug: "", tid: "", snap: {}, busy: false, again: false, gone: [], fails: 0, down: false };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  const write = (d) => { try { localStorage.setItem(KEY, J(d)); } catch (e) {} };
  const bare = (m) => { const c = Object.assign({}, m); delete c.me; return c; };
  const meta = (r) => ({ id: r.id, tid: r.tid, type: r.type, name: r.name, seenT: r.seenT });
  const changed = (before, d) => { if (J(d) !== before) { write(d); window.dispatchEvent(new Event("storage")); } };
  async function call(method, path, data, token) {
    let r;
    try { r = await fetch(API + path, { method, keepalive: true, headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}), body: data === undefined ? undefined : J(data) }); }
    catch (e) { throw { net: true, code: "net" }; }
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw { status: r.status, code: j.error || "" };
    return j;
  }
  // خطای ۴xx (جز ورود و سقف تعداد) تکرار نمی‌شه؛ بقیه دفعه‌ی بعد دوباره امتحان می‌شن.
  async function soft(p) { try { return await p; } catch (e) { if (e && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) return null; throw e; } }

  // صاحب صفحه
  function mergeOwner(s) {
    const d = db(), before = J(d), sn = sync.snap, tid = sync.tid;
    const take = (k, local, remote) => { if (local && sn[k] !== undefined && sn[k] !== J(local)) return local; sn[k] = J(remote); return remote; };
    const dead = (kind, id) => sync.gone.some((g) => g[0] === kind && String(g[1]) === String(id));
    const i = d.teachers.findIndex((t) => t.id === tid);
    if (i < 0) { d.teachers.push(s.teacher); sn.t = J(s.teacher); } else d.teachers[i] = take("t", d.teachers[i], s.teacher);
    const lm = new Map(d.msgs.filter((m) => m.tid === tid).map((m) => [m.id, bare(m)]));
    d.msgs = d.msgs.filter((m) => m.tid !== tid).concat(s.msgs.filter((m) => !dead("msgs", m.id)).map((m) => take("m:" + m.id, lm.get(m.id), m)));
    const lr = new Map(d.rooms.filter((r) => r.tid === tid).map((r) => [r.id, r]));
    const rooms = s.rooms.filter((r) => !dead("rooms", r.id)).map((r) => {
      const L = lr.get(r.id), ids = new Set(r.posts.map((p) => p.id));
      const extra = L ? L.posts.filter((p) => !ids.has(p.id) && !sn["p:" + p.id]) : [];
      r.posts.forEach((p) => { sn["p:" + p.id] = 1; });
      return Object.assign({}, take("r:" + r.id, L && meta(L), meta(r)), { posts: r.posts.filter((p) => !dead("posts", p.id)).concat(extra).sort((a, b) => a.at - b.at) });
    });
    lr.forEach((L, id) => { if (sn["r:" + id] === undefined && !s.rooms.some((r) => r.id === id)) rooms.push(L); });
    d.rooms = d.rooms.filter((r) => r.tid !== tid).concat(rooms);
    changed(before, d);
  }
  async function pushOwner() {
    const tok = ls(TOK); if (!tok) return;
    const d = db(), sn = sync.snap, tid = sync.tid, t = d.teachers.find((x) => x.id === tid); if (!t) return;
    const put = async (k, cur, path) => { const j = J(cur); if (sn[k] === j) return; await soft(call("PUT", path, { data: cur }, tok.token)); sn[k] = j; };
    while (sync.gone.length) { const g = sync.gone[0]; await soft(call("DELETE", "/" + g[0] + "/" + encodeURIComponent(g[1]), undefined, tok.token)); sync.gone.shift(); }
    await put("t", t, "/me");
    for (const m of d.msgs) if (m.tid === tid && sn["m:" + m.id] !== undefined) await put("m:" + m.id, bare(m), "/msgs/" + m.id);
    for (const r of d.rooms) if (r.tid === tid) {
      await put("r:" + r.id, meta(r), "/rooms/" + encodeURIComponent(r.id));
      for (const p of r.posts) if (!sn["p:" + p.id]) { await soft(call("POST", "/posts", { rid: r.id, data: p }, tok.token)); sn["p:" + p.id] = 1; }
    }
  }
  const gone = (kind, id) => { if (sync.mode === "t") sync.gone.push([kind, id]); };

  // فرستنده (بدون حساب): هر پیام یک کلید مخفی داره که فقط توی همین مرورگر می‌مونه.
  const myKeys = () => { const k = ls(KEYS) || {}; return Object.keys(k).filter((x) => x.slice(0, 2) === "m:").slice(-90).map((x) => k[x]); };
  function mergeGuest(s) {
    const d = read() || { v: 3, session: null, teachers: [], msgs: [], rooms: [], bought: [] }, before = J(d), sn = sync.snap, keys = ls(KEYS) || {};
    const lt = d.teachers[0], pend = lt && sn.saved !== undefined ? Math.max(0, (lt.saved || 0) - sn.saved) : 0;
    sn.saved = s.teacher.saved || 0;
    d.teachers = [Object.assign(s.teacher, { saved: sn.saved + pend })];
    const lm = new Map(d.msgs.map((m) => [m.id, m])), out = new Map(), nT = (x) => x.thread.filter((e) => e.f === "t").length;
    s.msgs.forEach((m) => out.set(m.id, Object.assign(m, { me: false })));
    s.mine.forEach((m) => {
      const L = lm.get(m.id), ats = m.thread.map((e) => e.f + e.at);
      sn["m:" + m.id] = ats;
      const wait = L ? L.thread.filter((e) => e.f === "s" && !ats.includes("s" + e.at)) : [];
      out.set(m.id, Object.assign({}, m, { me: true, ns: L ? (nT(m) > nT(L) ? true : !!L.ns) : false, thread: m.thread.concat(wait) }));
    });
    d.msgs.forEach((m) => { if (m.me && !out.has(m.id) && !keys["s:" + m.id]) out.set(m.id, m); });
    d.msgs = [...out.values()];
    const lr = new Map(d.rooms.map((r) => [r.id, r]));
    d.rooms = s.rooms.map((r) => {
      const L = lr.get(r.id), ids = new Set(r.posts.map((p) => p.id));
      const wait = L ? L.posts.filter((p) => p.me && !ids.has(p.id) && !keys["q:" + p.id]) : [];
      return Object.assign(r, { posts: r.posts.map((p) => Object.assign(p, { me: !!keys["p:" + p.id] })).concat(wait) });
    });
    changed(before, d);
  }
  async function pushGuest() {
    const d = read(); if (!d) return;
    const keys = ls(KEYS) || {}, sn = sync.snap, base = "/p/" + sync.slug;
    const setK = (k, v) => { keys[k] = v; ls(KEYS, keys); };
    for (const m of d.msgs) if (m.me) {
      if (!keys["m:" + m.id]) setK("m:" + m.id, hex(crypto.getRandomValues(new Uint8Array(16))));
      if (!keys["s:" + m.id]) {
        await soft(call("POST", base + "/msgs", { id: m.id, key: keys["m:" + m.id], data: Object.assign(bare(m), { text: m.thread[0].t }) }));
        setK("s:" + m.id, 1); sn["m:" + m.id] = ["s" + m.thread[0].at];
      }
      const known = sn["m:" + m.id]; if (!known) continue;
      for (const e of m.thread) if (e.f === "s" && !known.includes("s" + e.at)) { await soft(call("POST", base + "/follow", { id: m.id, key: keys["m:" + m.id], text: e.t, at: e.at })); known.push("s" + e.at); }
    }
    for (const r of d.rooms) for (const p of r.posts) if (p.me && !keys["q:" + p.id]) { setK("p:" + p.id, 1); await soft(call("POST", base + "/posts", { rid: r.id, data: bare(p) })); setK("q:" + p.id, 1); }
    const t = d.teachers[0];
    if (t && sn.saved !== undefined) { let n = Math.min(3, (t.saved || 0) - sn.saved); while (n-- > 0) { await soft(call("POST", base + "/saved", {})); sn.saved++; } }
  }

  async function tick(pull) {
    if (!sync.mode) return;
    if (sync.busy) { sync.again = true; return; }
    sync.busy = true;
    try {
      if (sync.mode === "t") { await pushOwner(); if (pull) mergeOwner(await call("GET", "/me", undefined, (ls(TOK) || {}).token)); }
      else { await pushGuest(); if (pull) mergeGuest(await call("POST", "/p/" + sync.slug + "/sync", { keys: myKeys() })); }
      sync.fails = 0;
    } catch (e) {
      if (e && e.status === 401 && sync.mode === "t") { ls(TOK, null); const d = db(); d.session = null; write(d); location.href = "start#login"; return; }
      if (++sync.fails === 3) toast("ارتباط با سرور قطع شده؛ دوباره تلاش می‌کنم.");
    }
    sync.busy = false;
    if (sync.again) { sync.again = false; tick(false); }
  }
  const kick = () => { clearTimeout(kick.h); kick.h = setTimeout(() => tick(false), 150); };
  const flush = () => { clearTimeout(kick.h); return tick(false); };
  function loop(ms) {
    setInterval(() => { if (!document.hidden) tick(true); }, ms);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(true); });
  }
  function enter(r) {
    const d = db(), id = r.teacher.id;
    d.teachers = d.teachers.filter((t) => t.id !== id && t.slug !== r.teacher.slug).concat([r.teacher]);
    d.msgs = d.msgs.filter((m) => m.tid !== id).concat(r.msgs);
    d.rooms = d.rooms.filter((x) => x.tid !== id).concat(r.rooms);
    d.session = id; write(d);
  }
  async function signupSrv(o, password) {
    const r = await call("POST", "/signup", { password, teacher: { slug: o.slug, name: o.name, subject: o.subject, bio: "سوال، نتیجه یا هر چیزی درباره‌ی کلاس رو از همین‌جا بفرست.", topics: [], levels: grades.slice(), faq: defFaq(), quick: defQuick(), from: 10, to: 22 } });
    ls(TOK, { tid: r.teacher.id, token: r.token }); enter(r);
  }
  async function loginSrv(slug, password) {
    const r = await call("POST", "/login", { slug, password });
    ls(TOK, { tid: r.tid, token: r.token }); enter(await call("GET", "/me", undefined, r.token));
  }
  function logoutSrv() { const tok = ls(TOK); if (tok) { call("POST", "/logout", undefined, tok.token).catch(() => {}); ls(TOK, null); } sync.mode = ""; }
  async function bootPanel() {
    const d = db(), tok = ls(TOK), t = d.teachers.find((x) => x.id === d.session);
    if (!t || !t.srv) return;
    if (!tok || tok.tid !== t.id) { d.session = null; write(d); return; }
    sync.mode = "t"; sync.tid = t.id;
    try { mergeOwner(await call("GET", "/me", undefined, tok.token)); }
    catch (e) { if (e && e.status === 401) { ls(TOK, null); d.session = null; write(d); sync.mode = ""; return; } }
    loop(8000);
  }
  async function bootPage(slug) {
    if (!slug || !/^[a-z0-9-]{3,20}$/.test(slug)) return;
    const local = db().teachers.find((t) => t.slug === slug);
    if (local && !local.srv) return;
    const key = "cy_p_" + slug; let s = null;
    try { s = await call("POST", "/p/" + slug + "/sync", { keys: myKeys() }); }
    catch (e) { if (e && e.status === 404) return; if (!localStorage.getItem(key)) { sync.down = true; return; } }
    KEY = key; sync.mode = "s"; sync.slug = slug;
    if (s) mergeGuest(s);
    loop(10000);
  }

  window.CY = { sync, gone, flush, signupSrv, loginSrv, logoutSrv, bootPanel, bootPage, fa, esc, h, raw, icon, kinds, grades, days, modes, enroll, db, save, reset, signup, hash, salt, post, mkRoom, toman, send, reply, first, lastT, away, status, guard, LIMIT, ping, askNotify, canNotify, badge, ago, dur, code, avatar, words, toast, D, H };
})();
