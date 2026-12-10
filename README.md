# TO UCHIHA — Simulasi Ujian JFT-Basic (Bismillah Lulus Semua)

Aplikasi simulasi Computer-Based Test (CBT) **JFT-Basic** untuk peserta **TO Uchiha** dengan panel pengajar **Anggi Sensei**, berjalan di **Cloudflare Workers + Static Assets** dengan database **Supabase Postgres & Storage**.

## Arsitektur

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons (`src/`)
- **Backend API:** Cloudflare Workers + Hono (`worker/index.ts`, `worker/auth.ts`, `worker/exam.ts`, `worker/supabase.ts`)
- **Static Assets:** Cloudflare Workers Static Assets (`dist/`, termasuk gambar & audio `public/assets/step1..12/` dan foto Dojo)
- **Database & Media Storage:** Supabase Postgres (`supabase/migrations/`) & Supabase Storage bucket `exam-media`

## Materi & Data Bawaan

- **12 Paket Simulasi (Steps 1–12):** Total 590 soal mencakup Moji & Goi, Kaiwa & Hyōgen, Chōkai (audio), dan Dokkai.
- **27 Data Member Terdaftar:** Daftar peserta awal (`uchiha-member-01` s/d `uchiha-member-27`) siap aktivasi username & password melalui tab **Aktivasi Akun Member**.
- **Fitur CBT & Pengajar:** Timer 60 menit sinkron server, auto-submit, draft per-step tersimpan otomatis, highlight kata target Jepang, preview paket soal, laporan WhatsApp, dan kontrol *Kick* + pemantauan peserta live.

## Konfigurasi & Deployment

1. **Instal dependensi:**
   ```bash
   npm install
   ```
2. **Database Supabase:**
   Jalankan migrasi `supabase/migrations/0001_initial_schema.sql`, `0002_full_bismillah_schema.sql`, dan seed SQL di `supabase/seeds/`.
3. **Variabel Lokal (`.dev.vars`):**
   Salin `.dev.vars.example` menjadi `.dev.vars` lalu isi `SUPABASE_SERVICE_ROLE_KEY` dan `SESSION_SECRET`.
4. **Secret Produksi Cloudflare Worker:**
   ```bash
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put SESSION_SECRET
   ```
5. **Typecheck, Build & Deploy:**
   ```bash
   npm run lint
   npm run deploy
   ```
