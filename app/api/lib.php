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
  if (!$d->query("SELECT 1 FROM pragma_table_info('sessions') WHERE name='real_id'")->fetch()) $d->exec('ALTER TABLE sessions ADD COLUMN real_id INTEGER NOT NULL DEFAULT 0');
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
  CREATE TABLE IF NOT EXISTS push_subs(
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, endpoint TEXT NOT NULL UNIQUE, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS notifs(
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS assignments(
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', due INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS submissions(
    id INTEGER PRIMARY KEY, assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL DEFAULT '',
    img TEXT NOT NULL DEFAULT '', aud TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
    feedback TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, checked INTEGER NOT NULL DEFAULT 0, UNIQUE(assignment_id, user_id));
  CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS courses(
    id INTEGER PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'in', teacher TEXT NOT NULL DEFAULT '',
    info TEXT NOT NULL DEFAULT '', cap INTEGER NOT NULL DEFAULT 0, open INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS reservations(
    id INTEGER PRIMARY KEY, course_id INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL, family TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', mode TEXT NOT NULL DEFAULT 'in', status TEXT NOT NULL DEFAULT 'new', ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS rsv_c ON reservations(course_id, status);
  CREATE TABLE IF NOT EXISTS teacher_prefs(
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, per_day INTEGER NOT NULL DEFAULT 3, last INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sessions(
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id INTEGER, expires INTEGER NOT NULL, real_id INTEGER NOT NULL DEFAULT 0);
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
  $s = $d->prepare('SELECT u.*, s.class_id AS sess_class, s.real_id AS real_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?');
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
  $d = db();
  $s = $d->prepare('SELECT email, phone FROM users WHERE id = ?'); $s->execute([$uid]); $u = $s->fetch();
  if (!$u) return;
  $fallback = ['email' => $u['email'], 'phone' => $u['phone'], 'uid' => $uid, 'subject' => $subject, 'text' => $text . "\n\n" . base_url()];
  $subs = [];
  if (push_enabled()) {
    $d->prepare('INSERT INTO notifs(user_id,title,body,ts) VALUES(?,?,?,?)')->execute([$uid, $subject, $text, time()]);
    $d->exec('DELETE FROM notifs WHERE ts < ' . (time() - 3 * 86400));
    $q = $d->prepare('SELECT id, endpoint FROM push_subs WHERE user_id = ?'); $q->execute([$uid]); $subs = $q->fetchAll();
  }
  if (!$subs) { notify_fallback($fallback); return; }
  // اول اعلان گوشی؛ اگه نرسید (یا فرستادن شکست خورد) همون خبر ایمیل/پیامک می‌شه.
  static $reg = false; if (!$reg) { $reg = true; register_shutdown_function('push_flush'); }
  $GLOBALS['cy_push'][] = ['subs' => $subs, 'fb' => $fallback];
}
function notify_fallback(array $f): void {
  if ($f['email'] !== '') { outbox("email uid={$f['uid']} subj={$f['subject']}"); send_mail($f['email'], $f['subject'], $f['text']); }
  elseif ($f['phone'] !== '' && sms_send($f['phone'], $f['subject'] . "\n" . $f['text'])) outbox("sms uid={$f['uid']} subj={$f['subject']}");
}

/* ---------- اعلان روی گوشی (Web Push بدون محتوا؛ متن رو خود برنامه از سرور می‌گیره) ---------- */
function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
/** کلید VAPID؛ بار اول ساخته می‌شه و تو data/vapid.json می‌مونه. اگه openssl نباشه null. */
function vapid_keys(): ?array {
  static $k = false; if ($k !== false) return $k; $k = null;
  try {
    $f = dirname(cfg()['db_path']) . '/vapid.json';
    if (is_file($f)) { $j = json_decode((string)file_get_contents($f), true); if (!empty($j['pem']) && !empty($j['pub'])) return $k = $j; }
    if (!function_exists('openssl_pkey_new')) return null;
    $res = @openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    if (!$res) return null;
    openssl_pkey_export($res, $pem); $ec = openssl_pkey_get_details($res)['ec'] ?? null; if (!$ec) return null;
    $pub = "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
    $k = ['pem' => $pem, 'pub' => b64u($pub)];
    if (@file_put_contents($f, json_encode($k), LOCK_EX) === false) return $k = null;
    @chmod($f, 0600);
  } catch (Throwable $e) { error_log('classyar vapid: ' . $e->getMessage()); $k = null; }
  return $k;
}
function push_enabled(): bool { return (cfg()['push'] ?? true) && vapid_keys() !== null; }
/** فقط سرویس‌های اعلانِ شناخته‌شده؛ وگرنه کاربر می‌تونه سرور رو به آدرس دلخواه وصل کنه. */
function push_endpoint_ok(string $ep): bool {
  $p = parse_url($ep); if (!$p || empty($p['host']) || strlen($ep) > 600) return false;
  $host = strtolower($p['host']); $scheme = $p['scheme'] ?? '';
  foreach ((array)(cfg()['push_hosts'] ?? []) as $h) if ($host === $h) return in_array($scheme, ['https', 'http'], true);
  if ($scheme !== 'https') return false;
  foreach (['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com', 'push.microsoft.com'] as $ok)
    if ($host === $ok || substr($host, -strlen('.' . $ok)) === '.' . $ok) return true;
  return false;
}
function der_to_raw(string $der): string {
  $o = 2; if (ord($der[1]) & 0x80) $o += ord($der[1]) & 0x7f;
  $rl = ord($der[$o + 1]); $r = substr($der, $o + 2, $rl); $o += 2 + $rl;
  $sl = ord($der[$o + 1]); $sg = substr($der, $o + 2, $sl);
  return str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT) . str_pad(ltrim($sg, "\0"), 32, "\0", STR_PAD_LEFT);
}
function vapid_auth(string $endpoint): string {
  $k = vapid_keys(); $p = parse_url($endpoint);
  $aud = ($p['scheme'] ?? 'https') . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '');
  $sub = (string)(cfg()['push_subject'] ?? '');
  if ($sub === '') { $b = base_url(); $sub = strpos($b, 'https://') === 0 ? $b : 'mailto:' . (preg_match('/<([^>]+)>/', (string)(cfg()['mail_from'] ?? ''), $m) ? $m[1] : 'admin@example.com'); }
  $in = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256'])) . '.' . b64u(json_encode(['aud' => $aud, 'exp' => time() + 43200, 'sub' => $sub]));
  openssl_sign($in, $der, $k['pem'], OPENSSL_ALGO_SHA256);
  return 'vapid t=' . $in . '.' . b64u(der_to_raw($der)) . ', k=' . $k['pub'];
}
function push_post(string $endpoint): int {
  $h = ['Authorization: ' . vapid_auth($endpoint), 'TTL: 86400', 'Urgency: high', 'Content-Length: 0'];
  if (function_exists('curl_init')) {
    $c = curl_init($endpoint);
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_HTTPHEADER => $h, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_FOLLOWLOCATION => false]);
    curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE); curl_close($c); return $code;
  }
  $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => implode("\r\n", $h), 'content' => '', 'timeout' => 6, 'ignore_errors' => true, 'follow_location' => 0]]);
  @file_get_contents($endpoint, false, $ctx);
  foreach (($http_response_header ?? []) as $l) if (preg_match('#^HTTP/\S+ (\d+)#', $l, $m)) return (int)$m[1];
  return 0;
}
/** آخر درخواست صدا زده می‌شه (بعد از اینکه جواب به مرورگر رفته). */
function push_flush(): void {
  $q = $GLOBALS['cy_push'] ?? []; $GLOBALS['cy_push'] = []; if (!$q) return;
  ignore_user_abort(true); if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
  foreach ($q as $it) {
    $ok = false;
    foreach ($it['subs'] as $sub) {
      $code = push_post($sub['endpoint']);
      if ($code >= 200 && $code < 300) { $ok = true; outbox("push uid={$it['fb']['uid']} ok subj={$it['fb']['subject']}"); }
      elseif ($code === 404 || $code === 410) { try { db()->prepare('DELETE FROM push_subs WHERE id = ?')->execute([$sub['id']]); } catch (Throwable $e) {} }
      else outbox("push uid={$it['fb']['uid']} failed code=$code");
    }
    if (!$ok) notify_fallback($it['fb']);
  }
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


/* ---------- پیگیری معلم: کارهای باز + یادآوری چندبار در روز ---------- */
/** کارهای بازِ هر کلاسِ معلم. همه‌چیز از دیتابیس شمرده می‌شه، چیزی جدا ذخیره نمی‌شه. */
function teacher_todo(int $tid): array {
  $d = db(); $out = []; $total = 0; $oldest = 0;
  $cs = $d->prepare('SELECT id, name FROM classes WHERE teacher_id = ? ORDER BY id'); $cs->execute([$tid]);
  foreach ($cs->fetchAll() as $c) {
    $id = (int)$c['id'];
    $n = fn(string $sql) => (int)$d->query($sql)->fetchColumn();
    $o = [
      'id' => $id, 'name' => $c['name'],
      'req'   => $n("SELECT COUNT(*) FROM join_requests WHERE class_id = $id"),
      'qwait' => $n("SELECT COUNT(*) FROM questions WHERE class_id = $id AND approved = 0"),
      'noans' => $n("SELECT COUNT(*) FROM questions q WHERE q.class_id = $id AND q.approved = 1 AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.by_teacher = 1)"),
      'await' => $n("SELECT COUNT(*) FROM answers a JOIN questions q ON q.id = a.question_id WHERE q.class_id = $id AND a.approved = 0"),
      'nwait' => $n("SELECT COUNT(*) FROM notes WHERE class_id = $id AND approved = 0"),
      'help'  => $n("SELECT COUNT(*) FROM helps WHERE class_id = $id AND done = 0"),
      'wcheck' => $n("SELECT COUNT(*) FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.class_id = $id AND s.status = 'pending'"),
      // تکلیف‌هایی که مهلتشون گذشته و بعضی از بچه‌ها هنوز چیزی نفرستادن (تعداد نفر)
      'late'  => $n("SELECT COUNT(*) FROM assignments a JOIN memberships m ON m.class_id = a.class_id WHERE a.class_id = $id AND a.due > 0 AND a.due < " . time() . " AND NOT EXISTS (SELECT 1 FROM submissions s WHERE s.assignment_id = a.id AND s.user_id = m.user_id)"),
    ];
    $o['total'] = $o['req'] + $o['qwait'] + $o['noans'] + $o['await'] + $o['nwait'] + $o['help'] + $o['wcheck'] + $o['late'];
    $total += $o['total'];
    $ts = $n("SELECT MIN(t) FROM (SELECT MIN(ts) t FROM join_requests WHERE class_id = $id UNION ALL SELECT MIN(ts) FROM questions WHERE class_id = $id AND approved = 0 UNION ALL SELECT MIN(ts) FROM notes WHERE class_id = $id AND approved = 0 UNION ALL SELECT MIN(ts) FROM helps WHERE class_id = $id AND done = 0)");
    if ($ts && (!$oldest || $ts < $oldest)) $oldest = $ts;
    $out[] = $o;
  }
  return ['total' => $total, 'oldest' => $oldest, 'classes' => $out];
}
function teacher_per_day(int $tid): int {
  $s = db()->prepare('SELECT per_day FROM teacher_prefs WHERE user_id = ?'); $s->execute([$tid]);
  $v = $s->fetchColumn();
  return $v === false ? 3 : max(0, min(4, (int)$v));
}
/** ساعت‌های یادآوری برای «n بار در روز». */
function remind_hours(int $n): array {
  return [0 => [], 1 => [9], 2 => [9, 17], 3 => [9, 13, 18], 4 => [9, 12, 15, 19]][max(0, min(4, $n))];
}
function todo_text(array $t): string {
  $lines = [];
  foreach ($t['classes'] as $c) {
    if (!$c['total']) continue;
    $p = [];
    if ($c['req'])   $p[] = $c['req'] . ' درخواست عضویت';
    if ($c['help'])  $p[] = $c['help'] . ' درخواست کمک';
    if ($c['wcheck']) $p[] = $c['wcheck'] . ' تکلیف منتظر بررسی';
    if ($c['late']) $p[] = $c['late'] . ' تکلیفِ ارسال‌نشده (مهلت گذشته)';
    if ($c['noans']) $p[] = $c['noans'] . ' سوال بدون جواب';
    if ($c['qwait']) $p[] = $c['qwait'] . ' سوال منتظر تأیید';
    if ($c['await']) $p[] = $c['await'] . ' جواب منتظر تأیید';
    if ($c['nwait']) $p[] = $c['nwait'] . ' جزوه منتظر تأیید';
    $lines[] = '• ' . $c['name'] . ': ' . implode('، ', $p);
  }
  return implode("\n", $lines);
}
/**
 * از کرون صدا زده می‌شه (api/remind.php). برای هر معلمی که ایمیل داره و کار باز داره،
 * اگه نوبت یادآوریش رسیده باشه ایمیل می‌فرسته. تعداد ایمیل‌های فرستاده‌شده رو برمی‌گردونه.
 */
function remind_run(?int $now = null): int {
  if (!(cfg()['notify'] ?? true)) return 0;
  if (!empty(cfg()['remind_tz'])) @date_default_timezone_set((string)cfg()['remind_tz']);
  $now = $now ?? time(); $d = db(); $sent = 0;
  $q = $d->query("SELECT id, display, email FROM users WHERE role = 'teacher' AND email <> ''");
  foreach ($q->fetchAll() as $t) {
    $tid = (int)$t['id'];
    $slot = 0;
    foreach (remind_hours(teacher_per_day($tid)) as $h) { $st = mktime($h, 0, 0, (int)date('n', $now), (int)date('j', $now), (int)date('Y', $now)); if ($st <= $now && $now - $st < 3 * 3600) $slot = $st; }
    if (!$slot) continue;
    $last = $d->prepare('SELECT last FROM teacher_prefs WHERE user_id = ?'); $last->execute([$tid]);
    if ((int)$last->fetchColumn() >= $slot) continue;
    $todo = teacher_todo($tid);
    $d->prepare('INSERT INTO teacher_prefs(user_id, per_day, last) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET last = excluded.last')->execute([$tid, teacher_per_day($tid), $now]);
    if (!$todo['total']) continue;
    notify_user($tid, $todo['total'] . ' کار باز تو کلاس‌یار منتظر توئه', "سلام،\n" . todo_text($todo) . "\n\nبرنامه رو باز کن تا یکی‌یکی برسی بهشون.");
    $sent++;
  }
  return $sent;
}


/** اعلان همگانی مدیر (برای همه دیده می‌شه، حتی بدون ورود). */
function site_notice(): ?array {
  $s = db()->prepare("SELECT v FROM settings WHERE k = 'notice'"); $s->execute(); $v = $s->fetchColumn();
  if (!$v) return null; $j = json_decode((string)$v, true);
  return is_array($j) && ($j['text'] ?? '') !== '' ? ['text' => (string)$j['text'], 'kind' => ($j['kind'] ?? '') === 'close' ? 'close' : 'info', 'ts' => (int)($j['ts'] ?? 0)] : null;
}
function site_notice_set(string $text, string $kind): void {
  $v = $text === '' ? '' : json_encode(['text' => $text, 'kind' => $kind === 'close' ? 'close' : 'info', 'ts' => time()], JSON_UNESCAPED_UNICODE);
  db()->prepare("INSERT INTO settings(k, v) VALUES('notice', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([$v]);
}
/** کلاس‌هایی که تو ۲۴ ساعت گذشته «تعطیل» اعلام شدن (فقط اسم، بدون محتوا). */
function closed_today(): array {
  $o = [];
  foreach (db()->query("SELECT c.name, c.closed, u.display AS t FROM classes c JOIN users u ON u.id = c.teacher_id WHERE c.closed != ''")->fetchAll() as $r) {
    $j = json_decode($r['closed'], true); if (is_array($j) && time() - (int)($j['ts'] ?? 0) < 86400) $o[] = ['name' => $r['name'], 'teacher' => $r['t']];
  }
  return $o;
}
/** آخرین فعالیت‌ها تو همه‌ی کلاس‌ها، برای مدیر. محتوای درخواست کمک محرمانه نشون داده نمی‌شه. */
function admin_feed(int $limit = 80): array {
  $d = db(); $f = [];
  $nm = "COALESCE(NULLIF(u.display,''), u.login)";
  $add = function (string $sql, callable $map) use ($d, &$f, $limit) { foreach ($d->query($sql . " ORDER BY 1 DESC LIMIT $limit")->fetchAll() as $r) $f[] = $map($r); };
  $cut = fn($t) => mb_substr(trim((string)$t), 0, 140);
  $add("SELECT q.ts, q.class_id, c.name AS cn, q.title AS tx, q.approved AS ap, $nm AS who, u.role AS role FROM questions q JOIN classes c ON c.id=q.class_id LEFT JOIN users u ON u.id=q.user_id",
    fn($r) => ['k' => 'سوال', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => (string)$r['role'], 'text' => $cut($r['tx']), 'ok' => (int)$r['ap']]);
  $add("SELECT a.ts, q.class_id, c.name AS cn, a.text AS tx, a.approved AS ap, $nm AS who, u.role AS role FROM answers a JOIN questions q ON q.id=a.question_id JOIN classes c ON c.id=q.class_id LEFT JOIN users u ON u.id=a.user_id",
    fn($r) => ['k' => 'جواب', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => (string)$r['role'], 'text' => $cut($r['tx']), 'ok' => (int)$r['ap']]);
  $add("SELECT n.ts, n.class_id, c.name AS cn, n.title AS tx, n.approved AS ap, $nm AS who, u.role AS role FROM notes n JOIN classes c ON c.id=n.class_id LEFT JOIN users u ON u.id=n.user_id",
    fn($r) => ['k' => 'جزوه', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => (string)$r['role'], 'text' => $cut($r['tx']), 'ok' => (int)$r['ap']]);
  $add("SELECT p.ts, p.class_id, c.name AS cn, p.title AS tx, 1 AS ap, COALESCE(NULLIF(u.display,''), u.login) AS who, 'teacher' AS role FROM packs p JOIN classes c ON c.id=p.class_id LEFT JOIN users u ON u.id=c.teacher_id",
    fn($r) => ['k' => 'درس', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => 'teacher', 'text' => $cut($r['tx']), 'ok' => 1]);
  $add("SELECT a.ts, a.class_id, c.name AS cn, a.title AS tx, 1 AS ap, COALESCE(NULLIF(u.display,''), u.login) AS who FROM assignments a JOIN classes c ON c.id=a.class_id LEFT JOIN users u ON u.id=c.teacher_id",
    fn($r) => ['k' => 'تکلیف', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => 'teacher', 'text' => $cut($r['tx']), 'ok' => 1]);
  $add("SELECT s.ts, a.class_id, c.name AS cn, a.title AS tx, s.status AS st, $nm AS who FROM submissions s JOIN assignments a ON a.id=s.assignment_id JOIN classes c ON c.id=a.class_id LEFT JOIN users u ON u.id=s.user_id",
    fn($r) => ['k' => 'تحویل تکلیف', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => (string)$r['who'], 'role' => 'student', 'text' => $cut($r['tx']) . ($r['st'] === 'ok' ? ' (تأیید شد)' : ($r['st'] === 'redo' ? ' (برگشت برای اصلاح)' : '')), 'ok' => $r['st'] === 'ok' ? 1 : 0]);
  $add("SELECT h.ts, h.class_id, c.name AS cn FROM helps h JOIN classes c ON c.id=h.class_id",
    fn($r) => ['k' => 'کمک محرمانه', 'ts' => (int)$r['ts'], 'cid' => (int)$r['class_id'], 'cls' => $r['cn'], 'who' => '', 'role' => 'student', 'text' => 'محتوا فقط برای معلم قابل دیدنه.', 'ok' => 1]);
  usort($f, fn($a, $b) => $b['ts'] <=> $a['ts']);
  return array_slice($f, 0, $limit);
}
