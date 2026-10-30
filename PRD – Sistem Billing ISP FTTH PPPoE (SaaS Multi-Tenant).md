# Product Requirements Document (PRD)

**Sistem Billing Pelanggan ISP FTTH PPPoE Rumahan (SaaS Multi-Tenant)**

Versi 1.0 · 30 Oktober 2026 · Status: Draf untuk ditinjau

## 1. Informasi Dokumen

| Item | Keterangan |
| --- | --- |
| Nama produk | Sistem Billing ISP FTTH PPPoE (nama komersial ditentukan kemudian) |
| Jenis produk | Aplikasi web SaaS multi-tenant |
| Stack | PostgreSQL, Prisma ORM, ExpressJS, Vite (React) |
| Dokumen terkait | Proses Bisnis dan Penjelasan Fitur |
| Pembaca | Pemilik produk, pengembang, penguji, calon ISP pengguna |

## 2. Latar Belakang dan Masalah

Banyak ISP rumahan dan RT/RW Net mengelola pelanggan serta tagihan dengan buku, spreadsheet, atau chat WhatsApp manual. Akibatnya:

- penagihan terlambat atau terlewat, dan tunggakan sulit dipantau;
- pencatatan pembayaran tersebar dan sulit diaudit;
- data pelanggan, ODC/ODP, dan perangkat tidak terhubung dalam satu tempat;
- pelanggan tidak punya tempat untuk melihat tagihan dan riwayat pembayarannya;
- ISP kecil tidak mampu membangun sistem sendiri.

Produk ini menyediakan platform billing siap pakai yang disewakan ke banyak ISP (SaaS). Setiap ISP mengelola pelanggan, paket, wilayah, siklus tagihan, dan metode pembayarannya sendiri, dengan isolasi data yang ketat.

## 3. Tujuan dan Indikator Keberhasilan

### 3.1 Tujuan produk

1. ISP dapat mengelola seluruh siklus pelanggan (daftar, instalasi, tagih, bayar, isolir, berhenti) dalam satu aplikasi.
2. Penagihan berjalan otomatis sesuai siklus yang ditentukan ISP.
3. Pembayaran tercatat, dapat diverifikasi, dan dapat diaudit.
4. Pelanggan dapat melihat tagihan dan riwayat pembayarannya sendiri.
5. Data antar-ISP terisolasi sepenuhnya.
6. Platform dapat dimonetisasi lewat paket langganan SaaS.

### 3.2 Indikator keberhasilan (usulan, ditetapkan ulang setelah pilot)

| Indikator | Target awal |
| --- | --- |
| Waktu setup awal ISP sampai invoice pertama | Kurang dari 1 jam |
| Waktu mendaftarkan satu pelanggan | Kurang dari 3 menit |
| Invoice terbit otomatis tepat waktu | Lebih dari 99% |
| Kebocoran data antar-tenant | 0 insiden |
| ISP aktif yang bertahan setelah trial | Lebih dari 30% |
| Pelanggan yang membuka portal setelah menerima tagihan | Lebih dari 40% |
| Pembayaran terverifikasi dalam 24 jam | Lebih dari 90% |

## 4. Pengguna dan Persona

| Persona | Karakter | Kebutuhan utama |
| --- | --- | --- |
| **Super Admin** | Pengelola platform | Mengelola ISP, paket SaaS, penagihan langganan, dukungan |
| **Owner ISP** | Pemilik usaha, bukan ahli IT, sering memakai ponsel | Gambaran pendapatan dan tunggakan, kontrol penuh atas konfigurasi |
| **Kasir/Admin Billing** | Pegawai ISP | Mencatat dan memverifikasi pembayaran dengan cepat |
| **Teknisi** | Lapangan, memakai ponsel | Melihat jadwal, mencatat instalasi, perangkat, ODP dan port |
| **CS** | Pegawai ISP | Mencari pelanggan, memperbarui data, menjawab pertanyaan |
| **Pelanggan** | Pengguna rumahan, literasi digital beragam, memakai ponsel | Melihat tagihan, cara bayar, riwayat, melaporkan pembayaran |

## 5. Ruang Lingkup

### 5.1 Dalam lingkup (MVP sampai tahap lanjut)

- Registrasi dan pengelolaan tenant ISP, paket langganan SaaS, penagihan langganan ISP.
- Autentikasi staf dan pelanggan, RBAC berbasis permission.
- Wilayah, ODC, ODP, dan port, beserta peta.
- Paket layanan, manajemen pelanggan, formulir pendaftaran digital, perangkat.
- Siklus tagihan (default dan per wilayah), pembuatan invoice otomatis dan manual.
- Metode pembayaran per ISP, pencatatan, pelaporan, verifikasi, void, kuitansi.
- Riwayat pembayaran pelanggan dan log pembayaran ISP, audit trail.
- Notifikasi (WhatsApp, email, dalam aplikasi), laporan dan ekspor.
- Portal pelanggan.

