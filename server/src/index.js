// Classyar API: accounts, messages, channels and groups on Cloudflare Workers + D1.
const ORIGINS = ["https://shivawebrank.github.io", "http://localhost:4399", "http://[::1]:4399", "http://localhost:4321"];
const KINDS = ["q", "result", "pay", "other"];
const STATUSES = ["new", "answered", "archived"];
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const rnd = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
const num = (v, lo, hi, def) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : def; };
const list = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
const when = (v) => { const x = Number(v), now = Date.now(); return Number.isFinite(x) && Math.abs(x - now) < 400 * 864e5 ? Math.round(x) : now; };
const links = (s) => (String(s).match(/(https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{4,})/gi) || []).length;

class E extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

async function pbk(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
async function body(req, max) {
  const s = await req.text();
  if (s.length > (max || 100000)) throw new E(413, "big");
  try { return JSON.parse(s || "{}") || {}; } catch (e) { throw new E(400, "json"); }
}
async function limit(env, req, name, max, sec) {
  const k = await sha(name + "|" + (req.headers.get("CF-Connecting-IP") || "x"));
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT n,t FROM hits WHERE k=?").bind(k).first();
  if (!row || now - row.t > sec) { await env.DB.prepare("INSERT INTO hits(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=1,t=excluded.t").bind(k, now).run(); return; }
  if (row.n >= max) throw new E(429, "slow");
  await env.DB.prepare("UPDATE hits SET n=n+1 WHERE k=?").bind(k).run();
}
async function auth(env, req) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!t) throw new E(401, "auth");
  const r = await env.DB.prepare("SELECT tid FROM sessions WHERE th=?").bind(await sha(t)).first();
  if (!r) throw new E(401, "auth");
  return r.tid;
}
async function session(env, tid) {
  const token = rnd(32);
  await env.DB.prepare("INSERT INTO sessions(th,tid,created) VALUES(?,?,?)").bind(await sha(token), tid, Date.now()).run();
  return token;
}

function cleanT(x, base) {
  x = x || {};
  const t = {
    id: base.id, slug: base.slug, srv: true, pass: "srv", fresh: !!x.fresh,
    name: str(x.name, 60).trim() || base.name || "", subject: str(x.subject, 60), bio: str(x.bio, 400),
    topics: list(x.topics, 40).map((v) => str(v, 40)), levels: list(x.levels, 20).map((v) => str(v, 40)),
    faq: list(x.faq, 40).map((f) => ({ q: str(f && f.q, 200), a: str(f && f.a, 1500) })),
    quick: list(x.quick, 40).map((v) => str(v, 1500)),
    from: num(x.from, 0, 23, 10), to: num(x.to, 1, 24, 22), quiet: !!x.quiet, seen: num(x.seen, 0, 9e15, 0),
    saved: base.saved || 0, created: base.created
  };
  if (x.enroll) t.enroll = { on: str(x.enroll.on, 1500), off: str(x.enroll.off, 1500) };
  return t;
}
const entry = (e) => ({ f: e.f === "t" ? "t" : "s", t: str(e.t, 1500), at: num(e.at, 0, 9e15, Date.now()) });
function mergeThread(base, inc) {
  const out = base.map(entry), seen = new Set(out.map((e) => e.f + e.at));
  list(inc, 300).forEach((e) => { if (e && e.f === "t" && !seen.has("t" + Number(e.at))) { out.push(entry(e)); seen.add("t" + Number(e.at)); } });
  return out.sort((a, b) => a.at - b.at).slice(0, 300);
}
function cleanM(x, base) {
  return Object.assign({}, base, {
    status: STATUSES.includes(x.status) ? x.status : base.status, topic: str(x.topic, 60),
    nt: !!x.nt, ns: !!x.ns, readAt: num(x.readAt, 0, 9e15, 0), spam: !!x.spam, star: !!x.star, wall: !!x.wall, pub: !!x.pub,
    thread: mergeThread(base.thread, x.thread)
  });
}
function newM(x, id, tid) {
  const at = when(x.at), text = str(x.text != null ? x.text : x.thread && x.thread[0] && x.thread[0].t, 1500);
  return {
    id, tid, at, kind: KINDS.includes(x.kind) ? x.kind : "other", name: str(x.name, 60).trim(), grade: str(x.grade, 40),
    topic: str(x.topic, 60), exam: str(x.exam, 80), score: str(x.score, 80), file: str(x.file, 120),
    status: "new", nt: true, ns: false, readAt: 0, spam: !!x.spam || links(text) >= 2, star: false, wall: false, pub: false,
    thread: [{ f: "s", t: text, at }]
  };
}
const cleanR = (x, id, tid) => ({ id, tid, type: x.type === "group" ? "group" : "channel", name: str(x.name, 60).trim() || "بدون نام", seenT: num(x.seenT, 0, 9e15, Date.now()) });
const cleanP = (x, by) => ({ id: num(x.id, 1, 9e15, 0), by, name: str(x.name, 60).trim(), text: str(x.text, 1500), file: by === "t" ? str(x.file, 120) : "", price: by === "t" ? num(x.price, 0, 1e10, 0) : 0, at: when(x.at) });

