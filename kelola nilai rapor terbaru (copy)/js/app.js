'use strict';

/* Aplikasi Pengelolaan Nilai Rapor — model komponen sesuai PRD:
   Tugas Harian (dinamis), PTS (opsional), PAS, dengan bobot tetap. */

const APP = document.getElementById('app');

/* ------------------------------------------------------------------ */
/* Router berbasis hash                                                */
/* ------------------------------------------------------------------ */

function bacaRute() {
  const mentah = location.hash.replace(/^#\/?/, '');
  const potong = mentah.split('?');
  const nama = (potong[0] || 'beranda').toLowerCase();
  const param = new URLSearchParams(potong[1] || '');
  return { nama, param };
}

let tokenRender = 0;

async function render() {
  const token = ++tokenRender;
  const { nama, param } = bacaRute();
  const tampil = RUTE[nama] || RUTE.beranda;

  APP.innerHTML = '<div class="memuat">Memuat…</div>';
  tandaiNav(RUTE[nama] ? nama : 'beranda');

  try {
    const isi = await tampil(param);
    if (token !== tokenRender) return;
    APP.innerHTML = '';
    APP.appendChild(isi);
    APP.focus({ preventScroll: true });
  } catch (e) {
    if (token !== tokenRender) return;
    console.error(e);
    APP.innerHTML = '';
    APP.appendChild(el(
      '<section class="panel panel-galat">' +
        '<h1>Terjadi kesalahan</h1>' +
        '<p class="paragraf">' + esc(e.message || e) + '</p>' +
        '<button type="button" class="btn btn-utama" id="ulang-render">Muat ulang</button>' +
      '</section>'
    ));
    const b = document.getElementById('ulang-render');
    if (b) b.addEventListener('click', () => render());
  }
}

function tandaiNav(nama) {
  document.querySelectorAll('#nav-utama a').forEach(a => {
    const aktif = a.dataset.rute === nama ||
      (nama === 'pilih' && a.dataset.rute === 'kelas') ||
      (nama === 'komponen' && a.dataset.rute === 'kelas');
    a.classList.toggle('aktif', aktif);
    if (aktif) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function pergi(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

/* ------------------------------------------------------------------ */
/* Beranda                                                             */
/* ------------------------------------------------------------------ */

async function tampilkanBeranda() {
  const pasangan = await daftarKelasMapel();
  const status = await statusPenyimpanan();

  const kartu = pasangan.length
    ? pasangan.map(p => kartuKelasMapel(p)).join('')
    : (
      '<div class="keadaan-kosong">' +
        '<h2>Belum ada data</h2>' +
        '<p class="paragraf">Impor template Excel e-rapor untuk satu kelas dan mata pelajaran ' +
        'untuk memulai.</p>' +
        '<a class="btn btn-utama" href="#/impor">Impor Template Excel</a>' +
      '</div>'
    );

  const penyimpanan = lencanaPenyimpanan(status);
  const koneksi = navigator.onLine
    ? { teks: 'Online', jenis: 'sukses' }
    : { teks: 'Offline', jenis: 'peringatan' };

  return el(
    '<div>' +
      '<section class="hero">' +
        '<p class="hero-label">Pendukung E-Rapor SMK Negeri 2 Kasongan</p>' +
        '<h1>Pengelolaan Nilai Rapor</h1>' +
        '<p class="hero-teks">Hitung nilai harian, PTS, dan PAS secara otomatis dengan bobot ' +
        'kurikulum sekolah, lalu salin langsung ke template e-Rapor SMK.</p>' +
      '</section>' +

      '<section class="bagian">' +
        '<div class="bagian-kepala">' +
          '<h2>Kelas dan Mata Pelajaran</h2>' +
        '</div>' +
        '<div class="kartu-grid">' + kartu + '</div>' +
      '</section>' +

      '<section class="bagian">' +
        '<div class="bagian-kepala"><h2>Status</h2></div>' +
        '<div class="status-grid">' +
          kartuStatus('Penyimpanan', penyimpanan.teks, 'Lokal di perangkat', penyimpanan.jenis) +
          kartuStatus('Koneksi', koneksi.teks, 'Siap mode offline (PWA)', koneksi.jenis) +
        '</div>' +
      '</section>' +
    '</div>'
  );
}

function kartuStatus(judul, teksLencana, keterangan, jenis) {
  return (
    '<div class="status-kartu">' +
      '<p class="status-judul">' + esc(judul) + '</p>' +
      '<p class="status-isi"><span class="lencana lencana-' + esc(jenis) + '">' +
        esc(teksLencana) + '</span></p>' +
      '<p class="status-ket">' + esc(keterangan) + '</p>' +
    '</div>'
  );
}

function lencanaPenyimpanan(status) {
  if (status === 'aktif') return { teks: 'IndexedDB Aktif', jenis: 'sukses' };
  if (status === 'belum-aktif') return { teks: 'IndexedDB Belum Aktif', jenis: 'peringatan' };
  if (status === 'ditolak') return { teks: 'Penyimpanan Ditolak', jenis: 'peringatan' };
  if (status === 'tidak-didukung') return { teks: 'Tidak Didukung', jenis: 'peringatan' };
  return { teks: 'Tidak Diketahui', jenis: 'peringatan' };
}

function kartuKelasMapel(p) {
  return (
    '<a class="kartu-km" href="#/pilih?km=' + encodeURIComponent(p.id) + '">' +
      '<span class="kartu-km-judul">' + esc(p.kelasNama) + ' - ' + esc(p.mapelNama) + '</span>' +
      '<p class="kartu-km-semester">' + esc(p.semester || 'Semester belum diisi') + '</p>' +
      '<div class="kartu-km-kaki">' +
        '<span class="lencana lencana-jumlah">' + angkaIndo(p.jumlahSiswa) + ' Siswa</span>' +
        '<span class="kartu-km-meta">Diperbarui ' + esc(tanggalIndo(p.diperbarui)) + '</span>' +
      '</div>' +
    '</a>'
  );
}

/* ------------------------------------------------------------------ */
/* Impor template (FR-02, FR-03)                                       */
/* ------------------------------------------------------------------ */

async function tampilkanImpor() {
  const node = el(
    '<div>' +
      '<div class="bagian-kepala">' +
        '<h1>Impor Template Excel E-Rapor</h1>' +
        '<a class="btn btn-terang btn-kecil" href="#/">Kembali</a>' +
      '</div>' +
      '<p class="paragraf">Pilih berkas <code>.xlsx</code> template e-rapor untuk satu kelas ' +
      'dan satu mata pelajaran. Aplikasi hanya membaca berkas — template tidak pernah ' +
      'diubah maupun disimpan ulang.</p>' +

      '<section class="panel dropzone" id="dropzone" tabindex="0">' +
        '<div class="dropzone-ikon"><span class="ikon-berkas" aria-hidden="true"></span></div>' +
        '<div class="dropzone-aksi">' +
          '<label class="btn btn-utama btn-besar" for="berkas-template">Pilih Berkas Template</label>' +

        '</div>' +
        '<input type="file" id="berkas-template" accept=".xlsx,.xlsm,.xls" hidden>' +
        '<p class="dropzone-catatan">Format: .xlsx / .xls — template e-rapor SMK</p>' +
        '<div class="proses" id="proses-impor" hidden>' +
          '<span class="spin" aria-hidden="true"></span>' +
          '<span>Membaca berkas…</span>' +
        '</div>' +
      '</section>' +

      '<section class="panel panel-info">' +
        '<div class="bagian-kepala"><h2>Ketentuan-ketentuan</h2></div>' +
        '<ol class="langkah">' +
          '<li>Judul pada baris awal dideteksi untuk mengenali <strong>kelas</strong> dan ' +
            '<strong>mata pelajaran</strong>.</li>' +
          '<li>Kolom <strong>NISN</strong> dan <strong>nama siswa</strong> diekstrak sesuai urutan ' +
            'baris template.</li>' +
          '<li>Keterangan <strong>semester</strong> ditambahkan pada jendela konfirmasi impor.</li>' +
        '</ol>' +
      '</section>' +
    '</div>'
  );

  const input = node.querySelector('#berkas-template');
  const zona = node.querySelector('#dropzone');
  const proses = node.querySelector('#proses-impor');

  async function prosesBerkas(file) {
    if (!file) return;
    proses.hidden = false;
    try {
      const hasil = await bacaTemplate(file);
      dialogKonfirmasiImpor(hasil);
    } catch (e) {
      toast(e.message || 'Berkas tidak dapat dibaca.', 'galat', 5200);
    } finally {
      proses.hidden = true;
      input.value = '';
    }
  }

  input.addEventListener('change', () => prosesBerkas(input.files[0]));

  zona.addEventListener('dragover', ev => {
    ev.preventDefault();
    zona.classList.add('seret');
  });
  zona.addEventListener('dragleave', () => zona.classList.remove('seret'));
  zona.addEventListener('drop', ev => {
    ev.preventDefault();
    zona.classList.remove('seret');
    if (ev.dataTransfer.files && ev.dataTransfer.files[0]) prosesBerkas(ev.dataTransfer.files[0]);
  });

  return node;
}

function contohImpor() {
  return {
    judul: 'FORMAT IMPORT NILAI RAPOR MATEMATIKA, KELAS XI TKJ 1',
    siswa: [
      { nisn: '0051234567', nama: 'Ahmad Fauzi', urutan: 1 },
      { nisn: '0051234568', nama: 'Bella Putri Lestari', urutan: 2 },
      { nisn: '0051234569', nama: 'Citra Dewi Anggraini', urutan: 3 },
      { nisn: '0051234570', nama: 'Dimas Prasetyo', urutan: 4 },
      { nisn: '0051234571', nama: 'Eka Nurhaliza', urutan: 5 },
      { nisn: '0051234572', nama: 'Fajar Ramadhan', urutan: 6 }
    ],
    peringatan: [],
    meta: {
      namaBerkas: 'contoh_template.xlsx',
      ukuran: 0,
      namaLembar: 'Nilai',
      barisKepala: 4,
      kolomNisn: 2,
      kolomNama: 3
    }
  };
}

function dialogKonfirmasiImpor(hasil) {
  const parse = parseJudulTemplate(hasil.judul);

  const peringatanHtml = hasil.peringatan.length
    ? '<ul class="peringatan">' + hasil.peringatan.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>'
    : '';

  const peringatanParse = parse.peringatan
    ? '<p class="parse-peringatan">' + esc(parse.peringatan) + '</p>'
    : '';

  const parseHtml = parse.berhasil
    ? '<div class="kotak-judul"><span class="kotak-judul-label">Judul Terbaca</span>' +
      '<code>' + esc(parse.judulAsli) + '</code></div>' + peringatanParse
    : '<div class="kotak-judul kotak-judul-galat"><span class="kotak-judul-label">Judul Terbaca</span>' +
      '<code>' + esc(hasil.judul || '—') + '</code></div>' +
      '<p class="parse-peringatan">' + esc(parse.alasan) + ' ' + esc(parse.saran || '') + '</p>';

  const barisSiswa = hasil.siswa.map(s =>
    '<tr><td class="kolom-nisn">' + esc(s.nisn) + '</td><td>' + esc(s.nama) + '</td></tr>'
  ).join('');

  const meta = hasil.meta || {};
  const metaHtml = '<p class="bantuan">Berkas: <code>' + esc(meta.namaBerkas || '—') +
    '</code> · Lembar: ' + esc(meta.namaLembar || '—') + '</p>';

  const isi = el(
    '<div>' +
      parseHtml + metaHtml +
      '<div class="form">' +
        '<div class="form-baris">' +
          '<label for="inp-kelas">Kelas</label>' +
          '<input type="text" id="inp-kelas" value="' + esc(parse.kelas || '') + '" ' +
            'placeholder="mis. XI TKJ 1" autocomplete="off" required>' +
          '<p class="bantuan">Hasil pembacaan judul. Bila keliru, silakan perbaiki.</p>' +
        '</div>' +
        '<div class="form-baris">' +
          '<label for="inp-semester">Semester</label>' +
          '<input type="text" id="inp-semester" value="" ' +
            'placeholder="mis. Semester Ganjil" autocomplete="off">' +
        '</div>' +
        '<div class="form-baris">' +
          '<label for="inp-mapel">Mata Pelajaran</label>' +
          '<input type="text" id="inp-mapel" value="' + esc(parse.mapel || '') + '" ' +
            'placeholder="mis. MATEMATIKA" autocomplete="off" required>' +
        '</div>' +
      '</div>' +
      '<div class="pratinjau">' +
        '<p class="pratinjau-kepala">Pratinjau Data Siswa (' + angkaIndo(hasil.siswa.length) + ' siswa)</p>' +
        '<div class="pratinjau-tabel-bungkus">' +
          '<table class="tabel tabel-kecil">' +
            '<thead><tr><th class="kolom-nisn">NISN</th><th>Nama Siswa</th></tr></thead>' +
            '<tbody>' + barisSiswa + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +
      peringatanHtml +
    '</div>'
  );

  bukaModal({
    judul: 'Konfirmasi Hasil Impor',
    isi,
    aksi: [
      { label: 'Batal', kelas: 'btn-terang', aktif: () => true },
      {
        label: 'Simpan',
        kelas: 'btn-utama',
        diam: true,
        aktif: async node => {
          const kelas = node.querySelector('#inp-kelas').value.trim();
          const semester = node.querySelector('#inp-semester').value.trim();
          const mapel = node.querySelector('#inp-mapel').value.trim();

          if (!kelas) { toast('Nama kelas wajib diisi.', 'galat'); return false; }
          if (!mapel) { toast('Nama mata pelajaran wajib diisi.', 'galat'); return false; }

          const simpan = await simpanImpor(hasil, kelas, semester, mapel);

          const bagian = [];
          if (simpan.baru) bagian.push(simpan.baru + ' siswa baru');
          if (simpan.diperbarui) bagian.push(simpan.diperbarui + ' siswa diperbarui');
          if (simpan.sisih) bagian.push(simpan.sisih + ' siswa lama dipertahankan di belakang');

          toast(
            'Tersimpan: ' + simpan.kelasNama + ' — ' + simpan.mapelNama +
            (bagian.length ? ' (' + bagian.join(', ') + ')' : ''),
            'sukses', 4600
          );

          pergi('#/pilih?km=' + encodeURIComponent(simpan.kelasMapelId));
          return true;
        }
      }
    ]
  });
}

/* ------------------------------------------------------------------ */
/* Daftar kelas dan mata pelajaran                                     */
/* ------------------------------------------------------------------ */

async function tampilkanKelas() {
  const pasangan = await daftarKelasMapel();

  if (!pasangan.length) {
    return el(
      '<section class="bagian">' +
        '<div class="bagian-kepala">' +
          '<h1>Kelas dan Mata Pelajaran</h1>' +
          '<a class="btn btn-terang btn-kecil" href="#/">Kembali</a>' +
        '</div>' +
        '<div class="keadaan-kosong">' +
          '<h2>Belum ada template yang diimpor</h2>' +
          '<p class="paragraf">Setiap baris di bawah mewakili satu template e-rapor — satu kelas ' +
          'dan satu mata pelajaran.</p>' +
          '<a class="btn btn-utama" href="#/impor">Impor Template Excel</a>' +
        '</div>' +
      '</section>'
    );
  }

  const baris = pasangan.map((p, i) =>
    '<tr>' +
      '<td class="kolom-no">' + (i + 1) + '</td>' +
      '<td data-label="Kelas">' + esc(p.kelasNama) +
        (p.semester ? '<span class="sub">' + esc(p.semester) + '</span>' : '') + '</td>' +
      '<td data-label="Mata Pelajaran">' + esc(p.mapelNama) + '</td>' +
      '<td data-label="Siswa" class="kolom-angka">' + angkaIndo(p.jumlahSiswa) + '</td>' +
      '<td data-label="Diperbarui" class="kolom-tgl">' + esc(tanggalIndo(p.diperbarui)) + '</td>' +
      '<td data-label="Aksi" class="kolom-aksi">' +
        '<a class="btn btn-kecil btn-terang" href="#/pilih?km=' + encodeURIComponent(p.id) + '">Buka</a> ' +
        '<button type="button" class="btn btn-kecil btn-hapus-soft hapus-km" data-km="' + p.id + '" ' +
          'data-label="' + esc(p.kelasNama + ' - ' + p.mapelNama) + '">Hapus</button>' +
      '</td>' +
    '</tr>'
  ).join('');

  const node = el(
    '<section class="bagian">' +
      '<div class="bagian-kepala">' +
        '<h1>Kelas dan Mata Pelajaran</h1>' +
        '<a class="btn btn-terang btn-kecil" href="#/">Kembali</a>' +
      '</div>' +
      '<div class="tabel-bungkus">' +
        '<table class="tabel">' +
          '<thead><tr>' +
            '<th class="kolom-no">No</th>' +
            '<th>Kelas</th><th>Mata Pelajaran</th>' +
            '<th class="kolom-angka">Siswa</th>' +
            '<th class="kolom-tgl">Diperbarui</th>' +
            '<th class="kolom-aksi">Aksi</th>' +
          '</tr></thead>' +
          '<tbody>' + baris + '</tbody>' +
        '</table>' +
      '</div>' +
      '<p class="catatan-kecil">Urutan siswa mengikuti template terakhir yang diimpor. ' +
      'Menghapus kelas dan mata pelajaran akan menghapus komponen serta nilai terkait.</p>' +
    '</section>'
  );

  node.querySelectorAll('.hapus-km').forEach(btn => {
    btn.addEventListener('click', async () => {
      const km = Number(btn.dataset.km);
      const label = btn.dataset.label || 'data ini';
      const yakin = await konfirmasi({
        judul: 'Hapus Kelas & Nilai?',
        isi: '<div class="konfirmasi-hapus">' +
          '<p class="paragraf">Seluruh komponen dan nilai untuk <strong>' + esc(label) +
          '</strong> akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</p>' +
        '</div>',
        labelYa: 'Hapus Permanen',
        kelasYa: 'btn-hapus'
      });
      if (!yakin) return;
      try {
        await hapusKelasMapel(km);
        toast(label + ' dihapus.', 'sukses');
        render();
      } catch (e) {
        toast(e.message || 'Gagal menghapus.', 'galat');
      }
    });
  });

  return node;
}

/* ------------------------------------------------------------------ */
/* Pilih kelas dan mata pelajaran + input nilai                        */
/* ------------------------------------------------------------------ */

async function tampilkanPilih(param) {
  const kelas = await daftarKelas();

  const node = el(
    '<section class="bagian">' +
      '<div class="bagian-kepala">' +
        '<h1>Input Nilai Rapor</h1>' +
        '<a class="btn btn-terang btn-kecil" href="#/">Kembali</a>' +
      '</div>' +
      (kelas.length ? (
        '<div class="panel panel-pilih">' +
          '<div class="form-baris">' +
            '<label for="sel-kelas">Kelas</label>' +
            '<select id="sel-kelas"></select>' +
          '</div>' +
          '<div class="form-baris">' +
            '<label for="sel-mapel">Mata Pelajaran</label>' +
            '<select id="sel-mapel"></select>' +
            '<p class="bantuan" id="bantuan-mapel">Daftar mata pelajaran menyesuaikan kelas yang dipilih.</p>' +
          '</div>' +
        '</div>' +
        '<div id="wadah-input"></div>'
      ) : (
        '<div class="keadaan-kosong">' +
          '<h2>Belum ada kelas</h2>' +
          '<p class="paragraf">Impor template Excel terlebih dahulu.</p>' +
          '<a class="btn btn-utama" href="#/impor">Impor Template Excel</a>' +
        '</div>'
      )) +
    '</section>'
  );

  if (!kelas.length) return node;

  const selKelas = node.querySelector('#sel-kelas');
  const selMapel = node.querySelector('#sel-mapel');
  const bantuan = node.querySelector('#bantuan-mapel');
  const wadah = node.querySelector('#wadah-input');

  selKelas.innerHTML = '<option value="">— pilih kelas —</option>' +
    kelas.map(k => '<option value="' + k.id + '">' + esc(k.nama) +
      (k.semester ? ' — ' + esc(k.semester) : '') + '</option>').join('');

  const kmAwal = param.get('km');
  let kelasMapelAwal = null;
  if (kmAwal) {
    kelasMapelAwal = await kelasMapelById(Number(kmAwal));
    if (kelasMapelAwal && kelas.some(k => k.id === kelasMapelAwal.kelasId)) {
      selKelas.value = String(kelasMapelAwal.kelasId);
    } else {
      kelasMapelAwal = null;
    }
  }

  async function muatMapel(mapelId) {
    const kelasId = Number(selKelas.value);
    selMapel.innerHTML = '<option value="">— pilih mata pelajaran —</option>';
    wadah.innerHTML = '';
    bantuan.classList.remove('bantuan-galat');

    if (!kelasId) {
      bantuan.textContent = 'Pilih kelas terlebih dahulu.';
      selMapel.disabled = true;
      return;
    }

    const daftar = await mapelUntukKelas(kelasId);
    if (!daftar.length) {
      selMapel.disabled = true;
      bantuan.textContent = 'Belum ada template yang diimpor untuk kelas ini.';
      bantuan.classList.add('bantuan-galat');
      wadah.appendChild(el(
        '<div class="keadaan-kosong keadaan-kecil">' +
          '<p class="paragraf">Kelas ini belum memiliki mata pelajaran. ' +
          'Impor template e-rapor kelas ini terlebih dahulu.</p>' +
          '<a class="btn btn-utama" href="#/impor">Impor Template Excel</a>' +
        '</div>'
      ));
      return;
    }

    selMapel.disabled = false;
    selMapel.innerHTML = daftar.map(m =>
      '<option value="' + m.id + '">' + esc(m.nama) + '</option>').join('');

    const ada = mapelId && daftar.some(m => m.id === Number(mapelId));
    selMapel.value = ada ? String(mapelId) : String(daftar[0].id);

    bantuan.textContent = 'Daftar mata pelajaran menyesuaikan kelas yang dipilih.';
    await muatSiswa();
  }

  async function muatSiswa() {
    const kelasId = Number(selKelas.value);
    const mapelId = Number(selMapel.value);
    wadah.innerHTML = '<div class="memuat">Memuat daftar siswa…</div>';

    if (!kelasId || !mapelId) {
      wadah.innerHTML = '';
      return;
    }

    const pasangan = await cariKelasMapel(kelasId, mapelId);
    const siswa = await siswaKelas(kelasId);

    if (!pasangan) {
      wadah.innerHTML = '';
      wadah.appendChild(el(
        '<div class="keadaan-kosong keadaan-kecil">' +
          '<p class="paragraf">Pasangan kelas dan mata pelajaran ini belum ada.</p>' +
        '</div>'
      ));
      return;
    }

    if (kmTerpilih() !== pasangan.id) {
      history.replaceState(null, '', '#/pilih?km=' + encodeURIComponent(pasangan.id));
    }

    wadah.innerHTML = '';
    wadah.appendChild(await panelInput(pasangan, siswa));
  }

  selKelas.addEventListener('change', () => muatMapel());
  selMapel.addEventListener('change', () => muatSiswa());

  if (selKelas.value) {
    await muatMapel(kelasMapelAwal ? kelasMapelAwal.mapelId : null);
  } else {
    bantuan.textContent = 'Pilih kelas terlebih dahulu.';
    selMapel.disabled = true;
  }

  return node;
}

function kmTerpilih() {
  const hash = location.hash || '';
  const kueri = hash.split('?')[1] || '';
  return Number(new URLSearchParams(kueri).get('km') || 0);
}

/* ------------------------------------------------------------------ */
/* Ruang kerja input nilai (FR-07, FR-09, FR-11, FR-12)                */
/* ------------------------------------------------------------------ */

function panelKomponenKosong(pasangan) {
  return el(
    '<div class="bagian">' +
      '<div class="bagian-kepala">' +
        '<h2>Input Nilai — ' + esc(pasangan.kelasNama) + ' · ' + esc(pasangan.mapelNama) + '</h2>' +
      '</div>' +
      '<div class="keadaan-kosong">' +
        '<span class="keadaan-ikon" aria-hidden="true"></span>' +
        '<h2>Belum Ada Komponen Nilai</h2>' +
        '<p class="paragraf">Atur komponen Tugas Harian, PTS, dan PAS terlebih dahulu. ' +
        'Nilai rapor akan dihitung otomatis sesuai bobot kurikulum sekolah.</p>' +
        '<a class="btn btn-utama" href="#/komponen?km=' + encodeURIComponent(pasangan.id) + '">' +
          'Atur Komponen Penilaian</a>' +
      '</div>' +
    '</div>'
  );
}

async function panelInput(pasangan, siswa) {
  const komponen = await komponenKelasMapel(pasangan.id);

  if (!komponen.length) return panelKomponenKosong(pasangan);

  const nilaiTersimpan = await nilaiKomponen(komponen.map(k => k.id));

  if (!siswa.length) {
    return el(
      '<div class="bagian">' +
        '<div class="bagian-kepala">' +
          '<h2>Input Nilai — ' + esc(pasangan.kelasNama) + ' · ' + esc(pasangan.mapelNama) + '</h2>' +
          '<a class="btn btn-terang btn-kecil" href="#/komponen?km=' + encodeURIComponent(pasangan.id) + '">' +
            'Atur Komponen Penilaian</a>' +
        '</div>' +
        '<div class="keadaan-kosong keadaan-kecil">' +
          '<p class="paragraf">Belum ada siswa untuk kombinasi ini.</p>' +
        '</div>' +
      '</div>'
    );
  }

  const judul = 'Input Nilai — ' + pasangan.kelasNama +
    (pasangan.semester ? ' (' + pasangan.semester + ')' : '') +
    ' · ' + pasangan.mapelNama;

  const node = el(
    '<div class="bagian">' +
      '<div class="bagian-kepala">' +
        '<h2>' + esc(judul) + '</h2>' +
        '<span class="lencana lencana-jumlah">' + angkaIndo(siswa.length) + ' Siswa</span>' +
      '</div>' +

      '<div class="panel toolbar-nilai">' +
        '<a class="btn btn-terang btn-kecil" href="#/komponen?km=' + encodeURIComponent(pasangan.id) + '">' +
          'Atur Komponen Penilaian</a>' +
        '<span class="toolbar-geser"></span>' +
        '<button type="button" class="btn btn-sekunder btn-kecil" id="tombol-salin">Salin Nilai Rapor</button>' +
        '<button type="button" class="btn btn-utama btn-kecil" id="tombol-simpan">Simpan Nilai</button>' +
      '</div>' +

      '<div class="tabel-bungkus">' +
        '<table class="tabel tabel-nilai">' +
          '<thead><tr>' +
            '<th class="kolom-no">No</th>' +
            '<th class="kolom-nisn">NISN</th>' +
            '<th>Nama Siswa</th>' +
            komponen.map(k =>
              '<th class="kolom-input">' + esc(k.nama) + '</th>'
            ).join('') +
            '<th class="kolom-rapor">Nilai Rapor</th>' +
          '</tr></thead>' +
          '<tbody></tbody>' +
        '</table>' +
      '</div>' +

      '<p class="catatan-kecil">Rumus: NT = rata-rata tugas, ' +
      'NH = (1×NT + 3×PTS) ÷ 4 (atau NT tanpa PTS), ' +
      'NA = ROUND((1×NH + 2×PAS) ÷ 3). Nilai 0–100 atau tanda "-" (tidak dihitung). ' +
      'Nilai rapor hanya muncul bila seluruh komponen wajib terisi.</p>' +
    '</div>'
  );

  const tbody = node.querySelector('tbody');

  function barisDariDom() {
    const hasil = [];
    tbody.querySelectorAll('tr').forEach(tr => {
      const nilaiMap = {};
      tr.querySelectorAll('.inp-nilai').forEach(inp => {
        nilaiMap[Number(inp.dataset.komponen)] = parseNilaiAngka(inp.value);
      });
      const nisn = tr.dataset.nisn;
      const nama = tr.dataset.nama;
      hasil.push({
        nisn,
        nama,
        siswa: { nisn, nama },
        nilaiMap,
        rapor: hitungRapor(komponen, nilaiMap)
      });
    });
    return hasil;
  }

  function perbaruiRaporSel(tr) {
    const nilaiMap = {};
    tr.querySelectorAll('.inp-nilai').forEach(inp => {
      nilaiMap[Number(inp.dataset.komponen)] = parseNilaiAngka(inp.value);
    });
    const rapor = hitungRapor(komponen, nilaiMap);
    const sel = tr.querySelector('.sel-rapor');
    if (rapor == null) {
      sel.textContent = '—';
      sel.classList.remove('nilai-oke');
      sel.classList.add('nilai-belum');
    } else {
      sel.textContent = rapor;
      sel.classList.remove('nilai-belum');
      sel.classList.add('nilai-oke');
    }
  }

  siswa.forEach((s, i) => {
    const simpan = nilaiTersimpan.get(s.nisn) || {};

    const tr = el(
      '<tr class="baris-siswa" data-nisn="' + esc(s.nisn) + '" data-nama="' + esc(s.nama) + '">' +
        '<td class="kolom-no">' + (i + 1) + '</td>' +
        '<td class="kolom-nisn" data-label="NISN">' + esc(s.nisn) + '</td>' +
        '<td data-label="Nama">' + esc(s.nama) + '</td>' +
        komponen.map(k => {
          const val = simpan[k.id];
          const tampilVal = val === '-' ? '-' : (val == null ? '' : val);
          return '<td class="kolom-input" data-label="' + esc(k.nama) + '">' +
            '<input type="text" inputmode="decimal" autocomplete="off" ' +
              'class="inp-nilai" data-nisn="' + esc(s.nisn) + '" ' +
              'data-komponen="' + k.id + '" value="' + esc(tampilVal) + '">' +
          '</td>';
        }).join('') +
        '<td class="kolom-rapor" data-label="Nilai Rapor">' +
          '<span class="sel-rapor nilai-belum"></span></td>' +
      '</tr>'
    );

    tr.querySelectorAll('.inp-nilai').forEach(inp => {
      inp.addEventListener('input', () => {
        let v = inp.value;
        if (v === '-') {
          inp.value = '-';
        } else {
          v = v.replace(/[^0-9.,]/g, '');
          inp.value = v;
        }
        perbaruiRaporSel(tr);
      });
      inp.addEventListener('change', () => {
        const n = parseNilaiAngka(inp.value);
        if (n != null && n !== '-' && !nilaiValidAngka(n)) {
          toast('Nilai harus antara 0 dan 100 atau tanda "-".', 'galat', 3000);
        }
      });
    });

    tbody.appendChild(tr);
    perbaruiRaporSel(tr);
  });

  async function simpanSemua() {
    const data = [];
    const salah = [];
    tbody.querySelectorAll('tr').forEach(tr => {
      tr.querySelectorAll('.inp-nilai').forEach(inp => {
        const nilai = parseNilaiAngka(inp.value);
        const komponenId = Number(inp.dataset.komponen);
        if (nilai != null && nilai !== '-' && !nilaiValidAngka(nilai)) {
          salah.push(tr.dataset.nama + ' — ' + komponenNama(komponenId));
        } else {
          data.push({ nisn: tr.dataset.nisn, komponenId, nilai });
        }
      });
    });

    if (salah.length) {
      toast('Tidak dapat menyimpan: ' + ringkasMasalah(salah) + ' di luar 0–100 atau bukan "-".', 'galat', 6000);
      return false;
    }

    await simpanNilaiKelas(data);
    return true;
  }

  function komponenNama(id) {
    const k = komponen.find(x => x.id === id);
    return k ? k.nama : id;
  }

  async function salinNilai() {
    const baris = barisDariDom();
    const masalah = masalahNilai(komponen, baris);
    if (masalah.length) {
      toast('Belum bisa disalin. ' + ringkasMasalah(masalah), 'galat', 7000);
      return;
    }
    await simpanSemua();
    await salinTeksKePapanKlip(teksKolomNilaiRapor(baris));
    toast('Nilai rapor ' + baris.length + ' siswa disalin ke papan klip.', 'sukses');
  }

  node.querySelector('#tombol-simpan').addEventListener('click', async () => {
    const oke = await simpanSemua();
    if (oke) toast('Nilai tersimpan.', 'sukses');
  });
  node.querySelector('#tombol-salin').addEventListener('click', salinNilai);

  return node;
}

/* ------------------------------------------------------------------ */
/* Pengaturan komponen Tugas / PTS / PAS                               */
/* ------------------------------------------------------------------ */

async function tampilkanKomponen(param) {
  const kmId = Number(param.get('km'));
  const pasangan = kmId ? await kelasMapelById(kmId) : null;
  if (!pasangan) throw new Error('Data kelas dan mata pelajaran tidak ditemukan.');

  const kelas = await kelasById(pasangan.kelasId);
  const mapel = await mapelById(pasangan.mapelId);
  const kmKueri = encodeURIComponent(pasangan.id);

  const lama = await komponenKelasMapel(pasangan.id);
  const tugasLama = lama.filter(k => k.jenis === 'tugas');
  const ptsLama = lama.find(k => k.jenis === 'pts');
  const pasLama = lama.find(k => k.jenis === 'pas');

  const tugasAwal = tugasLama.length
    ? tugasLama.map(k => ({ id: k.id, nama: k.nama }))
    : [{ id: null, nama: 'Tugas 1' }];
  const ptsAwal = ptsLama ? ptsLama.nama : 'PTS';
  const pasAwal = pasLama ? pasLama.nama : 'PAS';
  const tanpaPtsAwal = lama.length > 0 && !ptsLama;

  const node = el(
    '<section class="bagian">' +
      '<div class="bagian-kepala">' +
        '<h1>Atur Komponen Penilaian</h1>' +
        '<a class="btn btn-kecil btn-terang" href="#/pilih?km=' + kmKueri + '">' +
          '&larr; Kembali</a>' +
      '</div>' +
      '<p class="paragraf">Komponen untuk <strong>' +
        esc(kelas ? kelas.nama : '—') + (kelas && kelas.semester ? ' (' + esc(kelas.semester) + ')' : '') +
        ' — ' + esc(mapel ? mapel.nama : '—') +
        '</strong>. Bobot mengikuti ketentuan kurikulum: tugas, PTS, dan PAS.</p>' +

      '<div class="panel">' +
        '<div class="komponen-blok">' +
          '<div class="bagian-kepala"><h2>Harian</h2></div>' +
          '<div class="daftar-tugas" id="daftar-tugas"></div>' +
          '<div class="aksi-komponen">' +
            '<button type="button" class="btn btn-terang btn-kecil" id="tambah-tugas">+ Tambah</button>' +
          '</div>' +
        '</div>' +

        '<div class="komponen-blok">' +
          '<div class="bagian-kepala"><h2>Penilaian Tengah Semester</h2></div>' +
          '<div class="komponen-pts">' +
            '<div class="form-baris">' +
              '<label for="inp-pts">PTS</label>' +
              '<input type="text" id="inp-pts" value="' + esc(ptsAwal) + '" autocomplete="off">' +
            '</div>' +
            '<label class="cekbox">' +
              '<input type="checkbox" id="tanpa-pts"' + (tanpaPtsAwal ? ' checked' : '') + '>' +
              '<span>Tanpa Komponen PTS</span>' +
            '</label>' +
          '</div>' +
        '</div>' +

        '<div class="komponen-blok">' +
          '<div class="bagian-kepala"><h2>Penilaian Akhir Semester</h2></div>' +
          '<div class="form-baris">' +
            '<label for="inp-pas">PAS</label>' +
            '<input type="text" id="inp-pas" value="' + esc(pasAwal) + '" autocomplete="off">' +
          '</div>' +
        '</div>' +

        '<div class="form-aksi">' +
          '<button type="button" class="btn btn-utama" id="simpan-komponen">Simpan Komponen</button>' +
        '</div>' +
      '</div>' +
    '</section>'
  );

  const wadahTugas = node.querySelector('#daftar-tugas');
  const inpPts = node.querySelector('#inp-pts');
  const cekTanpa = node.querySelector('#tanpa-pts');

  function perbaruiPts() {
    inpPts.disabled = cekTanpa.checked;
  }

  function tambahTugas(data = { id: null, nama: '' }, fokus = false) {
    const row = el(
      '<div class="tugas-baris" data-id="' + (data.id || '') + '">' +
        '<div class="form-baris">' +
          '<label>Nama komponen tugas</label>' +
          '<input type="text" class="inp-tugas" value="' + esc(data.nama) + '" ' +
            'placeholder="mis. Tugas 1" autocomplete="off">' +
        '</div>' +
        '<button type="button" class="btn btn-kecil btn-hapus-soft hapus-tugas">Hapus</button>' +
      '</div>'
    );
    row.querySelector('.hapus-tugas').addEventListener('click', () => {
      if (wadahTugas.children.length <= 1) {
        toast('Minimal satu komponen tugas harus ada.', 'info');
        return;
      }
      row.remove();
    });
    wadahTugas.appendChild(row);
    if (fokus) row.querySelector('.inp-tugas').focus();
  }

  tugasAwal.forEach(t => tambahTugas(t));
  perbaruiPts();

  cekTanpa.addEventListener('change', perbaruiPts);
  node.querySelector('#tambah-tugas').addEventListener('click', () => {
    tambahTugas({ id: null, nama: 'Tugas ' + (wadahTugas.children.length + 1) }, true);
  });

  node.querySelector('#simpan-komponen').addEventListener('click', async () => {
    const tugas = [...wadahTugas.querySelectorAll('.tugas-baris')].map(r => ({
      id: r.dataset.id ? Number(r.dataset.id) : null,
      nama: r.querySelector('.inp-tugas').value.trim(),
      jenis: 'tugas'
    }));

    if (!tugas.length) {
      toast('Tambahkan minimal satu komponen tugas.', 'galat');
      return;
    }
    if (tugas.some(t => !t.nama)) {
      toast('Nama setiap komponen tugas wajib diisi.', 'galat');
      return;
    }

    const tanpaPts = cekTanpa.checked;
    const namaPts = inpPts.value.trim();
    const namaPas = node.querySelector('#inp-pas').value.trim();

    if (!tanpaPts && !namaPts) {
      toast('Nama komponen PTS wajib diisi.', 'galat');
      return;
    }
    if (!namaPas) {
      toast('Nama komponen PAS wajib diisi.', 'galat');
      return;
    }

    const daftar = tugas.map(t => ({ id: t.id, nama: t.nama, jenis: 'tugas' }));
    if (!tanpaPts) {
      daftar.push({ id: ptsLama ? ptsLama.id : null, nama: namaPts, jenis: 'pts' });
    }
    daftar.push({ id: pasLama ? pasLama.id : null, nama: namaPas, jenis: 'pas' });

    try {
      await simpanKomponen(pasangan.id, daftar);
      toast('Komponen penilaian tersimpan.', 'sukses');
      pergi('#/pilih?km=' + kmKueri);
    } catch (e) {
      toast(e.message || 'Gagal menyimpan komponen.', 'galat');
    }
  });

  return node;
}

/* ------------------------------------------------------------------ */
/* Cadangkan dan pulihkan data                                         */
/* ------------------------------------------------------------------ */

async function tampilkanCadangan() {
  const terakhir = await waktuCadanganTerakhir();
  const infoTerakhir = terakhir ? tanggalIndo(terakhir) : 'Belum pernah';

  const node = el(
    '<div>' +
      '<div class="bagian-kepala">' +
        '<h1>Cadangkan dan Pulihkan Data</h1>' +
        '<a class="btn btn-terang btn-kecil" href="#/">Kembali</a>' +
      '</div>' +
      '<p class="paragraf">Cadangan berisi seluruh data lokal (kelas, mata pelajaran, siswa, ' +
      'komponen, dan nilai). Berkas disimpan dalam format JSON dan dapat dipulihkan kembali.</p>' +

      '<section class="panel">' +
        '<div class="bagian-kepala"><h2>Cadangkan Data</h2></div>' +
        '<p class="paragraf">Terakhir dicadangkan: ' +
          '<strong id="waktu-cadangan">' + esc(infoTerakhir) + '</strong>.</p>' +
        '<div class="form-aksi">' +
          '<button type="button" class="btn btn-utama" id="btn-cadangkan">Unduh Cadangan (JSON)</button>' +
        '</div>' +
        '<pre class="pratinjau-json" id="pratinjau-cadangan" hidden></pre>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="bagian-kepala"><h2>Pulihkan Data</h2></div>' +
        '<p class="paragraf"><strong>Peringatan:</strong> memulihkan data akan mengganti seluruh ' +
        'data yang ada saat ini. Pastikan Anda sudah membuat cadangan terbaru sebelum melanjutkan.</p>' +
        '<div class="form">' +
          '<div class="form-baris">' +
            '<label for="berkas-cadangan">Pilih berkas cadangan (.json)</label>' +
            '<input type="file" id="berkas-cadangan" accept="application/json,.json">' +
          '</div>' +
        '</div>' +
        '<div class="form-aksi">' +
          '<button type="button" class="btn btn-hapus" id="btn-pulihkan">Pulihkan Data (JSON)</button>' +
        '</div>' +
      '</section>' +
    '</div>'
  );

  const btnCadang = node.querySelector('#btn-cadangkan');
  const pratinjau = node.querySelector('#pratinjau-cadangan');
  const waktu = node.querySelector('#waktu-cadangan');

  btnCadang.addEventListener('click', async () => {
    try {
      btnCadang.disabled = true;
      const json = await buatCadangan();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const tgl = new Date().toISOString().replace(/[:.]/g, '-');
      a.href = url;
      a.download = 'cadangan_kelola_nilai_' + tgl + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      pratinjau.textContent = json;
      pratinjau.hidden = false;
      waktu.textContent = tanggalIndo(Date.now());
      toast('Berkas cadangan berhasil diunduh.', 'sukses');
    } catch (e) {
      toast(e.message || 'Gagal membuat cadangan.', 'galat');
    } finally {
      btnCadang.disabled = false;
    }
  });

  const input = node.querySelector('#berkas-cadangan');
  const btnPulih = node.querySelector('#btn-pulihkan');
  btnPulih.addEventListener('click', async () => {
    const file = input.files && input.files[0];
    if (!file) {
      toast('Pilih berkas cadangan terlebih dahulu.', 'galat');
      return;
    }
    const yakin = await konfirmasi({
      judul: 'Pulihkan Data?',
      isi: '<p class="paragraf">Seluruh data saat ini akan diganti oleh isi berkas cadangan. ' +
        'Tindakan ini tidak dapat dibatalkan.</p>',
      labelYa: 'Pulihkan Data',
      kelasYa: 'btn-utama'
    });
    if (!yakin) return;
    try {
      btnPulih.disabled = true;
      const teks = await file.text();
      const res = await pulihkanCadangan(teks);
      toast('Pemulihan berhasil. Kelas: ' + res.kelas + ', Siswa: ' + res.siswa +
        ', Nilai: ' + res.nilai + '.', 'sukses', 5000);
      input.value = '';
      setTimeout(() => { location.hash = '#/'; render(); }, 1000);
    } catch (e) {
      toast(e.message || 'Gagal memulihkan cadangan.', 'galat', 5000);
    } finally {
      btnPulih.disabled = false;
    }
  });

  return node;
}

/* ------------------------------------------------------------------ */
/* Modal konfirmasi bersama                                            */
/* ------------------------------------------------------------------ */

function konfirmasi({ judul, isi, labelYa = 'Ya', kelasYa = 'btn-utama' }) {
  return new Promise(resolve => {
    let selesai = false;
    const jawab = nilai => {
      if (selesai) return;
      selesai = true;
      resolve(nilai);
    };
    bukaModal({
      judul,
      isi,
      padaTutup: () => jawab(false),
      aksi: [
        { label: 'Batal', kelas: 'btn-terang', aktif: () => { jawab(false); return true; } },
        { label: labelYa, kelas: kelasYa, aktif: () => { jawab(true); return true; } }
      ]
    });
  });
}

const RUTE = {
  beranda: tampilkanBeranda,
  impor: tampilkanImpor,
  kelas: tampilkanKelas,
  pilih: tampilkanPilih,
  komponen: tampilkanKomponen,
  cadangan: tampilkanCadangan
};

/* ------------------------------------------------------------------ */
/* Pemasangan PWA                                                      */
/* ------------------------------------------------------------------ */

let promptPasang = null;

function siapkanPemasangan() {
  const tombol = document.getElementById('tombol-pasang');

  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    promptPasang = ev;
    tombol.hidden = false;
  });

  tombol.addEventListener('click', async () => {
    if (!promptPasang) return;
    promptPasang.prompt();
    await promptPasang.userChoice;
    promptPasang = null;
    tombol.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    tombol.hidden = true;
    toast('Aplikasi berhasil dipasang di perangkat ini.', 'sukses');
  });
}

function siapkanStatusJaringan() {
  const lencana = document.getElementById('lencana-offline');
  const perbarui = () => { lencana.hidden = navigator.onLine; };
  window.addEventListener('online', () => {
    perbarui();
    toast('Koneksi internet tersambung kembali.', 'sukses', 2400);
  });
  window.addEventListener('offline', () => {
    perbarui();
    toast('Mode offline — aplikasi tetap dapat digunakan.', 'info', 3000);
  });
  perbarui();
}

async function daftarkanServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' &&
      location.hostname !== '127.0.0.1') return;
  try {
    await navigator.serviceWorker.register('sw.js');
  } catch (e) {
    console.warn('Service worker gagal didaftarkan:', e);
  }
}

/* ------------------------------------------------------------------ */
/* Mulai                                                               */
/* ------------------------------------------------------------------ */

async function mulai() {
  document.getElementById('lencana-versi').textContent = 'v' + APP_VERSION;
  document.getElementById('kaki-versi').textContent = 'Versi ' + APP_VERSION;

  siapkanPemasangan();
  siapkanStatusJaringan();
  daftarkanServiceWorker();
  mintaPenyimpananPermanen();

  window.addEventListener('hashchange', render);
  if (!location.hash) location.hash = '#/';
  await render();
}

document.addEventListener('DOMContentLoaded', mulai);
