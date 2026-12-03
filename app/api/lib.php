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
  $d->exec("
  CREATE TABLE IF NOT EXISTS classes(
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
    notice TEXT NOT NULL DEFAULT '', notice_ts INTEGER NOT NULL DEFAULT 0,
    closed TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY, role TEXT NOT NULL CHECK(role IN('teacher','student')),
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    login TEXT NOT NULL, pass_hash TEXT NOT NULL, created INTEGER NOT NULL,
    UNIQUE(role, class_id, login));
  CREATE TABLE IF NOT EXISTS sessions(
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL);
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

function start_session(int $uid): void {
  $tok = bin2hex(random_bytes(32)); $days = (int)(cfg()['session_days'] ?? 30); $exp = time() + $days * 86400;
  db()->prepare('INSERT INTO sessions(token_hash, user_id, expires) VALUES(?,?,?)')->execute([hash('sha256', $tok), $uid, $exp]);
  setcookie('cy_s', $tok, ['expires' => $exp, 'path' => '/', 'httponly' => true, 'secure' => is_https(), 'samesite' => 'Strict']);
}

function current_user(): ?array {
  $t = $_COOKIE['cy_s'] ?? '';
  if (!is_string($t) || !preg_match('/^[a-f0-9]{64}$/', $t)) return null;
  $s = db()->prepare('SELECT u.*, c.name AS class_name FROM sessions s JOIN users u ON u.id = s.user_id JOIN classes c ON c.id = u.class_id WHERE s.token_hash = ? AND s.expires > ?');
  $s->execute([hash('sha256', $t), time()]);
  $u = $s->fetch();
  return $u ?: null;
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

function create_teacher(string $login, string $pass, string $className): array {
  check_pass($pass);
  if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $login)) fail('نام کاربری فقط حرف انگلیسی، عدد و _ . - (۳ تا ۳۰ کاراکتر).');
  $d = db();
  $s = $d->prepare("SELECT 1 FROM users WHERE role='teacher' AND login = ?"); $s->execute([strtolower($login)]);
  if ($s->fetch()) fail('این نام کاربری قبلاً گرفته شده.', 409);
  $d->beginTransaction();
  $code = new_code();
  $d->prepare('INSERT INTO classes(name, code, created) VALUES(?,?,?)')->execute([$className, $code, time()]);
  $cid = (int)$d->lastInsertId();
  $d->prepare("INSERT INTO users(role, class_id, login, pass_hash, created) VALUES('teacher',?,?,?,?)")
    ->execute([$cid, strtolower($login), password_hash($pass, PASSWORD_DEFAULT), time()]);
  $uid = (int)$d->lastInsertId();
  $d->commit();
  return ['user_id' => $uid, 'class_id' => $cid, 'code' => $code];
}
