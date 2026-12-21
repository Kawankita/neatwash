# NeatWash — Smart Laundry

Landing page publik, asisten pemesanan AI WhatsApp, pembayaran QRIS Midtrans, dan dashboard operasional admin dalam satu aplikasi **Next.js 15 (App Router) + TypeScript strict**.

NeatWash adalah studi kasus lengkap "smart laundry": pelanggan memesan lewat WhatsApp (atau kalkulator di landing page), asisten AI menggali kebutuhan dan membuat pesanan setelah konfirmasi eksplisit, admin menimbang berat aktual dan mengirim tagihan QRIS, lalu pelanggan memantau progres tanpa perlu login.

---

## Daftar Isi

- [Fitur unggulan](#fitur-unggulan)
- [Tangkapan layar & desain](#tangkapan-layar--desain)
- [Arsitektur](#arsitektur)
- [Tech stack](#tech-stack)
- [Struktur proyek](#struktur-proyek)
- [Mulai cepat (mode demo)](#mulai-cepat-mode-demo)
- [Environment variables](#environment-variables)
- [Menghubungkan Supabase](#menghubungkan-supabase)
- [Deploy produksi (Vercel + Supabase)](#deploy-produksi-vercel--supabase)
- [WhatsApp Cloud API + webhook](#whatsapp-cloud-api--webhook)
- [OpenWA — gateway WhatsApp gratis (self-hosted)](#openwa--gateway-whatsapp-gratis-self-hosted)
- [Hosting produksi: Railway Free tanpa kartu kredit](#hosting-produksi-railway-free-tanpa-kartu-kredit)
- [Integrasi Midtrans QRIS (sandbox & produksi)](#integrasi-midtrans-qris-sandbox--produksi)
- [Referensi API](#referensi-api)
- [Alur status pesanan](#alur-status-pesanan)
- [Pembaruan real-time & notifikasi WhatsApp](#pembaruan-real-time--notifikasi-whatsapp)
- [Keputusan keamanan](#keputusan-keamanan)
- [Checklist pengujian manual](#checklist-pengujian-manual)
- [Troubleshooting](#troubleshooting)

---

## Fitur unggulan

### Publik (`/`)

- **Landing page hangat & editorial** dengan palet beige–terracotta–kuning, foto lokal, animasi halus berbasis **GSAP ScrollTrigger** dan **Lenis** smooth scroll (otomatis nonaktif saat `prefers-reduced-motion`).
- **Katalog layanan dinamis** dari database — harga, satuan, durasi, dan deskripsi langsung mengikuti perubahan admin.
- **Kalkulator estimasi biaya** interaktif (pilih layanan, atur kg/pcs, pilih COD/QRIS) yang menghasilkan pesan WhatsApp berisi ringkasan estimasi.
- **Cek status pesanan** lewat `GET /api/orders/track?code=LND-YYYYMM-NNN` — hanya mengembalikan progres, layanan, jumlah, dan total; **tanpa nomor HP atau alamat**. Selama kartu hasil terbuka, data diperbarui otomatis tiap ±5 detik (indikator *Diperbarui otomatis · HH:MM:SS WIB*) tanpa refresh manual; polling berhenti saat tab tersembunyi dan langsung menyegarkan saat tab aktif kembali.
- Area layanan, jam operasional, testimoni, FAQ aksesibel (`<details>`), dan CTA WhatsApp di seluruh halaman.
- Responsif dari 360 px hingga desktop, target sentuh minimal 44 px, focus ring jelas, skip link, dan atribut ARIA pada widget interaktif.

### Admin (`/admin`)

- **Autentikasi** lewat Supabase Auth (`@supabase/ssr`) atau cookie HttpOnly bertanda tangan HMAC pada mode demo. Middleware melindungi seluruh `/admin/*`; layout dan setiap route handler admin memverifikasi ulang sesi & role.
- **Overview bento**: pendapatan bulan ini + perubahan vs bulan lalu, 4 KPI (Pesanan Hari Ini, Menunggu Jemput, Pendapatan QRIS, Pendapatan COD), grafik batang bertumpuk **Recharts** 7 hari, kapasitas penjemputan, status integrasi sistem, dan tabel pesanan terbaru dengan pencarian & filter.
- **Manajemen pesanan**: pencarian, filter status/metode/status bayar, **pagination server-side** (10/20/50 baris), chip ringkasan per status.
- **Drawer detail pesanan**:
  - tombol aksi lanjut tahap (`Konfirmasi & Jadwalkan Jemput` → `Tandai Sudah Dijemput` → `Konfirmasi Berat & Timbang` → `Mulai Proses Cuci` → `Serahkan ke Kurir` → `Selesaikan Pesanan`);
  - input **berat/jumlah aktual** yang langsung menghitung ulang `total_amount` (`qty × harga layanan`);
  - ubah status manual & tugaskan kurir;
  - **Tandai COD Lunas**;
  - **QRIS**: buat tagihan Midtrans (atau payload demo), tampilkan QR, kirim ke WhatsApp pelanggan, dan tombol **Simulasi Lunas (Demo)** yang hanya aktif saat Midtrans belum dikonfigurasi;
  - **audit log** lengkap (aktor, aksi, nilai lama → baru, waktu WIB).
- **CRUD layanan**: tambah/edit lewat modal dengan React Hook Form + Zod, toggle aktif/nonaktif (langsung hilang dari landing page & prompt AI), tandai populer, hapus dengan konfirmasi (ditolak jika layanan sudah dipakai pesanan).
- **Pembayaran**: ringkasan diterima/terbuka, riwayat transaksi QRIS & COD, filter, dan akses cepat ke detail pesanan.
- **Pelanggan**: daftar dengan total belanja, jumlah pesanan, pesanan terakhir, dan tautan chat WhatsApp.
- **Laporan**: KPI bulanan, grafik 7 hari + tabel, komposisi QRIS/COD, distribusi status, ekspor CSV 7 hari.
- **Dark / light mode** tersimpan di `localStorage`, navigasi pill charcoal yang responsif, dan loading/empty/error state di seluruh halaman.
- **Selalu live tanpa refresh manual** — `AdminShell` memanggil `router.refresh()` tiap ±8 detik (dengan indikator *Live · HH:MM:SS WIB*), sehingga KPI, daftar pesanan, pembayaran, pelanggan, dan laporan mengikuti perubahan dari webhook/OpenWA/admin lain. Drawer detail yang terbuka mem-poll `GET /api/admin/orders/[id]` tiap ±5 detik dan tetap mempertahankan editan form yang belum disimpan; semua polling berhenti saat tab tidak terlihat dan berjalan lagi saat tab fokus/online.

### Integrasi

- **AI WhatsApp CS** — Gemini `generateContent` dengan **Structured Outputs** (`responseJsonSchema`) + validasi ganda Zod. Menyimpan riwayat di `chat_sessions`, membuat `customers` + `orders` hanya setelah konfirmasi, mereset sesi, lalu mengirim kode pesanan. Tanpa `GEMINI_API_KEY`, webhook memakai balasan rule-based agar tetap bisa diuji.
- **Webhook Midtrans** — verifikasi `signature_key` SHA512 (`order_id + status_code + gross_amount + ServerKey`), `settlement`/`capture` → `payments.status = paid`, `orders.payment_status = paid`, status pindah ke `in_process`, lalu notifikasi WhatsApp (sekali saja, idempoten).
- **Notifikasi WhatsApp otomatis** — dikirim terpusat dari `src/lib/services/order-notifications.ts` untuk **setiap perubahan status/lunas**: jadwal jemput, sudah dijemput, selesai ditimbang (berat aktual + total), menunggu pembayaran, tagihan QRIS terbit, pembayaran QRIS/COD diterima, sedang dicuci, sedang diantar, **selesai** (ucapan terima kasih + ajakan laundry lagi), pembatalan, dan pembaruan berat. Pesan memakai tautan produksi `https://neatwash.vercel.app/#tracking`.
- **Webhook WhatsApp** — dua provider yang bisa dipilih lewat `WHATSAPP_PROVIDER`:
  - `meta` — WhatsApp Cloud API resmi: verifikasi `hub.verify_token` (GET) dan `X-Hub-Signature-256` HMAC-SHA256 atas raw body (POST).
  - `openwa` — gateway [OpenWA](https://github.com/rmyndharis/OpenWA) self-hosted (gratis, tidak resmi): verifikasi `X-OpenWA-Signature` (`sha256=<hex>` HMAC-SHA256 atas raw body), lalu balasan dikirim lewat `send-text` OpenWA. Keduanya memakai pipeline AI/pemesanan yang sama di `src/lib/services/whatsapp-inbound.ts`.

---

## Tangkapan layar & desain

Aset foto berada di `public/images/img-01.jpg` … `img-16.jpg` (diunduh dari referensi desain). Mockup HTML desain asli tidak disertakan dalam repo ini; komponen UI di `src/components` dan token warna di bawah menjadi acuan implementasi.

Token warna landing: `#F2EBE1` (surface-warm), `#C8430A` (primary), `#F6B71D` (secondary), `#0B56A4` (tertiary), `#1A1A1A` (on-surface) dengan font **Plus Jakarta Sans**. Admin memakai kanvas `#F3F4F6`, aksen `#F45D22`, pill charcoal, dan font **Inter**.

---

## Arsitektur

```mermaid
flowchart LR
  subgraph Klien
    P["Pelanggan<br/>Landing page"]
    WA["WhatsApp<br/>(Meta Cloud API / OpenWA)"]
    A["Admin<br/>/login → /admin"]
  end

  subgraph Next["Next.js 15 App Router (server)"]
    UI["Landing & Admin UI<br/>React 19 + Tailwind + GSAP/Lenis + Recharts"]
    MW["middleware.ts<br/>proteksi /admin/*"]
    API["Route Handlers<br/>/api/*"]
    REPO["Repository<br/>validasi Zod + audit log"]
    AI["gemini-cs.ts<br/>system prompt + JSON schema"]
    MT["midtrans.ts<br/>Core API + SHA512"]
    WAC["whatsapp.ts<br/>Meta Graph API / OpenWA"]
  end

  subgraph Data
    LDB[(".data/neatwash.json<br/>mode local")]
    SB[("Supabase<br/>Postgres + Auth + RLS")]
  end

  subgraph Eksternal
    GM["Google Gemini"]
    MD["Midtrans Sandbox"]
  end

  P -->|"kalkulator, tracking"| API
  A -->|"login, CRUD, QRIS"| MW --> UI
  UI --> API
  WA -->|"webhook /api/webhooks/{whatsapp,openwa}"| API
  API --> REPO
  API --> AI --> GM
  API --> MT --> MD
  API --> WAC --> WA
  MD -->|"webhook settlement"| API
  REPO --> LDB
  REPO --> SB
```

### Alur pemesanan AI WhatsApp

```mermaid
sequenceDiagram
  autonumber
  participant C as Pelanggan (WA)
  participant WH as POST /api/webhooks/whatsapp
  participant DB as chat_sessions / services
  participant AI as Gemini CS (structured JSON)
  participant ORD as customers + orders

  C->>WH: "Mau cuci kering lipat 5 kg, jemput besok pagi"
  WH->>WH: Verifikasi X-Hub-Signature-256
  WH->>DB: Ambil riwayat sesi + layanan aktif
  WH->>AI: Riwayat + pesan baru + system prompt
  AI-->>WH: { reply, order: null }
  WH->>DB: Simpan riwayat sesi
  WH->>C: Balasan CS (tanya alamat & konfirmasi)
  C->>WH: "Ya, sesuai. Jl. Kemang Raya 18"
  WH->>AI: Riwayat + pesan konfirmasi
  AI-->>WH: { reply, order: { nama, no_hp, alamat, service_id, estimated_qty, pickup_schedule, payment_method, notes } }
  WH->>WH: Validasi Zod (aiOrderSchema) + cek service_id aktif
  WH->>ORD: Upsert customer, buat order + audit log
  WH->>DB: Reset chat_sessions (is_active = false)
  WH->>C: Kode pesanan + ringkasan + estimasi biaya
```

### Alur pembayaran QRIS

```mermaid
sequenceDiagram
  autonumber
  participant A as Admin (drawer pesanan)
  participant API as POST /api/payments/qris
  participant MT as Midtrans Core API
  participant DB as payments + orders
  participant WH as POST /api/webhooks/midtrans
  participant C as Pelanggan (WA)

  A->>API: { order_id } (sesi admin)
  API->>API: Validasi Zod + pastikan order QRIS belum lunas
  API->>MT: POST /v2/charge (payment_type: qris, gross_amount)
  MT-->>API: qr_string + actions
  API->>DB: Simpan payment (unpaid) + audit log, status → awaiting_payment
  API->>C: Kirim info tagihan via WhatsApp
  MT-->>WH: Notifikasi settlement + signature_key
  WH->>WH: SHA512(order_id + status_code + gross_amount + ServerKey)
  WH->>DB: payment paid, order paid, status → in_process
  WH->>C: "Pembayaran QRIS diterima ✅"
```

---

## Tech stack

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js `15.5.x` (App Router, Route Handlers, Middleware), React 19 |
| Bahasa | TypeScript strict (`no any`) |
| Styling | Tailwind CSS 3.4, token warna kustom, komponen bergaya shadcn/ui (`Dialog`, `Badge`, dsb.) |
| Validasi | Zod 4 (env, form, query, payload webhook, output AI) |
| Form | React Hook Form + `@hookform/resolvers` |
| Database/Auth | Supabase Postgres + Auth + RLS (`@supabase/ssr`, `@supabase/supabase-js`); fallback penyimpanan JSON lokal |
| AI | `@google/genai` — Gemini Structured Outputs (`responseJsonSchema`) |
| Pembayaran | Midtrans Core API Sandbox (`/v2/charge`, `payment_type: "qris"`) |
| WhatsApp | Meta WhatsApp Cloud API (resmi) **atau** OpenWA self-hosted (gratis, tidak resmi) lewat `WHATSAPP_PROVIDER=meta\|openwa` |
| Animasi | GSAP + ScrollTrigger, Lenis |
| Grafik | Recharts |
| Ikon | lucide-react |
| QR | `qrcode` (data URL di server) |

---

## Struktur proyek

```text
.
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                     # Landing page (server component)
│  │  ├─ login/page.tsx               # Login admin
│  │  ├─ admin/
│  │  │  ├─ layout.tsx                # Proteksi sesi + shell admin
│  │  │  ├─ page.tsx                  # Overview bento
│  │  │  ├─ orders/page.tsx           # Tabel pesanan + drawer
│  │  │  ├─ services/page.tsx         # CRUD layanan
│  │  │  ├─ payments/page.tsx         # Riwayat pembayaran
│  │  │  ├─ customers/page.tsx        # Pelanggan & riwayat belanja
│  │  │  └─ reports/page.tsx          # Laporan & ekspor CSV
│  │  └─ api/
│  │     ├─ auth/{login,logout}/route.ts
│  │     ├─ services/route.ts
│  │     ├─ orders/track/route.ts
│  │     ├─ payments/qris/route.ts    # GET tagihan aktif, POST buat QRIS
│  │     ├─ admin/orders/...          # list, detail/PATCH, cod-paid, qris-simulate
│  │     ├─ admin/services/[id]/...   # PATCH, DELETE
│  │     └─ webhooks/{whatsapp,openwa,midtrans}/route.ts
│  ├─ components/
│  │  ├─ landing/                     # Hero, Calculator, TrackingWidget, dll.
│  │  ├─ admin/                       # AdminShell, OrderDrawer, RevenueChart, dll.
│  │  └─ auth/LoginForm.tsx
│  ├─ lib/
│  │  ├─ env.ts                       # Validasi env dengan Zod
│  │  ├─ auth.ts                      # Sesi Supabase / cookie demo HMAC
│  │  ├─ schemas/                     # Skema Zod (form, API, output AI)
│  │  ├─ db/{local,repository}.ts     # Penyimpanan lokal + lapisan data
│  │  ├─ services/{gemini-cs,whatsapp,whatsapp-inbound,midtrans}.ts
│  │  ├─ supabase/{server,admin,middleware}.ts
│  │  ├─ seed.ts, types.ts, utils.ts, site.ts, rate-limit.ts, errors.ts
│  ├─ middleware.ts
│  └─ app/globals.css
├─ supabase/
│  ├─ migrations/001_init.sql         # Skema, enum, index, trigger, RLS
│  └─ seed.sql                        # 7 layanan contoh
├─ public/images/                     # Aset foto lokal
├─ .env.example
└─ README.md
```

---

## Mulai cepat (mode demo)

> Prasyarat: **Node.js 20+** dan npm. Di Windows PowerShell gunakan `npm.cmd` bila `npm.ps1` diblokir execution policy.

```bash
npm install
cp .env.example .env.local   # opsional — tanpa ini pun aplikasi jalan dalam mode demo
npm run dev
```

Buka `http://localhost:3000`.

**Mode demo (default, tanpa kredensial apa pun):**

| Komponen | Perilaku |
| --- | --- |
| Database | `.data/neatwash.json` dibuat otomatis dengan 7 layanan, 14 pelanggan, 38 pesanan, pembayaran, audit log, dan 3 sesi chat — tanggal menyesuaikan hari ini (WIB) |
| Login admin | Kredensial demo sesuai `ADMIN_EMAIL` / `ADMIN_PASSWORD` di `.env.local` (cookie HttpOnly ditandatangani HMAC `AUTH_SECRET`) |
| QRIS | Payload QR demo + tombol **Simulasi Lunas (Demo)** di drawer |
| Gemini | Balasan CS berbasis kata kunci (fallback) |
| WhatsApp | Pesan balasan tidak dikirim, hanya dicatat di log server |

Hentikan server dengan `Ctrl+C`. Untuk mereset data demo, hapus berkas `.data/neatwash.json` lalu jalankan ulang.

> **Menjalankan mode produksi lokal (`npm run build` lalu `npm run start`):** karena `NODE_ENV=production`, login demo dinonaktifkan bila `AUTH_SECRET` (min. 32 karakter acak) atau `ADMIN_PASSWORD` (min. 12 karakter, masih memakai nilai default) belum diisi di `.env.local`. Isi keduanya (atau gunakan Supabase Auth) sebelum `npm run start`; tanpa itu halaman login menampilkan bahwa login demo dinonaktifkan dan kredensial demo tidak ditampilkan. Detail lengkap ada di [Keputusan keamanan](#keputusan-keamanan).

Perintah lain:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # build produksi
npm run start       # jalankan hasil build
```

---

## Environment variables

Seluruh variabel divalidasi oleh `src/lib/env.ts`. Salin `.env.example` → `.env.local`.

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | – | `http://localhost:3000` | URL publik untuk metadata |
| `NEXT_PUBLIC_WA_NUMBER` | – | – | Nomor WA bisnis untuk tautan `wa.me` (format internasional, hanya angka). Tanpa nilai ini kode memakai nomor uji Meta bawaan; saat memakai OpenWA, isi dengan nomor yang ditautkan ke gateway agar tombol chat situs mengarah ke bot |
| `DATA_BACKEND` | – | `local` | `local` atau `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase | – | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | – | Publishable key (`sb_publishable_…`, aman untuk publik) atau anon key legacy |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | – | **Rahasia server** — secret key (`sb_secret_…`) atau service_role key legacy; jangan pernah diekspos ke client |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Produksi | – | Kredensial mode demo (diabaikan saat Supabase aktif). Isi sendiri di `.env.local`; di produksi wajib ≥ 12 karakter dan bukan password default |
| `ADMIN_NAME` | – | – | Nama admin demo (isi di `.env.local`) |
| `AUTH_SECRET` | Produksi | `neatwash-dev-secret-change-me` | Penandatangan cookie sesi demo. Di produksi wajib ≥ 32 karakter acak dan bukan nilai default; jika tidak, login demo & verifikasi cookie ditolak (fail-closed) |
| `GEMINI_API_KEY` | – | – | Kosong → fallback rule-based |
| `GEMINI_MODEL` | – | `gemini-3.5-flash-lite` | Model Gemini (`gemini-2.5-flash` sudah ditutup untuk pengguna baru) |
| `WHATSAPP_PROVIDER` | – | `meta` | `meta` (WhatsApp Cloud API resmi) atau `openwa` (gateway OpenWA self-hosted) |
| `WHATSAPP_ACCESS_TOKEN` | Meta | – | Bearer token Graph API (produksi: token user jangka panjang ±60 hari atau token System User permanen) |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta | – | Phone number ID pengirim Cloud API (isi sesuai nomor WhatsApp bisnis/uji di aplikasi Meta kamu) |
| `WHATSAPP_VERIFY_TOKEN` | Meta* | – | Token verifikasi webhook GET; isi token privat acak ≥ 16 karakter di produksi |
| `WHATSAPP_APP_SECRET` | Meta* | – | App Secret untuk verifikasi `X-Hub-Signature-256`. Di produksi webhook POST selalu gagal tertutup (401) bila kosong |
| `OPENWA_BASE_URL` | OpenWA | – | URL publik gateway OpenWA (mis. `https://<service>.up.railway.app` atau domain VPS), tanpa `/api` |
| `OPENWA_API_KEY` | OpenWA | – | API key OpenWA (nilai `API_MASTER_KEY` atau isi `data/.api-key`) — rahasia server |
| `OPENWA_SESSION_ID` | OpenWA | – | UUID sesi OpenWA yang sudah tertaut ke nomor WhatsApp |
| `OPENWA_WEBHOOK_SECRET` | OpenWA | – | Secret webhook OpenWA (min. 16 karakter) untuk verifikasi `X-OpenWA-Signature` — rahasia server |
| `MIDTRANS_SERVER_KEY` | - | - | Server key Midtrans (rahasia). Kosong → QRIS demo hanya di non-produksi; di produksi `POST /api/payments/qris` membalas `503` |
| `MIDTRANS_CLIENT_KEY` | - | - | Client key (opsional, saat ini belum dipakai alur server) |
| `MIDTRANS_IS_PRODUCTION` | - | `false` | `false` = sandbox (`api.sandbox.midtrans.com`), `true` hanya untuk kredensial produksi |

> **Catatan:** variabel tanpa awalan `NEXT_PUBLIC_` hanya dibaca di modul `server-only` dan tidak pernah dikirim ke bundle browser.

---

## Menghubungkan Supabase

1. Buat project di [supabase.com](https://supabase.com) (disarankan region terdekat, mis. `ap-southeast-1`).
2. Buka **SQL Editor**, jalankan `supabase/migrations/001_init.sql`, lalu `supabase/seed.sql`.
   - Atau lewat CLI: `supabase db push`.
   - Migrasi sudah menyertakan grant eksplisit: `anon` hanya boleh `SELECT` layanan aktif, `authenticated` dibatasi RLS per tabel, dan `service_role` penuh untuk route handler server.
3. Di **Project Settings → API Keys**, salin URL, **publishable key** (`sb_publishable_…`), dan **secret key** (`sb_secret_…`) ke `.env.local`:
   ```env
   DATA_BACKEND=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   ```
   Kunci legacy (`anon` / `service_role`) masih kompatibel, tetapi Supabase menjadwalkan pensiun awal 2027. Secret key hanya boleh ada di env server.
4. Buat admin pertama di **Authentication → Users → Add user** (aktifkan *Auto Confirm User*, atau lewat Admin API dengan `email_confirm: true`). Trigger `on_auth_user_created` otomatis membuat baris `profiles` dengan role `courier`. Promosikan menjadi admin:
   ```sql
   update public.profiles
      set role = 'admin', full_name = '<nama-admin>'
    where id = (select id from auth.users where email = '<email-admin-anda>');
   ```
5. Di **Authentication → Sign In / Providers**, matikan **Allow new users to sign up** (dan anonymous sign-ins). Di **URL Configuration**, isi Site URL dengan domain produksi dan tambahkan `https://<domain>/**` di Redirect URLs.
6. Login di `/login` memakai Supabase Auth. Pengguna non-admin akan ditolak dengan pesan ramah. Kredensial `ADMIN_EMAIL`/`ADMIN_PASSWORD` demo diabaikan selama mode Supabase aktif.

**Ringkasan RLS**

- `services`: `SELECT` publik hanya baris `is_active = true`; admin penuh.
- `profiles`: pengguna hanya membaca profilnya sendiri; admin membaca/mengelola semua.
- `customers`, `orders`, `payments`, `audit_logs`, `chat_sessions`: hanya admin (`public.is_admin()`), dan `anon` tidak memiliki grant sama sekali. Operasi server memakai service-role key yang melewati RLS.
- Trigger `set_updated_at`, `handle_new_user`, `set_audit_actor_name`, dan `generate_order_code` (kunci advisory per bulan) disertakan di migrasi.

---

## Deploy produksi (Vercel + Supabase)

Deployment produksi yang dipakai: **https://neatwash.vercel.app** (project Vercel `neatwash`, region fungsi `sin1` Singapore melalui `vercel.json`).

- **Vercel + Next.js 15** — HTTPS, CDN, dan image optimizer otomatis. Plan Hobby gratis untuk non-komersial; untuk komersial gunakan Pro (~US$20/user/bulan) atau Railway/Render/Fly/VPS bila butuh region Indonesia, koneksi persisten, atau rate limiter in-process yang andal.
- **Supabase** — Postgres + Auth + RLS di `ap-southeast-1`. Plan Free cukup untuk demo/portofolio, tetapi project idle dapat di-pause otomatis; untuk produksi gunakan Pro (~US$25/bulan) atau aktifkan backup/PITR.
- **Font self-hosted** — `src/app/fonts/*.woff2` (Inter + Plus Jakarta Sans, subset latin) dimuat via `next/font/local`, sehingga build tidak bergantung pada Google Fonts dan CSP tetap `font-src 'self'`.
- **Upload aman** — `.vercelignore` mengecualikan `.env*`, `.data`, `.next`, `node_modules`, `setup.md`, dan `.vercel` agar rahasia lokal tidak ikut terunggah.

Environment variables di Vercel (Production & Preview) — isi lewat CLI `vercel env add <NAME> --environment production,preview`:

| Variable | Contoh / keterangan |
| --- | --- |
| `DATA_BACKEND` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (sensitive) |
| `NEXT_PUBLIC_APP_URL` | `https://neatwash.vercel.app` (perbarui bila pakai domain kustom) |
| `NEXT_PUBLIC_WA_NUMBER` | Nomor WA yang tampil di tombol `wa.me`: nomor yang ditautkan ke OpenWA, atau nomor uji/bisnis Meta bila provider `meta` |
| `WHATSAPP_PROVIDER` | `openwa` atau `meta` |
| `OPENWA_BASE_URL` | URL publik HTTPS gateway OpenWA (Railway `*.up.railway.app` atau tunnel Cloudflare/VPS), mis. `https://<service>.up.railway.app` |
| `OPENWA_API_KEY` | API key gateway OpenWA (rahasia) |
| `OPENWA_SESSION_ID` | UUID sesi OpenWA yang tertaut ke nomor WhatsApp |
| `OPENWA_WEBHOOK_SECRET` | Secret HMAC webhook OpenWA, min. 16 karakter (rahasia) |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID Cloud API dari aplikasi Meta kamu — hanya dipakai saat `WHATSAPP_PROVIDER=meta` |
| `WHATSAPP_ACCESS_TOKEN` | Token user jangka panjang / token System User (rahasia) — hanya saat `meta` |
| `WHATSAPP_VERIFY_TOKEN` | Token acak privat untuk verifikasi GET webhook (rahasia) — hanya saat `meta` |
| `WHATSAPP_APP_SECRET` | App Secret aplikasi Meta untuk verifikasi signature POST (rahasia) — hanya saat `meta` |
| `ADMIN_EMAIL` / `ADMIN_NAME` | Metadata admin (bukan kredensial login Supabase) |
| `ADMIN_PASSWORD` | Rahasia acak; diabaikan saat Supabase aktif (tidak dipakai untuk login) dan boleh dihapus dari Vercel |
| `AUTH_SECRET` | String acak ≥ 32 karakter |

Deploy ulang:

```bash
npx vercel deploy --prod --yes
```

> **OpenWA tidak bisa berjalan di Vercel serverless.** Gateway OpenWA adalah proses Node yang terus-menerus hidup dengan SQLite + folder sesi persisten; produksi NeatWash menjalankannya sebagai container Docker di **Railway** (lihat [Hosting produksi: Railway Free](#hosting-produksi-railway-free-tanpa-kartu-kredit)). Vercel hanya memanggil API gateway lewat `OPENWA_BASE_URL` HTTPS publik. Bila URL gateway berubah, perbarui `OPENWA_BASE_URL` di Vercel lalu deploy ulang.

Setelah deploy, verifikasi `GET /` (header CSP/HSTS & tautan `wa.me`), login di `/login`, `/admin` + `/api/admin/*`, dan pastikan pengguna anonim ditolak (`401`/redirect). Untuk domain kustom: tambahkan domain di Vercel → perbarui `NEXT_PUBLIC_APP_URL` → perbarui Site URL/Redirect URLs di Supabase → deploy ulang.

> Catatan serverless: rate limiter in-memory bekerja per instance fungsi. Untuk pembatasan ketat multi-instance, pasang WAF/Vercel Firewall atau rate limit berbasis Redis (mis. Upstash). Endpoint QRIS demo (`POST /api/payments/qris` tanpa Midtrans dan `POST /api/admin/orders/[id]/qris-simulate`) otomatis dinonaktifkan di produksi (`503`/`403`).

---

## WhatsApp Cloud API + webhook

> **Status produksi (21 Des 2026):** `WHATSAPP_PROVIDER=openwa` — pengiriman dan penerimaan WhatsApp NeatWash berjalan lewat gateway OpenWA di **Railway** (HTTPS `*.up.railway.app`, workspace masih Trial 30 hari → pindah ke Free plan saat trial berakhir; lihat [Hosting produksi: Railway Free](#hosting-produksi-railway-free-tanpa-kartu-kredit) dan [bagian OpenWA](#openwa--gateway-whatsapp-gratis-self-hosted)). Kredensial Meta di bawah tetap tersimpan di Vercel sebagai fallback, tetapi tidak dipakai selama provider `openwa`. Untuk kembali ke Meta, set `WHATSAPP_PROVIDER=meta` lalu deploy ulang (perhatikan batasan error 130497 di bagian bawah). Midtrans masih memakai mode sandbox sampai Server Key produksi dipasang dan `MIDTRANS_IS_PRODUCTION=true`.
>
> Untuk pengujian Meta Cloud API, gunakan nomor uji Meta dan daftar penerima uji di dashboard Meta. Untuk produksi, daftarkan nomor WhatsApp bisnis asli.

Saat `WHATSAPP_PROVIDER=meta`, NeatWash memakai **WhatsApp Cloud API** dengan dua hal yang terpisah:

| Konsep | Keterangan | Env |
| --- | --- | --- |
| Nomor uji Meta (pengirim pesan bisnis & penerima balasan webhook) | Nomor uji dari dashboard Meta (penerima dibatasi ke daftar nomor penerima uji) | `WHATSAPP_PHONE_NUMBER_ID` |
| Nomor yang tampil di tombol `wa.me` situs saat provider `meta` | Nomor WhatsApp bisnis/uji (format internasional tanpa `+`) | `NEXT_PUBLIC_WA_NUMBER` |
| WhatsApp Business Account (WABA) | WABA yang terhubung ke aplikasi Meta kamu | – |
| Aplikasi Meta | Aplikasi Meta for Developers milikmu | `WHATSAPP_APP_SECRET` |
| Callback URL webhook | `https://neatwash.vercel.app/api/webhooks/whatsapp` | – |

> Nomor uji Meta **bukan** nomor WhatsApp biasa: nomor ini hanya bisa mengirim pesan ke **daftar nomor penerima uji** (maks. 5 nomor) yang ditambahkan di dashboard Meta. Untuk pelanggan sungguhan, daftarkan nomor bisnis asli (lihat bagian *Ke produksi*).

### Alur webhook

1. **Verifikasi (GET)** — saat callback disimpan di Meta, Meta memanggil `GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...`. Endpoint mengembalikan `hub.challenge` (200) hanya jika token cocok dengan `WHATSAPP_VERIFY_TOKEN` (dibandingkan timing-safe). Di produksi endpoint mengembalikan `403` bila WhatsApp belum dikonfigurasi.
2. **Pesan masuk (POST)** — Meta mengirim event `whatsapp_business_account` dengan header `X-Hub-Signature-256` (HMAC-SHA256 raw body memakai `WHATSAPP_APP_SECRET`). Produksi selalu gagal tertutup (`401`) bila signature salah/kosong.
3. **Pemrosesan** — hanya field `messages` bertipe teks / balasan interaktif yang diproses (status callback diabaikan). ID pesan dideduplikasi 24 jam agar retry Meta tidak membuat pesanan ganda. Sesi disimpan di `chat_sessions`; bila `GEMINI_API_KEY` terisi, Gemini menghasilkan JSON `{ reply, order }` yang divalidasi ulang; bila kosong, dipakai balasan kata kunci (harga, jam buka, pembayaran).
4. **Balasan** — `sendWhatsAppText()` memanggil `POST https://graph.facebook.com/v21.0/{WHATSAPP_PHONE_NUMBER_ID}/messages` dengan Bearer `WHATSAPP_ACCESS_TOKEN`. Balasan teks bebas hanya terkirim dalam **jendela layanan pelanggan 24 jam** sejak pesan terakhir pelanggan; di luar itu Meta mewajibkan template yang disetujui.

### Konfigurasi produksi (sudah terpasang di Vercel)

Env berikut sudah diisi di Vercel (Production & Preview) dan webhook sudah terdaftar di Meta:

```env
NEXT_PUBLIC_WA_NUMBER=<nomor-wa-bisnis>
WHATSAPP_PHONE_NUMBER_ID=<phone-number-id>
WHATSAPP_ACCESS_TOKEN=<token user jangka panjang, rahasia>
WHATSAPP_VERIFY_TOKEN=<token acak 48 karakter, rahasia>
WHATSAPP_APP_SECRET=<App Secret dari App Settings → Basic, rahasia>
# Opsional: aktifkan pemesanan otomatis berbasis AI
GEMINI_API_KEY=
```

Langkah manual di dashboard Meta (bila perlu mengulang dari nol):

1. Buka [Meta for Developers](https://developers.facebook.com/) → aplikasi Meta milikmu → use case **WhatsApp Business Messaging** → **Langkah 1. Cobalah**.
2. Salin **Phone Number ID** nomor uji/bisnis dari dashboard Meta. Klik **Buat token baru** untuk token sementara (berlaku ±24 jam) atau gunakan token user jangka panjang dari App Settings.
3. Ambil **App Secret** di **Pengaturan aplikasi → Dasar** (Meta meminta konfirmasi kata sandi akun).
4. Tambahkan nomor penerima uji: dropdown **Untuk** → **Kelola daftar nomor telepon** → tambahkan nomor WhatsApp Anda (format internasional, mis. `6285...`).
5. Webhook dapat diatur lewat **Graph API** (yang dipakai saat setup ini). Isi `META_APP_ID` dan `WABA_ID` dengan ID aplikasi & WABA milikmu:
   ```bash
   # 1) callback URL + verify token + field messages
   curl -X POST "https://graph.facebook.com/v21.0/${META_APP_ID}/subscriptions" \
     -d "object=whatsapp_business_account" \
     -d "callback_url=https://neatwash.vercel.app/api/webhooks/whatsapp" \
     -d "verify_token=$WHATSAPP_VERIFY_TOKEN" \
     -d "fields=messages" \
     -d "access_token=${META_APP_ID}|${WHATSAPP_APP_SECRET}"

   # 2) langgankan WABA ke aplikasi
   curl -X POST "https://graph.facebook.com/v21.0/${WABA_ID}/subscribed_apps" \
     -H "Authorization: Bearer $WHATSAPP_ACCESS_TOKEN"
   ```
   Alternatif UI: **WhatsApp → Configuration → Webhook → Edit**, isi Callback URL dan Verify token, klik **Verify and save**, lalu **Manage** → centang `messages`.
6. Deploy ulang setelah mengubah env Vercel: `npx vercel deploy --prod --yes`.

### Menguji

- **Pesan keluar:** kirim dari nomor uji ke nomor yang ada di daftar penerima uji (dashboard **Kirim pesan** atau `POST /{PHONE_NUMBER_ID}/messages`).
- **Pesan masuk:** balas pesan dari nomor penerima uji (mis. ketik `harga`). Webhook akan membalas otomatis; percakapan tersimpan di tabel `chat_sessions`.
- **Verifikasi manual endpoint:**
  ```bash
  # GET harus 200 + challenge bila token cocok, 403 bila salah
  curl "https://neatwash.vercel.app/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=$WHATSAPP_VERIFY_TOKEN&hub.challenge=tes"
  # POST tanpa signature harus 401
  curl -X POST https://neatwash.vercel.app/api/webhooks/whatsapp -H "Content-Type: application/json" -d '{"object":"whatsapp_business_account","entry":[]}'
  ```
- **Pengembangan lokal:** jalankan `ngrok http 3000`, lalu daftarkan `https://<subdomain-ngrok>/api/webhooks/whatsapp` di Meta (atau ganti callback URL aplikasi). Tanpa `WHATSAPP_APP_SECRET`, POST unsigned hanya diterima di luar produksi saat Cloud API belum dikonfigurasi.

### Keterbatasan nomor uji: error 130497 (pesan ke +62 tidak terkirim)

Hasil uji produksi (19 Des 2026): pesan masuk dari nomor Indonesia **diterima webhook dan diproses** (balasan dibuat dan tersimpan di `chat_sessions`), serta Cloud API menerima permintaan kirim (mengembalikan `wamid`). Namun status pengiriman dari Meta untuk setiap pesan ke nomor `+62 ...` adalah:

```json
{ "code": 130497, "title": "Business account is restricted from messaging users in this country.", "status": "failed" }
```

Penyebab: WABA uji (`Test Messaging Account`) berstatus **belum terverifikasi bisnis** (`business_verification_status: not_verified`), dan Meta membatasi pengiriman ke negara tertentu (termasuk Indonesia +62 dan Brasil +55) dari akun bisnis yang belum diverifikasi. Ini kebijakan Meta, bukan bug kode/webhook.

Solusi agar pesan benar-benar sampai ke pelanggan Indonesia:

1. Buka **Meta Business Settings → Security Center → Business Verification** (bisnis Meta kamu) dan selesaikan verifikasi bisnis dengan dokumen legal (NIB/NPWP/akta). Setelah terverifikasi, coba kirim ulang.
2. Untuk produksi, daftarkan nomor WhatsApp bisnis asli di **WhatsApp Manager**, ganti `WHATSAPP_PHONE_NUMBER_ID` dan `NEXT_PUBLIC_WA_NUMBER`, lalu uji lagi. Jika masih muncul 130497 setelah verifikasi, hubungi dukungan Meta (beberapa WABA melaporkan pembatasan +62 tetap berlaku dan harus dibuka manual oleh Meta).
3. Sementara belum terverifikasi, pengiriman ke nomor negara yang tidak dibatasi (mis. +1/+44) dapat dipakai untuk menguji pengiriman keluar; pesan masuk dari nomor +62 tetap bisa diproses webhook.

### Token & masa berlaku

- Token di Vercel adalah **token user jangka panjang** (hasil tukar `fb_exchange_token`) yang berlaku hingga **17 Februari 2027**. Sebelum kedaluwarsa, buat pengganti:
  - **Cepat:** dashboard **Langkah 1. Cobalah → Buat token baru**, lalu tukar dengan `GET https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=$META_APP_ID&client_secret=$WHATSAPP_APP_SECRET&fb_exchange_token=<token-baru>`, kemudian perbarui `WHATSAPP_ACCESS_TOKEN` di Vercel dan deploy ulang.
  - **Permanen:** buat **System User** di Meta Business Settings → assign aset aplikasi & WABA → **Generate New Token** dengan scope `whatsapp_business_messaging` dan `whatsapp_business_management` → simpan sebagai `WHATSAPP_ACCESS_TOKEN`.
- Token lama yang sempat tertulis di `setup.md` sudah kedaluwarsa; jangan dipakai lagi dan hapus/rotasi file tersebut.

### Ke produksi (nomor bisnis asli)

1. Tambahkan nomor WhatsApp bisnis di **WhatsApp Manager → Nomor telepon → Tambahkan nomor telepon**, verifikasi OTP, lalu daftarkan (register) nomornya.
2. Ganti `WHATSAPP_PHONE_NUMBER_ID` dengan Phone Number ID nomor baru dan `NEXT_PUBLIC_WA_NUMBER` dengan nomor bisnis (format internasional tanpa `+`, mis. `6281234567890`).
3. Pastikan aplikasi sudah **Live**, business verification selesai, dan WABA sudah di-subscribe ke aplikasi. Callback URL tetap sama; verify token tetap.
4. Buat template pesan (mis. konfirmasi pesanan) di **WhatsApp Manager → Template pesan** untuk pesan di luar jendela 24 jam.

### Tentang MCP `whatsapp_business_tools`

`https://mcp.facebook.com/whatsapp_business_tools` adalah MCP server resmi Meta (Streamable HTTP + OAuth) untuk mengelola WABA, nomor, template, webhook, dan mengirim pesan. Menurut dokumentasi Meta, klien yang didukung saat ini adalah Claude Code, Claude Desktop, ChatGPT, Codex CLI, Codex app, dan Muse Code — **OpenCode belum termasuk daftar klien yang didukung**, sehingga server ini tidak bisa dipasang langsung di sesi OpenCode. Setup NeatWash di atas dikerjakan lewat dashboard Meta + Graph API dengan operasi yang setara (`subscriptions`, `subscribed_apps`, pengiriman pesan).

**Cara kerja validasi AI:** model dipaksa mengembalikan JSON sesuai `aiTurnJsonSchema` (`{ reply, order }`). `order` wajib `null` sampai pelanggan mengonfirmasi. Bila `order` terisi, webhook memvalidasi ulang dengan `aiOrderSchema`, memastikan `service_id` benar-benar layanan aktif, dan selalu memakai nomor WhatsApp pengirim sebagai `no_hp`. Jika AI mengisi order yang tidak valid, sistem mengirim pertanyaan klarifikasi alih-alih membuat pesanan.

> Tanpa `GEMINI_API_KEY`, webhook mengembalikan balasan berbasis kata kunci dan belum membuat pesanan otomatis — berguna untuk memverifikasi koneksi, signature, dan balasan. Isi `GEMINI_API_KEY` (Google AI Studio) untuk mengaktifkan alur pemesanan penuh.

---

## OpenWA — gateway WhatsApp gratis (self-hosted)

NeatWash dapat memakai [OpenWA](https://github.com/rmyndharis/OpenWA) sebagai pengganti WhatsApp Cloud API lewat `WHATSAPP_PROVIDER=openwa`. OpenWA adalah gateway open-source yang menautkan nomor WhatsApp biasa (mirip WhatsApp Web) dan menyediakan REST API + webhook. **Tidak perlu akun Meta/business verification**, tetapi lihat peringatan risiko di bawah.

> **Peringatan risiko & tanggung jawab**
> - OpenWA **bukan API resmi WhatsApp** (memakai protokol WhatsApp Web/Baileys). WhatsApp dapat membatasi atau memblokir nomor yang dipakai lewat gateway tidak resmi.
> - Gateway meneruskan **semua chat teks masuk** di nomor tertaut ke AI NeatWash; bot akan membalas chat pribadi/keluarga/orang lain. Gunakan **nomor khusus** untuk bisnis, bukan nomor pribadi utama.
> - OpenWA harus berjalan di host yang selalu menyala dengan penyimpanan persisten (`data/`). Produksi NeatWash memakai container **Railway** dengan volume `/app/data`; **tidak bisa dijalankan di Vercel serverless**.
> - Jangan pernah commit atau menempelkan `API_MASTER_KEY`, `OPENWA_API_KEY`, `OPENWA_WEBHOOK_SECRET`, atau folder `data/` OpenWA ke chat, commit, atau tangkapan layar.

### Arsitektur

```text
Pelanggan WhatsApp  ⇄  WhatsApp  ⇄  OpenWA gateway di Railway (container :2785)
                                      │  Baileys + SQLite + volume /app/data
              webhook message.received│  ▲ POST /api/sessions/{id}/messages/send-text
                                      ▼  │ (HTTPS publik *.up.railway.app)
                      NeatWash (Vercel https://neatwash.vercel.app)
          /api/webhooks/openwa → whatsapp-inbound.ts → Gemini CS → orders
```

- `ENGINE_TYPE=baileys` dipilih agar hemat RAM (±30–80 MB) dan tidak membutuhkan Chromium/Puppeteer, sehingga muat batas 0.5 GB RAM Railway Free.
- `OPENWA_BASE_URL` diisi **origin** gateway (tanpa `/api`), mis. `https://openwa-production-a24afdae.up.railway.app`.

### 1. Jalankan OpenWA

**Produksi:** gateway dijalankan sebagai container Docker `ghcr.io/rmyndharis/openwa:latest` di Railway dengan volume `/app/data` dan domain HTTPS publik. Langkah provisioning, environment, dan runbook lengkap ada di [Hosting produksi: Railway Free](#hosting-produksi-railway-free-tanpa-kartu-kredit).

**Lokal (pengembangan/opsional):** butuh Node.js ≥ 22.19 (diuji dengan Node 26 di Windows) dan folder OpenWA di **luar** folder proyek Next.js agar tidak ikut terunggah ke Vercel.

```bash
git clone https://github.com/rmyndharis/OpenWA.git ../OpenWA
cd ../OpenWA
npm ci
npm run build
```

Jika RAM terbatas dan tidak membutuhkan dashboard web OpenWA:

```powershell
$env:OPENWA_SKIP_DASHBOARD_POSTINSTALL='1'; $env:PUPPETEER_SKIP_DOWNLOAD='true'
npm.cmd ci --no-audit --no-fund
npm.cmd run build
```

Buat `.env` di folder OpenWA (contoh; ganti `API_MASTER_KEY` dengan string acak panjang):

```env
PORT=2785
BIND_HOST=127.0.0.1
ENGINE_TYPE=baileys
DATABASE_TYPE=sqlite
DATABASE_NAME=./data/openwa.sqlite
DATABASE_SYNCHRONIZE=true
DATABASE_LOGGING=false
SESSION_DATA_PATH=./data/sessions
STORAGE_TYPE=local
STORAGE_LOCAL_PATH=./data/media
REDIS_ENABLED=false
QUEUE_ENABLED=false
CACHE_ENABLED=false
AUTO_START_SESSIONS=true
RESOLVE_LID_TO_PHONE=true
WEBHOOK_SSRF_PROTECT=true
SSRF_ALLOWED_HOSTS=localhost,127.0.0.1
SIMULATE_TYPING=true
SIMULATE_TYPING_MAX_MS=2000
API_MASTER_KEY=<string-acak-panjang>
```

Jalankan gateway:

```bash
node dist/main.js
# cek kesehatan: curl http://localhost:2785/api/health/live
```

Saat pertama kali start, OpenWA menyimpan API key di `data/.api-key` (atau memakai nilai `API_MASTER_KEY`). Nilai ini menjadi `OPENWA_API_KEY` di NeatWash — jangan dibagikan.

### 2. Buat sesi dan tautkan nomor WhatsApp

```bash
API=http://localhost:2785
KEY=<OPENWA_API_KEY>

# 1) buat sesi → simpan id sebagai OPENWA_SESSION_ID
curl -X POST "$API/api/sessions" \
  -H "X-API-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"name":"neatwash"}'

# 2) mulai sesi
curl -X POST "$API/api/sessions/$OPENWA_SESSION_ID/start" -H "X-API-Key: $KEY"

# 3) ambil QR (data URL PNG); ulangi sampai dipindai karena QR berganti ±20 detik
curl "$API/api/sessions/$OPENWA_SESSION_ID/qr" -H "X-API-Key: $KEY"
```

Tampilkan `qrCode` sebagai gambar QR, lalu di HP: **WhatsApp → Perangkat tertaut → Tautkan perangkat → scan QR**. Alternatif tanpa scan: minta kode 8 karakter dengan `POST /api/sessions/{id}/pairing-code` body `{"phoneNumber":"628..."}` (berlaku ±5 menit), lalu masukkan di **Tautkan dengan nomor telepon**. Sesi dianggap siap bila `GET /api/sessions/{id}` berstatus `ready`.

### 3. Daftarkan webhook OpenWA

```bash
curl -X POST "$API/api/sessions/$OPENWA_SESSION_ID/webhooks" \
  -H "X-API-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"url":"https://neatwash.vercel.app/api/webhooks/openwa","events":["message.received"],"secret":"<OPENWA_WEBHOOK_SECRET-min-16-karakter>","retryCount":3}'
```

- Pengembangan lokal: URL `http://localhost:3000/api/webhooks/openwa` diizinkan karena `SSRF_ALLOWED_HOSTS=localhost,127.0.0.1`. Produksi wajib HTTPS.
- **Hindari dua webhook aktif untuk sesi yang sama** (mis. lokal + produksi sekaligus): setiap delivery akan memicu balasan AI ganda. Hapus webhook lama bila pindah URL:
  ```bash
  curl -X DELETE "$API/api/sessions/$OPENWA_SESSION_ID/webhooks/$WEBHOOK_ID" -H "X-API-Key: $KEY"
  ```
- Setiap delivery membawa `X-OpenWA-Signature: sha256=<hex>` = HMAC-SHA256 raw body memakai `secret`. `POST /api/webhooks/openwa` menolak `401` bila signature salah/kosong (fail-closed).

### 4. Konfigurasi NeatWash

Isi di `.env.local` (lokal) dan di Vercel Production & Preview:

```env
WHATSAPP_PROVIDER=openwa
OPENWA_BASE_URL=https://<url-publik-gateway>
OPENWA_API_KEY=<API key OpenWA>
OPENWA_SESSION_ID=<UUID sesi>
OPENWA_WEBHOOK_SECRET=<secret webhook, min. 16 karakter>
NEXT_PUBLIC_WA_NUMBER=<nomor yang ditautkan, digit format internasional tanpa +>
```

Restart `npm run dev` setelah mengubah `.env.local`; di Vercel deploy ulang setelah mengubah env (`npx vercel deploy --prod --yes`). Samakan `NEXT_PUBLIC_WA_NUMBER` dengan nomor yang tertaut agar tombol chat situs mengarah ke bot. Jangan pernah menampilkan nilai key/secret di chat, commit, atau tangkapan layar.

### 5. Alternatif lokal: URL publik via Cloudflare Quick Tunnel

Hanya untuk pengembangan dari PC. Vercel tidak bisa menjangkau `localhost:2785`:

```bash
cloudflared tunnel --url http://127.0.0.1:2785
# salin https://<acak>.trycloudflare.com → OPENWA_BASE_URL di Vercel → deploy ulang
```

- Quick tunnel tidak punya jaminan uptime; URL berubah setiap `cloudflared` dijalankan ulang. Setelah restart, perbarui `OPENWA_BASE_URL` di Vercel dan deploy ulang.
- Produksi memakai domain HTTPS Railway yang permanen, jadi tidak ada tunnel/cloudflared yang perlu dijalankan ulang saat PC dimatikan.
- Siapa pun yang memegang `OPENWA_BASE_URL` + `OPENWA_API_KEY` dapat mengirim pesan dari nomor tertaut; jaga kerahasiaan API key.

### 6. Runbook koneksi WhatsApp

Lihat [Runbook WhatsApp di Railway](#runbook-whatsapp-di-railway). Saat produksi memakai Railway, tidak ada tunnel/cloudflared yang perlu dijalankan ulang ketika PC dimatikan.

### Perilaku webhook OpenWA di NeatWash

- Hanya event `message.received` yang diproses; pesan `fromMe`, grup, status/broadcast, dan tipe non-percakapan diabaikan.
- ID pesan dideduplikasi 24 jam (delivery OpenWA bersifat at-least-once) agar retry tidak membuat balasan atau pesanan ganda.
- Dengan `RESOLVE_LID_TO_PHONE=true`, pengirim ber-ID privasi (`@lid`) memakai nomor dari `senderPhone` untuk data pelanggan, sementara balasan tetap dikirim ke `chatId` asli (`@lid`).
- Raw body dibatasi 256 KB; signature diverifikasi timing-safe dan gagal tertutup bila `OPENWA_WEBHOOK_SECRET` kosong.
- Balasan dikirim lewat `sendWhatsAppText()` → `POST {OPENWA_BASE_URL}/api/sessions/{OPENWA_SESSION_ID}/messages/send-text` dengan body `{ chatId, text, linkPreview: false }`.

### Menguji OpenWA

1. Kirim WhatsApp dari HP nomor lain ke nomor yang tertaut, mis. `Halo NeatWash, tes OpenWA, cuci jaket berapa?` → bot membalas dalam beberapa detik dan riwayat tersimpan di `chat_sessions`.
2. `POST /api/webhooks/openwa` tanpa signature harus `401`.
3. `GET {OPENWA_BASE_URL}/api/health/live` → `{"status":"ok"}`; `GET /api/sessions/{id}` dengan `X-API-Key` harus `ready`.

---

## Hosting produksi: Railway Free tanpa kartu kredit

OpenWA produksi NeatWash berjalan di **Railway** dengan image publik `ghcr.io/rmyndharis/openwa:latest`, volume persisten untuk sesi WhatsApp, dan domain HTTPS `*.up.railway.app`. Railway dipilih karena **tidak memerlukan kartu kredit**, menyediakan kredit pemakaian **$5/bulan** pada plan Free (biaya langganan $0), dan mendukung container yang tetap bangun selama ada lalu lintas keluar — WebSocket WhatsApp membuat gateway tidak tidur. Akun baru dimulai di **Trial 30 hari**; lihat [Trial ke Free plan](#trial-ke-free-plan).

### Konfigurasi Railway saat ini

| Komponen | Nilai |
| --- | --- |
| Workspace | `Rizky's Projects` (login GitHub `Kawankita`) |
| Project | `neatwash-openwa` (`4a4f6418-7fa8-4408-b00b-2aa01bad998b`) |
| Service | `openwa` (`cb5dede3-e4d1-4095-866f-0719691c2932`) |
| Image | `ghcr.io/rmyndharis/openwa:latest` (publik, engine `baileys`) |
| Region | `iad` (US East) |
| Volume | `openwa-volume` 500 MB, mount `/app/data` (SQLite `main.sqlite`, `sessions/`, `media/`, `.api-key`) |
| Domain HTTPS | `https://openwa-production-a24afdae.up.railway.app` (target port `2785`) |
| Health check | `GET /api/health/ready` → `status: ok`; alternatif `GET /api/health/live` |

> Jangan pernah menempelkan nilai `API_MASTER_KEY`, `OPENWA_API_KEY`, atau `OPENWA_WEBHOOK_SECRET` ke chat, commit, issue, atau tangkapan layar.

### Environment variables di Railway

Set di service `openwa` → **Variables**:

| Variabel | Nilai |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `2785` |
| `BIND_HOST` | `0.0.0.0` |
| `ENGINE_TYPE` | `baileys` |
| `DATABASE_TYPE` | `sqlite` |
| `AUTO_START_SESSIONS` | `true` |
| `RESOLVE_LID_TO_PHONE` | `true` |
| `WEBHOOK_SSRF_PROTECT` | `true` |
| `SSRF_ALLOWED_HOSTS` | `neatwash.vercel.app` (hanya host webhook yang diizinkan; lokal: `localhost,127.0.0.1`) |
| `SIMULATE_TYPING` | `true` |
| `SIMULATE_TYPING_MAX_MS` | `2000` |
| `SESSION_DATA_PATH` | `/app/data/sessions` |
| `STORAGE_TYPE` | `local` |
| `STORAGE_LOCAL_PATH` | `/app/data/media` |
| `API_MASTER_KEY` | string acak panjang (rahasia; utamakan ≥ 32 karakter heksadesimal) |

- Jika `API_MASTER_KEY` tidak diset saat boot pertama, OpenWA membuat key acak dan menyimpannya di `/app/data/.api-key`. Key itulah yang dipakai sebagai `OPENWA_API_KEY` di NeatWash.
- Perubahan environment Railway baru berlaku setelah **redeploy** service (tombol **Redeploy** di dashboard).
- Data persisten hanya ada di volume `/app/data`; tanpa volume, sesi WhatsApp, SQLite, media, dan API key hilang saat redeploy.

### Provisioning dari nol (dashboard)

1. Login ke [railway.com](https://railway.com) memakai GitHub (tanpa kartu kredit), lalu **New Project → Empty Project** dan beri nama `neatwash-openwa`.
2. **Add Service → Docker Image** → isi `ghcr.io/rmyndharis/openwa:latest` → beri nama service `openwa`.
3. Buka **Settings → Volumes → Add Volume**, mount path `/app/data` (500 MB).
4. Isi **Variables** sesuai tabel di atas (pakai `API_MASTER_KEY` acak milik sendiri), lalu tunggu deployment selesai.
5. Buka **Settings → Networking → Generate Domain**, target port `2785`. Salin URL HTTPS `https://<nama-service>.up.railway.app` sebagai `OPENWA_BASE_URL`.
6. Verifikasi `GET https://<domain>/api/health/ready` → `status: ok`.
7. Buat sesi, mulai sesi, tautkan nomor via QR/pairing code, dan daftarkan webhook seperti langkah 2–3 di [bagian OpenWA](#openwa--gateway-whatsapp-gratis-self-hosted).

### Konfigurasi Vercel

Set di Vercel Production (ulangi untuk Preview bila dipakai):

| Variabel | Nilai |
| --- | --- |
| `WHATSAPP_PROVIDER` | `openwa` |
| `OPENWA_BASE_URL` | `https://openwa-production-a24afdae.up.railway.app` |
| `OPENWA_API_KEY` | API key gateway (nilai `API_MASTER_KEY` atau isi `/app/data/.api-key`) |
| `OPENWA_SESSION_ID` | UUID sesi dari `POST /api/sessions` |
| `OPENWA_WEBHOOK_SECRET` | secret webhook min. 16 karakter (sama dengan saat registrasi webhook) |
| `NEXT_PUBLIC_WA_NUMBER` | nomor bot tertaut, format internasional tanpa `+` (mis. `62...`) |

Perubahan env Vercel baru berlaku setelah deployment baru selesai:

```powershell
npx.cmd --yes vercel@latest deploy --prod --yes
```

Untuk mengubah env lewat CLI tanpa menampilkan nilainya di layar, misalnya:

```powershell
npx.cmd --yes vercel@latest env add OPENWA_BASE_URL --environment production --force --value "https://openwa-production-a24afdae.up.railway.app" --yes
```

**Mengambil API key dari volume Railway** (bila OpenWA yang membuat key otomatis). Setelah `railway login`, `railway link`, dan SSH key terdaftar (`railway ssh keys add -k "$env:USERPROFILE\.ssh\id_ed25519.pub"`):

```powershell
railway.cmd volume files --volume openwa-volume list / --json
railway.cmd volume files --volume openwa-volume download /.api-key .\openwa-api-key.txt --json
# salin isi file ke OPENWA_API_KEY di Vercel / .env.local, lalu hapus file lokal tersebut
```

### Runbook WhatsApp di Railway

1. **Cek kesehatan gateway:**
   ```powershell
   Invoke-RestMethod "https://openwa-production-a24afdae.up.railway.app/api/health/ready"
   ```
   Harus `status = ok`. Jika gagal/timeout, buka dashboard Railway → service `openwa` → **Deployments/Logs**; pastikan volume terpasang di `/app/data` dan service berstatus Running.
2. **Cek status sesi** (set `$API`, `$KEY`, `$SID` dari `.env.local`/rahasia):
   ```powershell
   $API = "https://openwa-production-a24afdae.up.railway.app"
   $KEY = "<OPENWA_API_KEY>"
   $SID = "<OPENWA_SESSION_ID>"
   $hdr = @{ "X-API-Key" = $KEY }
   Invoke-RestMethod "$API/api/sessions/$SID" -Headers $hdr | Select-Object id, status, connectedAt, lastError
   ```
   - `ready` → gateway sehat; lanjut cek webhook (poin 3).
   - `disconnected`/`qr`/`pairing`/`initializing` → mulai sesi lalu tautkan ulang:
     ```powershell
     Invoke-RestMethod -Method Post "$API/api/sessions/$SID/start" -Headers $hdr
     Start-Sleep -Seconds 5
     $qr = Invoke-RestMethod "$API/api/sessions/$SID/qr" -Headers $hdr
     $png = $qr.qrCode -replace '^data:image/png;base64,', ''
     [IO.File]::WriteAllBytes("$env:TEMP\openwa-qr.png", [Convert]::FromBase64String($png))
     Start-Process "$env:TEMP\openwa-qr.png"   # hapus file setelah dipindai
     ```
     Di HP nomor bot: **WhatsApp → Perangkat tertaut → Tautkan perangkat → scan QR**. QR berganti ±20 detik; ulangi `GET .../qr` sampai berhasil. Alternatif tanpa scan: `POST .../pairing-code` body `{"phoneNumber":"62..."}` (8 karakter, berlaku ±5 menit), lalu masukkan di **Tautkan dengan nomor telepon**. Cek status sampai `ready`.
   - `lastError` menyebut logout / sesi hilang permanen → buat sesi baru, tautkan ulang, perbarui `OPENWA_SESSION_ID` di Vercel, deploy ulang, lalu daftarkan webhook untuk sesi baru:
     ```powershell
     Invoke-RestMethod -Method Post "$API/api/sessions" -Headers $hdr -ContentType "application/json" -Body '{"name":"neatwash"}'
     ```
3. **Cek webhook aktif:**
   ```powershell
   Invoke-RestMethod "$API/api/sessions/$SID/webhooks" -Headers $hdr | Select-Object id, url, events, active, lastTriggeredAt
   ```
   Harus ada tepat satu webhook aktif: `url = https://neatwash.vercel.app/api/webhooks/openwa`, `events = message.received`, `active = true`. Bila belum ada, daftarkan dengan secret yang sama dengan `OPENWA_WEBHOOK_SECRET`; bila ganda, hapus yang lama (`DELETE /api/sessions/$SID/webhooks/<WEBHOOK_ID>`) agar balasan tidak dobel.
4. **Verifikasi end-to-end:**
   1. Kirim WhatsApp dari nomor lain ke nomor bot (mis. `halo`) → bot membalas dalam beberapa detik.
   2. Ubah status pesanan di `/admin/orders` atau buat tagihan QRIS → pelanggan menerima notifikasi WhatsApp di tiap perubahan; pesan *selesai* berisi ucapan terima kasih dan ajakan laundry lagi.
   3. Buka `https://neatwash.vercel.app/#tracking` dan `/admin/orders` tanpa refresh → data berubah otomatis ±5–8 detik.
   4. `POST https://neatwash.vercel.app/api/webhooks/openwa` tanpa signature harus `401`, dan `GET {API}/api/sessions/$SID` harus `ready`.
5. **Service Railway tidur (Free plan):** service dibangunkan oleh request berikutnya (cold start beberapa detik). Selama sesi WhatsApp aktif, WebSocket keluar membuat service tetap bangun. Bila sesi terputus dan tidak ada trafik, service boleh tidur; request status/QR akan membangunkannya.

### Trial ke Free plan

- Akun Railway baru berada di **Trial** selama **30 hari** dengan kredit sekali **$5**; setelah 30 hari atau kredit habis, service berhenti. Halaman Plans tidak menampilkan opsi Free selama Trial masih aktif.
- Saat trial berakhir, buka [Plans](https://railway.com/workspace/plans) → pilih **Free** (biaya langganan $0, tanpa kartu kredit; atau upgrade Hobby berbayar bila ingin selalu-on tanpa batasan region/custom domain), lalu **redeploy** service `openwa` dan cek kembali sesi WhatsApp.
- **Penting:** Railway menghapus volume milik akun Trial 30 hari setelah kredit trial kedaluwarsa bila tetap di Trial. Pindah ke Free plan segera setelah trial berakhir agar volume `openwa-volume` (sesi WhatsApp + SQLite) tidak hilang.
- Batas Free plan: 1 project dengan maks. 3 service, tiap service 1 vCPU / 0.5 GB RAM, 1 volume 0.5 GB, kredit resource $5/bulan (reset tiap siklus, tidak rollover), domain `*.up.railway.app` (custom domain untuk container tidak tersedia), tanpa pilihan region/cron. Bila kredit bulanan habis, service berhenti sampai siklus berikutnya; volume tetap tersimpan.
- Cek pemakaian berkala lewat `railway usage` atau halaman **Usage** di dashboard agar kredit bulanan cukup.

---

## Integrasi Midtrans QRIS (sandbox & produksi)

1. Ambil **Server Key** dari [Midtrans Sandbox](https://dashboard.sandbox.midtrans.com/) → **Settings → Access Keys** (untuk uang nyata gunakan Server Key produksi dari dashboard Midtrans utama). Isi `MIDTRANS_SERVER_KEY` di `.env.local` dan di Vercel (Production & Preview), lalu set `MIDTRANS_IS_PRODUCTION=false` untuk sandbox atau `true` hanya bila memakai kredensial produksi. `MIDTRANS_CLIENT_KEY` opsional dan belum dipakai alur server.
2. Di dashboard Midtrans → **Settings → Configuration → Payment Notification URL**, isi:
   ```text
   https://neatwash.vercel.app/api/webhooks/midtrans
   ```
   (Untuk pengujian lokal lewat tunnel, pakai URL tunnel seperti `https://<subdomain-ngrok>/api/webhooks/midtrans`.) Webhook memverifikasi SHA512 memakai `MIDTRANS_SERVER_KEY` dan selalu menolak signature salah dengan `401`.
3. Uji alur:
   - Login admin → **Pesanan** → buka pesanan dengan metode **QRIS** (atau ubah lewat UI).
   - Catat berat aktual → tombol utama menjadi **Buat & Kirim Tagihan QRIS**.
   - QR tampil di drawer dan dikirim ke WhatsApp pelanggan (bila WhatsApp dikonfigurasi).
   - Di [Midtrans Simulator](https://simulator.sandbox.midtrans.com/), pilih **QRIS**, masukkan `order_id` referensi (`LND-...-xxxx`) dan nominal, lalu kirim notifikasi `settlement`.
   - Webhook memverifikasi SHA512, menandai lunas, memindahkan status ke **Dicuci**, dan mengirim notifikasi WhatsApp.
   - **Jika sudah bayar di Midtrans tetapi status admin belum berubah:** pastikan Payment Notification URL di dashboard Midtrans benar-benar `https://neatwash.vercel.app/api/webhooks/midtrans` (simulator mengirim notifikasi ke URL tersebut). Sebagai pemulihan, buka drawer pesanan → klik **Cek Status Pembayaran di Midtrans**; sistem memeriksa `GET /v2/{order_id}/status` untuk semua referensi QRIS yang belum lunas/kedaluwarsa lalu menandai lunas bila Midtrans menyatakan `settlement`/`capture`. Perhatikan juga referensi yang dibayar: bila tagihan sudah dibuat ulang, pelanggan harus membayar referensi terbaru (atau klik sinkronisasi untuk mencocokkan tagihan lama yang ternyata sudah dibayar).
4. Tanpa `MIDTRANS_SERVER_KEY`, di lingkungan pengembangan tombol **Buat Tagihan QRIS** membuat payload demo dan drawer menampilkan **Simulasi Pembayaran Lunas (Demo)**. Di produksi, pembuatan QRIS demo mengembalikan `503` dan endpoint simulasi selalu `403`; isi `MIDTRANS_SERVER_KEY` di Vercel lalu deploy ulang untuk mengaktifkan QRIS. Mengubah env Vercel saja tidak cukup — redeploy diperlukan agar fungsi server membaca nilai baru.
5. **Keamanan kunci:** Server key sandbox yang pernah tersimpan di `setup.md` sudah terekspos dan sebaiknya dirotasi di dashboard Midtrans. Untuk pembayaran nyata, jangan pakai kunci sandbox; gunakan kredensial produksi dan `MIDTRANS_IS_PRODUCTION=true`.

---

## Referensi API

| Method & Path | Akses | Fungsi |
| --- | --- | --- |
| `GET /api/services` | Publik | Layanan aktif |
| `GET /api/orders/track?code=LND-...` | Publik (rate limit 60/menit/IP) | Status progres tanpa data pribadi |
| `POST /api/auth/login` | Publik (rate limit 8/5 menit/IP + 12/15 menit per akun) | Login Supabase atau demo |
| `POST /api/auth/logout` | Publik | Hapus sesi |
| `GET /api/admin/orders` | Admin | Daftar pesanan (search, filter, pagination) |
| `GET /api/admin/orders/[id]` | Admin | Detail pesanan + pembayaran + audit log |
| `PATCH /api/admin/orders/[id]` | Admin | Update status, berat aktual, kurir, catatan |
| `POST /api/admin/orders/[id]/cod-paid` | Admin | Tandai COD lunas |
| `POST /api/admin/orders/[id]/qris-simulate` | Admin (hanya mode demo) | Simulasi pelunasan QRIS demo |
| `POST /api/admin/orders/[id]/qris-sync` | Admin | Sinkronkan status pembayaran QRIS (unpaid/expired) langsung ke Midtrans |
| `GET /api/payments/qris?order_id=...` | Admin | QR tagihan QRIS aktif |
| `POST /api/payments/qris` | Admin | Buat tagihan QRIS Midtrans/demo + kirim WA |
| `GET /api/admin/services` | Admin | Semua layanan |
| `POST /api/admin/services` | Admin | Tambah layanan |
| `PATCH /api/admin/services/[id]` | Admin | Ubah layanan / toggle aktif |
| `DELETE /api/admin/services/[id]` | Admin | Hapus layanan (ditolak bila sudah dipakai) |
| `GET /api/webhooks/whatsapp` | Meta | Verifikasi `hub.verify_token` |
| `POST /api/webhooks/whatsapp` | Meta (signature) | Pesan masuk → AI → order → balasan |
| `POST /api/webhooks/openwa` | OpenWA (HMAC `X-OpenWA-Signature`) | Pesan masuk `message.received` → AI → order → balasan via OpenWA |
| `POST /api/webhooks/midtrans` | Midtrans (SHA512) | Settlement → lunas → proses cuci → WA |

Semua respons error berbentuk `{ "error": "pesan ramah" }` dengan status HTTP yang sesuai (`400`, `401`, `403`, `404`, `409`, `429`, `500`, `502`).

---

## Alur status pesanan

```text
pending_confirmation → pickup_scheduled → picked_up → weighed → in_process → delivering → completed
                                              │           │
                                              │           ├─(QRIS belum bayar)─→ awaiting_payment →(settlement)─→ in_process
                                              └─(COD)─────┴─→ in_process
cancelled (dari status mana pun lewat select admin)
```

- Saat `actual_qty` diisi/diubah, `total_amount = round(actual_qty × harga layanan)` dan audit log mencatat nilai lama → baru.
- `tracking` memetakan status ke 7 langkah; `awaiting_payment` tetap dianggap mencapai langkah "Dicuci" setelah ditimbang. Pesanan `cancelled` ditampilkan terpisah.

---

## Pembaruan real-time & notifikasi WhatsApp

### Polling otomatis (tanpa refresh manual)

| Permukaan | Mekanisme | Interval | Catatan |
| --- | --- | --- | --- |
| Landing `/#tracking` | `useLivePolling` → `GET /api/orders/track?code=...` | ±5 detik | Hanya saat kartu hasil tampil; hasil terakhir dipertahankan saat error jaringan sementara; berhenti saat tab tersembunyi |
| Dashboard admin (`/admin`, pesanan, pembayaran, pelanggan, laporan, layanan) | `AdminShell` → `router.refresh()` | ±8 detik | Server component `force-dynamic` dijalankan ulang; indikator *Live · HH:MM:SS WIB* di header |
| Drawer detail pesanan | `GET /api/admin/orders/[id]` | ±5 detik | Hanya saat drawer terbuka; digabung lewat `orderSnapshot`; editan form yang belum disimpan tidak tertimpa |

- Hook bersama: `src/hooks/use-live-polling.ts` — tidak tumpang tindih, berhenti saat `document.visibilityState !== "visible"`, dan langsung menyegarkan saat tab kembali fokus/online.
- Rate limit `GET /api/orders/track` dinaikkan ke **60/menit/IP** agar polling 5 detik (±12/menit per tab) tidak memicu `429`; bucket tetap per instance.
- Data tracking publik tetap tanpa nama, nomor HP, atau alamat.

### Notifikasi WhatsApp tiap perubahan

Semua pengiriman WhatsApp untuk siklus pesanan dipusatkan di `src/lib/services/order-notifications.ts` (tautan selalu `https://neatwash.vercel.app/#tracking`) dan dipanggil dari titik transisi database:

| Kejadian | Pemicu | Isi pesan |
| --- | --- | --- |
| Pesanan dibuat lewat AI | `whatsapp-inbound.ts` | Konfirmasi kode pesanan + tautan lacak |
| Tagihan QRIS diterbitkan | `POST /api/payments/qris` | Total, tautan QR, status pesanan, tautan lacak |
| Status berubah lewat admin | `PATCH /api/admin/orders/[id]` (`updateOrder`) | Status baru: `pickup_scheduled`, `picked_up`, `awaiting_payment`, `in_process`, `delivering`, `cancelled`, dll. |
| Selesai ditimbang / berat diubah | `updateOrder` | Berat/jumlah aktual dan total tagihan baru |
| Pesanan selesai | `updateOrder` → `completed` | Ucapan terima kasih + ajakan laundry lagi di NeatWash |
| Pembayaran QRIS lunas | Webhook Midtrans / `qris-sync` / `qris-simulate` → `markPaymentPaidByReference` | Nominal diterima + status hasil transisi |
| COD lunas | `POST /api/admin/orders/[id]/cod-paid` → `markCodPaid` | Nominal diterima + status pesanan |

- **Sekali kirim**: transisi `unpaid → paid` di Supabase memakai update bersyarat `.neq("payment_status", "paid")`; hanya pemanggil yang berhasil mengubah baris (atau `changed: true` di mode lokal) yang mengirim notifikasi. Retry webhook Midtrans, `qris-sync`, dan simulasi tidak menggandakan pesan.
- Notifikasi tidak pernah menggagalkan mutasi data: kegagalan gateway hanya dicatat di log server (`[notify]` / `[live-polling]`).
- Pesan status memakai status aktual setelah transisi (mis. QRIS yang membayar saat status masih `picked_up` akan berakhir di `in_process` dan pesannya menyebut status tersebut).

---

## Keputusan keamanan

| Area | Keputusan |
| --- | --- |
| **Autentikasi** | Tidak ada hashing password manual. Mode Supabase memakai `supabase.auth.signInWithPassword` + cookie sesi `HttpOnly`, `Secure` (produksi), `SameSite=Lax` yang di-refresh middleware. Mode demo memakai token HMAC-SHA256 (`timingSafeEqual`) di cookie HttpOnly `SameSite=Lax` (`Secure` di produksi). Di produksi (`NODE_ENV=production`) mode demo gagal tertutup bila `AUTH_SECRET` < 32 karakter/default atau `ADMIN_PASSWORD` < 12 karakter/default. Perbandingan kredensial memakai `timingSafeEqual` atas digest SHA-256. |
| **Otorisasi berlapis** | Middleware hanya melakukan redirect cepat; `/admin` layout memanggil `requireAdminPage()` dan setiap route handler admin memanggil `getApiAdmin()`. Route login Supabase juga memverifikasi `profiles.role = 'admin'` dan langsung sign-out bila bukan admin. Endpoint API mutasi milik sesi (`/api/admin`, `/api/auth`, `/api/payments`) menolak permintaan lintas situs berdasarkan header `Origin`/`Sec-Fetch-Site` (defense-in-depth di atas `SameSite=Lax`). |
| **RLS & grant** | Semua tabel mengaktifkan RLS. Publik hanya bisa membaca layanan aktif. Tabel operasional hanya admin; `anon` dicabut haknya. Fungsi `is_admin()` `SECURITY DEFINER` mencegah rekursi policy. Fungsi trigger (`set_updated_at`, `handle_new_user`, `set_audit_actor_name`) dan `generate_order_code` dicabut `EXECUTE`-nya dari `public`, `anon`, dan `authenticated`. |
| **Rahasia server** | `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `OPENWA_API_KEY`, `OPENWA_WEBHOOK_SECRET`, `MIDTRANS_SERVER_KEY`, `AUTH_SECRET` hanya diakses modul `server-only`; tidak ada yang diimpor komponen `"use client"`. Validasi env memakai Zod saat runtime. `.gitignore` mengabaikan semua `.env*` (kecuali `.env.example`) dan `setup.md`. |
| **Validasi & error** | Semua input API (login, layanan, update pesanan, QRIS, query) divalidasi. Output AI divalidasi dua kali (skema terstruktur + `aiOrderSchema`) sebelum menyentuh database. Pesan error tak terduga tidak pernah diteruskan ke klien (hanya `AppError` yang aman); detail teknis dicatat di log server. |
| **Webhook Midtrans** | `signature_key` diverifikasi `SHA512(order_id + status_code + gross_amount + ServerKey)` dengan `timingSafeEqual` sebelum field apa pun dipercaya. Nominal `gross_amount` wajib sama dengan tagihan payment. Hanya `settlement` atau `capture` + `fraud_status = accept` (status code 200) yang dianggap lunas; `challenge`/`deny` diabaikan. Notifikasi `expire`/`cancel`/`deny` tidak pernah menurunkan payment yang sudah `paid`. Tagihan lama ditandai `expired` (bukan dihapus), bukan `order_code`, sehingga referensi lama tetap bisa direkonsiliasi dan audit log tidak dobel. |
| **Webhook WhatsApp (Meta)** | `X-Hub-Signature-256` diverifikasi atas raw body secara timing-safe. Di produksi webhook POST **selalu gagal tertutup** bila `WHATSAPP_APP_SECRET` kosong; bypass unsigned hanya untuk pengembangan lokal saat Cloud API belum dikonfigurasi. GET challenge dinonaktifkan di produksi bila WhatsApp belum dikonfigurasi dan token dibandingkan timing-safe. Body dibatasi (256 KB), pesan dideduplikasi berdasarkan message ID (24 jam) untuk mencegah order ganda akibat retry Meta. |
| **Webhook WhatsApp (OpenWA)** | `X-OpenWA-Signature` (`sha256=<hex>` HMAC-SHA256 raw body memakai `OPENWA_WEBHOOK_SECRET`) diverifikasi timing-safe dan **selalu gagal tertutup (401)** bila secret kosong/tidak cocok. Hanya event `message.received` dari chat langsung yang diproses; `fromMe`, grup, status/broadcast, dan pengirim `@lid` tanpa nomor teresolusi diabaikan. ID pesan dideduplikasi 24 jam; body dibatasi 256 KB. Gateway OpenWA sendiri tidak boleh diekspos tanpa `API_MASTER_KEY` dan sebaiknya hanya lewat HTTPS. |
| **Anti-abuse** | Rate limit fixed-window in-memory pada login (per IP + per akun, 12/15 menit), tracking publik (60/menit agar polling 5 detik tiap tab tetap berjalan), dan pembuatan QRIS (20/menit). IP diambil dari hop `X-Forwarded-For` **paling kanan** (ditambahkan oleh reverse proxy tepercaya) dengan fallback `X-Real-IP`; pastikan proxy produksi menimpa/menambahkan header tersebut dan tidak meneruskan nilai dari klien. Bucket kedaluwarsa dibersihkan dan ukuran map dibatasi 5.000 entri. Limiter bersifat per-instance; untuk multi-instance gunakan Redis/WAF. |
| **Privasi tracking** | `tracking` tidak pernah mengembalikan nama, nomor HP, atau alamat. Kode pesanan berformat terbatas dan dicek dengan regex sebelum query. Landing page tidak lagi menampilkan kode pesanan nyata sebagai contoh. |
| **Audit trail** | Perubahan status, berat aktual, penugasan kurir, pelunasan COD/QRIS, dan pembuatan tagihan dicatat di `audit_logs` beserta aktor. Pelunasan idempoten: notifikasi/retry berulang tidak menambah log ganda. |
| **Integritas data** | Berat aktual dibatasi 0–500, harga dihitung ulang di server, layanan yang dipakai pesanan tidak bisa dihapus, transisi QRIS demo dinonaktifkan saat Midtrans aktif. `actual_qty`/total tagihan tidak dapat diubah setelah pesanan lunas **atau** selama masih ada tagihan QRIS aktif (409) agar nominal tagihan dan total pesanan tidak pernah berbeda. Pencarian Supabase disanitasi ke karakter aman sebelum masuk filter PostgREST. |
| **Headers & CSP** | `next.config.ts` mengatur `poweredByHeader: false`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `X-Permitted-Cross-Domain-Policies`, `X-DNS-Prefetch-Control`, dan `Strict-Transport-Security` (produksi). `src/middleware.ts` membuat **CSP per-request dengan nonce** (`script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`), dan `Cache-Control: private, no-store` untuk halaman admin/login serta API sensitif. |
| **Dependensi** | `postcss` di-override ke `8.5.35` untuk menutup advisory high pada salinan nested di dalam `next`. `npm audit --omit=dev` bersih (0 vulnerabilities). |

> Jika Anda menerima kredensial melalui berkas atau chat (misalnya `setup.md` di lingkungan pengembangan), anggap kredensial itu sudah terekspos: **rotasi** token Midtrans/WhatsApp/Gemini, simpan hanya di `.env.local` atau secret manager, dan jangan pernah commit ke repositori.

---

## Checklist pengujian manual

1. **Landing** — buka `/`; pastikan layanan tampil sesuai database, kalkulator menghitung total dan tombol WhatsApp membawa ringkasan, FAQ bisa dibuka dengan keyboard, tampilan rapi di 375 px dan 1440 px.
2. **Tracking** — buka bagian *Cek Status Pesanan*, masukkan kode pesanan dari data demo/konfirmasi WhatsApp (mis. `LND-YYYYMM-001`) → progres muncul dengan indikator *Diperbarui otomatis · HH:MM:SS WIB*; ubah status/berat pesanan di admin, biarkan halaman tracking terbuka tanpa refresh → kartu berubah dalam ±5 detik. Coba kode acak → pesan error ramah; coba kode dengan format salah → validasi 400. Setelah 60 percobaan dalam 1 menit dari IP yang sama → HTTP 429.
3. **Login** — `/admin` tanpa sesi mengarah ke `/login`; password salah menampilkan error; tombol *Isi kredensial demo* mengisi form; login berhasil masuk ke Overview.
4. **Overview** — KPI, grafik 7 hari, kapasitas, status integrasi, pencarian & filter pesanan terbaru; klik *Detail* membuka drawer.
5. **Pesanan** — cari kode/nama, filter status & metode bayar, pagination; buka pesanan `picked_up`, isi berat aktual, klik *Konfirmasi Berat & Timbang* → total berubah dan audit log bertambah.
6. **QRIS demo** — pada pesanan QRIS, buat tagihan → QR tampil → *Simulasi Lunas (Demo)* → status menjadi *Dicuci* dan pembayaran tercatat lunas.
7. **COD** — pada pesanan COD, klik *Tandai COD Lunas* → badge berubah *Lunas*.
8. **Layanan** — tambah layanan (coba harga < 1000 → error Zod), edit harga, nonaktifkan → hilang dari `/` dan `/api/services`, hapus layanan yang belum dipakai vs yang sudah dipakai (409).
9. **Pembayaran / Pelanggan / Laporan** — filter dan pencarian bekerja, tombol *Kelola* membuka drawer, *Unduh CSV 7 hari* mengunduh berkas.
10. **Dark mode** — toggle di header admin; muat ulang halaman → preferensi bertahan.
11. **Webhook** —
    ```bash
    # Verifikasi WhatsApp (harus mengembalikan challenge)
    curl "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=$WHATSAPP_VERIFY_TOKEN&hub.challenge=12345"

    # Midtrans tanpa signature valid harus 401
    curl -X POST http://localhost:3000/api/webhooks/midtrans \
      -H "Content-Type: application/json" \
      -d "{\"order_id\":\"x\",\"status_code\":\"200\",\"gross_amount\":\"10000\",\"signature_key\":\"salah\",\"transaction_status\":\"settlement\"}"
    ```
    Saat `MIDTRANS_SERVER_KEY` diisi, hitung signature SHA512 yang benar untuk menguji pelunasan.
12. **OpenWA** — gateway `ready`, webhook `message.received` aktif, lalu kirim pesan dari nomor lain ke nomor tertaut → bot membalas dan `chat_sessions` terisi. `POST /api/webhooks/openwa` tanpa signature harus `401`; `GET {OPENWA_BASE_URL}/api/health/live` harus `{"status":"ok"}`.
13. **Realtime admin & notifikasi** — buka `/admin/orders` di browser lain tanpa refresh; ubah status pesanan dari drawer/sesi lain → daftar dan drawer ikut berubah dalam ±5–8 detik, indikator *Live* diperbarui, dan editan form yang belum disimpan tidak hilang. Di HP pelanggan, setiap perubahan status (jadwal jemput → dijemput → timbang → lunas → dicuci → diantar → selesai) dan penerbitan tagihan QRIS masuk sebagai pesan WhatsApp; pesan *selesai* menyebut terima kasih dan ajakan laundry lagi. Retry webhook/sinkronisasi QRIS tidak mengirim pesan ganda.

---

## Troubleshooting

| Gejala | Solusi |
| --- | --- |
| `npm.ps1 cannot be loaded` (Windows) | Gunakan `npm.cmd run dev` atau ubah execution policy |
| Halaman admin meminta login terus | Pastikan cookie situs diizinkan; di Supabase mode pastikan `DATA_BACKEND=supabase` dan ketiga variabel Supabase terisi |
| Perubahan layanan tidak muncul di landing | Landing memakai `force-dynamic`; lakukan refresh. Pastikan layanan berstatus aktif |
| QRIS gagal dibuat (`503`) | `MIDTRANS_SERVER_KEY` belum diisi di Vercel/.env.local, atau env Vercel baru diubah tetapi belum deploy ulang. Isi `MIDTRANS_SERVER_KEY`, biarkan `MIDTRANS_IS_PRODUCTION=false` untuk sandbox, lalu deploy ulang. Periksa koneksi keluar server dan log `[midtrans]`; nominal harus ≥ Rp 1 |
| Sudah bayar di Midtrans/Simulator tetapi status admin belum lunas | Payment Notification URL di dashboard Midtrans belum mengarah ke `https://neatwash.vercel.app/api/webhooks/midtrans` atau notifikasi gagal terkirim. Buka drawer pesanan → **Cek Status Pembayaran di Midtrans** (endpoint `qris-sync`) untuk rekonsiliasi langsung ke API status Midtrans. Pastikan juga `order_id` yang dibayar adalah referensi tagihan terbaru yang dibuat; bila tagihan sudah dibuat ulang, referensi lama tetap dapat dicocokkan lewat sinkronisasi. |
| Balasan WhatsApp tidak terkirim (Meta) | Periksa `WHATSAPP_PROVIDER=meta`, `WHATSAPP_ACCESS_TOKEN` (belum kedaluwarsa), `WHATSAPP_PHONE_NUMBER_ID`, nomor penerima terdaftar di daftar penerima uji (nomor uji Meta), dan jendela 24 jam layanan pelanggan Meta |
| Webhook WhatsApp 403 saat verifikasi (Meta) | `WHATSAPP_VERIFY_TOKEN` di Vercel/.env.local harus sama persis dengan yang diisi di Meta; deploy ulang setelah mengubah env Vercel dan restart server lokal |
| Pesan masuk Meta tidak memicu balasan | Pastikan callback URL `https://neatwash.vercel.app/api/webhooks/whatsapp` berstatus aktif dengan field `messages` dan WABA sudah di-subscribe ke aplikasi (`GET /{WABA_ID}/subscribed_apps`) |
| OpenWA belum `ready` / QR kedaluwarsa | Pastikan `AUTO_START_SESSIONS=true` atau panggil `POST /api/sessions/{id}/start`; ambil QR lagi via `GET /qr` (berganti ±20 detik) dan scan cepat, atau pakai pairing code. Cek `GET /api/health/live` dan log gateway |
| Webhook OpenWA `401` / pesan masuk tidak dibalas | Samakan `OPENWA_WEBHOOK_SECRET` di Vercel/.env.local dengan `secret` webhook OpenWA, lalu deploy ulang. Pastikan webhook aktif untuk event `message.received` dan URL `https://neatwash.vercel.app/api/webhooks/openwa` bisa dijangkau OpenWA. Untuk pengirim `@lid`, pastikan `RESOLVE_LID_TO_PHONE=true` |
| Pembayaran/balasan OpenWA gagal dari Vercel | `OPENWA_BASE_URL` harus origin HTTPS publik gateway (mis. `https://openwa-production-a24afdae.up.railway.app`), bukan `http://localhost:2785` atau URL quick tunnel lama. Uji `GET {OPENWA_BASE_URL}/api/health/ready`; bila URL gateway berubah, perbarui `OPENWA_BASE_URL` di Vercel lalu deploy ulang |
| Balasan OpenWA dobel | Ada lebih dari satu webhook aktif untuk sesi yang sama (mis. webhook lokal dan produksi). Hapus salah satu via `DELETE /api/sessions/{id}/webhooks/{webhookId}` |
| Domain Railway `*.up.railway.app` gagal / `502` | Pastikan service `openwa` berstatus Running di dashboard Railway, domain di **Settings → Networking** menargetkan port `2785`, dan volume terpasang di `/app/data`. Cek log deployment dan `GET {OPENWA_BASE_URL}/api/health/ready` |
| Gambar landing/login tidak tampil | Pastikan berkas `public/images/img-*.jpg` tidak terhapus dan merupakan JPEG valid (foto stok Pexels sudah dioptimalkan). Jika baru mengganti gambar, hapus cache `.next` lalu muat ulang |
| Notifikasi WhatsApp berhenti setelah beberapa waktu | Cek `GET {OPENWA_BASE_URL}/api/health/ready` dan status sesi `ready`; jika sesi `disconnected`/perlu scan ulang ikuti [Runbook WhatsApp di Railway](#runbook-whatsapp-di-railway). Bila Trial sudah berakhir atau kredit habis, service Railway berhenti: pindah ke Free plan/upgrade lalu **redeploy** service `openwa` (lihat [Trial ke Free plan](#trial-ke-free-plan)) |
| Status/pembayaran di tracking atau admin tidak berubah sendiri | Pastikan tab aktif (polling berhenti saat tab tersembunyi), tidak ada blokir jaringan/CSP pada request `fetch`, dan halaman dari deployment terbaru. Tracking mem-poll tiap ±5 detik, admin tiap ±8 detik. Untuk pembayaran QRIS, pastikan webhook Midtrans mengarah ke `https://neatwash.vercel.app/api/webhooks/midtrans` atau klik **Cek Status Pembayaran di Midtrans** di drawer |
| Notifikasi WhatsApp tidak masuk ke pelanggan padahal status berubah | Cek log Vercel untuk `[notify]` (nomor kosong/gateway menolak), status sesi OpenWA `ready`, `OPENWA_BASE_URL` benar, dan webhook/secret OpenWA sesuai. Perubahan catatan atau penugasan kurir saja memang tidak mengirim pesan; hanya perubahan status, berat, tagihan QRIS, dan pelunasan |
| Notifikasi WhatsApp dobel | Pastikan hanya ada satu webhook OpenWA aktif dan tidak ada dua alur yang mengirim manual. Repository menandai `payment_status` secara bersyarat sehingga retry webhook Midtrans/`qris-sync`/simulasi tidak mengirim ulang |

---

## Lisensi

Proyek portofolio — bebas digunakan dan dimodifikasi untuk pembelajaran. Merek dan aset foto mengikuti referensi desain yang diberikan.

**Kredit foto:** foto stok di `public/images/` berasal dari [Pexels](https://www.pexels.com/license/) dan digunakan sesuai Pexels License (gratis untuk penggunaan komersial dan non-komersial, tanpa atribusi wajib). ID foto sumber: `19014649`, `31259208`, `28576619`, `4440652`, `4959879`, `31259207`, `4700417`, `10558188`, `4440574`, `7282372`, `40062839`, `35288344`, `29284305`, `7089170`, `33867521`, `6670984`.