### 5.2 Di luar lingkup rilis awal

- Payment gateway otomatis (disiapkan strukturnya, dikerjakan di tahap lanjut).
- Integrasi MikroTik/RADIUS untuk isolir otomatis (tahap lanjut, paket Pro).
- Aplikasi mobile native (rilis awal berupa web responsif).
- Monitoring trafik atau kualitas jaringan pelanggan.
- Akuntansi penuh (jurnal, neraca). Hanya laporan pendapatan dan tunggakan.
- Pendaftaran mandiri oleh pelanggan (sengaja tidak disediakan).

## 6. Asumsi dan Batasan

- Pelanggan dibuat hanya oleh ISP. Tidak ada registrasi publik untuk pelanggan.
- Satu pelanggan terikat pada tepat satu ISP. Orang yang sama di ISP lain adalah akun terpisah.
- Pada tahap awal, pembayaran terjadi di luar sistem dan dicatat atau dilaporkan manual.
- Mata uang tunggal Rupiah (IDR), zona waktu default WIB, dengan zona waktu tenant dapat diatur.
- Bahasa antarmuka awal adalah Bahasa Indonesia.
- Pengiriman WhatsApp memakai penyedia gateway pihak ketiga, tunduk pada ketentuan dan biayanya.

## 7. Kebutuhan Fungsional

Prioritas memakai skala MoSCoW: **M** (Must), **S** (Should), **C** (Could). Fase menunjukkan rilis (lihat bagian 12).

### 7.1 Tenant dan Langganan SaaS

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-TEN-01 | Calon ISP dapat mendaftar secara publik (nama ISP, pemilik, email, WhatsApp, kata sandi) dan memverifikasi email | M | 1 |
| FR-TEN-02 | Sistem membuat tenant dengan paket Trial dan kode/subdomain unik | M | 1 |
| FR-TEN-03 | Super Admin dapat melihat, menyetujui, menangguhkan, dan mengaktifkan kembali ISP | M | 1 |
| FR-TEN-04 | Super Admin dapat mengelola paket SaaS (harga, batas pelanggan, batas staf, flag fitur) tanpa deploy ulang | M | 2 |
| FR-TEN-05 | Sistem menegakkan batas paket (pelanggan aktif, staf, fitur) dan menolak penambahan melebihi batas dengan pesan upgrade | M | 2 |
| FR-TEN-06 | Super Admin menerbitkan invoice langganan ISP, mencatat pembayaran, dan memperpanjang langganan | M | 2 |
| FR-TEN-07 | Siklus langganan: aktif, masa tenggang, read-only, ditangguhkan; data tidak dihapus | M | 2 |
| FR-TEN-08 | Super Admin dapat impersonate ISP, dengan audit log lengkap | S | 2 |
| FR-TEN-09 | Pengumuman platform ke semua ISP | C | 3 |

### 7.2 Autentikasi dan Otorisasi

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-AUTH-01 | Login staf dengan email dan kata sandi; refresh token; logout | M | 1 |
| FR-AUTH-02 | Login pelanggan dengan ID pelanggan, email, atau nomor telepon, dalam konteks ISP (subdomain atau kode ISP) | M | 2 |
| FR-AUTH-03 | Pelanggan wajib mengganti kata sandi pada login pertama | M | 2 |
| FR-AUTH-04 | Reset kata sandi lewat tautan atau kode ke kontak terdaftar; ISP dapat mereset manual | M | 2 |
| FR-AUTH-05 | Penguncian sementara setelah percobaan login gagal berulang; pesan error tidak membocorkan keberadaan akun | M | 1 |
| FR-AUTH-06 | RBAC berbasis permission: Owner membuat peran (Kasir, Teknisi, CS) dan menetapkan permission | M | 1 |
| FR-AUTH-07 | Pelanggan hanya dapat mengakses data miliknya sendiri | M | 2 |
| FR-AUTH-08 | Autentikasi dua faktor untuk Owner dan Super Admin | C | 3 |

