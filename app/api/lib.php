<?php
declare(strict_types=1);

function cfg(): array {
  static $c = null;
  if ($c === null) {
    $f = __DIR__ . '/config.php';
    $c = is_file($f) ? require $f : require __DIR__ . '/config.sample.php';
  }
  return $c;
}

const UPLOAD_MAX_MB = 25;
const UPLOAD_TYPES = ['pdf' => 'application/pdf', 'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'ogg' => 'audio/ogg', 'wav' => 'audio/wav', 'webm' => 'audio/webm'];

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  $path = cfg()['db_path'];
  $dir = dirname($path);
  if (!is_dir($dir)) @mkdir($dir, 0775, true);
  $pdo = new PDO('sqlite:' . $path);
  $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
  $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  migrate($pdo);
  return $pdo;
}

function migrate(PDO $d): void {
  $has = (bool)$d->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'")->fetch();
  if ($has && (bool)$d->query("SELECT 1 FROM pragma_table_info('users') WHERE name='class_id'")->fetch()) { migrate_v1($d); return; }
  create_schema($d);
  if (!$d->query("SELECT 1 FROM pragma_table_info('classes') WHERE name='teacher_id'")->fetch()) $d->exec('ALTER TABLE classes ADD COLUMN teacher_id INTEGER');
  migrate_v3($d);
}

function users_ddl(string $name): string {
  return "CREATE TABLE $name(
    id INTEGER PRIMARY KEY, role TEXT NOT NULL, login TEXT NOT NULL, display TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL, created INTEGER NOT NULL, last_class INTEGER,
    email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', UNIQUE(role, login))";
}

/** نقش مدیر + ایمیل/موبایل/وضعیت: جدول users رو (اگه قدیمیه) بازسازی می‌کنه. */
function migrate_v3(PDO $d): void {
  $sql = (string)$d->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")->fetchColumn();
  $hasEmail = (bool)$d->query("SELECT 1 FROM pragma_table_info('users') WHERE name='email'")->fetch();
  if (stripos($sql, 'CHECK(role') === false && $hasEmail) return;
  $have = array_column($d->query("SELECT name FROM pragma_table_info('users')")->fetchAll(), 'name');
  $cols = array_values(array_intersect(['id','role','login','display','pass_hash','created','last_class','email','phone','status'], $have));
  $list = implode(',', $cols);
  $d->exec('PRAGMA foreign_keys=OFF');
  $d->beginTransaction();
  try {
    $d->exec(users_ddl('users_new'));
    $d->exec("INSERT INTO users_new($list) SELECT $list FROM users");
    $d->exec('DROP TABLE users');
    $d->exec('ALTER TABLE users_new RENAME TO users');
    $d->commit();
  } catch (Throwable $e) { $d->rollBack(); throw $e; }
  $d->exec('PRAGMA foreign_keys=ON');
}

/** از مدل قدیمی (هر کاربر = یک کلاس) به مدل جدید (یک حساب، چند کلاس). */
function migrate_v1(PDO $d): void {
  $d->exec('PRAGMA foreign_keys=OFF');
  $d->beginTransaction();
  try {
    $d->exec('ALTER TABLE users RENAME TO users_v1');
    $d->exec('DROP TABLE IF EXISTS sessions');
    if (!$d->query("SELECT 1 FROM pragma_table_info('classes') WHERE name='teacher_id'")->fetch()) $d->exec('ALTER TABLE classes ADD COLUMN teacher_id INTEGER');
    create_schema($d);
    $d->exec("INSERT INTO users(id, role, login, display, pass_hash, created) SELECT id, 'teacher', login, login, pass_hash, created FROM users_v1 WHERE role = 'teacher'");
    $d->exec("UPDATE classes SET teacher_id = (SELECT id FROM users_v1 WHERE role = 'teacher' AND class_id = classes.id LIMIT 1)");
    $seen = [];
    $ins = $d->prepare("INSERT INTO users(id, role, login, display, pass_hash, created, last_class) VALUES(?, 'student', ?, ?, ?, ?, ?)");
    $mem = $d->prepare('INSERT OR IGNORE INTO memberships(user_id, class_id, joined) VALUES(?,?,?)');
    foreach ($d->query("SELECT * FROM users_v1 WHERE role = 'student' ORDER BY id")->fetchAll() as $u) {
      $l = $u['login']; if (isset($seen[$l])) $l = $l . '_' . $u['id']; $seen[$l] = 1;
      $ins->execute([$u['id'], $l, $l, $u['pass_hash'], $u['created'], $u['class_id']]);
      $mem->execute([$u['id'], $u['class_id'], $u['created']]);
    }
    $d->exec('DROP TABLE users_v1');
    $d->commit();
  } catch (Throwable $e) { $d->rollBack(); throw $e; }
  $d->exec('PRAGMA foreign_keys=ON');
}

