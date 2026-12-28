# NekoBill — Sistem Billing ISP FTTH (SaaS Multi-Tenant)

Platform web SaaS multi-tenant untuk manajemen pelanggan, infrastruktur jaringan FTTH/PPPoE, penagihan berulang, kasir pembayaran, serta laporan keuangan bagi penyedia layanan internet (ISP) skala lokal maupun RT/RW Net.

---

## Tujuan Aplikasi

NekoBill dibangun untuk membantu pengelola ISP mengintegrasikan operasional teknis dan keuangan dalam satu sistem terpusat, meliputi:

- **Otomatisasi siklus penagihan** mulai dari penerbitan invoice, pemantauan jatuh tempo, hingga penangguhan (isolir) otomatis bagi pelanggan menunggak.
- **Standarisasi operasional lintas peran** dengan pemisahan hak akses antara Super Admin platform, Owner ISP, Kasir/Admin Billing, Teknisi, dan Pelanggan.
- **Akurasi dan transparansi arus kas** melalui pencatatan pembayaran berbasis audit trail, mekanisme pembatalan `VOID` non-destruktif, serta snapshot data historis.
- **Kemudahan layanan mandiri pelanggan** melalui portal berbasis web yang responsif untuk memantau tagihan, melaporkan pembayaran, dan menyampaikan kendala layanan.

---

## Gambaran Sistem

Aplikasi menggunakan arsitektur monorepo berbasis `pnpm workspace` dengan pemisahan tegas antara antarmuka pengguna, layanan API, dan kontrak data bersama.

```mermaid
flowchart LR
  subgraph Client["Pengguna"]
    A["Panel Staf & Owner ISP"]
    B["Panel Super Admin SaaS"]
    C["Portal Pelanggan"]
  end

  subgraph Web["apps/web (React + Vite)"]
    W["SPA Frontend"]
  end

  subgraph API["apps/api (Express + TypeScript)"]
    S["REST API, Auth RBAC & Scheduler"]
  end

  subgraph Data["Infrastruktur"]
    DB[("PostgreSQL (Prisma ORM)")]
    ST["Media Storage (Cloudinary / Local)"]
  end

  A --> W
  B --> W
  C --> W
  W -->|"HTTPS / REST"| S
  S --> DB
  S --> ST
```

### Struktur Monorepo

| Direktori | Peran | Teknologi Utama |
| --- | --- | --- |
| `packages/shared` | Tipe TypeScript, enum domain, skema validasi Zod, dan aturan validasi unggahan berkas yang digunakan bersama | TypeScript, Zod |
| `apps/api` | Layanan REST API, autentikasi JWT, isolasi multi-tenant, penjadwalan penagihan otomatis, serta pengelolaan berkas | Node.js, Express, TypeScript, Prisma, PostgreSQL |
| `apps/web` | Aplikasi frontend Single Page Application (SPA) untuk panel operasional ISP, panel Super Admin, dan portal pelanggan | React 19, Vite, Tailwind CSS, TanStack Query |

---

## Peran dan Akses Pengguna

| Peran | Ruang Lingkup Akses |
| --- | --- |
| **Super Admin Platform** | Mengelola mitra ISP (tenant), paket & lisensi SaaS, tagihan platform, rekapan bulanan, broadcast platform, tiket bantuan platform, audit log global, status sistem, serta profil & keamanan akun Super Admin |
| **Owner ISP** | Akses penuh pada lingkup tenant sendiri: dashboard, pelanggan, jaringan, paket layanan, billing, kasir & verifikasi, laporan keuangan, broadcast, manajemen staf, profil ISP, metode pembayaran, dan siklus tagihan |
| **Kasir / Admin Billing** | Pendaftaran pelanggan, pengelolaan paket, tagihan & invoice, verifikasi bukti pembayaran, pencatatan pembayaran loket, broadcast pelanggan, dan tiket bantuan |
| **Teknisi** | Monitoring jaringan (ODC/ODP/Port), data pelanggan & kredensial PPPoE sesuai kewenangan, pencatatan setoran tunai pelanggan, dan penanganan tiket gangguan |
| **Pelanggan** | Portal mandiri untuk melihat status layanan & paket, memantau riwayat tagihan/kuitansi, mengunggah bukti pembayaran, membaca pengumuman, dan mengirim tiket bantuan |

---

## Fitur Utama

