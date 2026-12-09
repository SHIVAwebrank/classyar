<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

$a = $_GET['a'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET') require_csrf();

try {
  switch ($a) {
    case 'state':            if ($method !== 'GET') fail('روش نامعتبر.', 405); out(state(require_user()));
    case 'directory':        if ($method !== 'GET') fail('روش نامعتبر.', 405); do_directory(); break;
    case 'reserve':          post_only(); do_reserve(); break;
    case 'register_student': post_only(); do_register_student(); break;
    case 'request_join':     post_only(); do_request_join(require_user()); break;
    case 'login':            post_only(); do_login(); break;
    case 'login_student':    post_only(); do_login_student(); break;
    case 'login_teacher':    post_only(); do_login_teacher(); break;
    case 'register_admin':   post_only(); do_register_admin(); break;
    case 'upload':           post_only(); do_upload(require_user()); break;
    case 'file':             if ($method !== 'GET') fail('روش نامعتبر.', 405); do_file(require_user()); break;
    case 'logout':           post_only(); do_logout(); break;
    case 'change_password':  post_only(); do_change_password(require_user()); break;
    case 'act':              post_only(); do_act(require_user()); break;
    case 'leave_class':      post_only(); do_leave_class(require_user()); break;
    case 'switch_class':     post_only(); do_switch_class(require_user()); break;
    case 'create_class':     post_only(); do_create_class(require_user()); break;
    case 'push_subscribe':   post_only(); do_push_sub(require_user()); break;
    case 'push_unsubscribe': post_only(); do_push_unsub(require_user()); break;
    case 'push_pull':        if ($method !== 'GET') fail('روش نامعتبر.', 405); do_push_pull(require_user()); break;
    case 'class_info':       if ($method !== 'GET') fail('روش نامعتبر.', 405); do_class_info(); break;
    default: fail('پیدا نشد.', 404);
  }
} catch (PDOException $e) {
  error_log('classyar db: ' . $e->getMessage());
  fail('خطای سرور.', 500);
}

function do_push_sub(array $u): void {
  if (!push_enabled()) fail('اعلان گوشی تو این سرور روشن نیست.', 409);
  $b = body(); $ep = (string)($b['endpoint'] ?? '');
  if (!push_endpoint_ok($ep)) fail('این مرورگر پشتیبانی نمی‌شه.');
  $d = db();
  $d->prepare('INSERT INTO push_subs(user_id,endpoint,ts) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, ts = excluded.ts')->execute([(int)$u['id'], $ep, time()]);
  $n = $d->prepare('SELECT COUNT(*) FROM push_subs WHERE user_id = ?'); $n->execute([(int)$u['id']]);
  if ((int)$n->fetchColumn() > 8) $d->prepare('DELETE FROM push_subs WHERE id IN (SELECT id FROM push_subs WHERE user_id = ? ORDER BY ts LIMIT 1)')->execute([(int)$u['id']]);
  out(['ok' => true]);
}
function do_push_unsub(array $u): void {
  $b = body(); db()->prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?')->execute([(string)($b['endpoint'] ?? ''), (int)$u['id']]);
  out(['ok' => true]);
}
/** سرویس‌ورکر بعد از دریافت اعلان صدا می‌زنه؛ متن خبرهای دو دقیقه‌ی اخیر همین کاربر. */
function do_push_pull(array $u): void {
  $s = db()->prepare('SELECT id, title, body FROM notifs WHERE user_id = ? AND ts > ? ORDER BY id DESC LIMIT 3'); $s->execute([(int)$u['id'], time() - 180]);
  out(['items' => $s->fetchAll()]);
}

/* ---------- ثبت‌نام و رزرو دوره (عمومی، بدون ورود) ---------- */
function course_held(int $id): int {
  $s = db()->prepare("SELECT COUNT(*) FROM reservations WHERE course_id = ? AND status IN ('new','confirmed')"); $s->execute([$id]); return (int)$s->fetchColumn();
}
/** دوره‌های بازِ ثبت‌نام. left = جای خالی؛ null یعنی ظرفیت نامحدوده. */
function public_courses(): array {
  $o = [];
  foreach (db()->query("SELECT id, title, kind, teacher, info, cap FROM courses WHERE open = 1 ORDER BY id DESC LIMIT 40")->fetchAll() as $c) {
    $cap = (int)$c['cap'];
    $o[] = ['id' => (int)$c['id'], 'title' => $c['title'], 'kind' => $c['kind'], 'teacher' => $c['teacher'], 'info' => $c['info'], 'left' => $cap > 0 ? max(0, $cap - course_held((int)$c['id'])) : null];
  }
  return $o;
}
function do_reserve(): void {
  $b = body(); $d = db();
  if (trim((string)($b['website'] ?? '')) !== '') out(['ok' => true, 'status' => 'new']);   // تله‌ی ربات
  $ip = client_ip(); throttle("rsv|$ip", 8, 3600);
  $cid = (int)($b['course_id'] ?? 0); $c = null;
  if ($cid) { $s = $d->prepare('SELECT * FROM courses WHERE id = ? AND open = 1'); $s->execute([$cid]); $c = $s->fetch(); if (!$c) fail('ثبت‌نام این دوره بسته شده یا پیدا نشد.', 404); }
  $name = str($b['name'] ?? '', 40, 2); $family = str($b['family'] ?? '', 40, 2); $phone = clean_phone((string)($b['phone'] ?? ''));
  if ($phone === '') fail('شمارهٔ تلفنت رو بنویس تا آموزشگاه بتونه باهات تماس بگیره.');
  $email = clean_email((string)($b['email'] ?? '')); $msg = str($b['message'] ?? '', 500);
  $m = (string)($b['mode'] ?? ''); $mode = ($c && $c['kind'] !== 'both') ? (string)$c['kind'] : $m;
  if (!in_array($mode, ['in', 'online'], true)) fail('نوع کلاس رو انتخاب کن: حضوری یا آنلاین.');
  $x = $d->prepare("SELECT 1 FROM reservations WHERE course_id = ? AND phone = ? AND status <> 'cancelled'"); $x->execute([$cid, $phone]);
  if ($x->fetchColumn()) fail('با این شماره قبلاً ثبت‌نام کردی. آموزشگاه باهات تماس می‌گیره.', 409);
  note_attempt("rsv|$ip");
  $status = ($c && (int)$c['cap'] > 0 && course_held($cid) >= (int)$c['cap']) ? 'wait' : 'new';
  $d->prepare('INSERT INTO reservations(course_id, name, family, email, phone, message, mode, status, ts) VALUES(?,?,?,?,?,?,?,?,?)')->execute([$cid, $name, $family, $email, $phone, $msg, $mode, $status, time()]);
  foreach ($d->query("SELECT id FROM users WHERE role = 'admin' LIMIT 20")->fetchAll() as $a)
    notify_user((int)$a['id'], $status === 'wait' ? 'ثبت‌نام جدید (لیست انتظار)' : 'ثبت‌نام جدید', $name . ' ' . $family . ($c ? ' برای «' . $c['title'] . '»' : '') . ' ثبت‌نام کرد. تلفن: ' . $phone);
  out(['ok' => true, 'status' => $status, 'title' => $c ? $c['title'] : '']);
}
function post_only(): void { if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail('روش نامعتبر.', 405); }

function find_class(string $code): ?array {
  $s = db()->prepare('SELECT * FROM classes WHERE code = ?'); $s->execute([strtoupper(trim($code))]);
  $c = $s->fetch(); return $c ?: null;
}

function teacher_name(array $c): string {
  if (empty($c['teacher_id'])) return '';
  $s = db()->prepare('SELECT display FROM users WHERE id = ?'); $s->execute([$c['teacher_id']]); return (string)$s->fetchColumn();
}

function do_class_info(): void {
  $c = find_class((string)($_GET['code'] ?? ''));
  if (!$c) fail('این کد کلاس پیدا نشد.', 404);
  out(['name' => $c['name'], 'teacher' => teacher_name($c)]);
}

function add_member(int $uid, int $cid): void {
  db()->prepare('INSERT OR IGNORE INTO memberships(user_id, class_id, joined) VALUES(?,?,?)')->execute([$uid, $cid, time()]);
}

function dir_data(): array {
  $d = db(); $out = [];
  $s = $d->query("SELECT u.id, u.display, c.id AS cid, c.name FROM classes c JOIN users u ON u.id = c.teacher_id WHERE u.role='teacher' ORDER BY u.display, c.name");
  foreach ($s->fetchAll() as $r) { $t = (int)$r['id']; if (!isset($out[$t])) $out[$t] = ['teacher_id' => $t, 'name' => $r['display'], 'classes' => []]; $out[$t]['classes'][] = ['id' => (int)$r['cid'], 'name' => $r['name']]; }
  return array_values($out);
}
function do_directory(): void {
  $n = db()->query("SELECT COUNT(*) FROM users WHERE role='admin'")->fetchColumn();
  out(['teachers' => dir_data(), 'needs_admin' => (int)$n === 0, 'notice' => site_notice(), 'closed' => closed_today(), 'courses' => public_courses()]);
}

function new_student_fields(array $b): array {
  $nick = str($b['nick'] ?? '', 20, 3);
  if (!preg_match('/^[\p{L}\p{N}_.-]+$/u', $nick)) fail('نام کاربری فقط حرف، عدد و _ . - داشته باشه (بدون فاصله).');
  $pass = (string)($b['pass'] ?? ''); check_pass($pass);
  return ['nick' => $nick, 'name' => str($b['name'] ?? '', 40, 2), 'pass' => $pass, 'phone' => clean_phone((string)($b['phone'] ?? '')), 'email' => clean_email((string)($b['email'] ?? ''))];
}

/** دانش‌آموز درخواست عضویت می‌فرسته؛ تا تأیید معلم نمی‌تونه وارد بشه. */
function do_register_student(): void {
  $b = body(); $ip = client_ip();
  throttle("reg|$ip", 10, 3600); note_attempt("reg|$ip");
  $d = db(); $cid = (int)($b['class_id'] ?? 0);
  $c = $d->prepare('SELECT * FROM classes WHERE id = ? AND teacher_id IS NOT NULL'); $c->execute([$cid]); $c = $c->fetch();
  if (!$c) fail('این درس پیدا نشد. یه درس از لیست انتخاب کن.', 404);
  $f = new_student_fields($b); $login = mb_strtolower($f['nick']);
  $s = $d->prepare("SELECT 1 FROM users WHERE role='student' AND login = ?"); $s->execute([$login]);
  if ($s->fetch()) fail('این نام کاربری قبلاً گرفته شده. اگه خودتی، وارد شو و از «کلاس‌های من» کلاس جدید بخواه؛ وگرنه یه اسم دیگه بزن.', 409);
  $d->beginTransaction();
  $d->prepare("INSERT INTO users(role, login, display, pass_hash, created, email, phone, status) VALUES('student',?,?,?,?,?,?, 'pending')")
    ->execute([$login, $f['name'], password_hash($f['pass'], PASSWORD_DEFAULT), time(), $f['email'], $f['phone']]);
  $uid = (int)$d->lastInsertId();
  $d->prepare('INSERT INTO join_requests(user_id, class_id, ts) VALUES(?,?,?)')->execute([$uid, $cid, time()]);
  $d->commit();
  notify_new_request((int)$c['teacher_id'], $f['name'], $c['name']);
  out(['ok' => true, 'pending' => true, 'class' => $c['name'], 'teacher' => teacher_name($c)]);
}

function notify_new_request(int $teacherId, string $who, string $className): void {
  notify_user($teacherId, 'درخواست عضویت جدید', "$who می‌خواد وارد کلاس «$className» بشه. از بخش «بچه‌ها» تأییدش کن.");
}

function do_request_join(array $u): void {
  if ($u['role'] !== 'student') fail('فقط دانش‌آموز می‌تونه درخواست عضویت بفرسته.', 403);
  $b = body(); $d = db(); $cid = (int)($b['class_id'] ?? 0); throttle('rj|' . $u['id'], 15, 3600); note_attempt('rj|' . $u['id']);
  $c = $d->prepare('SELECT * FROM classes WHERE id = ? AND teacher_id IS NOT NULL'); $c->execute([$cid]); $c = $c->fetch();
  if (!$c) fail('این درس پیدا نشد.', 404);
  if (in_array($cid, user_class_ids($u), true)) fail('تو این کلاس هستی.', 409);
  $d->prepare('INSERT OR IGNORE INTO join_requests(user_id, class_id, ts) VALUES(?,?,?)')->execute([$u['id'], $cid, time()]);
  notify_new_request((int)$c['teacher_id'], $u['display'] ?: $u['login'], $c['name']);
  out(['ok' => true]);
}

function do_login_student(): void {
  $b = body(); $ip = client_ip();
  $nick = mb_strtolower(str($b['nick'] ?? '', 20)); $pass = (string)($b['pass'] ?? '');
  $key = "ls|$ip|$nick"; throttle($key);
  $d = db(); $s = $d->prepare("SELECT * FROM users WHERE role='student' AND login = ?"); $s->execute([$nick]); $u = $s->fetch();
  if (!$u || !password_verify($pass, $u['pass_hash'])) { note_attempt($key); fail('نام کاربری یا رمز درست نیست.', 401); }
  if ($u['status'] === 'pending') {
    $n = $d->prepare('SELECT COUNT(*) FROM join_requests WHERE user_id = ?'); $n->execute([$u['id']]);
    fail((int)$n->fetchColumn() > 0 ? 'درخواستت هنوز تأیید نشده. وقتی معلم یا مدیر تأیید کنه می‌تونی وارد بشی.' : 'درخواستت رد شده. دوباره درخواست بده یا با معلم حرف بزن.', 403);
  }
  clear_attempts($key); start_session((int)$u['id']); out(['ok' => true]);
}

/** یه ورود برای همه: اول معلم/مدیر، بعد دانش‌آموز. */
function do_login(): void {
  $b = body(); $ip = client_ip(); $login = mb_strtolower(str($b['user'] ?? '', 30)); $pass = (string)($b['pass'] ?? '');
  $key = "lg|$ip|$login"; throttle($key); $d = db();
  $s = $d->prepare("SELECT * FROM users WHERE role IN ('teacher','admin') AND login = ? ORDER BY role LIMIT 1"); $s->execute([$login]); $u = $s->fetch();
  if ($u && password_verify($pass, $u['pass_hash'])) { clear_attempts($key); start_session((int)$u['id']); out(['ok' => true, 'role' => $u['role']]); }
  $s = $d->prepare("SELECT * FROM users WHERE role='student' AND login = ?"); $s->execute([$login]); $u = $s->fetch();
  if (!$u || !password_verify($pass, $u['pass_hash'])) { note_attempt($key); fail('نام کاربری یا رمز درست نیست.', 401); }
  if ($u['status'] === 'pending') {
    $n = $d->prepare('SELECT COUNT(*) FROM join_requests WHERE user_id = ?'); $n->execute([$u['id']]);
    fail((int)$n->fetchColumn() > 0 ? 'درخواستت هنوز تأیید نشده. وقتی معلم یا مدیر تأیید کنه می‌تونی وارد بشی.' : 'درخواستت رد شده. دوباره ثبت‌نام کن یا با معلمت حرف بزن.', 403);
  }
  clear_attempts($key); start_session((int)$u['id']); out(['ok' => true, 'role' => 'student']);
}

function do_login_teacher(): void {
  $b = body(); $ip = client_ip(); $login = strtolower(str($b['user'] ?? '', 30)); $pass = (string)($b['pass'] ?? '');
  $key = "lt|$ip|$login"; throttle($key);
  $s = db()->prepare("SELECT * FROM users WHERE role IN ('teacher','admin') AND login = ? ORDER BY role LIMIT 1"); $s->execute([$login]); $u = $s->fetch();
  if (!$u || !password_verify($pass, $u['pass_hash'])) { note_attempt($key); fail('نام کاربری یا رمز درست نیست.', 401); }
  clear_attempts($key); start_session((int)$u['id']); out(['ok' => true]);
}

/** فقط وقتی هنوز هیچ مدیری نیست، با «کلید راه‌اندازی» می‌شه مدیر ساخت. */
function do_register_admin(): void {
  $b = body(); $ip = client_ip(); throttle("ra|$ip", 5, 3600); note_attempt("ra|$ip");
  if ((int)db()->query("SELECT COUNT(*) FROM users WHERE role='admin'")->fetchColumn() > 0) fail('مدیر قبلاً ساخته شده.', 403);
  $inv = (string)(cfg()['teacher_invite'] ?? '');
  if ($inv === '' || $inv === 'CHANGE-ME-LONG-RANDOM' || !hash_equals($inv, (string)($b['invite'] ?? ''))) fail('کلید راه‌اندازی درست نیست.', 403);
  $uid = create_admin((string)($b['user'] ?? ''), (string)($b['pass'] ?? ''), (string)($b['display'] ?? ''));
  start_session($uid); out(['ok' => true]);
}

function change_active(int $cid): void {
  $t = (string)($_COOKIE['cy_s'] ?? ''); $h = hash('sha256', $t);
  db()->prepare('UPDATE sessions SET class_id = ? WHERE token_hash = ?')->execute([$cid, $h]);
  db()->prepare('UPDATE users SET last_class = ? WHERE id = (SELECT user_id FROM sessions WHERE token_hash = ?)')->execute([$cid, $h]);
}
function do_leave_class(array $u): void {
  if ($u['role'] !== 'student') fail('فقط دانش‌آموز می‌تونه از کلاس بیرون بره.', 403);
  $b = body(); db()->prepare('DELETE FROM memberships WHERE user_id = ? AND class_id = ?')->execute([$u['id'], (int)($b['class_id'] ?? 0)]);
  out(['ok' => true]);
}
function do_switch_class(array $u): void {
  $b = body(); $cid = (int)($b['class_id'] ?? 0);
  if (!in_array($cid, user_class_ids($u), true)) fail('تو این کلاس نیستی.', 403);
  change_active($cid); out(['ok' => true]);
}
function do_create_class(array $u): void {
  need_teacher($u); $b = body();
  $n = db()->prepare('SELECT COUNT(*) FROM classes WHERE teacher_id = ?'); $n->execute([$u['id']]);
  if ((int)$n->fetchColumn() >= 20) fail('حداکثر ۲۰ کلاس می‌تونی داشته باشی.');
  $r = create_class((int)$u['id'], str($b['name'] ?? '', 60, 3));
  change_active($r['class_id']); out(['ok' => true, 'class_id' => $r['class_id']]);
}

function do_logout(): void {
  $t = $_COOKIE['cy_s'] ?? '';
  if (is_string($t) && preg_match('/^[a-f0-9]{64}$/', $t)) db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $t)]);
  setcookie('cy_s', '', ['expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
  out(['ok' => true]);
}

function do_change_password(array $u): void {
  $b = body(); $key = "cp|" . $u['id']; throttle($key, 6, 600);
  if (!password_verify((string)($b['old'] ?? ''), $u['pass_hash'])) { note_attempt($key); fail('رمز فعلی درست نیست.', 401); }
  $new = (string)($b['new'] ?? ''); check_pass($new);
  db()->prepare('UPDATE users SET pass_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $u['id']]);
  out(['ok' => true]);
}

/* ---------- وضعیت (state) ---------- */
function state(array $u): array {
  $r = state_inner($u); $r['notice'] = site_notice();
  if (!empty($u['real_id'])) { $r['helps'] = []; $r['me']['as'] = true; }
  return $r;
}
function state_inner(array $u): array {
  $d = db(); $T = $u['role'] === 'teacher'; $uid = (int)$u['id'];
  $me = ['role' => $u['role'], 'name' => $u['display'] !== '' ? $u['display'] : $u['login'], 'login' => $u['login'], 'email' => $u['email'], 'phone' => $u['phone']];
  if (push_enabled()) { $me['push'] = vapid_keys()['pub']; $pc = db()->prepare('SELECT COUNT(*) FROM push_subs WHERE user_id = ?'); $pc->execute([(int)$u['id']]); $me['push_n'] = (int)$pc->fetchColumn(); }
  if ($u['role'] === 'admin') return state_admin($u, $me);
  $todo = null;
  if ($T) { $me['remind'] = teacher_per_day($uid); $todo = teacher_todo($uid); }
  $reqs = [];
  if ($T) {
    $q = $d->prepare("SELECT r.id, r.ts, r.class_id, c.name AS cname, u.display, u.login, u.phone FROM join_requests r JOIN classes c ON c.id = r.class_id JOIN users u ON u.id = r.user_id WHERE c.teacher_id = ? ORDER BY r.ts"); $q->execute([$uid]);
    foreach ($q->fetchAll() as $r) $reqs[] = ['id' => (int)$r['id'], 'ts' => (int)$r['ts'], 'class_id' => (int)$r['class_id'], 'class' => $r['cname'], 'name' => $r['display'], 'login' => $r['login'], 'phone' => $r['phone']];
  } else {
    $q = $d->prepare("SELECT r.class_id, r.ts, c.name AS cname, t.display AS tname FROM join_requests r JOIN classes c ON c.id = r.class_id LEFT JOIN users t ON t.id = c.teacher_id WHERE r.user_id = ? ORDER BY r.ts"); $q->execute([$uid]);
    foreach ($q->fetchAll() as $r) $reqs[] = ['class_id' => (int)$r['class_id'], 'ts' => (int)$r['ts'], 'class' => $r['cname'], 'teacher' => (string)$r['tname']];
  }
  $list = [];
  foreach (user_class_ids($u) as $id) {
    $r = $d->query('SELECT * FROM classes WHERE id = ' . (int)$id)->fetch();
    $e = ['id' => (int)$id, 'name' => $r['name'], 'teacher' => teacher_name($r), 'active' => (int)$id === (int)$u['class_id']];
    if ($T) {
      $e['code'] = $r['code'];
      $w = $d->query('SELECT (SELECT COUNT(*) FROM questions WHERE class_id=' . (int)$id . ' AND approved=0) + (SELECT COUNT(*) FROM notes WHERE class_id=' . (int)$id . ' AND approved=0) + (SELECT COUNT(*) FROM answers a JOIN questions q ON q.id=a.question_id WHERE q.class_id=' . (int)$id . ' AND a.approved=0)')->fetchColumn();
      $e['wait'] = (int)$w;
      $e['req'] = count(array_filter($reqs, fn($r) => $r['class_id'] === (int)$id));
    }
    $list[] = $e;
  }
  if (!$u['class_id']) return ['me' => $me, 'classes' => $list, 'cls' => null, 'packs' => [], 'notes' => [], 'qs' => [], 'helps' => [], 'assigns' => [], 'requests' => $reqs, 'todo' => $todo];
  $cid = (int)$u['class_id'];
  $c = $d->query("SELECT * FROM classes WHERE id = $cid")->fetch();
  $closed = $c['closed'] !== '' ? json_decode($c['closed'], true) : null;

  $packs = [];
  $s = $d->prepare('SELECT * FROM packs WHERE class_id = ? ORDER BY ts DESC, id DESC'); $s->execute([$cid]);
  foreach ($s->fetchAll() as $p) {
    $it = $d->prepare('SELECT type, label, mb, url FROM pack_items WHERE pack_id = ? ORDER BY id'); $it->execute([$p['id']]);
    $items = array_map(fn($x) => ['type' => $x['type'], 'label' => $x['label'], 'mb' => $x['mb'] !== null ? (float)$x['mb'] : null, 'url' => $x['url']], $it->fetchAll());
    $packs[] = ['id' => (int)$p['id'], 'ts' => (int)$p['ts'], 'title' => $p['title'], 'items' => $items];
  }

  $notes = [];
  $s = $d->prepare('SELECT * FROM notes WHERE class_id = ? ORDER BY ts DESC'); $s->execute([$cid]);
  foreach ($s->fetchAll() as $n) {
    $mine = (int)$n['user_id'] === $uid;
    if (!$T && !$n['approved'] && !$mine) continue;
    $notes[] = ['id' => (int)$n['id'], 'ts' => (int)$n['ts'], 'title' => $n['title'], 'text' => $n['text'], 'url' => $n['approved'] || $T || $mine ? $n['url'] : '',
                'approved' => (int)$n['approved'], 'by_teacher' => (int)$n['by_teacher'], 'mine' => $mine];
  }

  $qs = [];
  $s = $d->prepare('SELECT * FROM questions WHERE class_id = ? ORDER BY pin DESC, ts DESC'); $s->execute([$cid]);
  $qrows = $s->fetchAll();
  $ans = [];
  if ($qrows) {
    $ids = implode(',', array_map(fn($q) => (int)$q['id'], $qrows));
    foreach ($d->query("SELECT * FROM answers WHERE question_id IN ($ids) ORDER BY best DESC, ts ASC")->fetchAll() as $a) $ans[(int)$a['question_id']][] = $a;
  }
  foreach ($qrows as $q) {
    $mine = (int)$q['user_id'] === $uid;
    if (!$T && !$q['approved'] && !$mine) continue;
    $al = [];
    foreach ($ans[(int)$q['id']] ?? [] as $a) {
      $am = (int)$a['user_id'] === $uid;
      if (!$T && !$a['approved'] && !$am) continue;
      $al[] = ['id' => (int)$a['id'], 'ts' => (int)$a['ts'], 'text' => $a['text'], 'img' => $a['img'], 'aud' => $a['aud'], 'approved' => (int)$a['approved'], 'best' => (int)$a['best'], 'teacher' => (int)$a['by_teacher'], 'mine' => $am];
    }
    $qs[] = ['id' => (int)$q['id'], 'ts' => (int)$q['ts'], 'title' => $q['title'], 'tag' => $q['tag'], 'text' => $q['text'], 'img' => $q['img'], 'aud' => $q['aud'],
             'approved' => (int)$q['approved'], 'pin' => (int)$q['pin'], 'mine' => $mine, 'answers' => $al];
  }

  $helps = [];
  $sql = $T ? 'SELECT * FROM helps WHERE class_id = ? ORDER BY done ASC, ts DESC' : 'SELECT * FROM helps WHERE class_id = ? AND user_id = ' . $uid . ' ORDER BY ts DESC';
  $s = $d->prepare($sql); $s->execute([$cid]);
  foreach ($s->fetchAll() as $h) $helps[] = ['id' => (int)$h['id'], 'ts' => (int)$h['ts'], 'need' => $h['need'], 'note' => $h['note'], 'contact' => $T ? $h['contact'] : '', 'reply' => $h['reply'], 'done' => (int)$h['done']];

  $assigns = [];
  $as = $d->prepare('SELECT * FROM assignments WHERE class_id = ? ORDER BY ts DESC, id DESC'); $as->execute([$cid]);
  $mem = [];
  if ($T) { $mm = $d->prepare("SELECT u.id, u.display, u.login FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.class_id = ?"); $mm->execute([$cid]); $mem = $mm->fetchAll(); }
  foreach ($as->fetchAll() as $a) {
    $e = ['id' => (int)$a['id'], 'title' => $a['title'], 'text' => $a['text'], 'due' => (int)$a['due'], 'ts' => (int)$a['ts']];
    $ss = $d->prepare('SELECT * FROM submissions WHERE assignment_id = ? ORDER BY ts'); $ss->execute([$a['id']]); $rows = $ss->fetchAll();
    $fmt = fn($r) => ['id' => (int)$r['id'], 'uid' => (int)$r['user_id'], 'text' => $r['text'], 'img' => $r['img'], 'aud' => $r['aud'], 'status' => $r['status'], 'feedback' => $r['feedback'], 'ts' => (int)$r['ts']];
    if ($T) {
      $by = []; foreach ($rows as $r) $by[(int)$r['user_id']] = $r;
      $e['subs'] = []; $e['missing'] = [];
      foreach ($mem as $m) { $nm = $m['display'] !== '' ? $m['display'] : $m['login'];
        if (isset($by[(int)$m['id']])) $e['subs'][] = $fmt($by[(int)$m['id']]) + ['name' => $nm]; else $e['missing'][] = $nm; }
    } else { foreach ($rows as $r) if ((int)$r['user_id'] === $uid) $e['mine'] = $fmt($r); }
    $assigns[] = $e;
  }

  $out = ['me' => $me, 'classes' => $list, 'assigns' => $assigns,
          'cls' => ['id' => $cid, 'teacher' => teacher_name($c), 'name' => $c['name'], 'notice' => $c['notice'], 'notice_ts' => (int)$c['notice_ts'], 'closed' => $closed],
          'packs' => $packs, 'notes' => $notes, 'qs' => $qs, 'helps' => $helps, 'requests' => $reqs, 'todo' => $todo];
  if ($T) {
    $out['cls']['code'] = $c['code'];
    $st = $d->prepare("SELECT u.id, u.display, u.login, u.phone, m.joined FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.class_id = ? ORDER BY m.joined DESC"); $st->execute([$cid]);
    $out['students'] = array_map(fn($x) => ['id' => (int)$x['id'], 'nick' => $x['display'] !== '' ? $x['display'] : $x['login'], 'login' => $x['login'], 'phone' => $x['phone'], 'created' => (int)$x['joined']], $st->fetchAll());
  }
  return $out;
}

function state_admin(array $u, array $me): array {
  $d = db(); $teachers = []; $students = [];
  foreach ($d->query("SELECT id, login, display, email, created FROM users WHERE role='teacher' ORDER BY display")->fetchAll() as $t) {
    $c = $d->prepare('SELECT c.id, c.name, (SELECT COUNT(*) FROM memberships m WHERE m.class_id = c.id) AS n FROM classes c WHERE c.teacher_id = ? ORDER BY c.id'); $c->execute([$t['id']]);
    $teachers[] = ['id' => (int)$t['id'], 'login' => $t['login'], 'name' => $t['display'], 'email' => $t['email'], 'classes' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'n' => (int)$x['n']], $c->fetchAll())];
  }
  foreach ($d->query("SELECT id, login, display, phone, email, status, created FROM users WHERE role='student' ORDER BY created DESC LIMIT 1500")->fetchAll() as $x) {
    $c = $d->prepare('SELECT c.name FROM memberships m JOIN classes c ON c.id = m.class_id WHERE m.user_id = ? ORDER BY c.id'); $c->execute([$x['id']]);
    $students[] = ['id' => (int)$x['id'], 'login' => $x['login'], 'name' => $x['display'], 'phone' => $x['phone'], 'email' => $x['email'], 'status' => $x['status'], 'classes' => array_column($c->fetchAll(), 'name')];
  }
  $reqs = [];
  foreach ($d->query("SELECT r.id, r.ts, c.name AS cname, t.display AS tname, u.display, u.login, u.phone FROM join_requests r JOIN classes c ON c.id = r.class_id JOIN users u ON u.id = r.user_id LEFT JOIN users t ON t.id = c.teacher_id ORDER BY r.ts")->fetchAll() as $r) $reqs[] = ['id' => (int)$r['id'], 'ts' => (int)$r['ts'], 'class' => $r['cname'], 'teacher' => (string)$r['tname'], 'name' => $r['display'], 'login' => $r['login'], 'phone' => $r['phone']];
  $cl = $d->query("SELECT c.id, c.name, u.display AS t FROM classes c LEFT JOIN users u ON u.id = c.teacher_id WHERE c.teacher_id IS NOT NULL ORDER BY u.display, c.name")->fetchAll();
  $courses = []; foreach ($d->query("SELECT id, title, kind, teacher, info, cap, open FROM courses ORDER BY id DESC")->fetchAll() as $c) { $c['id'] = (int)$c['id']; $c['cap'] = (int)$c['cap']; $c['open'] = (int)$c['open']; $c['held'] = course_held($c['id']); $courses[] = $c; }
  $resvs = array_map(fn($r) => ['id' => (int)$r['id'], 'course_id' => (int)$r['course_id'], 'name' => $r['name'], 'family' => $r['family'], 'email' => $r['email'], 'phone' => $r['phone'], 'message' => $r['message'], 'mode' => $r['mode'], 'status' => $r['status'], 'ts' => (int)$r['ts']], $d->query("SELECT id, course_id, name, family, email, phone, message, mode, status, ts FROM reservations ORDER BY id DESC LIMIT 800")->fetchAll());
  return ['me' => $me, 'courses' => $courses, 'resvs' => $resvs, 'reqs' => $reqs, 'classes' => [], 'cls' => null, 'packs' => [], 'notes' => [], 'qs' => [], 'helps' => [], 'teachers' => $teachers, 'students' => $students, 'feed' => admin_feed(), 'stats' => ['teachers' => count($teachers), 'students' => count($students)], 'all_classes' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'teacher' => (string)$x['t']], $cl)];
}

