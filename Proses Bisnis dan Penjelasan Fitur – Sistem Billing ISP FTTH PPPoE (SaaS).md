# Proses Bisnis dan Penjelasan Fitur

**Sistem Billing Pelanggan ISP FTTH PPPoE Rumahan (SaaS Multi-Tenant)**

Versi 1.0 · 30 Oktober 2026 · Status: Draf untuk ditinjau

## 1. Ringkasan

Dokumen ini menjelaskan bagaimana sistem billing bekerja dari sisi bisnis: siapa saja pelakunya, proses apa yang terjadi dari ISP mendaftar sampai pelanggan membayar tagihan, dan apa fungsi setiap fitur. Dokumen ini ditujukan untuk pemilik produk, calon ISP pengguna, tim pengembang, dan penguji. Kebutuhan teknis terperinci ada di dokumen PRD terpisah.

Sistem ini adalah aplikasi web **SaaS multi-tenant**. Satu aplikasi dipakai banyak ISP (disebut *tenant*). Setiap ISP mengelola pelanggan, paket layanan, wilayah, siklus tagihan, dan metode pembayarannya sendiri. Data antar-ISP **terisolasi ketat**: pelanggan atau staf satu ISP tidak pernah dapat melihat atau memengaruhi data ISP lain.

### 1.1 Prinsip utama

- **Registrasi publik hanya untuk ISP.** Pelanggan tidak bisa mendaftar sendiri. Akun pelanggan selalu dibuat oleh ISP.
- **Satu aplikasi, banyak bisnis terpisah.** Layanan, billing, dan pembayaran sepenuhnya milik masing-masing ISP.
- **Siklus tagihan fleksibel.** ISP memilih siklus yang sama untuk semua wilayah atau berbeda per wilayah.
- **Pembayaran manual terverifikasi.** Pada tahap awal belum ada payment gateway. ISP mendaftarkan metode pembayarannya sendiri, dan setiap pembayaran dicatat serta diverifikasi.
- **Transparansi riwayat.** Pelanggan dapat melihat riwayat pembayarannya, dan ISP dapat melihat seluruh log pembayaran.

## 2. Aktor dan Peran

| Aktor | Deskripsi | Tanggung jawab utama |
| --- | --- | --- |
| **Super Admin** | Pengelola platform SaaS | Mengelola paket SaaS, menyetujui dan memantau ISP, menagih langganan ISP, mengelola konfigurasi global, dukungan teknis tingkat platform |
| **ISP / Owner** | Pemilik bisnis penyedia internet (tenant) | Mengatur wilayah, ODC/ODP, paket layanan, siklus tagihan, metode pembayaran, staf, pelanggan, dan memantau laporan |
| **Staf ISP** | Pegawai milik ISP, dengan sub-peran | Kasir/Admin Billing (mencatat dan memverifikasi pembayaran), Teknisi (survei, instalasi, perangkat), CS (data pelanggan dan keluhan). Hak akses diatur Owner |
| **Pelanggan** | Pengguna layanan internet milik satu ISP | Melihat tagihan, riwayat pembayaran, melaporkan pembayaran, memperbarui kontak tertentu |

**Catatan penting:** pelanggan terikat pada satu ISP. Orang yang sama yang menjadi pelanggan di dua ISP berbeda akan memiliki dua akun yang terpisah sepenuhnya.

## 3. Model Bisnis SaaS

### 3.1 Paket langganan SaaS (usulan)

Batas utama paket adalah **jumlah pelanggan aktif**. Angka di bawah adalah usulan awal dan dapat diubah Super Admin tanpa perubahan kode, karena disimpan sebagai konfigurasi.

| Paket | Target | Batas pelanggan aktif | Fitur utama |
| --- | --- | --- | --- |
| **Starter** | RT/RW Net kecil | ±100 | Invoice, notifikasi email, laporan dasar, 1 admin |
| **Business** | ISP menengah | ±500 | Notifikasi WhatsApp, peta ODC/ODP, multi-staf, siklus tagihan per wilayah, laporan lanjutan |
| **Pro** | ISP besar | ±2000 | Integrasi MikroTik (isolir otomatis), payment gateway (tahap lanjut), akses API, branding kustom |

