# Product Requirements Document (PRD)
## Aplikasi Pengelolaan Nilai dengan Perhitungan Nilai Otomatis sebagai Pendukung e-Rapor

**Instansi Target:** SMK Negeri 2 Kasongan  
**Platform:** Progressive Web App (PWA) — Web (Desktop & Mobile)  
**Arsitektur Penyimpanan:** Client-Side Local Storage (*IndexedDB*)  
**Status Dokumen:** Final (Siap Implementasi)

---

## 1. Ikhtisar Produk (Product Overview)

### 1.1 Latar Belakang
Dalam proses pengolahan hasil belajar siswa di SMK Negeri 2 Kasongan, guru menggunakan aplikasi **e-Rapor SMK** yang terintegrasi dengan Dapodik. Namun, e-Rapor tidak menyediakan fitur perhitungan nilai akhir otomatis dari rincian komponen penilaian (Tugas Harian, PTS, dan PAS). Selama ini, guru menghitung nilai akhir secara terpisah menggunakan buku nilai manual atau berkas Excel pribadi sebelum memasukkannya ke dalam e-Rapor atau *template* Excel impor e-Rapor. Selain itu, terdapat variasi jumlah tugas dan kebijakan penggunaan komponen Penilaian Tengah Semester (PTS) antar mata pelajaran.

### 1.2 Tujuan Produk
Mengembangkan aplikasi berbasis *Progressive Web App* (PWA) yang ringan, dapat diakses secara *offline*, dan berjalan secara lokal di perangkat guru untuk:
1. Mengimpor data kelas, mata pelajaran, dan daftar siswa langsung dari *template* Excel e-Rapor.
2. Mengelola variasi komponen penilaian (menambah/menghapus tugas harian dan mengaktifkan/menonaktifkan PTS).
3. Menghitung nilai akhir rapor secara otomatis dan akurat sesuai aturan rata-rata tertimbang (*weighted average*) sekolah.
4. Menyediakan fitur penyalinan nilai akhir (*copy to clipboard*) agar mudah ditempelkan (*paste*) ke *template* impor Excel e-Rapor.
5. Menjamin keamanan data lokal melalui fitur pencadangan (*backup*) dan pemulihan (*restore*) berbasis berkas JSON.

---

## 2. Pengguna Target & Ruang Lingkup

### 2.1 Target Pengguna
* **Guru Mata Pelajaran (SMK Negeri 2 Kasongan):** Menggunakan aplikasi di perangkat pribadi (Laptop/PC Windows atau Smartphone Android melalui Google Chrome) tanpa perlu membuat akun atau melakukan *login*.

### 2.2 Ruang Lingkup Sistem (*In-Scope*)
* Impor data awal dari berkas *template* Excel e-Rapor.
* Penambahan keterangan semester secara manual saat konfirmasi impor.
* Pengaturan komponen penilaian dinamis per kelas dan mata pelajaran.
* Penginputan nilai siswa dan perhitungan nilai akhir otomatis secara *real-time*.
* Validasi kelengkapan nilai sebelum perhitungan dan penyalinan nilai.
* Penyalinan daftar nilai akhir ke papan klip (*clipboard*).
* Manajemen (lihat & hapus) data kelas dan mata pelajaran.
* Pencadangan (*export* JSON) dan pemulihan (*import* JSON) seluruh basis data lokal.
* Dukungan akses *offline* penuh setelah aset aplikasi di-*cache* oleh *Service Worker*.

### 2.3 Batasan Sistem (*Out-of-Scope*)
* Tidak terintegrasi secara langsung (API/Database) dengan sistem e-Rapor SMK maupun Dapodik.
* Tidak memiliki sistem autentikasi (*login*/register) maupun sinkronisasi *cloud* otomatis antarperangkat.
* Tidak mencakup pengisian ketercapaian Tujuan Pembelajaran (tanda `T` dan `R`) serta validasi bawaan *template* e-Rapor.
* Tidak mengelola nilai sikap/karakter, ekstrakurikuler, projek P5, kokurikuler, PKL, UKK, maupun nilai transkrip ijazah.

---

## 3. Arsitektur Teknis & Desain Basis Data

### 3.1 Teknologi (*Tech Stack*)
* **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+).
* **PWA Core:** `manifest.json` (instalasi aplikasi) dan `service-worker.js` (*caching* aset untuk mode *offline*).
* **Excel Parser:** Pustaka **SheetJS** (`xlsx`) untuk mengekstrak data dari *template* Excel e-Rapor di sisi klien.
* **Database Lokal:** **IndexedDB** pada *browser* pengguna.