### 1. Manajemen Multi-Tenant & Platform SaaS
- Onboarding mitra ISP baru dengan status verifikasi serta pengelolaan kuota pelanggan dan staf.
- Dukungan model lisensi SaaS berbasis paket tetap (flat) maupun per pelanggan (per-subscriber).
- Tagihan lisensi SaaS, konfirmasi pembayaran, pengecekan penangguhan otomatis, dan mode impersonasi dukungan teknis yang tercatat pada audit log.
- Broadcast pengumuman platform serta pusat bantuan (help desk) khusus antara mitra ISP dan pengelola platform.
- Manajemen profil, email login (dengan verifikasi kata sandi saat ini), dan pembaruan kata sandi Super Admin dengan pencabutan sesi lama otomatis.

### 2. Data Pelanggan & Infrastruktur FTTH
- Alur status pelanggan terstruktur mulai dari prospek, survei, penjadwalan pasang, aktif, isolir, diberhentikan (`TERMINATED`), hingga ditolak (`REJECTED`).
- Hierarki distribusi jaringan **Wilayah Layanan -> ODC -> ODP -> Port Pelanggan** lengkap dengan visualisasi kapasitas dan ketersediaan port.
- Pencatatan kredensial PPPoE pelanggan (`username` dan `password` terenkripsi) dengan akses terkontrol dan pencatatan audit saat dibuka.

### 3. Paket Layanan Berbasis Wilayah
- Mendukung paket **Global** (berlaku untuk seluruh wilayah) maupun paket **khusus multi-wilayah**.
- Penyaringan otomatis daftar paket pada pendaftaran pelanggan dan portal pelanggan sesuai wilayah ODP terkait.
- Penegakan tarif berbayar positif untuk seluruh paket layanan.

### 4. Penagihan, Kasir & Siklus Tagihan
- Konfigurasi siklus tagihan fleksibel (`FIXED_DATE` atau `ANNIVERSARY`) per wilayah maupun default ISP, disertai masa tenggang isolir otomatis.
- Penerbitan invoice otomatis terjadwal maupun manual secara idempoten dengan **snapshot tarif** saat terbit.
- Aturan **penangguhan isolir**: pelanggan berstatus `ISOLATED` tidak diterbitkan tagihan bulanan baru hingga tunggakan lunas dan layanan diaktifkan kembali.
- Aturan **denda berhenti dini** yang dapat dikonfigurasi owner per ISP untuk penghentian layanan sebelum masa minimum berlangganan terpenuhi.
- Antrean verifikasi pembayaran portal dengan notifikasi jumlah tertunda di navigasi, pencatatan pembayaran tunai kasir/teknisi, cetak invoice/kuitansi (tunggal dan massal), serta koreksi melalui mekanisme `VOID`.

### 5. Laporan Keuangan & Arsip Otomatis
- Dashboard ringkasan pendapatan bulanan, total tunggakan, collection rate, pelanggan aktif/terisolir, tren arus kas 6 bulan, dan distribusi paket layanan.
- Laporan keuangan komprehensif dengan ekspor CSV dan tampilan cetak.
- **Snapshot otomatis pada transaksi**: informasi identitas pelanggan/staf dikunci pada invoice dan pembayaran sehingga riwayat laporan keuangan tetap akurat meskipun data master dihapus.

### 6. Portal Pelanggan Mandiri
- Antarmuka mobile-friendly untuk cek tagihan, informasi paket aktif & katalog paket sesuai wilayah, perbandingan opsi upgrade, riwayat pembayaran, serta pengunggahan bukti transfer.
- Pelanggan berstatus `ISOLATED` tetap dapat masuk untuk menyelesaikan tunggakan, sedangkan akun berstatus `TERMINATED` dan `REJECTED` diblokir otomatis (termasuk pencabutan sesi aktif).

---

## Keamanan & Integritas Data