### 3.2 Siklus hidup langganan ISP

1. ISP memilih paket dan membayar.
2. **Aktif** selama masa langganan.
3. Mendekati habis: pengingat dikirim ke Owner.
4. Lewat jatuh tempo: **masa tenggang** (grace period), semua fitur masih berjalan.
5. Setelah masa tenggang: mode **read-only**. Data tetap aman dan dapat dilihat, tetapi tidak dapat membuat invoice baru atau menambah pelanggan.
6. Setelah periode panjang tanpa pembayaran: akun ditangguhkan. Data tidak dihapus tergesa-gesa dan dapat dipulihkan saat ISP kembali membayar.

Jika jumlah pelanggan aktif mencapai batas paket, sistem menolak penambahan pelanggan baru dan menawarkan upgrade paket. Pelanggan yang sudah ada tidak terganggu.

## 4. Isolasi Data Antar-ISP

Isolasi data adalah syarat bisnis utama. Dari sisi bisnis, aturannya sebagai berikut.

- Setiap data bisnis (pelanggan, paket, invoice, pembayaran, wilayah, ODC/ODP, metode pembayaran) selalu dimiliki tepat satu ISP.
- Staf dan Owner hanya melihat data ISP-nya sendiri.
- Pelanggan hanya melihat data miliknya sendiri di ISP-nya.
- Nomor pelanggan, nomor invoice, dan nomor kuitansi bersifat unik **di dalam** satu ISP. ISP berbeda boleh memiliki nomor yang sama.
- Email atau nomor telepon yang sama boleh terdaftar di ISP berbeda sebagai akun yang terpisah.
- Saat login, pelanggan wajib membawa konteks ISP, melalui subdomain khusus (contoh namaisp.domain.com) atau kolom kode ISP.
- Super Admin dapat masuk sebagai ISP (*impersonate*) hanya untuk dukungan teknis. Setiap sesi dicatat di audit log.

## 5. Proses Bisnis End-to-End

### 5.1 Onboarding ISP

1. Calon ISP membuka halaman pendaftaran dan mengisi data bisnis: nama ISP, nama pemilik, email, nomor WhatsApp, kata sandi, alamat usaha.
2. Sistem mengirim verifikasi email.
3. Setelah terverifikasi, tenant dibuat dengan paket **Trial**. Jika Super Admin mengaktifkan persetujuan manual, tenant menunggu persetujuan terlebih dahulu.
4. Owner diarahkan ke **panduan setup awal** (lihat 5.2).

**Aturan:** satu email hanya boleh mendaftarkan satu tenant sebagai Owner. Subdomain/kode ISP harus unik di seluruh platform.

### 5.2 Setup Awal ISP

Urutan yang disarankan, dengan indikator kemajuan di dashboard:

1. **Profil dan branding:** nama, logo, kontak, alamat, informasi pada invoice.
2. **Wilayah layanan:** membuat daftar wilayah (contoh: Kecamatan A, Perumahan B).
3. **ODC dan ODP:** mendaftarkan titik ODC, ODP di bawahnya, jumlah port, dan koordinat lokasi.
4. **Paket layanan:** nama paket, kecepatan, harga bulanan, biaya instalasi default.
5. **Siklus tagihan:** menentukan siklus default dan, jika perlu, siklus khusus per wilayah.
6. **Metode pembayaran:** menambahkan rekening bank, e-wallet, QRIS statis, atau tunai beserta petunjuk pembayaran.
7. **Staf:** mengundang staf dan memberi peran.
8. **Template notifikasi:** menyesuaikan teks pengingat dan konfirmasi.

### 5.3 Pendaftaran Pelanggan oleh ISP

Pelanggan tidak mendaftar sendiri. Petugas ISP mengisi formulir pendaftaran digital yang mengikuti formulir kertas pemasangan WiFi. Detail atribut ada pada bagian 7.

**Alur:**