### 7.3 Wilayah, ODC, ODP, dan Peta

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-NET-01 | CRUD wilayah per ISP | M | 1 |
| FR-NET-02 | CRUD ODC (kode, nama, koordinat, wilayah, keterangan) | M | 1 |
| FR-NET-03 | CRUD ODP di bawah ODC (kode, koordinat, jumlah port) | M | 1 |
| FR-NET-04 | Sisa port dihitung otomatis; satu port hanya untuk satu pelanggan aktif | M | 1 |
| FR-NET-05 | ODP penuh tidak ditawarkan saat pendaftaran pelanggan | M | 1 |
| FR-NET-06 | Peta interaktif (Leaflet dan OpenStreetMap) menampilkan ODC, ODP, dan pelanggan; pemilihan koordinat lewat peta | S | 3 |
| FR-NET-07 | Saran ODP terdekat dengan port kosong berdasarkan koordinat pelanggan | S | 3 |
| FR-NET-08 | ODC/ODP dengan pelanggan aktif tidak dapat dihapus, hanya dinonaktifkan | M | 1 |

### 7.4 Paket Layanan

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-PKG-01 | CRUD paket layanan (nama, kecepatan, harga bulanan, biaya instalasi, jenis layanan) | M | 1 |
| FR-PKG-02 | Paket dapat dinonaktifkan tanpa memengaruhi pelanggan yang memakainya | M | 1 |
| FR-PKG-03 | Harga khusus per pelanggan (override) dengan izin khusus | S | 2 |
| FR-PKG-04 | Perubahan harga paket berlaku untuk invoice berikutnya saja | M | 1 |

### 7.5 Manajemen Pelanggan dan Formulir Pendaftaran

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-CUS-01 | Formulir pendaftaran digital berisi atribut pada bagian 9.2, dioperasikan oleh staf ISP | M | 1 |
| FR-CUS-02 | Pelanggan tidak dapat mendaftar sendiri; tidak ada endpoint registrasi publik untuk pelanggan | M | 1 |
| FR-CUS-03 | Peringatan duplikasi (telepon, NIK, email, alamat) di dalam tenant | M | 1 |
| FR-CUS-04 | ID pelanggan dibuat otomatis dengan format yang dapat diatur ISP, unik per tenant | M | 1 |
| FR-CUS-05 | Status pelanggan: Calon, Menunggu Survei, Terjadwal, Aktif, Terisolir, Berhenti, Ditolak/Batal, dengan riwayat perubahan | M | 1 |
| FR-CUS-06 | Pencarian dan filter (nama, ID, telepon, wilayah, ODP, status, paket) dengan paginasi | M | 1 |
| FR-CUS-07 | Pencatatan persetujuan syarat dan pemrosesan data pribadi, dengan waktu dan versi teks | M | 1 |
| FR-CUS-08 | Tanda tangan digital atau unggah formulir bertanda tangan; cetak formulir PDF dengan logo ISP | S | 2 |
| FR-CUS-09 | Survei jaringan: hasil layak atau tidak layak beserta alasan | M | 2 |
| FR-CUS-10 | Penjadwalan pemasangan dan penugasan teknisi | S | 2 |
| FR-CUS-11 | Aktivasi: tanggal aktivasi tersimpan, akun portal dibuat, kredensial dikirim | M | 2 |
| FR-CUS-12 | Upgrade/downgrade paket dengan tanggal efektif dan riwayat | M | 2 |
| FR-CUS-13 | Impor pelanggan massal dari Excel/CSV dengan pratinjau dan laporan kesalahan | S | 3 |
| FR-CUS-14 | Lampiran dokumen dan catatan internal per pelanggan | S | 2 |
| FR-CUS-15 | Berhenti berlangganan dengan alasan; penagihan dihentikan, tunggakan tetap tercatat | M | 2 |

### 7.6 Perangkat

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-DEV-01 | Pencatatan perangkat per pelanggan (jenis, merek/tipe, nomor seri, status kepemilikan ISP/pelanggan) | M | 2 |
| FR-DEV-02 | Nomor seri unik di dalam tenant | M | 2 |
| FR-DEV-03 | Pencatatan SSID, username PPPoE, dan password PPPoE terenkripsi | S | 2 |
| FR-DEV-04 | Inventaris stok perangkat gudang dan penarikan saat berhenti | C | 4 |

