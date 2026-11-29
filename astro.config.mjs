import { defineConfig } from 'astro/config';
// BASE را فقط وقتی سایت زیر یک مسیر فرعی منتشر می‌شود بده (مثلاً /classyar).
export default defineConfig({
  base: process.env.BASE || '/',
  build: { format: 'file' }
});