1. Petugas membuat **calon pelanggan** dengan mengisi data diri, alamat pemasangan, pilihan paket, jenis layanan, dan tanggal pemasangan yang diinginkan.
2. Sistem memeriksa duplikasi (nomor telepon, NIK, email, alamat) di dalam ISP yang sama dan memperingatkan petugas.
3. Sistem mencocokkan alamat atau koordinat dengan wilayah dan menyarankan ODP terdekat yang masih memiliki port kosong. Jika semua ODP penuh, sistem memperingatkan bahwa jaringan belum tersedia.
4. Pernyataan persetujuan dan tanda tangan dikumpulkan (tanda tangan digital atau unggah formulir yang sudah ditandatangani).
5. Status calon pelanggan menjadi **Menunggu Survei**.

### 5.4 Survei, Instalasi, dan Aktivasi

1. **Survei/verifikasi jaringan:** teknisi memastikan titik lokasi terjangkau ODP dan port tersedia. Hasilnya dicatat: layak atau tidak layak (disertai alasan).
2. **Penjadwalan pemasangan:** tanggal dan teknisi ditetapkan.
3. **Instalasi:** teknisi memasang kabel dan perangkat, lalu mencatat data perangkat: tipe dan nomor seri ONT/modem, status kepemilikan (milik ISP atau pelanggan), SSID, port ODP yang dipakai, dan kredensial PPPoE.
4. **Biaya instalasi:** invoice instalasi dibuat jika ada. ISP dapat mengatur apakah aktivasi menunggu pembayaran instalasi.
5. **Aktivasi:** status menjadi **Aktif**. Tanggal aktivasi tersimpan dan menjadi dasar perhitungan prorata serta siklus *anniversary*.
6. **Akun portal pelanggan dibuat:** sistem membuat ID pelanggan dan mengirim tautan aktivasi atau kata sandi sementara melalui WhatsApp/email. Pelanggan wajib mengganti kata sandi pada login pertama.
7. Pelanggan menerima pesan selamat datang yang berisi ID pelanggan dan cara masuk ke portal.

Jika survei menyatakan tidak layak, status menjadi **Ditolak/Batal** beserta alasan, dan pelanggan diberi tahu.

### 5.5 Penagihan Berkala (Generate Invoice)

ISP memilih salah satu dari dua mode siklus:

- **Tanggal tetap:** semua pelanggan ditagih pada tanggal yang sama (contoh invoice terbit tanggal 1, jatuh tempo tanggal 10).
- **Mengikuti tanggal aktivasi (anniversary):** pelanggan yang aktif tanggal 17 ditagih tiap tanggal 17.

ISP menentukan apakah semua wilayah memakai siklus yang sama (default), atau wilayah tertentu memakai siklus berbeda. Aturan pemilihan: jika wilayah pelanggan punya siklus khusus, itu yang dipakai. Jika tidak, dipakai siklus default ISP.

Parameter siklus yang dapat diatur:

| Parameter | Penjelasan |
| --- | --- |
| Mode | Tanggal tetap atau anniversary |
| Tanggal terbit | Tanggal invoice dibuat (mode tanggal tetap) |
| Jatuh tempo | Selisih hari dari terbit, atau tanggal tertentu |
| Masa tenggang | Hari setelah jatuh tempo sebelum isolir |
| Prorata | Aktif/nonaktif untuk bulan pertama |
| Denda keterlambatan | Nominal atau persentase, jika dipakai |
| PPN | Opsional |

**Proses harian otomatis:**

1. Setiap hari sistem memeriksa pelanggan aktif yang periode tagihannya jatuh pada hari itu, sesuai siklusnya.
2. Sistem membuat invoice berisi tarif paket, biaya tambahan, diskon, dan prorata bila relevan.
3. Invoice diberi nomor unik dalam ISP dan berstatus **Terbit**.
4. Notifikasi invoice dikirim ke pelanggan.

**Aturan penting:**

- Satu pelanggan hanya memiliki satu invoice per periode. Proses yang berjalan dua kali tidak menghasilkan invoice ganda.
- Invoice menyimpan salinan tarif, tanggal, dan nama paket saat diterbitkan. Perubahan harga atau siklus di kemudian hari **tidak mengubah invoice lama**.
- Perubahan siklus hanya berlaku mulai periode berikutnya.
- Pelanggan berstatus isolir tetap ditagih atau tidak, sesuai kebijakan ISP. Pelanggan berhenti tidak ditagih lagi.

### 5.6 Pembayaran