### 7.7 Siklus Tagihan dan Invoice

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-BIL-01 | ISP mengatur siklus default: mode (tanggal tetap atau anniversary), tanggal terbit, jatuh tempo, masa tenggang, prorata, denda, PPN | M | 1 |
| FR-BIL-02 | ISP dapat membuat siklus khusus per wilayah yang menimpa default | M | 2 |
| FR-BIL-03 | Penentuan siklus pelanggan: siklus wilayahnya jika ada, jika tidak siklus default | M | 2 |
| FR-BIL-04 | Job harian membuat invoice untuk pelanggan yang jatuh tempo terbitnya, per tenant | M | 1 |
| FR-BIL-05 | Idempotensi: satu invoice per pelanggan per periode (constraint unik) | M | 1 |
| FR-BIL-06 | Invoice menyimpan salinan tarif, nama paket, dan tanggal saat terbit | M | 1 |
| FR-BIL-07 | Perubahan siklus hanya berlaku untuk periode berikutnya | M | 2 |
| FR-BIL-08 | Prorata untuk periode pertama sesuai pengaturan | S | 2 |
| FR-BIL-09 | Invoice manual dan item tambahan (instalasi, denda, diskon, penyesuaian) | M | 1 |
| FR-BIL-10 | Status invoice: Draft, Terbit, Dibayar Sebagian, Lunas, Jatuh Tempo, Void | M | 1 |
| FR-BIL-11 | Penomoran invoice unik per tenant dengan format yang dapat diatur | M | 1 |
| FR-BIL-12 | Invoice PDF dengan identitas ISP; berbagi lewat tautan | M | 2 |
| FR-BIL-13 | Saldo/kredit pelanggan dari kelebihan bayar, dipakai pada invoice berikutnya | S | 2 |
| FR-BIL-14 | Pembaruan status Jatuh Tempo otomatis oleh job terjadwal | M | 2 |

### 7.8 Metode Pembayaran dan Pembayaran

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-PAY-01 | ISP mendaftarkan metode pembayaran (jenis, penyedia, nama pemilik, nomor, gambar QR, petunjuk, urutan, aktif/nonaktif) | M | 1 |
| FR-PAY-02 | Pelanggan hanya melihat metode aktif milik ISP-nya | M | 2 |
| FR-PAY-03 | Metode yang pernah dipakai hanya dapat dinonaktifkan; data metode disalin ke pembayaran saat transaksi | M | 1 |
| FR-PAY-04 | Kasir mencatat pembayaran (nominal, tanggal, metode, bukti, catatan) dengan status langsung Terkonfirmasi | M | 1 |
| FR-PAY-05 | Pelanggan melaporkan pembayaran dengan unggah bukti; status Menunggu Verifikasi | M | 2 |
| FR-PAY-06 | Kasir mengonfirmasi atau menolak (alasan wajib untuk penolakan) | M | 2 |
| FR-PAY-07 | Alokasi pembayaran ke satu atau beberapa invoice; dukungan cicilan dan bayar di muka | M | 1 |
| FR-PAY-08 | Void pembayaran dengan alasan; pembayaran terkonfirmasi tidak dapat dihapus | M | 1 |
| FR-PAY-09 | Kuitansi PDF dengan nomor unik per tenant | M | 2 |
| FR-PAY-10 | Validasi unggahan bukti (tipe dan ukuran file), deteksi bukti duplikat | S | 2 |
| FR-PAY-11 | Struktur penyedia dan konfigurasi pembayaran siap untuk payment gateway | S | 1 |
| FR-PAY-12 | Integrasi payment gateway dengan konfirmasi otomatis (webhook) | C | 4 |

### 7.9 Riwayat dan Log Pembayaran

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-LOG-01 | Pelanggan melihat riwayat invoice dan pembayaran miliknya (tanggal, nominal, metode, status, alasan penolakan) | M | 2 |
| FR-LOG-02 | Pelanggan mengunduh kuitansi dan invoice miliknya | M | 2 |
| FR-LOG-03 | ISP melihat log seluruh pembayaran dengan filter periode, pelanggan, wilayah, metode, status, dan petugas verifikasi | M | 1 |
| FR-LOG-04 | Audit trail pembayaran yang tidak dapat diubah (siapa, kapan, aksi, nilai sebelum dan sesudah) | M | 1 |
| FR-LOG-05 | Ekspor log pembayaran ke Excel/PDF | S | 2 |

### 7.10 Isolir

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-ISO-01 | Pelanggan yang melewati masa tenggang masuk daftar isolir | M | 2 |
| FR-ISO-02 | Penandaan status Terisolir manual dan otomatis, dengan daftar tugas bagi teknisi/admin | M | 2 |
| FR-ISO-03 | Aktivasi kembali setelah pembayaran terkonfirmasi sesuai kebijakan | M | 2 |
| FR-ISO-04 | Pengecualian isolir per pelanggan dengan alasan | S | 2 |
| FR-ISO-05 | Integrasi MikroTik (API/RADIUS) untuk isolir dan aktivasi otomatis | C | 4 |

