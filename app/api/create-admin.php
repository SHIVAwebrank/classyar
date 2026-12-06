<?php
// استفاده (فقط از ترمینال):  php create-admin.php نام_کاربری رمز "اسم مدیر"
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
[$_, $u, $p, $n] = array_pad($argv, 4, '');
if (!$u || !$p) { fwrite(STDERR, "php create-admin.php username password \"Name\"\n"); exit(1); }
create_admin($u, $p, $n ?: 'مدیر');
echo "مدیر ساخته شد.\n";