Karena belum ada payment gateway, pembayaran dicatat dan diverifikasi manual. Terdapat dua jalur.

**Jalur A: ISP mencatat langsung** (pembayaran tunai, atau transfer yang sudah dicek oleh kasir)

1. Kasir membuka invoice pelanggan, memilih Catat pembayaran.
2. Mengisi nominal, tanggal bayar, metode, dan catatan; bukti bisa dilampirkan.
3. Status pembayaran langsung **Terkonfirmasi**.
4. Sistem memperbarui status invoice dan menerbitkan kuitansi.

**Jalur B: Pelanggan melaporkan pembayaran**

1. Pelanggan membuka tagihan di portal, melihat daftar metode pembayaran milik ISP-nya beserta petunjuknya.
2. Pelanggan membayar di luar sistem (transfer atau QRIS), lalu mengunggah bukti, mengisi nominal dan tanggal bayar.
3. Status pembayaran menjadi **Menunggu Verifikasi**.
4. Kasir ISP memeriksa bukti dan mutasi rekening, lalu memilih **Konfirmasi** atau **Tolak** (alasan penolakan wajib diisi).
5. Jika dikonfirmasi: invoice menjadi **Lunas** (atau **Dibayar Sebagian**), kuitansi terbit, notifikasi dikirim, dan pelanggan yang terisolir diaktifkan kembali.
6. Jika ditolak: pelanggan diberi tahu alasannya dan dapat mengirim ulang bukti.

**Aturan pembayaran:**

- Invoice dan pembayaran dipisahkan. Satu invoice bisa menerima beberapa pembayaran (cicilan), dan satu pembayaran bisa dialokasikan ke beberapa invoice (bayar di muka beberapa bulan).
- Kelebihan bayar dicatat sebagai **saldo/kredit** pelanggan dan dipakai pada invoice berikutnya.
- Pembayaran yang sudah terkonfirmasi **tidak dihapus**. Koreksi dilakukan dengan **pembatalan (void)** yang disertai alasan, dan seluruh perubahan tercatat.
- Metode pembayaran yang pernah dipakai tidak dihapus, hanya dinonaktifkan. Data rekening dan nama metode disalin ke catatan pembayaran saat transaksi.
- Nomor kuitansi unik di dalam ISP.

### 5.7 Isolir dan Pengaktifan Kembali

1. Invoice jatuh tempo namun belum lunas: status **Jatuh Tempo**, pengingat dikirim.
2. Setelah masa tenggang terlewati, pelanggan masuk antrean **isolir**.
3. **Tahap awal:** sistem menandai pelanggan sebagai Terisolir dan memberi daftar tugas ke teknisi/admin untuk menonaktifkan PPPoE secara manual di perangkat jaringan.
4. **Tahap lanjut (paket Pro):** integrasi MikroTik menonaktifkan *PPPoE secret* secara otomatis.
5. Pelanggan menerima pemberitahuan isolir beserta cara membayar.
6. Setelah pembayaran terkonfirmasi dan tunggakan dilunasi sesuai kebijakan, status kembali **Aktif**, dan layanan diaktifkan kembali (manual atau otomatis).

ISP dapat mengecualikan pelanggan tertentu dari isolir otomatis (misalnya pelanggan dengan janji bayar) dan mencatat alasannya.

### 5.8 Notifikasi

| Peristiwa | Penerima | Kanal |
| --- | --- | --- |
| Akun pelanggan dibuat | Pelanggan | WhatsApp/email |
| Invoice terbit | Pelanggan | WhatsApp/email |
| Pengingat jatuh tempo (H-3, H-0) | Pelanggan | WhatsApp/email |
| Keterlambatan (H+1 dan seterusnya) | Pelanggan | WhatsApp/email |
| Pembayaran dilaporkan | Kasir ISP | Dalam aplikasi |
| Pembayaran dikonfirmasi/ditolak | Pelanggan | WhatsApp/email |
| Isolir dan pengaktifan kembali | Pelanggan | WhatsApp/email |
| Langganan SaaS hampir habis | Owner ISP | Email, dalam aplikasi |

Pengiriman berjalan di latar belakang melalui antrean, dengan percobaan ulang bila gagal dan log status kirim. Isi pesan memakai template yang dapat disesuaikan ISP.