function need_admin(array $u): void { if ($u['role'] !== 'admin') fail('این کار فقط برای مدیره.', 403); }

/** حساب دانش‌آموز می‌سازه (یا اگه نام کاربری هست فقط به کلاس اضافه‌اش می‌کنه). */
function add_student_account(array $b, int $cid): int {
  $d = db(); $login = mb_strtolower(str($b['nick'] ?? '', 20, 3));
  $s = $d->prepare("SELECT id FROM users WHERE role='student' AND login = ?"); $s->execute([$login]); $x = $s->fetch();
  if ($x) { $uid = (int)$x['id']; $d->prepare("UPDATE users SET status='active' WHERE id = ?")->execute([$uid]); }
  else {
    $f = new_student_fields($b);
    $d->prepare("INSERT INTO users(role, login, display, pass_hash, created, email, phone, status) VALUES('student',?,?,?,?,?,?, 'active')")
      ->execute([mb_strtolower($f['nick']), $f['name'], password_hash($f['pass'], PASSWORD_DEFAULT), time(), $f['email'], $f['phone']]);
    $uid = (int)$d->lastInsertId();
  }
  add_member($uid, $cid);
  $d->prepare('DELETE FROM join_requests WHERE user_id = ? AND class_id = ?')->execute([$uid, $cid]);
  return $uid;
}

