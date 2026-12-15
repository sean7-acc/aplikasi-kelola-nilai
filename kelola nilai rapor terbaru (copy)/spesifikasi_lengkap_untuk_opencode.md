# Spesifikasi UI/UX & Logika Aplikasi — Kelola Nilai Rapor (SMK Negeri 2 Kasongan)

Dokumen ini merangkum seluruh sistem desain, warna, tipografi, tata letak, komponen, alur layar, dan aturan perhitungan untuk diimplementasikan langsung di OpenCode.

---

## 1. Sistem Warna (Light Mode)

- **Latar Utama (`surface` / `background`)**: `#F4F7FB` (abu-abu kebiruan sangat terang)
- **Permukaan Kartu & Tabel (`surface-container-lowest`)**: `#FFFFFF` (putih bersih)
- **Permukaan Sekunder (`surface-container-low`)**: `#EDF2F8` (untuk kartu status, bilah aksi, dan kotak ketentuan)
- **Teks Utama (`on-surface`)**: `#161B22` | **Teks Sekunder (`on-surface-variant`)**: `#3E4A59`
- **Garis Tepi (`outline-variant`)**: `#C2CEDE`
- **Warna Primer (`primary`)**: `#0F4C81` (Biru Kobalt — header atas, tombol primer, fokus input) | **Teks di atas Primer**: `#FFFFFF`
- **Primer Hover / Gradien (`primary-container`)**: `#1B64A4`
- **Aksen Sekunder (`secondary-container`)**: `#DCEBFF` (biru muda pastel — tombol **Pasang**, tombol **Salin Nilai Rapor**, lencana jumlah siswa, header tabel, kotak pratinjau judul impor) | **Teks di atasnya**: `#0B2F52`
- **Status Sukses**: latar `#D3F2D8`, teks `#0B461B`, ikon `#146C2E`
- **Status Peringatan**: latar `#FFEDE3`, teks `#4E2600`, ikon `#8D4F15`
- **Status Hapus / Error**: latar `#FFDAD6`, teks `#93000A`, tombol hapus permanen `#BA1A1A` (teks `#FFFFFF`)

---

## 2. Tipografi & Bentuk

- **Judul Besar & Heading**: `Wix Madefor Display` (tebal 700; display 36px desktop / 26px mobile, headline-lg 28px, headline-md 22px)
- **Teks UI, Label & Tabel**: `Instrument Sans` (body 14px, title 16–18px semi-bold, label 12–14px semi-bold)
- **Angka NISN & Nilai**: `Source Code Pro` (14px medium, selalu gunakan `tabular-nums`)
- **Sudut Membulat (`border-radius`)**: Kartu utama `16px`, wadah tabel & panel `12px`, tombol & input `8px`, pil/lencana `9999px`

---

## 3. Kerangka Navigasi Bersama (Header)

Header menempel di bagian atas (`sticky top-0`, tinggi `64px`), latar `#0F4C81`, teks putih, dengan kontainer isi terpusat `max-w-6xl` (`1152px`, padding horizontal `24px`):
- **Kiri**: kotak putih kecil (`36x36px`, radius `8px`) berisi ikon `school` berwarna `#0F4C81` + teks **Kelola Nilai Rapor**.
- **Kanan**:
  - Menu horizontal (tersembunyi di mobile, pindah ke baris kedua di bawah header pada mobile): **Beranda**, **Impor**, **Kelas dan Mapel**, **Cadangan**. Item aktif berwarna putih dengan garis bawah putih `2px`; item tidak aktif berwarna `#DCEBFF` dan berubah putih saat hover.
  - Tombol pil **Pasang** (`rounded-full`, latar `#DCEBFF`, teks `#0B2F52`) di paling kanan.
- **Area Konten Utama**: `max-w-6xl`, terpusat, padding `32px 24px 96px`, jarak antar bagian vertikal `24px–32px`.
- **Baris Judul Halaman** (di semua halaman selain Beranda): judul halaman rata kiri (`28px` bold) sejajar horizontal dengan tombol **Kembali** rata kanan (putih, border `#C2CEDE`).