// What a visitor may see of someone else's message.
function publicM(m) {
  const lastT = [...m.thread].reverse().find((e) => e.f === "t");
  return {
    id: m.id, tid: m.tid, at: m.at, kind: m.kind, name: m.wall ? m.name : "", grade: m.wall ? m.grade : "", topic: m.topic,
    exam: m.wall ? m.exam : "", score: m.wall ? m.score : "", file: "", status: m.status, nt: false, ns: false, readAt: 0, spam: false, star: false,
    wall: !!m.wall, pub: !!m.pub, thread: lastT && m.pub ? [m.thread[0], lastT] : [m.thread[0]]
  };
}
async function roomsOf(env, tid) {
  const rs = (await env.DB.prepare("SELECT data FROM rooms WHERE tid=?").bind(tid).all()).results.map((r) => JSON.parse(r.data));
  const ps = (await env.DB.prepare("SELECT rid,data FROM posts WHERE tid=? ORDER BY id").bind(tid).all()).results;
  rs.forEach((r) => { r.posts = ps.filter((p) => p.rid === r.id).map((p) => JSON.parse(p.data)).sort((a, b) => a.at - b.at); });
  return rs;
}
async function teacherBySlug(env, slug) {
  const r = await env.DB.prepare("SELECT id,data FROM teachers WHERE slug=?").bind(str(slug, 30).toLowerCase()).first();
  if (!r) throw new E(404, "none");
  return JSON.parse(r.data);
}
const putM = (env, m, key) => env.DB.prepare("INSERT INTO msgs(id,tid,key,pub,wall,data) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET pub=excluded.pub,wall=excluded.wall,data=excluded.data").bind(m.id, m.tid, key, m.pub ? 1 : 0, m.wall ? 1 : 0, JSON.stringify(m)).run();