function drop_orphan_pending(int $uid): void {
  $d = db();
  $a = $d->prepare("SELECT status FROM users WHERE id = ? AND role='student'"); $a->execute([$uid]); $st = $a->fetchColumn();
  if ($st !== 'pending') return;
  $n = $d->prepare('SELECT (SELECT COUNT(*) FROM join_requests WHERE user_id = ?) + (SELECT COUNT(*) FROM memberships WHERE user_id = ?)'); $n->execute([$uid, $uid]);
  if ((int)$n->fetchColumn() === 0) $d->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
}

/** کارهایی که به «کلاس فعال» نیاز ندارن: مدیر، درخواست عضویت، پروفایل. true = انجام شد. */
function global_act(array $u, array $b, string $t): bool {
  $d = db(); $uid = (int)$u['id'];
  switch ($t) {
    case 'admin.as': {
      need_admin($u); $t = $d->prepare("SELECT id FROM users WHERE id = ? AND role = 'teacher'"); $t->execute([(int)($b['id'] ?? 0)]); if (!$t->fetchColumn()) fail('این معلم پیدا نشد.', 404);
      $d->prepare('UPDATE sessions SET real_id = user_id, user_id = ?, class_id = NULL WHERE token_hash = ?')->execute([(int)$b['id'], hash('sha256', (string)($_COOKIE['cy_s'] ?? ''))]);
      return true;
    }
    case 'admin.back': {
      if (empty($u['real_id'])) fail('الان به‌جای کسی کار نمی‌کنی.', 400);
      $d->prepare('UPDATE sessions SET user_id = real_id, real_id = 0, class_id = NULL WHERE token_hash = ?')->execute([hash('sha256', (string)($_COOKIE['cy_s'] ?? ''))]);
      return true;
    }
    case 'course.save': {
      need_admin($u); $id = (int)($b['id'] ?? 0); $kind = in_array($b['kind'] ?? '', ['in', 'online', 'both'], true) ? $b['kind'] : 'in';
      $title = str($b['title'] ?? '', 80, 3); $teacher = str($b['teacher'] ?? '', 40); $info = str($b['info'] ?? '', 200); $cap = max(0, min(500, (int)($b['cap'] ?? 0)));
      if ($id) { $d->prepare('UPDATE courses SET title=?, kind=?, teacher=?, info=?, cap=? WHERE id=?')->execute([$title, $kind, $teacher, $info, $cap, $id]); }
      else $d->prepare('INSERT INTO courses(title, kind, teacher, info, cap, open, created) VALUES(?,?,?,?,?,1,?)')->execute([$title, $kind, $teacher, $info, $cap, time()]);
      return true;
    }
    case 'course.open': { need_admin($u); $d->prepare('UPDATE courses SET open = ? WHERE id = ?')->execute([empty($b['open']) ? 0 : 1, (int)($b['id'] ?? 0)]); return true; }
    case 'course.delete': { need_admin($u); $id = (int)($b['id'] ?? 0); $d->prepare('DELETE FROM reservations WHERE course_id = ?')->execute([$id]); $d->prepare('DELETE FROM courses WHERE id = ?')->execute([$id]); return true; }
    case 'resv.set': {
      need_admin($u); $st = (string)($b['status'] ?? ''); if (!in_array($st, ['new', 'confirmed', 'wait', 'cancelled'], true)) fail('وضعیت نامعتبر.');
      $d->prepare('UPDATE reservations SET status = ? WHERE id = ?')->execute([$st, (int)($b['id'] ?? 0)]); return true;
    }
    case 'resv.delete': { need_admin($u); $d->prepare('DELETE FROM reservations WHERE id = ?')->execute([(int)($b['id'] ?? 0)]); return true; }
    case 'site.notice': {
      need_admin($u); $text = str($b['text'] ?? '', 300); $kind = ($b['kind'] ?? '') === 'close' ? 'close' : 'info';
      site_notice_set($text, $kind);
      if ($text !== '') foreach ($d->query("SELECT id FROM users WHERE role IN ('teacher','student') AND status = 'active' LIMIT 1500")->fetchAll() as $r) notify_user((int)$r['id'], $kind === 'close' ? 'اطلاعیهٔ تعطیلی' : 'اطلاعیه‌ی آموزشگاه', $text);
      return true;
    }
    case 'push.test': {
      notify_user($uid, 'اعلان آزمایشی', 'اگه اینو می‌بینی، اعلان روی گوشیت درست کار می‌کنه.'); return true;
    }
    case 'profile.set': {
      $name = array_key_exists('name', $b) ? str($b['name'], 40, 2) : ($u['display'] ?? '');
      $d->prepare('UPDATE users SET display = ?, email = ?, phone = ? WHERE id = ?')->execute([$name, clean_email((string)($b['email'] ?? '')), clean_phone((string)($b['phone'] ?? '')), $uid]);
      if ($u['role'] === 'teacher' && array_key_exists('remind', $b)) {
        $n = max(0, min(4, (int)$b['remind']));
        $d->prepare('INSERT INTO teacher_prefs(user_id, per_day) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET per_day = excluded.per_day')->execute([$uid, $n]);
      }
      return true;
    }
    case 'request.approve': case 'request.reject': {
      if ($u['role'] !== 'admin') need_teacher($u);
      if ($u['role'] === 'admin') { $q = $d->prepare('SELECT r.*, c.name AS cname FROM join_requests r JOIN classes c ON c.id = r.class_id WHERE r.id = ?'); $q->execute([(int)($b['id'] ?? 0)]); }
      else { $q = $d->prepare('SELECT r.*, c.name AS cname FROM join_requests r JOIN classes c ON c.id = r.class_id WHERE r.id = ? AND c.teacher_id = ?'); $q->execute([(int)($b['id'] ?? 0), $uid]); }
      $r = $q->fetch();
      if (!$r) fail('این درخواست پیدا نشد.', 404);
      $su = (int)$r['user_id'];
      if ($t === 'request.approve') {
        $d->beginTransaction(); add_member($su, (int)$r['class_id']);
        $d->prepare("UPDATE users SET status='active' WHERE id = ?")->execute([$su]);
        $d->prepare('DELETE FROM join_requests WHERE id = ?')->execute([$r['id']]); $d->commit();
        $lg = $d->prepare('SELECT login FROM users WHERE id = ?'); $lg->execute([$su]);
        notify_user($su, 'درخواستت تأیید شد', 'درخواستت برای «' . $r['cname'] . '» تأیید شد. با نام کاربری «' . $lg->fetchColumn() . '» و رمزی که گذاشتی وارد شو.');
      } else {
        notify_user($su, 'درخواستت رد شد', 'درخواستت برای «' . $r['cname'] . '» رد شد. اگه اشتباهی بوده با معلم حرف بزن.');
        $d->prepare('DELETE FROM join_requests WHERE id = ?')->execute([$r['id']]); drop_orphan_pending($su);
      }
      return true;
    }
    case 'teacher.add': {
      need_admin($u);
      create_teacher((string)($b['user'] ?? ''), (string)($b['pass'] ?? ''), str($b['class_name'] ?? '', 60), (string)($b['display'] ?? ''), (string)($b['email'] ?? ''));
      return true;
    }
    case 'teacher.addclass': {
      need_admin($u); $x = $d->prepare("SELECT id FROM users WHERE id = ? AND role='teacher'"); $x->execute([(int)($b['id'] ?? 0)]);
      if (!$x->fetch()) fail('معلم پیدا نشد.', 404);
      create_class((int)$b['id'], str($b['name'] ?? '', 60, 3)); return true;
    }
    case 'teacher.remove': {
      need_admin($u); $tid = (int)($b['id'] ?? 0);
      $x = $d->prepare("SELECT id FROM users WHERE id = ? AND role='teacher'"); $x->execute([$tid]); if (!$x->fetch()) fail('معلم پیدا نشد.', 404);
      $fs = $d->prepare('SELECT f.name FROM files f JOIN classes c ON c.id = f.class_id WHERE c.teacher_id = ?'); $fs->execute([$tid]);
      foreach ($fs->fetchAll() as $f) @unlink(__DIR__ . '/../data/files/' . $f['name']);
      $d->beginTransaction();
      $d->prepare('DELETE FROM classes WHERE teacher_id = ?')->execute([$tid]);
      $d->prepare('DELETE FROM users WHERE id = ?')->execute([$tid]); $d->commit();
      return true;
    }
    case 'user.reset': {
      need_admin($u); $pw = (string)($b['pass'] ?? ''); check_pass($pw); $id = (int)($b['id'] ?? 0);
      $x = $d->prepare("SELECT id FROM users WHERE id = ? AND role IN ('teacher','student')"); $x->execute([$id]); if (!$x->fetch()) fail('پیدا نشد.', 404);
      $d->prepare('UPDATE users SET pass_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $id]);
      $d->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$id]); return true;
    }
    case 'user.add': {
      need_admin($u); $cid = (int)($b['class_id'] ?? 0);
      $x = $d->prepare('SELECT id FROM classes WHERE id = ? AND teacher_id IS NOT NULL'); $x->execute([$cid]); if (!$x->fetch()) fail('درس پیدا نشد.', 404);
      add_student_account($b, $cid); return true;
    }
    case 'user.delete': {
      need_admin($u); $id = (int)($b['id'] ?? 0);
      $x = $d->prepare("SELECT id FROM users WHERE id = ? AND role='student'"); $x->execute([$id]); if (!$x->fetch()) fail('پیدا نشد.', 404);
      $d->prepare('DELETE FROM users WHERE id = ?')->execute([$id]); return true;
    }
  }
  return false;
}

