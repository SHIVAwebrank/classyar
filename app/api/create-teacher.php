<?php
// استفاده (فقط از ترمینال):  php create-teacher.php نام_کاربری رمز "اسم کلاس"  — بهتره معلم‌ها رو مدیر از داخل برنامه اضافه کنه
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
[$_, $u, $p, $n] = array_pad($argv, 4, '');
if (!$u || !$p || !$n) { fwrite(STDERR, "php create-teacher.php username password \"Class name\"\n"); exit(1); }
$r = create_teacher($u, $p, $n);
echo "ساخته شد. کد کلاس: {$r['code']}\n";