---

## 4. Detail Tata Letak & Fitur per Layar

### 1) Beranda
- **Hero Banner**: kotak penuh selebar kontainer, gradien mendatar `#0F4C81` ke `#1B64A4`, padding `32px–40px`, radius `16px`:
  - Subjudul (`#DCEBFF`): *Pendukung E-Rapor SMK Negeri 2 Kasongan*
  - Judul (`#FFFFFF`): *Pengelolaan Nilai Rapor*
  - Deskripsi (`#DCEBFF`, `max-w-prose`): *Hitung nilai harian, PTS, dan PAS secara otomatis dengan bobot kurikulum sekolah, lalu salin langsung ke template e-Rapor SMK.*
- **Kelas dan Mata Pelajaran**:
  - Baris header: judul di kiri, tautan **Buka Input Nilai** berwarna `#0F4C81` di kanan.
  - Grid 3 kolom sama lebar di desktop (1 kolom di mobile), gap `20px`: setiap kartu putih berisi **Nama Kelas - Mapel**, **Semester**, pil biru muda jumlah siswa (mis. *32 Siswa*), dan timestamp **Diperbarui ...**. Klik kartu langsung membuka Input Nilai untuk kelas tersebut.
- **Status**: judul di kiri, diikuti 2 kartu sejajar pada grid 3 kolom (`#EDF2F8`):
  - **Penyimpanan**: lencana hijau *IndexedDB Aktif* + *Lokal di perangkat*.
  - **Koneksi**: lencana hijau *Online* (atau kuning *Offline* jika offline) + *Siap mode offline (PWA)*.

### 2) Impor Template Excel E-Rapor
- **Area Unggah (Dropzone)**: kotak garis putus-putus `2px` (`#0F4C81` 40%), latar `#DCEBFF` 40%, padding `40px–56px`, seluruh isi rata tengah:
  - Ikon `upload_file` di dalam kotak putih.
  - Dua tombol berjajar tengah: tombol primer **Pilih Berkas Template** (`.xlsx`/`.xls`) dan tombol sekunder **Simulasi Contoh Template**.
  - Teks keterangan format di bawah tombol.
- **Yang dibaca aplikasi**: kartu `#EDF2F8` berjudul **Ketentuan-ketentuan** berisi 3 poin: deteksi judul lembar kerja untuk kelas & mapel, ekstraksi kolom NISN & Nama Siswa sesuai urutan baris, dan penambahan keterangan semester di jendela konfirmasi.

### 3) Konfirmasi Hasil Impor (Modal/Dialog)
- Dialog terpusat (`max-w-2xl`), header biru kobalt `#0F4C81` berjudul **Konfirmasi Hasil Impor** + tombol tutup (`close`) di kanan.
- **Isi** (1 kolom vertikal, gap `20px`):
  - Kotak **Judul Terbaca** (latar `#DCEBFF` 40%, font monospace).
  - Input teks **Kelas (tambah keterangan semester)**.
  - Input teks **Mata Pelajaran**.
  - **Pratinjau Data Siswa**: tabel berbingkai (`max-h-48 overflow-y-auto`) dengan header `#DCEBFF` 60% berisi kolom **NISN** dan **Nama Siswa**.
- **Footer**: tombol **Batal** dan tombol primer **Simpan** rata kanan. Menyimpan akan menambah kelas baru (dengan komponen masih kosong) dan mengarahkan ke Input Nilai.

### 4) Input Nilai — Belum Ada Komponen
- **Pemilih Konteks**: kartu putih 2 kolom sama lebar (`gap-6`) berisi dropdown **Kelas** (kiri) dan **Mata Pelajaran** (kanan).
- **Keadaan Kosong**: kartu putih terpusat (`padding 48px`) berisi ikon `tune` dalam lingkaran `#DCEBFF`, judul **Belum Ada Komponen Nilai**, teks instruksi, dan tombol primer **Atur Komponen Penilaian**.