function create_schema(PDO $d): void {
  $d->exec("
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY, role TEXT NOT NULL, login TEXT NOT NULL, display TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL, created INTEGER NOT NULL, last_class INTEGER,
    email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', UNIQUE(role, login));
  CREATE TABLE IF NOT EXISTS classes(
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
    notice TEXT NOT NULL DEFAULT '', notice_ts INTEGER NOT NULL DEFAULT 0,
    closed TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL,
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL);
  CREATE TABLE IF NOT EXISTS memberships(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    joined INTEGER NOT NULL, PRIMARY KEY(user_id, class_id));
  CREATE TABLE IF NOT EXISTS join_requests(
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE, ts INTEGER NOT NULL, UNIQUE(user_id, class_id));
  CREATE TABLE IF NOT EXISTS sessions(
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id INTEGER, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS attempts(k TEXT NOT NULL, ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS att_k ON attempts(k, ts);
  CREATE TABLE IF NOT EXISTS packs(
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS pack_items(
    id INTEGER PRIMARY KEY, pack_id INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
    type TEXT NOT NULL, label TEXT NOT NULL, mb REAL, url TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS notes(
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL, by_teacher INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', approved INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS questions(
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL, title TEXT NOT NULL, tag TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '',
    img TEXT NOT NULL DEFAULT '', aud TEXT NOT NULL DEFAULT '',
    approved INTEGER NOT NULL DEFAULT 0, pin INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS answers(
    id INTEGER PRIMARY KEY, question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL, by_teacher INTEGER NOT NULL DEFAULT 0, text TEXT NOT NULL DEFAULT '',
    img TEXT NOT NULL DEFAULT '', aud TEXT NOT NULL DEFAULT '',
    approved INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS helps(
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL, need TEXT NOT NULL, note TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '',
    reply TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS files(
    name TEXT PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    mime TEXT NOT NULL, size INTEGER NOT NULL, orig TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL);
  ");
}

function out(array $data, int $code = 200): never {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  header('X-Content-Type-Options: nosniff');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function fail(string $msg, int $code = 400): never { out(['error' => $msg], $code); }

function body(): array {
  $raw = file_get_contents('php://input');
  if ($raw === false || strlen($raw) > 1_000_000) fail('حجم درخواست زیاد است.', 413);
  if ($raw === '') return [];
  $j = json_decode($raw, true);
  if (!is_array($j)) fail('درخواست نامعتبر است.');
  return $j;
}

function str(mixed $v, int $max, int $min = 0): string {
  if (!is_string($v)) $v = '';
  $v = trim($v);
  if (mb_strlen($v) > $max) $v = mb_substr($v, 0, $max);
  if (mb_strlen($v) < $min) fail('یکی از فیلدها کوتاه‌تر از حد لازم است.');
  return $v;
}
function http_url(mixed $v): string {
  $v = str($v, 400);
  if ($v === '') return '';
  if (!preg_match('~^https?://[^\s<>"\']+$~i', $v)) fail('لینک باید با http یا https شروع شود.');
  return $v;
}
function img_data(mixed $v): string {
  if (!is_string($v) || $v === '') return '';
  if (strlen($v) > 250_000 || !preg_match('~^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$~', $v)) fail('عکس قبول نشد.');
  return $v;
}
function aud_data(mixed $v): string {
  if (!is_string($v) || $v === '') return '';
  if (strlen($v) > 650_000 || !preg_match('~^data:audio/(webm|ogg|mp4|mpeg|wav|x-m4a)(;codecs=[a-z0-9.,]+)?;base64,[A-Za-z0-9+/=]+$~', $v)) fail('صدا قبول نشد.');
  return $v;
}

function client_ip(): string { return $_SERVER['REMOTE_ADDR'] ?? '0'; }

function throttle(string $key, int $max = 8, int $window = 600): void {
  $d = db(); $k = hash('sha256', $key); $now = time();
  $d->prepare('DELETE FROM attempts WHERE ts < ?')->execute([$now - 86400]);
  $s = $d->prepare('SELECT COUNT(*) c FROM attempts WHERE k = ? AND ts >= ?'); $s->execute([$k, $now - $window]);
  if ((int)$s->fetch()['c'] >= $max) fail('تلاش‌های زیاد. چند دقیقه بعد دوباره امتحان کن.', 429);
}
function note_attempt(string $key): void {
  db()->prepare('INSERT INTO attempts(k, ts) VALUES(?, ?)')->execute([hash('sha256', $key), time()]);
}
function clear_attempts(string $key): void {
  db()->prepare('DELETE FROM attempts WHERE k = ?')->execute([hash('sha256', $key)]);
}

function is_https(): bool {
  return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

/** کلاس‌هایی که این کاربر می‌تونه توشون کار کنه (معلم: کلاس‌های خودش، دانش‌آموز: عضویت‌ها). */
function user_class_ids(array $u): array {
  $d = db();
  if ($u['role'] === 'teacher') { $s = $d->prepare('SELECT id FROM classes WHERE teacher_id = ? ORDER BY id'); $s->execute([$u['id']]); }
  else { $s = $d->prepare('SELECT class_id AS id FROM memberships WHERE user_id = ? ORDER BY joined, class_id'); $s->execute([$u['id']]); }
  return array_map('intval', array_column($s->fetchAll(), 'id'));
}
function resolve_class(array $u, ?int $want): ?int {
  $ids = user_class_ids($u);
  if ($want !== null && in_array($want, $ids, true)) return $want;
  $last = isset($u['last_class']) ? (int)$u['last_class'] : 0;
  if ($last && in_array($last, $ids, true)) return $last;
  return $ids[0] ?? null;
}

function start_session(int $uid, ?int $cid = null): void {
  $d = db(); $s = $d->prepare('SELECT * FROM users WHERE id = ?'); $s->execute([$uid]); $u = $s->fetch();
  $cid = resolve_class($u, $cid);
  if ($cid) $d->prepare('UPDATE users SET last_class = ? WHERE id = ?')->execute([$cid, $uid]);
  $tok = bin2hex(random_bytes(32)); $days = (int)(cfg()['session_days'] ?? 30); $exp = time() + $days * 86400;
  $d->prepare('INSERT INTO sessions(token_hash, user_id, class_id, expires) VALUES(?,?,?,?)')->execute([hash('sha256', $tok), $uid, $cid, $exp]);
  setcookie('cy_s', $tok, ['expires' => $exp, 'path' => '/', 'httponly' => true, 'secure' => is_https(), 'samesite' => 'Strict']);
}

function current_user(): ?array {
  $t = $_COOKIE['cy_s'] ?? '';
  if (!is_string($t) || !preg_match('/^[a-f0-9]{64}$/', $t)) return null;
  $h = hash('sha256', $t); $d = db();
  $s = $d->prepare('SELECT u.*, s.class_id AS sess_class FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?');
  $s->execute([$h, time()]);
  $u = $s->fetch();
  if (!$u) return null;
  $want = $u['sess_class'] !== null ? (int)$u['sess_class'] : null;
  $cid = resolve_class($u, $want);
  if ($cid !== $want) $d->prepare('UPDATE sessions SET class_id = ? WHERE token_hash = ?')->execute([$cid, $h]);
  $u['class_id'] = $cid; $u['class_name'] = '';
  if ($cid) { $n = $d->prepare('SELECT name FROM classes WHERE id = ?'); $n->execute([$cid]); $u['class_name'] = (string)$n->fetchColumn(); }
  return $u;
}

function require_user(): array {
  $u = current_user();
  if (!$u) fail('وارد نشدی.', 401);
  return $u;
}

function require_csrf(): void {
  if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'classyar') fail('درخواست نامعتبر.', 403);
}

function new_code(): string {
  $a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // بدون حرف‌های شبیه هم
  for ($t = 0; $t < 50; $t++) {
    $c = ''; for ($i = 0; $i < 6; $i++) $c .= $a[random_int(0, strlen($a) - 1)];
    $s = db()->prepare('SELECT 1 FROM classes WHERE code = ?'); $s->execute([$c]);
    if (!$s->fetch()) return $c;
  }
  fail('خطا در ساخت کد.', 500);
}

function check_pass(string $p): void {
  if (mb_strlen($p) < 6) fail('رمز باید حداقل ۶ حرف باشد.');
  if (mb_strlen($p) > 100) fail('رمز خیلی بلند است.');
}

function create_teacher(string $login, string $pass, string $className, string $display = '', string $email = ''): array {
  check_pass($pass);
  if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $login)) fail('نام کاربری فقط حرف انگلیسی، عدد و _ . - (۳ تا ۳۰ کاراکتر).');
  $d = db();
  $s = $d->prepare("SELECT 1 FROM users WHERE role='teacher' AND login = ?"); $s->execute([strtolower($login)]);
  if ($s->fetch()) fail('این نام کاربری قبلاً گرفته شده.', 409);
  $display = trim($display) !== '' ? mb_substr(trim($display), 0, 40) : strtolower($login);
  $d->beginTransaction();
  $d->prepare("INSERT INTO users(role, login, display, pass_hash, created, email) VALUES('teacher',?,?,?,?,?)")
    ->execute([strtolower($login), $display, password_hash($pass, PASSWORD_DEFAULT), time(), clean_email($email)]);
  $uid = (int)$d->lastInsertId();
  $r = ['class_id' => 0, 'code' => ''];
  if (trim($className) !== '') $r = create_class($uid, $className);
  $d->commit();
  return ['user_id' => $uid, 'class_id' => $r['class_id'], 'code' => $r['code']];
}

function create_admin(string $login, string $pass, string $display = ''): int {
  check_pass($pass);
  if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $login)) fail('نام کاربری فقط حرف انگلیسی، عدد و _ . - (۳ تا ۳۰ کاراکتر).');
  $d = db();
  $d->prepare("INSERT INTO users(role, login, display, pass_hash, created) VALUES('admin',?,?,?,?)")
    ->execute([strtolower($login), trim($display) !== '' ? mb_substr(trim($display), 0, 40) : 'مدیر', password_hash($pass, PASSWORD_DEFAULT), time()]);
  return (int)$d->lastInsertId();
}

function clean_email(string $e): string {
  $e = trim($e); if ($e === '') return '';
  if (strlen($e) > 120 || !filter_var($e, FILTER_VALIDATE_EMAIL)) fail('ایمیل درست نیست.');
  return strtolower($e);
}
function clean_phone(string $p): string {
  $p = strtr(trim($p), ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9']);
  $p = preg_replace('/[\s\-()]/', '', $p); if ($p === '') return '';
  if (!preg_match('/^\+?\d{10,14}$/', $p)) fail('شماره‌ی موبایل درست نیست.');
  return $p;
}

/* ---------- اعلان‌ها (فعلاً ایمیل؛ پیامک با sms_send وصل می‌شه) ---------- */
function base_url(): string {
  $b = (string)(cfg()['base_url'] ?? '');
  if ($b !== '') return rtrim($b, '/') . '/';
  $dir = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'))), '/');
  return (is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . $dir . '/';
}
function send_mail(string $to, string $subject, string $text): void {
  $from = (string)(cfg()['mail_from'] ?? ('noreply@' . preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? 'localhost')));
  $h = "From: =?UTF-8?B?" . base64_encode('کلاس‌یار') . "?= <$from>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n";
  @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', chunk_split(base64_encode($text)), $h);
}
/** هوک پیامک: وقتی سرویس پیامک گرفتی، اینجا صداش کن و true برگردون. */
function sms_send(string $phone, string $text): bool { return false; }

function outbox(string $line): void {
  $f = dirname((string)cfg()['db_path']) . '/outbox.log';
  if (is_file($f) && filesize($f) > 200000) @file_put_contents($f, '');
  @file_put_contents($f, date('c') . ' ' . $line . "\n", FILE_APPEND);
}
function notify_user(int $uid, string $subject, string $text): void {
  if (!(cfg()['notify'] ?? true)) return;
  $s = db()->prepare('SELECT email, phone FROM users WHERE id = ?'); $s->execute([$uid]); $u = $s->fetch();
  if (!$u) return;
  $text .= "\n\n" . base_url();
  if ($u['email'] !== '') { outbox("email uid=$uid subj=$subject"); send_mail($u['email'], $subject, $text); }
  elseif ($u['phone'] !== '' && sms_send($u['phone'], $subject . "\n" . $text)) outbox("sms uid=$uid subj=$subject");
}
function notify_class(int $cid, string $subject, string $text, int $except = 0): void {
  $s = db()->prepare('SELECT user_id FROM memberships WHERE class_id = ? LIMIT 400'); $s->execute([$cid]);
  foreach ($s->fetchAll() as $r) if ((int)$r['user_id'] !== $except) notify_user((int)$r['user_id'], $subject, $text);
}

function create_class(int $teacherId, string $name): array {
  $d = db(); $code = new_code();
  $d->prepare('INSERT INTO classes(name, code, created, teacher_id) VALUES(?,?,?,?)')->execute([$name, $code, time(), $teacherId]);
  return ['class_id' => (int)$d->lastInsertId(), 'code' => $code];
}