### 7.11 Notifikasi

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-NOT-01 | Notifikasi dalam aplikasi untuk staf (pembayaran dilaporkan, tugas) | S | 2 |
| FR-NOT-02 | Email transaksional (akun dibuat, invoice, pengingat, konfirmasi) | M | 2 |
| FR-NOT-03 | WhatsApp melalui gateway pihak ketiga, tersedia sesuai paket | S | 2 |
| FR-NOT-04 | Pengingat jatuh tempo terjadwal (H-3, H-0, H+1) yang dapat diatur | M | 2 |
| FR-NOT-05 | Template pesan dengan variabel yang dapat disesuaikan ISP | S | 2 |
| FR-NOT-06 | Pengiriman lewat antrean dengan percobaan ulang dan log status | M | 2 |
| FR-NOT-07 | Pengingat langganan SaaS ke Owner | M | 2 |

### 7.12 Laporan dan Dashboard

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-RPT-01 | Dashboard Owner: pendapatan bulan ini, tunggakan, pelanggan aktif, pembayaran menunggu verifikasi | M | 1 |
| FR-RPT-02 | Laporan pendapatan per periode, paket, wilayah, dan metode | M | 1 |
| FR-RPT-03 | Laporan tunggakan dengan aging | M | 1 |
| FR-RPT-04 | Laporan pertumbuhan dan churn pelanggan | S | 2 |
| FR-RPT-05 | Rekap kas per kasir dan per hari | S | 2 |
| FR-RPT-06 | Laporan pemakaian port ODP | S | 3 |
| FR-RPT-07 | Ekspor semua laporan ke Excel dan PDF | M | 2 |
| FR-RPT-08 | Dashboard Super Admin: jumlah ISP, MRR, ISP mendekati batas, langganan jatuh tempo | S | 2 |

### 7.13 Portal Pelanggan

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-POR-01 | Dashboard: status layanan, paket, tagihan berjalan, jatuh tempo | M | 2 |
| FR-POR-02 | Daftar tagihan dan detail invoice | M | 2 |
| FR-POR-03 | Lapor pembayaran dengan bukti | M | 2 |
| FR-POR-04 | Ubah kata sandi dan sebagian kontak; perubahan data sensitif lewat ISP | M | 2 |
| FR-POR-05 | Tampilan responsif, nyaman di ponsel; branding ISP | M | 2 |
| FR-POR-06 | Tiket gangguan | C | 4 |

### 7.14 Audit dan Administrasi

| ID | Kebutuhan | Prioritas | Fase |
| --- | --- | --- | --- |
| FR-AUD-01 | Audit log aksi sensitif: ubah tarif, ubah/hapus pelanggan, isolir manual, void pembayaran, impersonate, ubah peran | M | 1 |
| FR-AUD-02 | Log dapat dicari dan difilter oleh Owner (data tenant sendiri) dan Super Admin | S | 2 |
| FR-AUD-03 | Pengaturan profil dan branding ISP (logo, kontak, teks invoice) | M | 1 |

## 8. Kebutuhan Non-Fungsional

### 8.1 Keamanan dan isolasi data

- **NFR-SEC-01:** semua tabel bisnis memiliki kolom tenant, dan seluruh query difilter berdasarkan tenant yang diambil dari token, bukan dari input pengguna.
- **NFR-SEC-02:** isolasi berlapis: Prisma Client Extension di aplikasi, Row-Level Security di PostgreSQL, dan foreign key yang sadar tenant.
- **NFR-SEC-03:** kata sandi di-hash dengan argon2 atau bcrypt; token akses berumur pendek dengan refresh token; pembatasan laju (rate limit) pada login dan endpoint sensitif.
- **NFR-SEC-04:** NIK dan password PPPoE disimpan terenkripsi, ditampilkan sebagian (masking) kecuali pengguna berhak.
- **NFR-SEC-05:** unggahan file divalidasi (tipe, ukuran), disimpan di penyimpanan privat, dan diakses lewat tautan bertanda tangan berumur pendek.
- **NFR-SEC-06:** seluruh lalu lintas melalui HTTPS; header keamanan dan perlindungan CSRF/XSS diterapkan.
- **NFR-SEC-07:** pengujian otomatis yang membuktikan pengguna tenant A tidak dapat membaca atau menulis data tenant B pada setiap endpoint.

### 8.2 Kepatuhan dan privasi

- **NFR-PRV-01:** pengumpulan data pribadi sesuai UU Pelindungan Data Pribadi; persetujuan dicatat; kebijakan privasi tersedia.
- **NFR-PRV-02:** kebijakan retensi dan anonimisasi data pelanggan berhenti, dengan tetap menyimpan catatan keuangan yang wajib disimpan.

