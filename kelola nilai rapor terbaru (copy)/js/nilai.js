'use strict';

/* FR-09, FR-11, FR-12 — perhitungan nilai rapor sesuai PRD §4.2,
   validasi kelengkapan, dan salin ke papan klip. */

/* Nilai wajib angka 0–100 atau tanda '-'. Nilai kosong dianggap belum diisi. */
function parseNilaiAngka(nilai) {
  if (nilai === '' || nilai == null) return null;
  const teks = String(nilai).trim();
  if (teks === '-') return '-';
  const angka = Number(teks.replace(/,/g, '.'));
  return Number.isFinite(angka) ? angka : null;
}

function nilaiValidAngka(nilai) {
  return nilai != null && nilai !== '-' && Number.isFinite(nilai) &&
    nilai >= 0 && nilai <= 100;
}

/* Seluruh komponen harus terisi (angka atau '-') agar nilai akhir bisa dihitung. */
function nilaiKomponenLengkap(komponen, nilaiMap) {
  for (const k of komponen) {
    const n = nilaiMap ? nilaiMap[k.id] : null;
    if (n === null || n === undefined) return false;
    if (n === '-') continue;
    if (!nilaiValidAngka(n)) return false;
  }
  return true;
}

function rataRataNilai(list, nilaiMap) {
  let jumlah = 0;
  let banyak = 0;
  for (const k of list) {
    const n = nilaiMap ? nilaiMap[k.id] : null;
    if (n === '-' || n == null) continue;
    jumlah += n;
    banyak++;
  }
  return banyak ? jumlah / banyak : null;
}

/* PRD §4.2:
   NT = rata-rata seluruh tugas
   NH = (1×NT + 3×PTS) / 4, atau NH = NT bila tanpa PTS
   NA = ROUND((1×NH + 2×PAS) / 3)
   Pembulatan hanya dilakukan sekali di tahap akhir. */
function hitungRapor(komponen, nilaiMap) {
  if (!nilaiKomponenLengkap(komponen, nilaiMap)) return null;

  const tugas = komponen.filter(k => k.jenis === 'tugas');
  const pts = komponen.find(k => k.jenis === 'pts');
  const pas = komponen.find(k => k.jenis === 'pas');

  if (!pas) return null;

  const nt = rataRataNilai(tugas, nilaiMap);
  if (nt == null) return null;

  const nilaiPts = pts ? nilaiMap[pts.id] : null;
  const ptsAktif = nilaiPts != null && nilaiPts !== '-';

  const nh = ptsAktif ? (1 * nt + 3 * nilaiPts) / 4 : nt;

  const nilaiPas = nilaiMap[pas.id];
  if (nilaiPas == null || nilaiPas === '-') return null;

  return Math.round((1 * nh + 2 * nilaiPas) / 3);
}

/* Kumpulkan masalah sebelum simpan/salin: kosong atau di luar 0–100.
   barisState: [{ siswa, nilaiMap }] — nilaiMap per komponenId. */
function masalahNilai(komponen, barisState) {
  const masalah = [];

  for (const b of barisState) {
    for (const k of komponen) {
      const n = b.nilaiMap[k.id];
      const namaSiswa = (b.siswa && b.siswa.nama) || b.nisn;
      if (n == null || n === undefined || n === '') {
        masalah.push(namaSiswa + ' — ' + k.nama + ' belum diisi');
      } else if (n === '-') {
        continue;
      } else if (!nilaiValidAngka(n)) {
        masalah.push(namaSiswa + ' — ' + k.nama + ' di luar 0–100 (' + n + ')');
      }
    }
  }

  return masalah;
}

/* Ringkas daftar masalah agar pesan tidak kepanjangan. */
function ringkasMasalah(masalah) {
  const maks = 5;
  if (masalah.length <= maks) return masalah.join('; ');
  const sisa = masalah.length - maks;
  return masalah.slice(0, maks).join('; ') +
    '; dan ' + sisa + ' masalah lainnya';
}

/* ---------- Salin ke clipboard (FR-12) ---------- */

async function salinTeksKePapanKlip(teks) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(teks);
      return;
    } catch (e) { /* lanjut ke cadangan */ }
  }

  const area = document.createElement('textarea');
  area.value = teks;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  const berhasil = document.execCommand('copy');
  area.remove();
  if (!berhasil) throw new Error('Browser tidak mengizinkan akses papan klip.');
}

/* Satu kolom nilai rapor, satu nilai per baris sesuai urutan siswa. */
function teksKolomNilaiRapor(baris) {
  return baris.map(b => b.rapor).join('\n');
}
