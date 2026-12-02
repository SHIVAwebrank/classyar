<?php
// کپی کن به config.php و مقدارها را عوض کن.
return [
  // مسیر فایل دیتابیس. بهتره بیرون از پوشه‌ی public باشه.
  'db_path'      => __DIR__ . '/../data/classyar.sqlite',
  // کلید دعوت برای ثبت‌نام معلم. به معلم‌ها بده تا خودشون کلاس بسازن. خالی = ثبت‌نام معلم بسته است.
  'teacher_invite' => 'CHANGE-ME-LONG-RANDOM',
  // مدت اعتبار ورود (روز)
  'session_days' => 30,
];