### 5) Atur Komponen Penilaian
- Kartu formulir putih (`padding 24px–32px`), judul **Komponen Penilaian** di kiri dan pil konteks kelas-mapel di kanan.
- **Daftar Komponen Harian**: input teks bertumpuk vertikal (*Komponen Harian 1*, *2*, dst.). Di bawahnya rata kanan: tombol **Hapus** (hover merah lembut, minimal sisa 1) dan tombol **Tambah** (menambah baris baru).
- **Penilaian Tengah Semester**: grid 12 kolom — input label **PTS** menempati 9 kolom di kiri, checkbox **Tanpa Komponen PTS** menempati 3 kolom di kanan (jika dicentang, input PTS nonaktif).
- **Penilaian Akhir Semester**: input label **PAS** satu baris penuh.
- **Footer Form**: tombol primer **Simpan Komponen** rata kanan.

### 6) Input Nilai Rapor
- **Pemilih Konteks** (2 kolom dropdown) + subjudul aktif (mis. *Input Nilai - XI TKJ 1 Semester Ganjil (Matematika)*).
- **Bilah Aksi** (`#EDF2F8`, border tipis): tombol sekunder **Atur Komponen Penilaian** di kiri; tombol **Salin Nilai Rapor** (latar `#DCEBFF`, teks `#0B2F52`) dan tombol primer **Simpan Nilai** di kanan.
- **Tabel Nilai Interaktif** (gulir horizontal di layar sempit, header `#DCEBFF` 60%):
  - Kolom kiri (rata kiri): **No**, **NISN**, **Nama Siswa**.
  - Kolom tengah (rata tengah): input angka `0–100` dinamis sesuai komponen (**Tugas 1..N**, **PTS** jika aktif, **PAS**).
  - Kolom kanan (rata tengah): lencana **Nilai Rapor** (bilangan bulat, atau `—` jika ada nilai kosong).
- **Rumus Perhitungan Otomatis**:
  - $NH = \text{rata-rata seluruh komponen Harian}$
  - Jika **PTS aktif**: $NA = \text{round}(0.4 \times NH + 0.3 \times \text{PTS} + 0.3 \times \text{PAS})$
  - Jika **Tanpa Komponen PTS**: $NA = \text{round}(0.5 \times NH + 0.5 \times \text{PAS})$
- **Salin Nilai Rapor**: memeriksa kelengkapan semua siswa; jika ada yang masih `—`, tampilkan peringatan; jika lengkap, salin daftar nilai akhir dipisahkan baris baru (`\n`) ke clipboard.

### 7) Kelas dan Mata Pelajaran
- Satu tabel penuh selebar kontainer (header `#DCEBFF` 60%) dengan kolom: **No**, **Kelas**, **Mata Pelajaran**, **Siswa** (rata kanan), **Diperbarui**, dan **Aksi** (rata kanan: tombol **Buka** putih dan tombol **Hapus** merah lembut `#FFDAD6` teks `#93000A`).
- Klik **Hapus** membuka dialog konfirmasi (`max-w-md`) dengan ikon tempat sampah merah, judul **Hapus Kelas & Nilai?**, tombol **Batal**, dan tombol **Hapus Permanen**.

### 8) Cadangkan dan Pulihkan Data
- Dua kartu putih bertumpuk vertikal selebar kontainer:
  - **Kartu 1 — Cadangkan Data**: menampilkan teks *Terakhir dicadangkan: [waktu]*, tombol primer **Unduh Cadangan (JSON)** rata kanan, dan kotak pratinjau JSON yang muncul setelah cadangan dibuat.
  - **Kartu 2 — Pulihkan Data**: baris pilih berkas `.json` (*Cari file* + nama berkas) dan tombol primer **Pulihkan Data (JSON)** rata kanan untuk validasi dan pemulihan data.