async function route(req, env) {
  const url = new URL(req.url), p = url.pathname.split("/").filter(Boolean), M = req.method, DB = env.DB;
  const is = (m, ...parts) => M === m && p.length === parts.length && parts.every((x, i) => x === "*" || x === p[i]);

  if (is("GET")) return { ok: true, name: "classyar" };

  if (is("POST", "signup")) {
    await limit(env, req, "signup", 5, 86400);
    const b = await body(req), t = b.teacher || {}, slug = str(t.slug, 30);
    if (!/^[a-z0-9-]{3,20}$/.test(slug)) throw new E(400, "slug");
    if (str(b.password, 200).length < 6) throw new E(400, "password");
    if (!str(t.name, 60).trim()) throw new E(400, "name");
    if (await DB.prepare("SELECT 1 FROM teachers WHERE slug=?").bind(slug).first()) throw new E(409, "taken");
    const id = "u" + rnd(6), salt = rnd(16), now = Date.now();
    const data = cleanT(t, { id, slug, name: "", saved: 0, created: now });
    data.fresh = true;
    const rooms = [cleanR({ type: "channel", name: "اطلاعیه‌های کلاس" }, id + "-c", id), cleanR({ type: "group", name: "گروه کلاس" }, id + "-g", id)];
    await DB.batch([
      DB.prepare("INSERT INTO teachers(id,slug,salt,hash,data,created) VALUES(?,?,?,?,?,?)").bind(id, slug, salt, await pbk(str(b.password, 200), salt), JSON.stringify(data), now),
      ...rooms.map((r) => DB.prepare("INSERT INTO rooms(id,tid,data) VALUES(?,?,?)").bind(r.id, id, JSON.stringify(r)))
    ]);
    return { token: await session(env, id), teacher: data, msgs: [], rooms: rooms.map((r) => Object.assign({ posts: [] }, r)) };
  }

  if (is("POST", "login")) {
    await limit(env, req, "login", 12, 600);
    const b = await body(req);
    const r = await DB.prepare("SELECT id,salt,hash FROM teachers WHERE slug=?").bind(str(b.slug, 30).toLowerCase()).first();
    if (!r) throw new E(404, "none");
    if ((await pbk(str(b.password, 200), r.salt)) !== r.hash) throw new E(403, "wrong");
    return { token: await session(env, r.id), tid: r.id };
  }

  if (is("POST", "logout")) {
    const t = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    if (t) await DB.prepare("DELETE FROM sessions WHERE th=?").bind(await sha(t)).run();
    return { ok: true };
  }

  // ---- account owner (needs a session token) ----
  if (p[0] === "me" || p[0] === "msgs" || p[0] === "rooms" || p[0] === "posts") {
    const tid = await auth(env, req);
    const row = await DB.prepare("SELECT data FROM teachers WHERE id=?").bind(tid).first();
    if (!row) throw new E(401, "auth");
    const T = JSON.parse(row.data);

    if (is("GET", "me")) {
      const msgs = (await DB.prepare("SELECT data FROM msgs WHERE tid=? ORDER BY id").bind(tid).all()).results.map((r) => JSON.parse(r.data));
      return { teacher: T, msgs, rooms: await roomsOf(env, tid) };
    }
    if (is("PUT", "me")) {
      const data = cleanT((await body(req)).data, T);
      await DB.prepare("UPDATE teachers SET data=? WHERE id=?").bind(JSON.stringify(data), tid).run();
      return { teacher: data };
    }
    if (is("PUT", "msgs", "*")) {
      const r = await DB.prepare("SELECT key,data FROM msgs WHERE id=? AND tid=?").bind(+p[1], tid).first();
      if (!r) throw new E(404, "none");
      const m = cleanM((await body(req)).data || {}, JSON.parse(r.data));
      await putM(env, m, r.key);
      return { msg: m };
    }
    if (is("DELETE", "msgs", "*")) { await DB.prepare("DELETE FROM msgs WHERE id=? AND tid=?").bind(+p[1], tid).run(); return { ok: true }; }
    if (is("PUT", "rooms", "*")) {
      const id = str(p[1], 60);
      if (!id.startsWith(tid + "-")) throw new E(403, "owner");
      const n = await DB.prepare("SELECT COUNT(*) n FROM rooms WHERE tid=?").bind(tid).first();
      if (n.n >= 30 && !(await DB.prepare("SELECT 1 FROM rooms WHERE id=?").bind(id).first())) throw new E(429, "many");
      const r = cleanR((await body(req)).data || {}, id, tid);
      await DB.prepare("INSERT INTO rooms(id,tid,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").bind(id, tid, JSON.stringify(r)).run();
      return { room: r };
    }
    if (is("DELETE", "rooms", "*")) {
      await DB.batch([DB.prepare("DELETE FROM rooms WHERE id=? AND tid=?").bind(p[1], tid), DB.prepare("DELETE FROM posts WHERE rid=? AND tid=?").bind(p[1], tid)]);
      return { ok: true };
    }
    if (is("POST", "posts")) {
      const b = await body(req);
      if (!(await DB.prepare("SELECT 1 FROM rooms WHERE id=? AND tid=?").bind(str(b.rid, 60), tid).first())) throw new E(404, "none");
      const post = cleanP(b.data || {}, "t"); post.name = T.name;
      if (!post.id) throw new E(400, "id");
      await DB.prepare("INSERT OR IGNORE INTO posts(id,rid,tid,data) VALUES(?,?,?,?)").bind(post.id, b.rid, tid, JSON.stringify(post)).run();
      return { post };
    }
    if (is("DELETE", "posts", "*")) { await DB.prepare("DELETE FROM posts WHERE id=? AND tid=?").bind(+p[1], tid).run(); return { ok: true }; }
    throw new E(404, "route");
  }

  // ---- visitors of a page (no account) ----
  if (p[0] === "p" && p[1]) {
    const T = await teacherBySlug(env, p[1]);

    if (is("POST", "p", "*", "sync")) {
      const keys = list((await body(req)).keys, 90).map((k) => str(k, 80)).filter(Boolean);
      const pubs = (await DB.prepare("SELECT data FROM msgs WHERE tid=? AND (pub=1 OR wall=1) ORDER BY id DESC LIMIT 300").bind(T.id).all()).results.map((r) => publicM(JSON.parse(r.data)));
      let mine = [];
      if (keys.length) mine = (await DB.prepare("SELECT data FROM msgs WHERE tid=? AND key IN (" + keys.map(() => "?").join(",") + ")").bind(T.id, ...keys).all()).results.map((r) => JSON.parse(r.data));
      return { teacher: T, msgs: pubs, mine, rooms: await roomsOf(env, T.id) };
    }
    if (is("POST", "p", "*", "msgs")) {
      const b = await body(req), id = num(b.id, 1, 9e15, 0), key = str(b.key, 80);
      if (!id || key.length < 16) throw new E(400, "id");
      const old = await DB.prepare("SELECT key,tid FROM msgs WHERE id=?").bind(id).first();
      if (old) { if (old.key === key && old.tid === T.id) return { ok: true }; throw new E(409, "taken"); }
      await limit(env, req, "msg", 8, 600);
      const n = await DB.prepare("SELECT COUNT(*) n FROM msgs WHERE tid=?").bind(T.id).first();
      if (n.n >= 5000) throw new E(429, "full");
      const m = newM(b.data || {}, id, T.id);
      if (!m.name) throw new E(400, "name");
      await putM(env, m, key);
      return { msg: m };
    }
    if (is("POST", "p", "*", "follow")) {
      const b = await body(req), text = str(b.text, 1500).trim();
      const r = await DB.prepare("SELECT key,data FROM msgs WHERE id=? AND tid=?").bind(num(b.id, 1, 9e15, 0), T.id).first();
      if (!r || r.key !== str(b.key, 80)) throw new E(404, "none");
      if (!text) throw new E(400, "text");
      const m = JSON.parse(r.data), at = when(b.at);
      if (!m.thread.some((e) => e.f === "s" && e.at === at)) {
        await limit(env, req, "follow", 30, 600);
        if (m.thread.length >= 300) throw new E(429, "full");
        m.thread.push({ f: "s", t: text, at }); m.thread.sort((a, c) => a.at - c.at);
        m.status = "new"; m.nt = true; m.readAt = 0;
        await putM(env, m, r.key);
      }
      return { msg: m };
    }
    if (is("POST", "p", "*", "posts")) {
      const b = await body(req);
      const r = await DB.prepare("SELECT data FROM rooms WHERE id=? AND tid=?").bind(str(b.rid, 60), T.id).first();
      if (!r) throw new E(404, "none");
      if (JSON.parse(r.data).type !== "group") throw new E(403, "channel");
      const post = cleanP(b.data || {}, "s");
      if (!post.id || !post.name || !post.text) throw new E(400, "data");
      if (!(await DB.prepare("SELECT 1 FROM posts WHERE id=?").bind(post.id).first())) {
        await limit(env, req, "post", 30, 600);
        await DB.prepare("INSERT OR IGNORE INTO posts(id,rid,tid,data) VALUES(?,?,?,?)").bind(post.id, b.rid, T.id, JSON.stringify(post)).run();
      }
      return { post };
    }
    if (is("POST", "p", "*", "saved")) {
      await limit(env, req, "saved", 30, 600);
      T.saved = (T.saved || 0) + 1;
      await DB.prepare("UPDATE teachers SET data=? WHERE id=?").bind(JSON.stringify(T), T.id).run();
      return { saved: T.saved };
    }
  }
  throw new E(404, "route");
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
      "Access-Control-Max-Age": "86400", Vary: "Origin"
    };
    const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, cors) });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try { return json(await route(req, env)); }
    catch (e) {
      if (e instanceof E) return json({ error: e.code }, e.status);
      console.error(e && e.stack || e);
      return json({ error: "server" }, 500);
    }
  }
};
