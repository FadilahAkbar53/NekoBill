# Sistem Billing ISP FTTH PPPoE Rumahan (SaaS Multi-Tenant)

Aplikasi web SaaS multi-tenant untuk manajemen billing pelanggan internet FTTH/PPPoE rumahan & RT/RW Net.

---

## 🚀 Arsitektur Monorepo (`pnpm workspace`)

- **`packages/shared`**: Definisi types TypeScript, enum status, dan skema validasi Zod yang dipakai bersama oleh backend dan frontend.
- **`apps/api`**: Backend REST API dengan **ExpressJS (TypeScript)**, **Prisma ORM**, dan **PostgreSQL**, dilengkapi middleware isolasi tenant, enkripsi NIK/kredensial AES-256, dan audit trail perbankan (append-only void).
- **`apps/web`**: Frontend SPA modern dengan **Vite**, **React 19**, **Tailwind CSS**, dan **TanStack Query**, mencakup:
  - Dashboard Operasional & Ringkasan Keuangan ISP
  - Modul Jaringan (Wilayah, ODC, ODP & Port)
  - Modul Paket Layanan Internet
  - Formulir Pendaftaran Pelanggan Digital (sesuai regulasi PDP)
  - Billing & Invoice Generator (idempoten dengan aturan penangguhan pelanggan terisolir)
  - Modul Kasir & Catat Pembayaran Langsung serta Mekanisme VOID
  - Portal Pelanggan Mandiri (Mobile-friendly: Cek tagihan, cara bayar, lapor transfer & bukti)

---

## 🛠️ Prasyarat & Lingkungan

- **Node.js**: v20+ atau v22+
- **pnpm**: v10+
- **PostgreSQL**: Server PostgreSQL lokal atau VPS

---

## ⚙️ Panduan Menjalankan Proyek

### 1. Salin Environment Variables
Salin file `.env.example` menjadi `.env` di direktori root:

```bash
cp .env.example .env
```

Sesuaikan nilai `DATABASE_URL` dengan kredensial PostgreSQL Anda (lokal atau server VPS):
```env
DATABASE_URL="postgresql://username:password@vps-ip:5432/isp_billing_db?schema=public"
```

### 2. Generate Prisma Client & Migrasi Database
Setelah PostgreSQL terhubung:

```bash
# Generate client
pnpm prisma:generate

# Eksekusi migrasi database
pnpm --filter @isp/api prisma:migrate

# Isi database dengan data demo (ISP NekoNet, paket, ODP, & pelanggan)
pnpm --filter @isp/api prisma:seed
```

### 3. Jalankan Server Development
Untuk menjalankan backend API dan frontend web secara bersamaan:

```bash
pnpm dev
```

Atau jalankan secara terpisah:
```bash
# Terminal 1: Backend API (http://localhost:5000)
pnpm dev:api

# Terminal 2: Frontend Web (http://localhost:5175)
pnpm dev:web
```

---

## 🔑 Akun Demo (Setelah Running `prisma:seed`)

| Peran | Kode ISP | Email / ID Pelanggan | Kata Sandi | Halaman Masuk |
|---|---|---|---|---|
| **Owner ISP** | `nekonet` | `owner@nekonet.id` | `password123` | `/login` (Tab Staf) |
| **Kasir / Billing** | `nekonet` | `kasir@nekonet.id` | `password123` | `/login` (Tab Staf) |
| **Teknisi Jaringan**| `nekonet` | `teknisi@nekonet.id` | `password123` | `/login` (Tab Staf) |
| **Pelanggan** | `nekonet` | `CUST-202610-0001` | `123456` | `/login` (Tab Pelanggan) atau `/portal` |

---

## 🔒 Fitur Keamanan & Aturan Finansial

1. **Multi-Tenancy Ketat**: Setiap query database selalu disaring berdasarkan `tenantId` yang diekstrak dari token JWT yang terotentikasi.
2. **Snapshot Tarif**: Invoice mengunci salinan harga paket saat terbit sehingga perubahan tarif di kemudian hari tidak merusak riwayat transaksi lama.
3. **Penangguhan Isolir**: Pelanggan berstatus `Terisolir` tidak akan dibuatkan invoice baru pada siklus bulanan sampai tunggakan diselesaikan dan layanan diaktifkan kembali.
4. **Append-Only Payment**: Data pembayaran terkonfirmasi tidak dapat di-`DELETE`. Koreksi dilakukan melalui mekanisme `VOID` dengan menyertakan alasan pembatalan dan tercatat di audit trail.