### 8.3 Kinerja dan skala

- **NFR-PRF-01:** halaman daftar dan dashboard memuat dalam kurang dari 2 detik untuk tenant sampai 5.000 pelanggan.
- **NFR-PRF-02:** job pembuatan invoice menyelesaikan 5.000 invoice per tenant dalam hitungan menit, tanpa memblokir request pengguna.
- **NFR-PRF-03:** indeks komposit dimulai dari kolom tenant pada semua tabel besar; paginasi sisi server pada semua daftar.

### 8.4 Keandalan dan operasional

- **NFR-REL-01:** pencadangan database harian dengan uji pemulihan berkala.
- **NFR-REL-02:** job terjadwal memakai antrean (BullMQ dan Redis), idempoten, dengan percobaan ulang dan pencatatan kegagalan.
- **NFR-REL-03:** migrasi database terversi dan dapat diulang; lingkungan pengembangan, staging, dan produksi terpisah.
- **NFR-REL-04:** pemantauan galat dan log terstruktur dengan identitas tenant (tanpa data pribadi).

### 8.5 Kegunaan

- **NFR-USE-01:** antarmuka responsif dengan prioritas ponsel untuk portal pelanggan dan pekerjaan teknisi.
- **NFR-USE-02:** Bahasa Indonesia, format tanggal dan mata uang Indonesia (Rp, dd/mm/yyyy).
- **NFR-USE-03:** pesan galat yang jelas dan dapat ditindaklanjuti.

## 9. Model Data

### 9.1 Entitas utama

| Entitas | Deskripsi | Aturan unik dan relasi penting |
| --- | --- | --- |
| Tenant | ISP pengguna SaaS | Kode/subdomain unik global |
| SaasPlan | Paket langganan platform | Batas dan flag fitur sebagai konfigurasi |
| TenantSubscription | Langganan tenant ke paket | Periode, status, masa tenggang |
| SaasInvoice | Tagihan platform ke tenant | Terpisah dari invoice pelanggan |
| User | Staf ISP dan Super Admin | Email unik; terhubung ke tenant (Super Admin tanpa tenant) |
| Role, Permission | RBAC | Peran dimiliki tenant |
| Region | Wilayah layanan | Unik per tenant |
| Odc, Odp, OdpPort | Hierarki jaringan | Port unik per ODP; satu pelanggan aktif per port |
| ServicePackage | Paket layanan internet | Unik per tenant |
| BillingCycleConfig | Siklus tagihan | Region kosong berarti default tenant |
| Customer | Pelanggan | Unik per tenant: kode pelanggan, email, telepon |
| CustomerService | Layanan aktif pelanggan | Paket, ODP/port, tanggal aktivasi, status |
| Device | Perangkat pelanggan | Nomor seri unik per tenant |
| Invoice, InvoiceItem | Tagihan pelanggan | Unik (tenant, pelanggan, periode); nomor unik per tenant |
| PaymentMethod | Metode pembayaran ISP | Dinonaktifkan, tidak dihapus |
| Payment | Pembayaran | Status, bukti, snapshot metode |
| PaymentAllocation | Alokasi pembayaran ke invoice | Banyak ke banyak |
| PaymentEvent | Audit trail pembayaran | Hanya tambah, tidak diubah |
| Notification, NotificationTemplate | Pesan dan templatenya | Per tenant |
| AuditLog | Jejak aksi sensitif | Per tenant, dan global untuk Super Admin |
| ConsentRecord | Persetujuan pelanggan | Versi teks, waktu |

Pelanggan **tidak** memiliki tabel akun global. Setiap pelanggan adalah record milik satu tenant, sehingga email atau telepon yang sama di ISP berbeda menghasilkan record yang terpisah.

### 9.2 Atribut Formulir Pendaftaran Pelanggan

Atribut mengikuti formulir pemasangan WiFi yang dijadikan acuan, ditambah beberapa usulan. Detail wajib/opsional per ISP dapat dikonfigurasi pada bagian yang bertanda konfigurasi.