### 3.2 Struktur Basis Data (*IndexedDB Object Stores*)
Berdasarkan rancangan *Entity-Relationship Diagram* (ERD), basis data lokal terdiri atas **7 *object store***:

| Nama Object Store | Primary Key (PK) | Atribut Lainnya | Relasi & Keterangan |
| :--- | :--- | :--- | :--- |
| `os_kelas` | `id_kelas` | `nama_kelas`, `semester` | Menyimpan data kelas beserta semester yang diinput manual saat impor. Berelasi $1:N$ dengan `os_siswa` dan `os_kelasMapel`. |
| `os_siswa` | `nisn` | `nama_siswa`, `id_kelas` (FK) | Menyimpan identitas siswa per kelas. Berelasi $1:N$ dengan `os_nilai`. |
| `os_mapel` | `id_mapel` | `nama_mapel` | Menyimpan daftar mata pelajaran. Berelasi $1:N$ dengan `os_kelasMapel`. |
| `os_kelasMapel` | `id_kelasMapel` | `id_kelas` (FK), `id_mapel` (FK) | Entitas asosiatif penghubung kelas dan mata pelajaran. Berelasi $1:N$ dengan `os_komponen`. |
| `os_komponen` | `id_komponen` | `nama_komponen`, `id_kelasMapel` (FK) | Menyimpan daftar komponen penilaian (Tugas Harian, PTS, PAS) untuk setiap pasangan kelas-mapel. Berelasi $1:N$ dengan `os_nilai`. |
| `os_nilai` | `id_nilai` | `nilai_angka`, `id_komponen` (FK), `nisn` (FK) | Menyimpan skor nilai masing-masing siswa untuk setiap komponen penilaian. |
| `os_cadanganTerakhir` | `id_cadangan` | `waktu_terakhir` | Entitas mandiri (tanpa relasi) untuk mencatat *timestamp* terakhir kali pengguna melakukan pencadangan atau pemulihan data. |

---

## 4. Aturan Bisnis & Logika Perhitungan Nilai

Sistem menerapkan metode **rata-rata tertimbang (*weighted average*)** di sisi klien (*client-side processing*) berdasarkan kesepakatan kurikulum sekolah.

### 4.1 Ketentuan Umum Perhitungan
1. **Jumlah Tugas Dinamis:** Guru dapat menambah, mengubah nama, atau menghapus komponen tugas harian ($m$ tugas) sesuai kebutuhan masing-masing mata pelajaran.
2. **Komponen PTS Opsional:** Guru dapat mencentang opsi **"Tanpa Komponen PTS"**. Jika dinonaktifkan, komponen PTS tidak wajib diisi dan bobotnya dianggap nol ($b_{PTS} = 0$).
3. **Ketetapan Bobot Baku:** Bobot antarkomponen bersifat tetap (tidak dapat diubah oleh guru), yakni:
   * Tahap Nilai Harian: Bobot Rata-rata Tugas ($b_T$) $= 1$, Bobot PTS ($b_{PTS}$) $= 3$.
   * Tahap Nilai Akhir: Bobot Nilai Harian ($b_{NH}$) $= 1$, Bobot PAS ($b_{PAS}$) $= 2$.
4. **Validasi Kelengkapan Nilai:** Nilai Akhir ($NA$) **tidak akan dihitung atau ditampilkan** apabila masih ada komponen wajib yang kosong pada baris siswa tersebut.
5. **Kebijakan Pembulatan:** Nilai pada tahap Rata-rata Tugas ($NT$) dan Nilai Harian ($NH$) dipertahankan dalam bentuk **angka desimal**. Pembulatan ke bilangan bulat terdekat hanya dilakukan **satu kali** pada tahap akhir ($NA$).

### 4.2 Persamaan Matematis Sistem

**Tahap 1: Menghitung Rata-rata Nilai Tugas ($NT$)**
$$NT = \frac{x_1 + x_2 + \dots + x_m}{m}$$
*Keterangan:*
* $NT$ = Rata-rata nilai tugas (desimal).
* $x_1, x_2, \dots, x_m$ = Nilai setiap tugas harian.
* $m$ = Jumlah komponen tugas yang aktif.

**Tahap 2: Menghitung Nilai Harian ($NH$)**
$$NH = \frac{b_T \times NT + b_{PTS} \times PTS}{b_T + b_{PTS}}$$
*Keterangan:*
* $NH$ = Nilai harian (desimal).
* $PTS$ = Nilai Penilaian Tengah Semester.
* $b_T = 1$ dan $b_{PTS} = 3$.
* *Catatan:* Jika mata pelajaran tidak menggunakan PTS ($b_{PTS} = 0$), maka $NH = NT$.

