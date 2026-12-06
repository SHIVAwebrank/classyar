<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

$a = $_GET['a'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET') require_csrf();

try {
  switch ($a) {
    case 'state':            if ($method !== 'GET') fail('روش نامعتبر.', 405); out(state(require_user()));
    case 'register_student': post_only(); do_register_student(); break;
    case 'login_student':    post_only(); do_login_student(); break;
    case 'login_teacher':    post_only(); do_login_teacher(); break;
    case 'register_teacher': post_only(); do_register_teacher(); break;
    case 'upload':           post_only(); do_upload(require_user()); break;
    case 'file':             if ($method !== 'GET') fail('روش نامعتبر.', 405); do_file(require_user()); break;
    case 'logout':           post_only(); do_logout(); break;
    case 'change_password':  post_only(); do_change_password(require_user()); break;
    case 'act':              post_only(); do_act(require_user()); break;
    case 'join_class':       post_only(); do_join_class(require_user()); break;
    case 'leave_class':      post_only(); do_leave_class(require_user()); break;
    case 'switch_class':     post_only(); do_switch_class(require_user()); break;
    case 'create_class':     post_only(); do_create_class(require_user()); break;
    case 'class_info':       if ($method !== 'GET') fail('روش نامعتبر.', 405); do_class_info(); break;
    default: fail('پیدا نشد.', 404);
  }
} catch (PDOException $e) {
  error_log('classyar db: ' . $e->getMessage());
  fail('خطای سرور.', 500);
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

/** نام کاربری دانش‌آموز تو کل برنامه یکتاست؛ چون یک حساب می‌تونه تو چند کلاس باشه. */
function do_register_student(): void {
  $b = body(); $ip = client_ip();
  throttle("reg|$ip", 10, 3600); note_attempt("reg|$ip");
  $code = str($b['code'] ?? '', 12); $c = null;
  if ($code !== '') { $c = find_class($code); if (!$c) fail('این کد کلاس پیدا نشد. از معلمت بپرس.', 404); }
  $nick = str($b['nick'] ?? '', 20, 2); $pass = (string)($b['pass'] ?? ''); check_pass($pass);
  $d = db(); $login = mb_strtolower($nick);
  $s = $d->prepare("SELECT 1 FROM users WHERE role='student' AND login = ?"); $s->execute([$login]);
  if ($s->fetch()) fail('این اسم قبلاً گرفته شده. یه اسم دیگه بزن (مثلاً یه عدد آخرش بذار).', 409);
  $d->prepare("INSERT INTO users(role, login, display, pass_hash, created) VALUES('student',?,?,?,?)")
    ->execute([$login, $nick, password_hash($pass, PASSWORD_DEFAULT), time()]);
  $uid = (int)$d->lastInsertId();
  if ($c) add_member($uid, (int)$c['id']);
  start_session($uid, $c ? (int)$c['id'] : null);
  out(['ok' => true]);
}

function do_login_student(): void {
  $b = body(); $ip = client_ip();
  $nick = mb_strtolower(str($b['nick'] ?? '', 20)); $pass = (string)($b['pass'] ?? '');
  $key = "ls|$ip|$nick"; throttle($key);
  $s = db()->prepare("SELECT * FROM users WHERE role='student' AND login = ?"); $s->execute([$nick]); $u = $s->fetch();
  if (!$u || !password_verify($pass, $u['pass_hash'])) { note_attempt($key); fail('اسم یا رمز درست نیست.', 401); }
  $code = str($b['code'] ?? '', 12); $cid = null;
  if ($code !== '') { $c = find_class($code); if (!$c) fail('این کد کلاس پیدا نشد.', 404); $cid = (int)$c['id']; add_member((int)$u['id'], $cid); }
  clear_attempts($key); start_session((int)$u['id'], $cid); out(['ok' => true]);
}

function change_active(int $cid): void {
  $t = (string)($_COOKIE['cy_s'] ?? '');
  db()->prepare('UPDATE sessions SET class_id = ? WHERE token_hash = ?')->execute([$cid, hash('sha256', $t)]);
  db()->prepare('UPDATE users SET last_class = ? WHERE id = (SELECT user_id FROM sessions WHERE token_hash = ?)')->execute([$cid, hash('sha256', $t)]);
}

function do_join_class(array $u): void {
  if ($u['role'] !== 'student') fail('فقط دانش‌آموز می‌تونه با کد وارد کلاس بشه.', 403);
  $b = body(); throttle('jc|' . $u['id'], 15, 3600); note_attempt('jc|' . $u['id']);
  $c = find_class(str($b['code'] ?? '', 12));
  if (!$c) fail('این کد کلاس پیدا نشد. از معلمت بپرس.', 404);
  add_member((int)$u['id'], (int)$c['id']); change_active((int)$c['id']);
  out(['ok' => true, 'class_id' => (int)$c['id']]);
}

function do_leave_class(array $u): void {
  if ($u['role'] !== 'student') fail('معلم نمی‌تونه از کلاس خودش بیرون بره.', 403);
  $b = body(); $cid = (int)($b['class_id'] ?? 0);
  db()->prepare('DELETE FROM memberships WHERE user_id = ? AND class_id = ?')->execute([$u['id'], $cid]);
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
  change_active($r['class_id']); out(['ok' => true, 'class_id' => $r['class_id'], 'code' => $r['code']]);
}

function do_login_teacher(): void {
  $b = body(); $ip = client_ip(); $login = strtolower(str($b['user'] ?? '', 30)); $pass = (string)($b['pass'] ?? '');
  $key = "lt|$ip|$login"; throttle($key);
  $s = db()->prepare("SELECT * FROM users WHERE role='teacher' AND login = ?"); $s->execute([$login]); $u = $s->fetch();
  if (!$u || !password_verify($pass, $u['pass_hash'])) { note_attempt($key); fail('نام کاربری یا رمز درست نیست.', 401); }
  clear_attempts($key); start_session((int)$u['id']); out(['ok' => true]);
}

function do_register_teacher(): void {
  $b = body(); $ip = client_ip(); throttle("rt|$ip", 5, 3600); note_attempt("rt|$ip");
  $inv = (string)(cfg()['teacher_invite'] ?? '');
  if ($inv === '' || $inv === 'CHANGE-ME-LONG-RANDOM' || !hash_equals($inv, (string)($b['invite'] ?? ''))) fail('کلید دعوت درست نیست.', 403);
  $r = create_teacher((string)($b['user'] ?? ''), (string)($b['pass'] ?? ''), str($b['class_name'] ?? '', 60, 3), (string)($b['display'] ?? ''));
  start_session($r['user_id'], $r['class_id']); out(['ok' => true]);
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
  $d = db(); $T = $u['role'] === 'teacher'; $uid = (int)$u['id'];
  $list = [];
  foreach (user_class_ids($u) as $id) {
    $r = $d->query('SELECT * FROM classes WHERE id = ' . (int)$id)->fetch();
    $e = ['id' => (int)$id, 'name' => $r['name'], 'teacher' => teacher_name($r), 'active' => (int)$id === (int)$u['class_id']];
    if ($T) {
      $e['code'] = $r['code'];
      $w = $d->query('SELECT (SELECT COUNT(*) FROM questions WHERE class_id=' . (int)$id . ' AND approved=0) + (SELECT COUNT(*) FROM notes WHERE class_id=' . (int)$id . ' AND approved=0) + (SELECT COUNT(*) FROM answers a JOIN questions q ON q.id=a.question_id WHERE q.class_id=' . (int)$id . ' AND a.approved=0)')->fetchColumn();
      $e['wait'] = (int)$w;
    }
    $list[] = $e;
  }
  $me = ['role' => $u['role'], 'name' => $u['display'] !== '' ? $u['display'] : $u['login']];
  if (!$u['class_id']) return ['me' => $me, 'classes' => $list, 'cls' => null, 'packs' => [], 'notes' => [], 'qs' => [], 'helps' => []];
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

  $out = ['me' => $me, 'classes' => $list,
          'cls' => ['id' => $cid, 'teacher' => teacher_name($c), 'name' => $c['name'], 'notice' => $c['notice'], 'notice_ts' => (int)$c['notice_ts'], 'closed' => $closed],
          'packs' => $packs, 'notes' => $notes, 'qs' => $qs, 'helps' => $helps];
  if ($T) {
    $out['cls']['code'] = $c['code'];
    $st = $d->prepare("SELECT u.id, u.display, u.login, m.joined FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.class_id = ? ORDER BY m.joined DESC"); $st->execute([$cid]);
    $out['students'] = array_map(fn($x) => ['id' => (int)$x['id'], 'nick' => $x['display'] !== '' ? $x['display'] : $x['login'], 'created' => (int)$x['joined']], $st->fetchAll());
  }
  return $out;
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
  if (!$cid) fail('اول باید وارد یه کلاس بشی.', 409);
  $throttleKey = "act|$uid"; throttle($throttleKey, 60, 60); note_attempt($throttleKey);

  switch ($t) {
    case 'question.create': {
      $title = str($b['title'] ?? '', 120, 4);
      $d->prepare('INSERT INTO questions(class_id,user_id,title,tag,text,img,aud,approved,ts) VALUES(?,?,?,?,?,?,?,?,?)')
        ->execute([$cid, $uid, $title, str($b['tag'] ?? '', 30), str($b['text'] ?? '', 600), img_data($b['img'] ?? ''), aud_data($b['aud'] ?? ''), $T ? 1 : 0, $now]);
      break;
    }
    case 'answer.create': {
      $q = owns('questions', (int)($b['question_id'] ?? 0), $cid);
      if (!$T && !$q['approved'] && (int)$q['user_id'] !== $uid) fail('پیدا نشد.', 404);
      $text = str($b['text'] ?? '', 600); $img = img_data($b['img'] ?? ''); $aud = aud_data($b['aud'] ?? '');
      if ($text === '' && !$img && !$aud) fail('جواب خالیه.');
      $d->prepare('INSERT INTO answers(question_id,user_id,by_teacher,text,img,aud,approved,best,ts) VALUES(?,?,?,?,?,?,?,?,?)')
        ->execute([$q['id'], $uid, $T ? 1 : 0, $text, $img, $aud, $T ? 1 : 0, 0, $now]);
      if ($T) $d->prepare('UPDATE questions SET approved = 1 WHERE id = ?')->execute([$q['id']]);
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
    case 'answer.approve': need_teacher($u); $a = owns('answers', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE answers SET approved = 1 WHERE id = ?')->execute([$a['id']]); break;
    case 'answer.delete':  need_teacher($u); $a = owns('answers', (int)($b['id'] ?? 0), $cid); $d->prepare('DELETE FROM answers WHERE id = ?')->execute([$a['id']]); break;
    case 'question.approve': need_teacher($u); $q = owns('questions', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE questions SET approved = 1 WHERE id = ?')->execute([$q['id']]); break;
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
    case 'note.approve': need_teacher($u); $n = owns('notes', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE notes SET approved = 1 WHERE id = ?')->execute([$n['id']]); break;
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
      $d->commit(); break;
    }
    case 'pack.delete': need_teacher($u); $p = owns('packs', (int)($b['id'] ?? 0), $cid); $d->prepare('DELETE FROM packs WHERE id = ?')->execute([$p['id']]); break;
    case 'closed.set': {
      need_teacher($u); $p = owns('packs', (int)($b['pack_id'] ?? 0), $cid);
      $ex = []; foreach (is_array($b['ex'] ?? null) ? $b['ex'] : [] as $e) { $e = str($e, 140); if ($e !== '') $ex[] = $e; if (count($ex) >= 8) break; }
      $d->prepare('UPDATE classes SET closed = ? WHERE id = ?')->execute([json_encode(['ts' => $now, 'pack_id' => (int)$p['id'], 'ex' => $ex, 'note' => str($b['note'] ?? '', 140)], JSON_UNESCAPED_UNICODE), $cid]);
      break;
    }
    case 'closed.clear': need_teacher($u); $d->prepare("UPDATE classes SET closed = '' WHERE id = ?")->execute([$cid]); break;
    case 'notice.set': need_teacher($u); $d->prepare('UPDATE classes SET notice = ?, notice_ts = ? WHERE id = ?')->execute([str($b['text'] ?? '', 300), $now, $cid]); break;
    case 'class.rename': need_teacher($u); $d->prepare('UPDATE classes SET name = ? WHERE id = ?')->execute([str($b['name'] ?? '', 60, 3), $cid]); break;
    case 'help.create': {
      if ($T) fail('معلم درخواست کمک نمی‌فرسته.', 403);
      $need = in_array($b['need'] ?? '', ['book', 'data', 'fee', 'other'], true) ? $b['need'] : 'other';
      $d->prepare('INSERT INTO helps(class_id,user_id,need,note,contact,ts) VALUES(?,?,?,?,?,?)')->execute([$cid, $uid, $need, str($b['note'] ?? '', 400, 3), str($b['contact'] ?? '', 60), $now]);
      break;
    }
    case 'help.reply': need_teacher($u); $h = owns('helps', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE helps SET reply = ?, done = 1 WHERE id = ?')->execute([str($b['reply'] ?? '', 400, 1), $h['id']]); break;
    case 'help.toggle': need_teacher($u); $h = owns('helps', (int)($b['id'] ?? 0), $cid); $d->prepare('UPDATE helps SET done = ? WHERE id = ?')->execute([$h['done'] ? 0 : 1, $h['id']]); break;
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