/* ---------- کارها ---------- */
function owns(string $table, int $id, int $cid): array {
  $col = $table === 'answers' ? 'question_id' : 'class_id';
  if ($table === 'answers') {
    $s = db()->prepare('SELECT a.*, q.class_id AS cid, q.user_id AS q_user FROM answers a JOIN questions q ON q.id = a.question_id WHERE a.id = ?'); $s->execute([$id]);
    $r = $s->fetch(); if (!$r || (int)$r['cid'] !== $cid) fail('پیدا نشد.', 404); return $r;
  }
  $allowed = ['packs', 'notes', 'questions', 'helps'];
  if (!in_array($table, $allowed, true)) fail('خطا.', 500);
  $s = db()->prepare("SELECT * FROM $table WHERE id = ? AND class_id = ?"); $s->execute([$id, $cid]);
  $r = $s->fetch(); if (!$r) fail('پیدا نشد.', 404); return $r;
}
function need_teacher(array $u): void { if ($u['role'] !== 'teacher') fail('این کار فقط برای معلمه.', 403); }

function do_act(array $u): void {
  $b = body(); $t = (string)($b['type'] ?? ''); $d = db(); $cid = (int)$u['class_id']; $uid = (int)$u['id']; $T = $u['role'] === 'teacher'; $now = time();
  $throttleKey = "act|$uid"; throttle($throttleKey, 60, 60); note_attempt($throttleKey);
  if (global_act($u, $b, $t)) out(['ok' => true]);
  if (!$cid) fail('اول باید وارد یه کلاس بشی.', 409);
  $tid = (int)$d->query("SELECT teacher_id FROM classes WHERE id = $cid")->fetchColumn(); $cn = (string)$u['class_name'];

  switch ($t) {
    case 'question.create': {
      $title = str($b['title'] ?? '', 120, 4);
      $d->prepare('INSERT INTO questions(class_id,user_id,title,tag,text,img,aud,approved,ts) VALUES(?,?,?,?,?,?,?,?,?)')
        ->execute([$cid, $uid, $title, str($b['tag'] ?? '', 30), str($b['text'] ?? '', 600), img_data($b['img'] ?? ''), aud_data($b['aud'] ?? ''), $T ? 1 : 0, $now]);
      if (!$T && $tid) notify_user($tid, 'سوال جدید تو «' . $cn . '»', ($u['display'] ?: $u['login']) . ' پرسید: ' . $title);
      break;
    }
    case 'answer.create': {
      $q = owns('questions', (int)($b['question_id'] ?? 0), $cid);
      if (!$T && !$q['approved'] && (int)$q['user_id'] !== $uid) fail('پیدا نشد.', 404);
      $text = str($b['text'] ?? '', 600); $img = img_data($b['img'] ?? ''); $aud = aud_data($b['aud'] ?? '');
      if ($text === '' && !$img && !$aud) fail('جواب خالیه.');
      $d->prepare('INSERT INTO answers(question_id,user_id,by_teacher,text,img,aud,approved,best,ts) VALUES(?,?,?,?,?,?,?,?,?)')
        ->execute([$q['id'], $uid, $T ? 1 : 0, $text, $img, $aud, $T ? 1 : 0, 0, $now]);
      if ($T) { $d->prepare('UPDATE questions SET approved = 1 WHERE id = ?')->execute([$q['id']]); if ((int)$q['user_id'] !== $uid) notify_user((int)$q['user_id'], 'معلم به سوالت جواب داد', '«' . $q['title'] . '» تو کلاس «' . $cn . '»'); }
      elseif ($tid) notify_user($tid, 'جواب جدید منتظر تأییده', 'تو کلاس «' . $cn . '» برای «' . $q['title'] . '»');
      break;
    }
    case 'answer.best': {
      $a = owns('answers', (int)($b['id'] ?? 0), $cid);
      if (!$T && (int)$a['q_user'] !== $uid) fail('فقط صاحب سوال یا معلم.', 403);
      if (!$a['approved']) fail('این جواب هنوز تأیید نشده.');
      $d->prepare('UPDATE answers SET best = 0 WHERE question_id = ?')->execute([$a['question_id']]);
      $d->prepare('UPDATE answers SET best = 1 WHERE id = ?')->execute([$a['id']]);
      break;
    }
    case 'answer.approve': need_teacher($u); $a = owns('answers', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE answers SET approved = 1 WHERE id = ?')->execute([$a['id']]);
      notify_user((int)$a['user_id'], 'جوابت تأیید شد', 'جوابت تو کلاس «' . $cn . '» برای همه دیده می‌شه.'); if ((int)$a['q_user'] !== (int)$a['user_id']) notify_user((int)$a['q_user'], 'برای سوالت جواب اومد', 'تو کلاس «' . $cn . '»'); break;
    case 'answer.delete':  need_teacher($u); $a = owns('answers', (int)($b['id'] ?? 0), $cid); $d->prepare('DELETE FROM answers WHERE id = ?')->execute([$a['id']]); break;
    case 'question.approve': need_teacher($u); $q = owns('questions', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE questions SET approved = 1 WHERE id = ?')->execute([$q['id']]); notify_user((int)$q['user_id'], 'سوالت تأیید شد', '«' . $q['title'] . '» تو کلاس «' . $cn . '» برای همه دیده می‌شه.'); break;
    case 'question.pin':     need_teacher($u); $q = owns('questions', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE questions SET pin = ? WHERE id = ?')->execute([$q['pin'] ? 0 : 1, $q['id']]); break;
    case 'question.delete': {
      $q = owns('questions', (int)($b['id'] ?? 0), $cid);
      if (!$T && (int)$q['user_id'] !== $uid) fail('اجازه نداری.', 403);
      $d->prepare('DELETE FROM questions WHERE id = ?')->execute([$q['id']]); break;
    }
    case 'note.create': {
      $title = str($b['title'] ?? '', 80, 3);
      $d->prepare('INSERT INTO notes(class_id,user_id,by_teacher,title,text,url,approved,ts) VALUES(?,?,?,?,?,?,?,?)')
        ->execute([$cid, $uid, $T ? 1 : 0, $title, str($b['text'] ?? '', 300), http_url($b['url'] ?? ''), $T ? 1 : 0, $now]);
      break;
    }
    case 'note.approve': need_teacher($u); $n = owns('notes', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE notes SET approved = 1 WHERE id = ?')->execute([$n['id']]); notify_user((int)$n['user_id'], 'جزوه‌ات تأیید شد', '«' . $n['title'] . '» تو کلاس «' . $cn . '»'); break;
    case 'note.delete': {
      $n = owns('notes', (int)($b['id'] ?? 0), $cid);
      if (!$T && (int)$n['user_id'] !== $uid) fail('اجازه نداری.', 403);
      $d->prepare('DELETE FROM notes WHERE id = ?')->execute([$n['id']]); break;
    }
    case 'pack.create': {
      need_teacher($u); $title = str($b['title'] ?? '', 80, 3); $items = [];
      $mb = fn($v) => (is_numeric($v) && (float)$v > 0 && (float)$v < 5000) ? round((float)$v, 1) : null;
      $pu = file_or_url($b['pdf_url'] ?? '', $cid, ['pdf']); $au = file_or_url($b['audio_url'] ?? '', $cid, ['mp3', 'm4a', 'ogg', 'wav', 'webm']); $vu = http_url($b['video_url'] ?? '');
      if ($pu !== '') $items[] = ['pdf', 'جزوه‌ی خلاصه', $mb($b['pdf_mb'] ?? null), $pu];
      if ($au !== '') $items[] = ['audio', 'توضیح صوتی', $mb($b['audio_mb'] ?? null), $au];
      if ($vu !== '') $items[] = ['video', 'ویدیوی کلاس', null, $vu];
      if (!$items) fail('حداقل یک لینک بگذار (جزوه، صوت یا ویدیو).');
      $d->beginTransaction();
      $d->prepare('INSERT INTO packs(class_id,title,ts) VALUES(?,?,?)')->execute([$cid, $title, $now]); $pid = (int)$d->lastInsertId();
      $ins = $d->prepare('INSERT INTO pack_items(pack_id,type,label,mb,url) VALUES(?,?,?,?,?)');
      foreach ($items as $i) $ins->execute([$pid, $i[0], $i[1], $i[2], $i[3]]);
      $d->commit(); notify_class($cid, 'درس جدید تو «' . $cn . '»', $title);
      break;
    }
    case 'assignment.create': {
      need_teacher($u); $title = str($b['title'] ?? '', 100, 3);
      $days = max(0, min(60, (int)($b['days'] ?? 0)));
      $d->prepare('INSERT INTO assignments(class_id,title,text,due,ts) VALUES(?,?,?,?,?)')->execute([$cid, $title, str($b['text'] ?? '', 800), $days ? $now + $days * 86400 : 0, $now]);
      notify_class($cid, 'تکلیف جدید تو «' . $cn . '»', $title . ($days ? "\nمهلت: " . $days . ' روز' : ''));
      break;
    }
    case 'assignment.delete': {
      need_teacher($u); $s = $d->prepare('SELECT id FROM assignments WHERE id = ? AND class_id = ?'); $s->execute([(int)($b['id'] ?? 0), $cid]);
      if (!$s->fetch()) fail('پیدا نشد.', 404);
      $d->prepare('DELETE FROM assignments WHERE id = ?')->execute([(int)$b['id']]); break;
    }
    case 'work.submit': {
      if ($T) fail('این کار برای دانش‌آموزه.', 403);
      $s = $d->prepare('SELECT * FROM assignments WHERE id = ? AND class_id = ?'); $s->execute([(int)($b['assignment_id'] ?? 0), $cid]); $a = $s->fetch();
      if (!$a) fail('این تکلیف پیدا نشد.', 404);
      $text = str($b['text'] ?? '', 1500); $img = img_data($b['img'] ?? ''); $aud = aud_data($b['aud'] ?? '');
      if ($text === '' && $img === '' && $aud === '') fail('یه چیزی بنویس یا عکس/صدا بذار.');
      $old = $d->prepare('SELECT status FROM submissions WHERE assignment_id = ? AND user_id = ?'); $old->execute([$a['id'], $uid]); $o = $old->fetchColumn();
      if ($o === 'ok') fail('این تکلیف تأیید شده و دیگه نمی‌شه عوضش کرد.', 409);
      $d->prepare("INSERT INTO submissions(assignment_id,user_id,text,img,aud,status,feedback,ts,checked) VALUES(?,?,?,?,?,'pending','',?,0)
        ON CONFLICT(assignment_id,user_id) DO UPDATE SET text=excluded.text, img=excluded.img, aud=excluded.aud, status='pending', feedback='', ts=excluded.ts, checked=0")
        ->execute([$a['id'], $uid, $text, $img, $aud, $now]);
      if ($tid) notify_user($tid, 'تکلیف جدید برای بررسی تو «' . $cn . '»', ($u['display'] ?: $u['login']) . ' «' . $a['title'] . '» رو فرستاد.');
      break;
    }
    case 'work.check': {
      need_teacher($u); $st = (string)($b['status'] ?? '');
      if (!in_array($st, ['ok', 'redo'], true)) fail('وضعیت درست نیست.');
      $s = $d->prepare('SELECT s.*, a.title FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = ? AND a.class_id = ?'); $s->execute([(int)($b['id'] ?? 0), $cid]); $r = $s->fetch();
      if (!$r) fail('پیدا نشد.', 404);
      $fb = str($b['feedback'] ?? '', 400);
      if ($st === 'redo' && $fb === '') fail('بنویس چی باید درست بشه.');
      $d->prepare('UPDATE submissions SET status = ?, feedback = ?, checked = ? WHERE id = ?')->execute([$st, $fb, $now, $r['id']]);
      notify_user((int)$r['user_id'], $st === 'ok' ? 'تکلیفت تأیید شد' : 'تکلیفت نیاز به اصلاح داره', '«' . $r['title'] . '»' . ($fb !== '' ? "\n" . $fb : ''));
      break;
    }
    case 'pack.delete': need_teacher($u); $p = owns('packs', (int)($b['id'] ?? 0), $cid); $d->prepare('DELETE FROM packs WHERE id = ?')->execute([$p['id']]); break;
    case 'closed.set': {
      need_teacher($u); $p = owns('packs', (int)($b['pack_id'] ?? 0), $cid);
      $ex = []; foreach (is_array($b['ex'] ?? null) ? $b['ex'] : [] as $e) { $e = str($e, 140); if ($e !== '') $ex[] = $e; if (count($ex) >= 8) break; }
      $d->prepare('UPDATE classes SET closed = ? WHERE id = ?')->execute([json_encode(['ts' => $now, 'pack_id' => (int)$p['id'], 'ex' => $ex, 'note' => str($b['note'] ?? '', 140)], JSON_UNESCAPED_UNICODE), $cid]);
      notify_class($cid, 'امروز کلاس «' . $cn . '» تعطیله', 'درس: ' . $p['title'] . ($ex ? "\nتمرین‌ها:\n- " . implode("\n- ", $ex) : '') . (str($b['note'] ?? '', 140) !== '' ? "\n" . str($b['note'] ?? '', 140) : ''));
      break;
    }
    case 'closed.clear': need_teacher($u); $d->prepare("UPDATE classes SET closed = '' WHERE id = ?")->execute([$cid]); break;
    case 'notice.set': need_teacher($u); $d->prepare('UPDATE classes SET notice = ?, notice_ts = ? WHERE id = ?')->execute([str($b['text'] ?? '', 300), $now, $cid]); if (str($b['text'] ?? '', 300) !== '') notify_class($cid, 'اطلاعیه‌ی «' . $cn . '»', str($b['text'] ?? '', 300)); break;
    case 'class.rename': need_teacher($u); $d->prepare('UPDATE classes SET name = ? WHERE id = ?')->execute([str($b['name'] ?? '', 60, 3), $cid]); break;
    case 'help.create': {
      if ($T) fail('معلم درخواست کمک نمی‌فرسته.', 403);
      $need = in_array($b['need'] ?? '', ['book', 'data', 'fee', 'other'], true) ? $b['need'] : 'other';
      $d->prepare('INSERT INTO helps(class_id,user_id,need,note,contact,ts) VALUES(?,?,?,?,?,?)')->execute([$cid, $uid, $need, str($b['note'] ?? '', 400, 3), str($b['contact'] ?? '', 60), $now]);
      break;
    }
    case 'help.reply': need_teacher($u); $h = owns('helps', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE helps SET reply = ?, done = 1 WHERE id = ?')->execute([str($b['reply'] ?? '', 400, 1), $h['id']]); notify_user((int)$h['user_id'], 'معلم به درخواستت جواب داد', 'برنامه رو باز کن و تو بخش «کمک» ببین.'); break;
    case 'help.toggle': need_teacher($u); $h = owns('helps', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE helps SET done = ? WHERE id = ?')->execute([$h['done'] ? 0 : 1, $h['id']]); break;
    case 'student.add': need_teacher($u); add_student_account($b, $cid); break;
    case 'student.reset': {
      need_teacher($u); $pw = (string)($b['pass'] ?? ''); check_pass($pw); $sid = (int)($b['id'] ?? 0);
      $s = $d->prepare("SELECT u.id FROM users u JOIN memberships m ON m.user_id = u.id WHERE u.id = ? AND m.class_id = ? AND u.role = 'student'"); $s->execute([$sid, $cid]); $x = $s->fetch(); if (!$x) fail('پیدا نشد.', 404);
      $n = $d->prepare('SELECT COUNT(*) FROM memberships WHERE user_id = ? AND class_id <> ?'); $n->execute([$sid, $cid]);
      if ((int)$n->fetchColumn() > 0) fail('این دانش‌آموز تو کلاس‌های دیگه‌ هم هست، برای همین رمزش رو فقط خودش می‌تونه عوض کنه. اگه فراموش کرده، بگو با یه اسم جدید ثبت‌نام کنه و با کد کلاس بیاد.', 409);
      $d->prepare('UPDATE users SET pass_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $x['id']]);
      $d->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$x['id']]);
      break;
    }
    case 'student.remove': {
      need_teacher($u); $sid = (int)($b['id'] ?? 0);
      $s = $d->prepare('SELECT 1 FROM memberships WHERE user_id = ? AND class_id = ?'); $s->execute([$sid, $cid]); if (!$s->fetch()) fail('پیدا نشد.', 404);
      $d->prepare('DELETE FROM memberships WHERE user_id = ? AND class_id = ?')->execute([$sid, $cid]);
      break;
    }
    default: fail('کار نامعتبر.');
  }
  out(['ok' => true]);
}

function do_upload(array $u): void {
  need_teacher($u); if (!$u['class_id']) fail('اول یه کلاس بساز.', 409);
  $f = $_FILES['file'] ?? null;
  if (!$f || !is_array($f)) fail('فایلی نیومد.');
  $e = (int)($f['error'] ?? 0);
  if ($e === UPLOAD_ERR_INI_SIZE || $e === UPLOAD_ERR_FORM_SIZE) fail('فایل از حد مجاز سرور بزرگ‌تره. (حداکثر ' . UPLOAD_MAX_MB . ' مگابایت؛ اگه سرور کمتر اجازه می‌ده باید تنظیمش رو بالا ببری.)');
  if ($e !== UPLOAD_ERR_OK || !is_uploaded_file((string)$f['tmp_name'])) fail('آپلود نشد. دوباره امتحان کن.');
  $size = (int)$f['size'];
  if ($size <= 0) fail('فایل خالیه.');
  if ($size > UPLOAD_MAX_MB * 1048576) fail('فایل بزرگ‌تر از ' . UPLOAD_MAX_MB . ' مگابایته.');
  $orig = (string)($f['name'] ?? '');
  $ext = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
  if ($ext === 'mpeg' || $ext === 'mpga') $ext = 'mp3';
  if (!isset(UPLOAD_TYPES[$ext])) fail('فقط PDF و صوت (mp3، m4a، ogg، wav) قبوله.');
  $head = (string)file_get_contents((string)$f['tmp_name'], false, null, 0, 12);
  $okMagic = match ($ext) {
    'pdf' => str_starts_with($head, '%PDF'),
    'mp3' => str_starts_with($head, 'ID3') || (strlen($head) > 1 && ord($head[0]) === 0xFF && (ord($head[1]) & 0xE0) === 0xE0),
    'm4a' => substr($head, 4, 4) === 'ftyp',
    'ogg' => str_starts_with($head, 'OggS'),
    'wav' => str_starts_with($head, 'RIFF'),
    'webm' => str_starts_with($head, "\x1A\x45\xDF\xA3"),
    default => false,
  };
  if (!$okMagic) fail('محتوای فایل با پسوندش نمی‌خونه.');
  $dir = __DIR__ . '/../data/files';
  if (!is_dir($dir) && !@mkdir($dir, 0775, true)) fail('پوشه‌ی فایل‌ها ساخته نشد.', 500);
  $name = bin2hex(random_bytes(16)) . '.' . $ext;
  if (!move_uploaded_file((string)$f['tmp_name'], $dir . '/' . $name)) fail('ذخیره نشد.', 500);
  db()->prepare('INSERT INTO files(name,class_id,mime,size,orig,ts) VALUES(?,?,?,?,?,?)')
    ->execute([$name, (int)$u['class_id'], UPLOAD_TYPES[$ext], $size, mb_substr($orig, 0, 120), time()]);
  out(['url' => 'api/index.php?a=file&f=' . $name, 'mb' => max(0.1, round($size / 1048576, 1)), 'type' => $ext === 'pdf' ? 'pdf' : 'audio', 'name' => mb_substr($orig, 0, 120)]);
}

function do_file(array $u): void {
  $n = (string)($_GET['f'] ?? '');
  if (!preg_match('~^[a-f0-9]{32}\.(pdf|mp3|m4a|ogg|wav|webm)$~', $n)) fail('پیدا نشد.', 404);
  $s = db()->prepare('SELECT * FROM files WHERE name = ? AND class_id = ?'); $s->execute([$n, (int)$u['class_id']]); $r = $s->fetch();
  $path = __DIR__ . '/../data/files/' . $n;
  if (!$r || !is_file($path)) fail('پیدا نشد.', 404);
  $size = filesize($path); $start = 0; $end = $size - 1;
  header('Content-Type: ' . $r['mime']); header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=3600'); header('Accept-Ranges: bytes');
  header('Content-Disposition: inline; filename="' . $n . '"');
  if (isset($_SERVER['HTTP_RANGE']) && preg_match('~^bytes=(\d*)-(\d*)$~', $_SERVER['HTTP_RANGE'], $m) && ($m[1] !== '' || $m[2] !== '')) {
    if ($m[1] === '') { $start = max(0, $size - (int)$m[2]); } else { $start = (int)$m[1]; if ($m[2] !== '') $end = min($end, (int)$m[2]); }
    if ($start > $end || $start >= $size) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
    http_response_code(206); header("Content-Range: bytes $start-$end/$size");
  }
  header('Content-Length: ' . ($end - $start + 1));
  $fh = fopen($path, 'rb'); fseek($fh, $start); $left = $end - $start + 1;
  while ($left > 0 && !feof($fh)) { $chunk = fread($fh, min(8192, $left)); if ($chunk === false) break; echo $chunk; $left -= strlen($chunk); }
  fclose($fh); exit;
}

/** لینک بیرونی (http/https) یا فایلی که همین کلاس آپلود کرده. */
function file_or_url(mixed $v, int $cid, array $exts): string {
  $v = str($v, 400);
  if (preg_match('~^api/index\.php\?a=file&f=([a-f0-9]{32}\.([a-z0-9]+))$~', $v, $m)) {
    if (!in_array($m[2], $exts, true)) fail('نوع فایل با این بخش نمی‌خونه.');
    $s = db()->prepare('SELECT 1 FROM files WHERE name = ? AND class_id = ?'); $s->execute([$m[1], $cid]);
    if (!$s->fetchColumn()) fail('این فایل پیدا نشد.');
    return $v;
  }
  return http_url($v);
}