- **Isolasi Multi-Tenant**: Akses data operasional selalu dibatasi oleh `tenantId` yang divalidasi dari token JWT terautentikasi.
- **Kontrol Akses (RBAC) & Pencabutan Sesi**: Middleware memverifikasi status aktif pengguna, status tenant, status pelanggan, serta stempel `passwordChangedAt` agar token lama langsung tidak berlaku saat kata sandi diubah atau akun dinonaktifkan.
- **Enkripsi Data Sensitif**: Informasi sensitif pelanggan (seperti NIK dan kata sandi PPPoE) disimpan dalam bentuk terenkripsi (AES-256).
- **Integritas Finansial Append-Only**: Pembayaran terkonfirmasi tidak dapat dihapus permanen; koreksi dicatat sebagai `VOID` beserta alasan pembatalan dan jejak audit.
- **Validasi Unggahan Berkas**: Pembatasan format, ekstensi, signature isi file (magic bytes), dan batas ukuran per kategori (maksimal 2 MB untuk logo/QRIS, maksimal 5 MB untuk bukti bayar/lampiran tiket).
- **Proteksi API**: Helmet HTTP headers, CORS berbasis allowlist, pembatasan laju permintaan (rate limiting) pada endpoint autentikasi, serta sanitasi error agar detail internal database/stack trace tidak pernah bocor ke pengguna.
- **Lock Penjadwalan Aman Pool**: Scheduler penagihan otomatis menggunakan *distributed lease lock* di database agar aman pada lingkungan multi-instance dan connection pooling.

---

## Prasyarat

- **Node.js**: versi 20 LTS atau 22 LTS
- **pnpm**: versi 10 atau lebih baru
- **PostgreSQL**: versi 14 atau lebih baru

---

## Panduan Menjalankan Secara Lokal

### 1. Instalasi Dependensi

```bash
pnpm install
```

### 2. Konfigurasi Environment

```bash
cp .env.example .env
```

Isi variabel lingkungan pada `.env` sesuai konfigurasi lokal Anda.

### 3. Persiapan Database

```bash
pnpm prisma:generate
pnpm --filter @isp/api prisma:migrate
```

*(Opsional)* Untuk mengisi data contoh pada lingkungan pengembangan:

```bash
pnpm --filter @isp/api prisma:seed
```

### 4. Menjalankan Mode Development

```bash
# Backend API & Frontend secara bersamaan
pnpm dev

# Atau terpisah:
pnpm dev:api   # Backend API (default http://localhost:5000)
pnpm dev:web   # Frontend Web (default http://localhost:5173)
```

---

## Panduan Deployment Production

### Checklist Sebelum Deploy
1. Pastikan `NODE_ENV=production` sudah diset. Server akan **menolak start** apabila `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATA_ENCRYPTION_KEY`, atau daftar origin CORS masih memakai nilai default pengembangan.
2. Gunakan `DATABASE_URL` dengan kredensial khusus aplikasi (non-superuser). Untuk beban banyak klien atau multi-instance, disarankan menggunakan **PgBouncer** (mode *transaction pooling*) dan mengatur `DATABASE_CONNECTION_LIMIT` sesuai kapasitas `max_connections` PostgreSQL.
3. Simpan seluruh berkas rahasia hanya melalui environment manager platform hosting / server, bukan di dalam repository.
4. Gunakan `STORAGE_DRIVER=cloudinary` (atau volume persisten bila menggunakan `local`) agar berkas unggahan tidak hilang saat container di-restart.
5. Aktifkan HTTPS di belakang reverse proxy (Nginx / Caddy / Cloudflare).

### Build & Menjalankan Production

```bash
# 1. Instal dependensi sesuai lockfile
pnpm install --frozen-lockfile

# 2. Generate Prisma Client
pnpm prisma:generate

# 3. Build seluruh package (shared, api, web)
pnpm build

# 4. Jalankan backend API
pnpm --filter @isp/api start
```

Untuk frontend (`apps/web/dist`), sajikan file statis melalui Nginx, Caddy, atau layanan static hosting, serta arahkan permintaan `/api` (dan `/uploads` bila memakai penyimpanan lokal) ke server backend API.

---

## Skrip Workspace

| Perintah | Fungsi |
| --- | --- |
| `pnpm dev` | Menjalankan `@isp/api` dan `@isp/web` secara paralel |
| `pnpm dev:api` | Menjalankan server backend dalam mode watch |
| `pnpm dev:web` | Menjalankan Vite dev server untuk frontend |
| `pnpm build` | Build `packages/shared`, `apps/api`, dan `apps/web` |
| `pnpm build:shared` | Build paket bersama `@isp/shared` |
| `pnpm prisma:generate` | Regenerasi Prisma Client |
| `pnpm prisma:migrate` | Menjalankan migrasi Prisma |
| `pnpm prisma:seed` | Menjalankan skrip seed untuk data contoh |
| `pnpm clean` | Membersihkan folder `dist` dan `node_modules` di seluruh workspace |

---

## Lisensi

Hak cipta pemilik proyek. Penggunaan, distribusi, dan modifikasi terbatas pada izin pengelola resmi sistem.