### 5.9 Perubahan Layanan

- **Upgrade/downgrade paket:** dicatat dengan tanggal efektif. Perubahan biasanya berlaku mulai periode berikutnya, atau di tengah periode dengan prorata sesuai kebijakan ISP.
- **Pindah alamat:** dicatat sebagai perubahan ODP/port dan wilayah, dengan kemungkinan biaya pemindahan.
- **Berhenti berlangganan:** status menjadi **Berhenti**. Tunggakan tetap tercatat, perangkat milik ISP ditarik dan dicatat, penagihan dihentikan. Data pelanggan dipertahankan sesuai kebijakan retensi.

### 5.10 Penagihan SaaS oleh Super Admin ke ISP

Super Admin menagih ISP sebagai lapisan billing kedua, terpisah dari billing pelanggan.

1. Super Admin menerbitkan invoice langganan ISP sesuai paket dan periode (bulanan atau tahunan).
2. ISP melakukan pembayaran dan mengunggah bukti (tahap awal manual).
3. Super Admin memverifikasi, dan langganan diperpanjang.
4. Jika tidak dibayar, berlaku siklus: masa tenggang, read-only, ditangguhkan (lihat bagian 3.2).

## 6. Penjelasan Fitur per Modul

### 6.1 Manajemen Tenant dan Langganan (Super Admin)

- Daftar ISP beserta status, paket, dan jumlah pelanggan aktif.
- Persetujuan, penangguhan, dan pengaktifan kembali ISP.
- Pengelolaan paket SaaS dan batasnya (jumlah pelanggan, staf, fitur) melalui konfigurasi.
- Invoice dan pembayaran langganan ISP.
- Impersonate ISP untuk dukungan, dengan audit log.
- Pengumuman platform ke seluruh ISP.

### 6.2 Autentikasi dan Hak Akses

- Login terpisah untuk staf (email dan kata sandi) dan pelanggan (ID pelanggan, email, atau nomor telepon, disertai konteks ISP).
- Hak akses berbasis permission, sehingga Owner mengatur sendiri apa yang boleh dilakukan setiap staf.
- Kebijakan kata sandi, reset kata sandi, dan penguncian sementara setelah percobaan gagal berulang.
- Sesi aman dengan token berumur pendek dan refresh token.

### 6.3 Wilayah, ODC, dan ODP

- Hierarki: **Wilayah → ODC → ODP → Port → Pelanggan**.
- Setiap ODC/ODP memiliki nama/kode, koordinat, kapasitas port, dan keterangan.
- Sisa port dihitung otomatis. ODP penuh ditandai dan tidak ditawarkan untuk pelanggan baru.
- Peta interaktif menampilkan titik ODC/ODP dan pelanggan, dengan pemilihan koordinat lewat peta.
- Wilayah menjadi dasar pengelompokan laporan dan pengaturan siklus tagihan.

### 6.4 Paket Layanan

- ISP menentukan nama paket, kecepatan (Mbps), harga bulanan, biaya instalasi, dan jenis layanan yang cocok (rumah, usaha, kantor).
- Paket dapat dinonaktifkan tanpa memengaruhi pelanggan yang sudah memakainya.
- Perubahan harga paket berlaku untuk invoice berikutnya, dan harga khusus per pelanggan dimungkinkan.

### 6.5 Manajemen Pelanggan

- Pendaftaran lewat formulir digital (bagian 7), pencarian dan filter (nama, ID, telepon, wilayah, ODP, status, paket).
- Status pelanggan: **Calon, Menunggu Survei, Terjadwal, Aktif, Terisolir, Berhenti, Ditolak/Batal**.
- Riwayat perubahan paket, status, perangkat, dan lokasi.
- Impor pelanggan massal dari Excel/CSV untuk ISP yang bermigrasi dari sistem lama.
- Catatan internal dan lampiran dokumen (formulir bertanda tangan, foto instalasi).

### 6.6 Perangkat dan Inventaris

- Pencatatan perangkat per pelanggan: ONT/modem, kabel, perangkat tambahan, merek/tipe, nomor seri, status kepemilikan.
- Nomor seri unik di dalam ISP untuk mencegah perangkat yang sama tercatat di dua pelanggan.
- Pada tahap lanjut: stok perangkat gudang, pemakaian, dan penarikan saat berhenti.