| Kelompok | Atribut | Wajib | Catatan |
| --- | --- | --- | --- |
| A. Data diri | Nama lengkap | Ya |  |
|  | NIK | Konfigurasi | Terenkripsi, validasi 16 digit, masking |
|  | Email | Tidak | Unik per tenant bila diisi |
|  | Nomor WhatsApp aktif | Ya | Unik per tenant, dinormalisasi |
|  | Nomor telepon alternatif | Tidak |  |
|  | Alamat sesuai KTP | Konfigurasi |  |
|  | Usulan: tanggal lahir, foto KTP, kontak darurat | Tidak | Data sensitif |
| B. Alamat pemasangan | Alamat lengkap | Ya | Opsi sama dengan alamat KTP |
|  | RT/RW | Tidak |  |
|  | Desa/kelurahan, kecamatan, kabupaten/kota, provinsi | Ya |  |
|  | Patokan lokasi | Tidak |  |
|  | Koordinat lokasi | Opsional | Pilih lewat peta atau GPS |
|  | Usulan: wilayah layanan | Ya | Dipilih atau disarankan otomatis |
| C. Layanan | Paket internet | Ya |  |
|  | Kecepatan (Mbps) | Otomatis | Dari paket |
|  | Jenis layanan | Ya | Rumah, Usaha, Kantor, Lainnya |
|  | Tanggal pemasangan diinginkan | Tidak |  |
|  | Biaya bulanan | Otomatis | Dari paket; override dengan izin |
|  | Catatan tambahan | Tidak |  |
|  | Usulan: biaya instalasi, diskon, kontrak minimum, sumber pendaftaran | Tidak |  |
| D. Perangkat dan jaringan | Modem/ONT, kabel, perangkat tambahan (merek/tipe, kepemilikan) | Saat instalasi | Milik ISP atau pelanggan |
|  | SSID | Tidak |  |
|  | ID pelanggan | Otomatis | Format diatur ISP |
|  | Nomor seri perangkat | Saat instalasi | Unik per tenant |
|  | ODC, ODP, port | Saat instalasi | Dipilih dari ODP dengan port kosong |
|  | Usulan: username/password PPPoE | Saat instalasi | Password terenkripsi |
| E. Pernyataan | Persetujuan syarat dan data pribadi | Ya | Tersimpan dengan waktu dan versi |
|  | Tempat dan tanggal | Otomatis |  |
|  | Tanda tangan pendaftar | Ya | Digital atau unggah |
|  | Petugas pendaftaran | Otomatis | Dari akun staf |

## 10. Arsitektur Teknis

### 10.1 Komponen

| Komponen | Pilihan | Catatan |
| --- | --- | --- |
| Frontend | Vite, React, TanStack Query, pustaka UI (shadcn/ui atau Ant Design) | Satu aplikasi dengan area terpisah untuk Super Admin, ISP, dan pelanggan |
| Backend | ExpressJS (TypeScript) | Validasi dengan Zod, dapat berbagi skema dengan frontend |
| Database | PostgreSQL | RLS sebagai lapisan pengaman kedua |
| ORM | Prisma | Client Extension untuk menyisipkan tenant secara otomatis |
| Antrean dan job | BullMQ dan Redis | Invoice terjadwal, notifikasi, pengingat, pembaruan status |
| Penyimpanan file | Penyimpanan objek kompatibel S3 | Bukti bayar, logo, lampiran; akses lewat tautan bertanda tangan |
| Peta | Leaflet dan OpenStreetMap |  |
| Notifikasi | Email (SMTP/layanan transaksional) dan gateway WhatsApp | Lewat antrean |
| Struktur repo | Monorepo (pnpm workspace): apps/api, apps/web, packages/shared |  |

### 10.2 Prinsip desain

- **Tenant dari token.** Konteks tenant selalu berasal dari identitas terautentikasi, tidak dari parameter request.
- **Pisahkan staf dan pelanggan.** Dua jalur autentikasi, token, dan set permission yang berbeda.
- **Keuangan bersifat append-only.** Pembayaran dikoreksi dengan void, tidak diubah atau dihapus; semua perubahan tercatat di PaymentEvent.
- **Snapshot.** Invoice dan pembayaran menyimpan salinan data referensi (tarif, nama paket, metode) agar tidak berubah mengikuti data master.
- **Idempoten.** Semua job terjadwal aman dijalankan ulang.
- **Siap payment gateway.** Penyedia pembayaran dimodelkan sebagai antarmuka sehingga gateway dapat ditambahkan tanpa mengubah alur invoice dan pembayaran.

## 11. Alur Status

| Objek | Status | Transisi utama |
| --- | --- | --- |
| Pelanggan | Calon, Menunggu Survei, Terjadwal, Aktif, Terisolir, Berhenti, Ditolak/Batal | Calon ke Menunggu Survei ke Terjadwal ke Aktif; Aktif ke Terisolir dan kembali; Aktif atau Terisolir ke Berhenti; Calon atau Menunggu Survei ke Ditolak/Batal |
| Invoice | Draft, Terbit, Dibayar Sebagian, Lunas, Jatuh Tempo, Void | Draft ke Terbit; Terbit ke Dibayar Sebagian atau Lunas atau Jatuh Tempo; Jatuh Tempo ke Lunas; semua status non-final ke Void |
| Pembayaran | Menunggu Verifikasi, Terkonfirmasi, Ditolak, Void | Menunggu Verifikasi ke Terkonfirmasi atau Ditolak; Terkonfirmasi ke Void |
| Langganan SaaS | Trial, Aktif, Masa Tenggang, Read-only, Ditangguhkan | Sesuai siklus pada dokumen proses bisnis |