**Tahap 3: Menghitung Nilai Akhir Rapor ($NA$)**
$$NA = \text{ROUND}\left(\frac{b_{NH} \times NH + b_{PAS} \times PAS}{b_{NH} + b_{PAS}}\right)$$
*Keterangan:*
* $NA$ = Nilai akhir rapor (bilangan bulat).
* $PAS$ = Nilai Penilaian Akhir Semester.
* $b_{NH} = 1$ dan $b_{PAS} = 2$.
* $\text{ROUND}$ = Fungsi pembulatan standar ke bilangan bulat terdekat.

---

## 5. Spesifikasi Kebutuhan Fungsional & Antarmuka

### 5.1 Halaman Beranda (`index` / Dashboard)
* **Bilah Navigasi Atas:** Menampilkan judul aplikasi (*Kelola Nilai Rapor*), tautan menu (*Beranda*, *Impor*, *Kelas dan Mapel*, *Cadangan*), dan tombol **Pasang** (memicu *prompt* instalasi PWA jika belum terpasang).
* **Kartu Ringkasan Kelas & Mata Pelajaran:** Menampilkan daftar kartu kelas dan mata pelajaran yang tersimpan beserta informasi jumlah siswa dan waktu pembaruan terakhir.
* **Kartu Status Sistem:** Menampilkan indikator status ketersediaan penyimpanan lokal (*IndexedDB*) dan status koneksi perangkat (*Online* / *Offline*).

### 5.2 Halaman Impor Template Excel & Konfirmasi Hasil Impor
* **Unggah Berkas:** Menyediakan tombol **"Pilih Berkas Template"** (`.xlsx` / `.xls`) dan area informasi ketentuan format berkas yang didukung.
* **Ekstraksi & Pratinjau:** Setelah berkas dipilih, sistem membaca data menggunakan SheetJS dan langsung mengarahkan pengguna ke halaman **Konfirmasi Hasil Impor** yang menampilkan:
  * *Judul Terbaca* dari lembar kerja Excel.
  * Kolom input teks **Kelas (tambah keterangan semester)** yang otomatis terisi nama kelas dari Excel dan dapat diketikkan tambahan keterangan semester secara manual oleh guru.
  * Kolom **Mata Pelajaran** hasil ekstraksi.
  * Area **Pratinjau Data Siswa** (NISN dan Nama Siswa).
* **Penyimpanan:** Klik tombol **"Simpan"** akan menyimpan data ke `os_kelas`, `os_mapel`, `os_kelasMapel`, dan `os_siswa`, lalu mengarahkan guru secara otomatis ke halaman pemilihan kelas/pengaturan komponen.

### 5.3 Halaman Atur Komponen Penilaian
* **Kondisi Awal (Belum Ada Komponen):** Jika kelas dan mata pelajaran yang dipilih belum memiliki komponen nilai, sistem menampilkan pesan *"Belum Ada Komponen Nilai"* beserta tombol **"Atur Komponen Penilaian"**.
* **Formulir Pengaturan:**
  * Bagian **Harian**: Input nama komponen tugas dilengkapi tombol **"Tambah"** (menambah slot tugas baru) dan **"Hapus"** (menghapus slot tugas).
  * Bagian **PTS**: Input komponen PTS dilengkapi kotak centang (*checkbox*) **"Tanpa Komponen PTS"** untuk menonaktifkan komponen ini.
  * Bagian **PAS**: Input komponen PAS.
  * Tombol **"Simpan Komponen"**: Memperbarui struktur komponen di `os_komponen` dan mengarahkan kembali ke halaman penginputan nilai.

### 5.4 Halaman Input Nilai Rapor & Hitung Otomatis
* **Pemilih Konteks:** *Dropdown* untuk berpindah antar **Kelas** dan **Mata Pelajaran**, serta judul dinamis (*Input Nilai - Kelas Semester (Mata Pelajaran)*).
* **Bilah Aksi:** Tombol **"Atur Komponen Penilaian"**, **"Salin Nilai Rapor"**, dan **"Simpan Nilai"**.
* **Tabel Input Interaktif:**
  * Kolom: `No`, `NISN`, `Nama Siswa`, kolom dinamis komponen `Harian`, `PTS` (jika aktif), `PAS`, dan `Nilai Rapor` (*read-only*).
  * Setiap perubahan angka pada sel input langsung memicu validasi kelengkapan dan kalkulasi otomatis pada kolom `Nilai Rapor`.
  * Klik **"Simpan Nilai"** akan membersihkan entri nilai kosong dan menyimpan seluruh angka terbaru ke `os_nilai`.