### 6.7 Billing dan Invoice

- Pembuatan invoice otomatis harian sesuai siklus, dan pembuatan manual untuk tagihan khusus (instalasi, denda, penyesuaian).
- Komponen invoice: tarif paket, biaya tambahan, diskon, denda, PPN, prorata.
- Status invoice: **Draft, Terbit, Dibayar Sebagian, Lunas, Jatuh Tempo, Void**.
- Tampilan dan unduhan invoice berformat PDF dengan identitas ISP, serta berbagi lewat tautan atau WhatsApp.
- Penomoran invoice dengan format yang dapat diatur ISP, unik per ISP.

### 6.8 Metode dan Pencatatan Pembayaran

- ISP mendaftarkan metode pembayaran: transfer bank, e-wallet, QRIS statis, tunai, dan lainnya, lengkap dengan nama pemilik, nomor, gambar QR, dan petunjuk.
- Urutan tampil dan status aktif dapat diatur.
- Pencatatan pembayaran oleh kasir, pelaporan oleh pelanggan, verifikasi, penolakan, dan pembatalan.
- Kuitansi PDF dengan nomor unik.
- Struktur dirancang agar payment gateway dapat ditambahkan pada tahap berikutnya tanpa perubahan besar.

### 6.9 Riwayat dan Log Pembayaran

**Untuk pelanggan:**

- Daftar invoice dan pembayaran milik sendiri dengan tanggal, nominal, metode, status, dan alasan penolakan jika ada.
- Unduh kuitansi dan invoice.
- Pelanggan hanya dapat melihat data miliknya sendiri.

**Untuk ISP:**

- Log seluruh pembayaran dengan filter periode, pelanggan, wilayah, metode, status, dan petugas yang memverifikasi.
- Ekspor ke Excel/PDF.
- **Audit trail** yang tidak dapat diubah: siapa membuat, mengonfirmasi, menolak, atau membatalkan pembayaran, kapan, dan perubahan apa yang terjadi.

### 6.10 Portal Pelanggan

- Dashboard: status layanan, paket aktif, tagihan berjalan, tanggal jatuh tempo.
- Daftar tagihan dan riwayat pembayaran.
- Laporkan pembayaran dengan unggah bukti.
- Profil: pelanggan dapat mengubah kata sandi dan beberapa data kontak. Perubahan data sensitif (misalnya alamat pemasangan atau NIK) melalui ISP.
- Antarmuka ramah ponsel, karena sebagian besar pelanggan mengakses lewat ponsel.

### 6.11 Notifikasi

- Kanal: WhatsApp (paket Business ke atas), email, dan notifikasi dalam aplikasi.
- Template pesan dengan variabel (nama, nominal, jatuh tempo, tautan).
- Penjadwalan pengingat berdasarkan jatuh tempo.
- Log pengiriman dan status gagal kirim.

### 6.12 Laporan

| Laporan | Isi |
| --- | --- |
| Pendapatan | Per periode, per paket, per wilayah, per metode pembayaran |
| Tunggakan | Daftar dan umur piutang (aging: 1–30, 31–60, lebih dari 60 hari) |
| Pelanggan | Pertumbuhan, pelanggan baru, berhenti (churn), jumlah per status |
| Penagihan | Jumlah invoice terbit, lunas, dan persentase pembayaran tepat waktu |
| Kas | Rekap pembayaran per kasir dan per hari |
| Jaringan | Pemakaian port per ODP, ODP hampir penuh |

Semua laporan dapat diekspor ke Excel dan PDF.

### 6.13 Audit Log dan Keamanan

- Pencatatan aksi sensitif: perubahan tarif, penghapusan atau perubahan data pelanggan, isolir manual, void pembayaran, dan impersonate.
- Data pribadi sensitif (NIK, kredensial PPPoE) disimpan terenkripsi dan ditampilkan sebagian (*masking*) kecuali pengguna berhak.
- Pencadangan database terjadwal.

### 6.14 Tiket Gangguan (Tahap Lanjut)