## 12. Roadmap Rilis

| Fase | Cakupan | Hasil yang dapat diuji |
| --- | --- | --- |
| **Fase 1: MVP** | Multi-tenant, autentikasi staf dan RBAC, wilayah dan ODC/ODP, paket layanan, pelanggan dan formulir pendaftaran, siklus default, invoice otomatis dan manual, metode pembayaran, pencatatan pembayaran oleh kasir, void, audit trail, log pembayaran, laporan dasar | ISP dapat mendaftar, setup, menagih, dan mencatat pembayaran |
| **Fase 2** | Portal pelanggan dan login pelanggan, lapor dan verifikasi pembayaran, riwayat pembayaran pelanggan, siklus per wilayah, survei dan aktivasi, isolir manual, notifikasi email dan WhatsApp, kuitansi dan invoice PDF, paket SaaS dan penagihan tenant, ekspor laporan | Alur lengkap ISP dan pelanggan, monetisasi SaaS |
| **Fase 3** | Peta interaktif dan saran ODP terdekat, impor pelanggan, laporan lanjutan, 2FA, pengumuman platform | Pengalaman operasional lebih matang |
| **Fase 4** | Payment gateway, integrasi MikroTik/RADIUS, tiket gangguan, inventaris perangkat, API publik, white-label | Otomasi penuh dan fitur tingkat Pro/Enterprise |

## 13. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Kebocoran data antar-tenant | Sangat tinggi | Isolasi berlapis, uji otomatis lintas tenant, code review khusus |
| Invoice ganda atau terlewat | Tinggi | Constraint unik, job idempoten, laporan rekonsiliasi |
| Pembayaran salah catat tanpa jejak | Tinggi | Append-only, void bukan hapus, audit trail |
| Biaya dan keandalan WhatsApp gateway | Sedang | Antrean dengan retry, fallback email, fitur sesuai paket |
| Data pribadi (NIK, alamat) bocor | Tinggi | Enkripsi, masking, akses terbatas, kepatuhan UU PDP |
| Skala job penagihan | Sedang | Job per tenant, batching, indeks tepat |
| ISP kesulitan setup awal | Sedang | Panduan setup bertahap, impor data, template bawaan |
| Pembayaran manual lambat diverifikasi | Sedang | Notifikasi ke kasir, dashboard antrean verifikasi |
| Perubahan konfigurasi memengaruhi data lama | Sedang | Snapshot di invoice, perubahan berlaku ke depan |

## 14. Pertanyaan Terbuka

1. Apakah NIK wajib untuk semua ISP, atau opsional sesuai kebijakan masing-masing?
2. Apakah pelanggan terisolir tetap ditagih bulan berjalan, dan apa kebijakan standar yang disediakan?
3. Apakah denda keterlambatan dan PPN perlu tersedia sejak Fase 1?
4. Penyedia WhatsApp gateway apa yang akan dipakai, dan siapa yang menanggung biayanya (platform atau ISP)?
5. Apakah harga paket SaaS memakai batas pelanggan tetap, atau harga per pelanggan aktif?
6. Apakah satu ISP boleh memiliki lebih dari satu Owner, dan apakah perlu kepemilikan cabang?
7. Apakah subdomain per ISP dipakai sejak awal, atau cukup kode ISP pada form login?
8. Apakah diperlukan masa retensi data tertentu untuk pelanggan berhenti?

## 15. Kriteria Penerimaan MVP

- ISP baru dapat mendaftar, memverifikasi email, dan menyelesaikan setup awal tanpa bantuan pengembang.
- Staf dapat mendaftarkan pelanggan lewat formulir, dan pelanggan baru tidak dapat mendaftar sendiri.
- Invoice terbit otomatis sesuai siklus, tanpa duplikasi saat job dijalankan ulang.
- Kasir dapat mencatat pembayaran, memvoid dengan alasan, dan seluruh aksi tercatat di audit trail.
- Log pembayaran dapat difilter dan diekspor.
- Uji otomatis membuktikan tidak ada akses lintas tenant pada seluruh endpoint.
- Laporan pendapatan dan tunggakan sesuai dengan data invoice dan pembayaran.