### 5.5 Fitur Salin Nilai Rapor (*Copy to Clipboard*)
* Saat guru menekan tombol **"Salin Nilai Rapor"**, sistem memeriksa apakah seluruh siswa pada kelas dan mata pelajaran tersebut sudah memiliki `Nilai Rapor` yang lengkap.
* **Jika belum lengkap:** Proses dibatalkan dan sistem menampilkan pesan peringatan bahwa nilai belum bisa disalin.
* **Jika lengkap:** Sistem menyimpan kondisi nilai terbaru ke `os_nilai`, memformat daftar nilai akhir menjadi baris teks berurutan (sesuai urutan baris *template* Excel e-Rapor), menyalinnya ke papan klip sistem, dan menampilkan pesan konfirmasi berhasil.

### 5.6 Halaman Kelola Kelas dan Mata Pelajaran
* Menyajikan tabel rekapitulasi seluruh data yang telah diimpor dengan kolom: `No`, `Kelas`, `Mata Pelajaran`, `Siswa` (jumlah siswa), `Diperbarui` (waktu pembaruan terakhir), dan `Aksi`.
* **Tombol "Buka":** Membuka halaman Input Nilai Rapor untuk kelas dan mata pelajaran terkait.
* **Tombol "Hapus":** Memunculkan dialog konfirmasi (*OK / Batal*). Jika dikonfirmasi **OK**, sistem menghapus seluruh data terkait secara berantai (*cascade*) dari `os_nilai`, `os_komponen`, dan `os_kelasMapel`, lalu memperbarui tabel.

### 5.7 Halaman Cadangkan dan Pulihkan Data
* **Area Cadangkan Data:** Menampilkan informasi *"Waktu terakhir dicadangkan"* dan tombol **"Unduh Cadangan"**. Ketika diklik, sistem mengumpulkan seluruh data dari 6 *object store* (`os_kelas`, `os_mapel`, `os_kelasMapel`, `os_komponen`, `os_siswa`, `os_nilai`), mengemasnya ke dalam berkas `.json`, mengunduhnya ke perangkat, serta mencatat waktu pencadangan di `os_cadanganTerakhir`.
* **Area Pulihkan Data:** Menyediakan input pencarian berkas (`.json`) dan tombol **"Pulihkan Data"**. Sistem memvalidasi struktur JSON cadangan sebelum menimpa/memulihkan data ke seluruh *object store* dan memperbarui UI.

---

## 6. Kebutuhan Non-Fungsional

1. **Ketersediaan *Offline* (*Offline-First*):** Aplikasi harus tetap dapat dibuka dan seluruh fitur utamanya (input nilai, hitung otomatis, salin nilai, kelola data, backup/restore) berjalan normal tanpa koneksi internet setelah kunjungan pertama.
2. **Kinerja & Kecepatan:** Perhitungan nilai otomatis harus berlangsung instan (*real-time* $< 100\text{ ms}$) di sisi *browser* tanpa jeda *loading* jaringan.
3. **Kompatibilitas Perangkat:** Antarmuka responsif yang dapat digunakan dengan nyaman pada layar desktop/laptop (Windows) maupun perangkat seluler (Android) menggunakan peramban Google Chrome.
4. **Integritas Data Lokal:** Sistem wajib melakukan konfirmasi sebelum menghapus data kelas/mata pelajaran dan memvalidasi format berkas saat impor Excel maupun pemulihan cadangan JSON agar *IndexedDB* tidak rusak (*corrupt*).

---

## 7. Rencana Pengujian (*Black Box Testing*)

Aplikasi akan diuji menggunakan metode *Black Box Testing* yang mencakup skenario berikut:
* **Fungsionalitas PWA:** Instalasi aplikasi ke layar utama dan pengujian seluruh fitur dalam kondisi mode pesawat (*offline*).
* **Impor Excel:** Pengunggahan *template* valid, penambahan keterangan semester manual, dan penanganan berkas format tidak valid.
* **Pengaturan Komponen:** Penambahan/pengurangan jumlah tugas harian serta pengaktifan/penonaktifan kotak centang *Tanpa Komponen PTS*.
* **Akurasi Perhitungan & Validasi:** Pengujian rumus $NT$, $NH$, dan pembulatan $NA$ (baik dengan PTS maupun tanpa PTS), serta memastikan nilai tidak muncul jika ada sel wajib yang kosong.
* **Salin Nilai:** Pengujian tombol *Salin Nilai Rapor* saat data belum lengkap (gagal) dan saat data sudah lengkap (berhasil ditempel ke Excel).
* **Manajemen & Backup Data:** Pengujian penghapusan data kelas-mapel, unduh cadangan `.json`, dan pemulihan data dari berkas `.json`.