- Pelanggan atau CS membuat tiket gangguan, dan teknisi menanganinya dengan status dan riwayat.
- Membedakan produk dari kompetitor dan memperkuat peran teknisi.

## 7. Atribut Formulir Pendaftaran Pelanggan

Atribut berikut disusun dari formulir pemasangan WiFi yang dijadikan acuan, dengan beberapa tambahan usulan. Kolom **Wajib** menunjukkan usulan awal. ISP dapat menyesuaikan sebagian kolom opsional sesuai kebutuhannya.

### 7.1 A. Data Diri Pendaftar

| Atribut | Wajib | Catatan |
| --- | --- | --- |
| Nama lengkap | Ya |  |
| NIK | Konfigurasi ISP | Data pribadi sensitif: disimpan terenkripsi, ditampilkan sebagian, 16 digit divalidasi |
| Email | Tidak | Salah satu dari email atau telepon dipakai untuk login. Unik di dalam ISP |
| Nomor WhatsApp aktif | Ya | Dipakai untuk notifikasi. Unik di dalam ISP, format dinormalisasi (62...) |
| Nomor telepon alternatif | Tidak |  |
| Alamat sesuai KTP | Konfigurasi ISP |  |
| *Usulan:* tanggal lahir, foto KTP, foto selfie dengan KTP | Tidak | Hanya jika ISP membutuhkan verifikasi identitas. Perlakukan sebagai data sensitif |
| *Usulan:* kontak darurat | Tidak |  |

### 7.2 B. Data Alamat Pemasangan

| Atribut | Wajib | Catatan |
| --- | --- | --- |
| Alamat lengkap pemasangan | Ya | Opsi sama dengan alamat KTP |
| RT / RW | Tidak |  |
| Desa / kelurahan | Ya |  |
| Kecamatan | Ya | Membantu penentuan wilayah |
| Kabupaten / kota | Ya |  |
| Provinsi | Ya |  |
| Patokan lokasi | Tidak | Berguna untuk teknisi |
| Koordinat lokasi | Opsional | Dipilih lewat peta atau titik GPS ponsel teknisi, menjadi dasar saran ODP terdekat |
| *Usulan:* wilayah layanan | Ya | Dipilih dari wilayah yang dibuat ISP, bisa diusulkan otomatis |
| *Usulan:* foto lokasi/rumah | Tidak |  |

### 7.3 C. Data Layanan Internet

| Atribut | Wajib | Catatan |
| --- | --- | --- |
| Paket internet | Ya | Dipilih dari paket ISP |
| Kecepatan (Mbps) | Otomatis | Mengikuti paket |
| Jenis layanan | Ya | WiFi Rumah, WiFi Usaha, Internet Kantor, Lainnya (dengan keterangan) |
| Tanggal pemasangan yang diinginkan | Tidak |  |
| Biaya bulanan | Otomatis | Terisi dari paket. Dapat diubah dengan izin, untuk harga khusus |
| Catatan tambahan | Tidak |  |
| *Usulan:* biaya instalasi dan diskon | Tidak | Dasar invoice instalasi |
| *Usulan:* tanggal aktivasi | Otomatis | Diisi saat aktivasi, dasar prorata dan anniversary |
| *Usulan:* kontrak minimum | Tidak | Jika ISP menerapkan masa kontrak |
| *Usulan:* sumber pendaftaran/referral | Tidak | Berguna untuk analisis pemasaran |

### 7.4 D. Data Perangkat dan Jaringan

| Atribut | Wajib | Catatan |
| --- | --- | --- |
| Modem / ONT: merek/tipe, status kepemilikan | Saat instalasi | Milik ISP atau milik pelanggan |
| Kabel fiber optik/LAN: status kepemilikan | Tidak |  |
| Perangkat tambahan: merek/tipe, kepemilikan | Tidak | Dapat lebih dari satu |
| SSID / nama WiFi | Tidak |  |
| Nomor pelanggan / ID pelanggan | Otomatis | Dibuat sistem dengan format yang dapat diatur ISP |
| Nomor seri perangkat | Saat instalasi | Unik di dalam ISP |
| Nomor ODC | Saat instalasi | Dipilih dari data ODC |
| Nomor ODP | Saat instalasi | Dipilih dari data ODP dengan port tersedia |
| *Usulan:* nomor port ODP | Saat instalasi | Mencegah satu port dipakai ganda |
| *Usulan:* username dan password PPPoE | Saat instalasi | Password disimpan terenkripsi. Bisa dibuat otomatis |
| *Usulan:* IP statis, hasil ukur sinyal | Tidak | Berguna bagi teknisi |

### 7.5 E. Pernyataan dan Tanda Tangan

| Atribut | Catatan |
| --- | --- |
| Persetujuan syarat layanan, pembayaran, dan pemasangan | Kotak persetujuan, tersimpan dengan waktu dan versi teks persetujuan |
| Persetujuan pemrosesan data pribadi | Dasar kepatuhan UU Pelindungan Data Pribadi |
| Tempat dan tanggal pembuatan | Otomatis |
| Tanda tangan pendaftar | Tanda tangan digital di layar atau unggah formulir bertanda tangan |
| Petugas pendaftaran | Otomatis dari akun staf yang membuat data |
| Cetak formulir | Sistem dapat menghasilkan PDF formulir terisi dengan logo ISP untuk ditandatangani |

## 8. Aturan Bisnis Ringkas

| Kode | Aturan |
| --- | --- |
| BR-01 | Hanya ISP yang dapat mendaftar secara publik. Pelanggan hanya dibuat oleh ISP. |
| BR-02 | Semua data bisnis dimiliki tepat satu ISP dan tidak dapat diakses ISP lain. |
| BR-03 | Email, telepon, ID pelanggan, nomor invoice, dan nomor kuitansi unik di dalam satu ISP. |
| BR-04 | Satu pelanggan hanya memiliki satu invoice per periode tagihan. |
| BR-05 | Invoice menyimpan salinan tarif dan tanggal saat terbit, perubahan berikutnya tidak memengaruhinya. |
| BR-06 | Siklus tagihan wilayah mengalahkan siklus default ISP. |
| BR-07 | Pembayaran terkonfirmasi tidak dihapus, hanya dibatalkan dengan alasan dan tercatat. |
| BR-08 | Satu port ODP hanya dipakai satu pelanggan aktif. ODP penuh tidak ditawarkan. |
| BR-09 | Metode pembayaran yang pernah dipakai hanya dapat dinonaktifkan, tidak dihapus. |
| BR-10 | Pelanggan hanya melihat data miliknya, dan metode pembayaran milik ISP-nya. |
| BR-11 | Saat jumlah pelanggan aktif mencapai batas paket SaaS, penambahan pelanggan baru ditolak. |
| BR-12 | Langganan SaaS kedaluwarsa menyebabkan mode read-only, bukan penghapusan data. |

## 9. Privasi dan Kepatuhan

- Data pelanggan (nama, alamat, telepon, NIK) adalah data pribadi. Sistem hanya mengumpulkan data yang diperlukan dan ISP menjadi pihak yang bertanggung jawab atas pengumpulannya.
- Persetujuan pemrosesan data dicatat. Platform menyediakan kebijakan privasi dan syarat layanan.
- Akses terhadap data sensitif dibatasi hak akses dan dicatat.
- Pelanggan berhenti dapat meminta penghapusan atau anonimisasi data sesuai kebijakan retensi, dengan tetap mempertahankan catatan keuangan yang wajib disimpan.

## 10. Glosarium

| Istilah | Arti |
| --- | --- |
| FTTH | Fiber To The Home, serat optik sampai rumah |
| PPPoE | Protokol autentikasi sambungan pelanggan ke jaringan ISP |
| ODC | Optical Distribution Cabinet, kabinet distribusi serat optik |
| ODP | Optical Distribution Point, titik distribusi ke pelanggan |
| ONT | Perangkat terminal optik di rumah pelanggan |
| Tenant | Satu ISP sebagai pengguna SaaS |
| Isolir | Penonaktifan sementara layanan pelanggan karena tunggakan |
| Prorata | Perhitungan tagihan proporsional untuk periode tidak penuh |
| Anniversary | Siklus tagihan mengikuti tanggal aktivasi pelanggan |
| Void | Pembatalan catatan keuangan disertai alasan |
| RBAC | Pengaturan hak akses berbasis peran/permission |
