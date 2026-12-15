'use strict';

/* Versi aplikasi. Dinaikkan setiap kali berkas berubah agar service worker
   memperbarui cache. */
const APP_VERSION = '0.5.0-prd-store';

const DB_NAME = 'kelola-nilai-rapor';

const db = new Dexie(DB_NAME);

db.version(1).stores({
  pengguna: 'username',
  kelas: '++id, pengguna, [pengguna+nama]',
  mapel: '++id, nama',
  kelasMapel: '++id, kelasId, mapelId, [kelasId+mapelId]',
  siswa: '[nisn+kelasId], kelasId',
  komponen: '++id, kelasMapelId',
  nilai: '[nisn+komponenId], komponenId'
});

db.version(2).stores({
  pengguna: 'username',
  kelas: '++id, pengguna, [pengguna+nama]',
  mapel: '++id, nama',
  kelasMapel: '++id, kelasId, mapelId, [kelasId+mapelId]',
  siswa: '[nisn+kelasId], kelasId',
  komponen: '++id, kelasMapelId',
  nilai: '[nisn+komponenId], komponenId',
  cadanganTerakhir: 'id'
}).upgrade(tx => {
  return tx.table('kelasMapel').toCollection().modify(km => {
    if (km.caraHitung === undefined) km.caraHitung = 'langsung';
    if (km.pembulatan === undefined) km.pembulatan = 'akhir';
    if (km.aturan === undefined) km.aturan = null;
  });
});

/* Versi 3 — model komponen PRD: Tugas / PTS / PAS + semester kelas. */
db.version(3).stores({
  pengguna: 'username',
  kelas: '++id, pengguna, [pengguna+nama]',
  mapel: '++id, nama',
  kelasMapel: '++id, kelasId, mapelId, [kelasId+mapelId]',
  siswa: '[nisn+kelasId], kelasId',
  komponen: '++id, kelasMapelId',
  nilai: '[nisn+komponenId], komponenId',
  cadanganTerakhir: 'id'
}).upgrade(async tx => {
  await tx.table('kelas').toCollection().modify(k => {
    if (k.semester === undefined) k.semester = '';
  });
  await tx.table('komponen').toCollection().modify(k => {
    if (!k.jenis) k.jenis = tebakJenisKomponen(k.nama);
    if (k.urutan === undefined || k.urutan === null) k.urutan = 0;
  });
});

/* Versi 4 — tambah 7 object store PRD di samping tabel lama, lalu isi
   dengan data hasil migrasi. Tabel lama baru dihapus pada versi 5. */
db.version(4).stores({
  pengguna: 'username',
  kelas: '++id, pengguna, [pengguna+nama]',
  mapel: '++id, nama',
  kelasMapel: '++id, kelasId, mapelId, [kelasId+mapelId]',
  siswa: '[nisn+kelasId], kelasId',
  komponen: '++id, kelasMapelId',
  nilai: '[nisn+komponenId], komponenId',
  cadanganTerakhir: 'id',
  os_kelas: '++id_kelas, nama_kelas, semester',
  os_siswa: 'nisn, id_kelas',
  os_mapel: '++id_mapel, nama_mapel',
  os_kelasMapel: '++id_kelasMapel, id_kelas, id_mapel, [id_kelas+id_mapel]',
  os_komponen: '++id_komponen, id_kelasMapel',
  os_nilai: '++id_nilai, id_komponen, nisn, [nisn+id_komponen]',
  os_cadanganTerakhir: 'id_cadangan'
}).upgrade(async tx => {
  const kelas = await tx.table('kelas').toArray();
  const mapel = await tx.table('mapel').toArray();
  const kelasMapel = await tx.table('kelasMapel').toArray();
  const siswa = await tx.table('siswa').toArray();
  const komponen = await tx.table('komponen').toArray();
  const nilai = await tx.table('nilai').toArray();
  const cadangan = await tx.table('cadanganTerakhir').get(1);

  if (kelas.length) {
    await tx.table('os_kelas').bulkPut(kelas.map(k => ({
      id_kelas: k.id, nama_kelas: k.nama, semester: k.semester || ''
    })));
  }
  if (mapel.length) {
    await tx.table('os_mapel').bulkPut(mapel.map(m => ({
      id_mapel: m.id, nama_mapel: m.nama
    })));
  }
  if (kelasMapel.length) {
    await tx.table('os_kelasMapel').bulkPut(kelasMapel.map(p => ({
      id_kelasMapel: p.id,
      id_kelas: p.kelasId,
      id_mapel: p.mapelId,
      judulAsli: p.judulAsli || '',
      namaBerkas: p.namaBerkas || '',
      dibuat: p.dibuat || null,
      diperbarui: p.diperbarui || p.dibuat || null
    })));
  }
  if (siswa.length) {
    await tx.table('os_siswa').bulkPut(siswa.map(s => ({
      nisn: s.nisn,
      id_kelas: s.kelasId,
      nama_siswa: s.nama,
      urutan: s.urutan
    })));
  }
  if (komponen.length) {
    await tx.table('os_komponen').bulkPut(komponen.map(k => ({
      id_komponen: k.id,
      nama_komponen: k.nama,
      id_kelasMapel: k.kelasMapelId,
      jenis: k.jenis || 'tugas',
      urutan: k.urutan || 0
    })));
  }
  if (nilai.length) {
    await tx.table('os_nilai').bulkAdd(nilai.map(n => ({
      nilai_angka: n.nilai,
      id_komponen: n.komponenId,
      nisn: n.nisn
    })));
  }
  if (cadangan) {
    await tx.table('os_cadanganTerakhir').put({
      id_cadangan: 1, waktu_terakhir: cadangan.waktu
    });
  }
});

/* Versi 5 — hapus tabel lama; hanya 7 object store PRD yang tersisa. */
db.version(5).stores({
  pengguna: null,
  kelas: null,
  mapel: null,
  kelasMapel: null,
  siswa: null,
  komponen: null,
  nilai: null,
  cadanganTerakhir: null,
  os_kelas: '++id_kelas, nama_kelas, semester',
  os_siswa: 'nisn, id_kelas',
  os_mapel: '++id_mapel, nama_mapel',
  os_kelasMapel: '++id_kelasMapel, id_kelas, id_mapel, [id_kelas+id_mapel]',
  os_komponen: '++id_komponen, id_kelasMapel',
  os_nilai: '++id_nilai, id_komponen, nisn, [nisn+id_komponen]',
  os_cadanganTerakhir: 'id_cadangan'
});

function tebakJenisKomponen(nama) {
  const teks = String(nama || '').toUpperCase();
  if (/PTS|UTS|TENGAH/.test(teks)) return 'pts';
  if (/PAS|UAS|AKHIR/.test(teks)) return 'pas';
  return 'tugas';
}

/* ---------- Penyimpanan browser ---------- */

async function mintaPenyimpananPermanen() {
  if (!navigator.storage || !navigator.storage.persist) return 'tidak-didukung';
  try {
    if (await navigator.storage.persisted()) return 'aktif';
    const hasil = await navigator.storage.persist();
    return hasil ? 'aktif' : 'ditolak';
  } catch (e) {
    return 'gagal';
  }
}

async function statusPenyimpanan() {
  if (!navigator.storage || !navigator.storage.persisted) return 'tidak-didukung';
  try {
    return (await navigator.storage.persisted()) ? 'aktif' : 'belum-aktif';
  } catch (e) {
    return 'gagal';
  }
}

/* ---------- Kueri data ---------- */

async function daftarKelas() {
  const kelas = await db.os_kelas.toArray();
  return kelas
    .map(k => ({
      id: k.id_kelas, nama: k.nama_kelas, semester: k.semester || ''
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

async function kelasById(id) {
  const k = await db.os_kelas.get(id);
  return k ? { id: k.id_kelas, nama: k.nama_kelas, semester: k.semester || '' } : null;
}

async function mapelById(id) {
  const m = await db.os_mapel.get(id);
  return m ? { id: m.id_mapel, nama: m.nama_mapel } : null;
}

/* Semua pasangan kelas + mata pelajaran, disertai jumlah siswa dan waktu
   pembaruan terakhir. */
async function daftarKelasMapel() {
  const kelas = await daftarKelas();
  const petaKelas = new Map(kelas.map(k => [k.id, k]));
  const pasangan = await db.os_kelasMapel.toArray();
  const mapel = await db.os_mapel.toArray();
  const petaMapel = new Map(mapel.map(m => [m.id_mapel, m]));

  const milik = pasangan.filter(p => petaKelas.has(p.id_kelas));
  const hasil = [];
  for (const p of milik) {
    const k = petaKelas.get(p.id_kelas);
    const m = petaMapel.get(p.id_mapel);
    if (!m) continue;
    const jmlSiswa = await db.os_siswa.where('id_kelas').equals(k.id).count();
    hasil.push({
      id: p.id_kelasMapel,
      kelasId: k.id,
      kelasNama: k.nama,
      semester: k.semester || '',
      mapelId: m.id_mapel,
      mapelNama: m.nama_mapel,
      judulAsli: p.judulAsli || '',
      namaBerkas: p.namaBerkas || '',
      diperbarui: p.diperbarui || p.dibuat || null,
      jumlahSiswa: jmlSiswa
    });
  }

  hasil.sort((a, b) =>
    a.kelasNama.localeCompare(b.kelasNama, 'id') ||
    a.mapelNama.localeCompare(b.mapelNama, 'id'));

  return hasil;
}

/* Daftar mata pelajaran yang tersedia pada suatu kelas (punya os_kelasMapel). */
async function mapelUntukKelas(kelasId) {
  const km = await db.os_kelasMapel.where('id_kelas').equals(kelasId).toArray();
  if (!km.length) return [];
  const mapel = await db.os_mapel.toArray();
  const peta = new Map(mapel.map(m => [m.id_mapel, m]));
  const hasil = km
    .map(p => peta.get(p.id_mapel))
    .filter(Boolean)
    .map(m => ({ id: m.id_mapel, nama: m.nama_mapel }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  return hasil;
}

async function siswaKelas(kelasId) {
  const daftar = await db.os_siswa.where('id_kelas').equals(kelasId).toArray();
  return daftar
    .map(s => ({ nisn: s.nisn, nama: s.nama_siswa, urutan: s.urutan }))
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama, 'id'));
}

async function cariKelasMapel(kelasId, mapelId) {
  const km = await db.os_kelasMapel
    .where('[id_kelas+id_mapel]').equals([kelasId, mapelId]).first();
  return kelasMapelDariBaris(km);
}

async function kelasMapelById(id) {
  return kelasMapelDariBaris(await db.os_kelasMapel.get(id));
}

async function kelasMapelDariBaris(km) {
  if (!km) return null;
  const [kelas, mapel] = await Promise.all([
    db.os_kelas.get(km.id_kelas),
    db.os_mapel.get(km.id_mapel)
  ]);
  return Object.assign({}, km, {
    id: km.id_kelasMapel,
    kelasId: km.id_kelas,
    mapelId: km.id_mapel,
    kelasNama: kelas ? kelas.nama_kelas : '',
    mapelNama: mapel ? mapel.nama_mapel : ''
  });
}

/* ---------- Komponen dan nilai ---------- */

const KOMPONEN_DEFAULT = [
  { nama: 'Tugas 1', jenis: 'tugas' },
  { nama: 'PTS', jenis: 'pts' },
  { nama: 'PAS', jenis: 'pas' }
];

/* Salinan awal untuk formulir "Atur Komponen Penilaian". */
function komponenDefault() {
  return KOMPONEN_DEFAULT.map((k, i) => ({
    id: null, nama: k.nama, jenis: k.jenis, urutan: i + 1
  }));
}

async function komponenKelasMapel(kelasMapelId) {
  const komp = await db.os_komponen
    .where('id_kelasMapel').equals(kelasMapelId).toArray();
  return komp
    .map(k => ({
      id: k.id_komponen, nama: k.nama_komponen,
      jenis: k.jenis, urutan: k.urutan
    }))
    .sort((a, b) => (a.urutan || 0) - (b.urutan || 0) || a.id - b.id);
}

/* Semua nilai untuk sekumpulan komponen, dikelompokkan per siswa. */
async function nilaiKomponen(komponenIds) {
  if (!komponenIds.length) return new Map();
  const baris = await db.os_nilai.where('id_komponen').anyOf(komponenIds).toArray();
  const peta = new Map();
  for (const r of baris) {
    if (!peta.has(r.nisn)) peta.set(r.nisn, {});
    peta.get(r.nisn)[r.id_komponen] = r.nilai_angka;
  }
  return peta;
}

async function nilaiSiswa(nisn, komponenIds) {
  const semua = await nilaiKomponen(komponenIds);
  return semua.get(nisn) || {};
}

/* Simpan komponen Tugas/PTS/PAS. Komponen yang dihapus ikut menghapus
   nilai terkait. Urutan mengikuti urutan daftar yang dikirim. */
async function simpanKomponen(kelasMapelId, daftar) {
  const daftarBersih = daftar.map((d, i) => ({
    id: d.id ? Number(d.id) : null,
    nama: String(d.nama || '').trim(),
    jenis: ['tugas', 'pts', 'pas'].includes(d.jenis) ? d.jenis : 'tugas',
    urutan: i + 1
  }));

  if (!daftarBersih.length) {
    throw new Error('Setidaknya satu komponen harus diisi.');
  }
  if (daftarBersih.some(d => !d.nama)) {
    throw new Error('Nama setiap komponen wajib diisi.');
  }

  return db.transaction('rw', db.os_komponen, db.os_nilai, async () => {
    const lama = await db.os_komponen
      .where('id_kelasMapel').equals(kelasMapelId).toArray();
    const byId = new Map(lama.map(k => [k.id_komponen, k]));
    const idTerpakai = new Set();

    for (const d of daftarBersih) {
      if (d.id && byId.has(d.id)) {
        idTerpakai.add(d.id);
        await db.os_komponen.update(d.id, {
          nama_komponen: d.nama, jenis: d.jenis, urutan: d.urutan
        });
      } else {
        const idBaru = await db.os_komponen.add({
          id_kelasMapel: kelasMapelId,
          nama_komponen: d.nama,
          jenis: d.jenis,
          urutan: d.urutan
        });
        idTerpakai.add(idBaru);
      }
    }

    for (const k of lama) {
      if (!idTerpakai.has(k.id_komponen)) {
        const nilaiTerkait = await db.os_nilai
          .where('id_komponen').equals(k.id_komponen).toArray();
        await db.os_nilai.bulkDelete(nilaiTerkait.map(n => n.id_nilai));
        await db.os_komponen.delete(k.id_komponen);
      }
    }
  });
}

async function hapusKelasMapel(kelasMapelId) {
  return db.transaction('rw', db.os_kelasMapel, db.os_komponen, db.os_nilai, async () => {
    const km = await db.os_kelasMapel.get(kelasMapelId);
    if (!km) return;
    const komponen = await db.os_komponen
      .where('id_kelasMapel').equals(kelasMapelId).toArray();
    const komponenIds = komponen.map(k => k.id_komponen);
    if (komponenIds.length) {
      const nilaiTerkait = await db.os_nilai
        .where('id_komponen').anyOf(komponenIds).toArray();
      await db.os_nilai.bulkDelete(nilaiTerkait.map(n => n.id_nilai));
      await db.os_komponen.bulkDelete(komponenIds);
    }
    await db.os_kelasMapel.delete(kelasMapelId);
  });
}

async function cariNilai(nisn, komponenId) {
  return db.os_nilai.where('[nisn+id_komponen]').equals([nisn, komponenId]).first();
}

/* Simpan nilai serentak untuk banyak sel. nilai null berarti dihapus. */
async function simpanNilaiKelas(list) {
  const hapus = list.filter(x => x.nilai == null);
  const simpan = list.filter(x => x.nilai != null);

  return db.transaction('rw', db.os_nilai, async () => {
    for (const h of hapus) {
      const ada = await cariNilai(h.nisn, h.komponenId);
      if (ada) await db.os_nilai.delete(ada.id_nilai);
    }
    for (const s of simpan) {
      const ada = await cariNilai(s.nisn, s.komponenId);
      if (ada) {
        await db.os_nilai.update(ada.id_nilai, { nilai_angka: s.nilai });
      } else {
        await db.os_nilai.add({
          nisn: s.nisn, id_komponen: s.komponenId, nilai_angka: s.nilai
        });
      }
    }
  });
}

async function hapusNilaiSiswa(nisn, komponenIds) {
  if (!komponenIds.length) return;
  const terkait = await db.os_nilai
    .where('id_komponen').anyOf(komponenIds)
    .filter(r => r.nisn === nisn)
    .toArray();
  await db.os_nilai.bulkDelete(terkait.map(r => r.id_nilai));
}

/* ---------- Cadangan dan pemulihan ---------- */

async function buatCadangan() {
  const [kelas, mapel, kelasMapel, komponen, siswa, nilai] = await Promise.all([
    db.os_kelas.toArray(),
    db.os_mapel.toArray(),
    db.os_kelasMapel.toArray(),
    db.os_komponen.toArray(),
    db.os_siswa.toArray(),
    db.os_nilai.toArray()
  ]);

  const cadangan = {
    versi: 2,
    appVersi: APP_VERSION,
    dibuat: Date.now(),
    data: {
      os_kelas: kelas,
      os_mapel: mapel,
      os_kelasMapel: kelasMapel,
      os_komponen: komponen,
      os_siswa: siswa,
      os_nilai: nilai
    }
  };

  try {
    await db.os_cadanganTerakhir.put({
      id_cadangan: 1, waktu_terakhir: cadangan.dibuat
    });
  } catch (e) {
    /* abaikan jika tabel belum ada */
  }

  return JSON.stringify(cadangan, null, 2);
}

function dataCadanganPRD(parsed) {
  const d = parsed && parsed.data;
  if (!d) throw new Error('Format berkas cadangan tidak dikenali atau tidak kompatibel.');

  if (parsed.versi === 2) return d;
  if (parsed.versi !== 1) {
    throw new Error('Format berkas cadangan tidak dikenali atau tidak kompatibel.');
  }

  return {
    os_kelas: (d.kelas || []).map(k => ({
      id_kelas: k.id, nama_kelas: k.nama, semester: k.semester || ''
    })),
    os_mapel: (d.mapel || []).map(m => ({
      id_mapel: m.id, nama_mapel: m.nama
    })),
    os_kelasMapel: (d.kelasMapel || []).map(p => ({
      id_kelasMapel: p.id,
      id_kelas: p.kelasId,
      id_mapel: p.mapelId,
      judulAsli: p.judulAsli || '',
      namaBerkas: p.namaBerkas || '',
      dibuat: p.dibuat || null,
      diperbarui: p.diperbarui || p.dibuat || null
    })),
    os_komponen: (d.komponen || []).map(k => ({
      id_komponen: k.id,
      nama_komponen: k.nama,
      id_kelasMapel: k.kelasMapelId,
      jenis: k.jenis || 'tugas',
      urutan: k.urutan || 0
    })),
    os_siswa: (d.siswa || []).map(s => ({
      nisn: s.nisn,
      id_kelas: s.kelasId,
      nama_siswa: s.nama,
      urutan: s.urutan
    })),
    os_nilai: (d.nilai || []).map((n, i) => ({
      id_nilai: i + 1,
      nilai_angka: n.nilai,
      id_komponen: n.komponenId,
      nisn: n.nisn
    }))
  };
}

async function pulihkanCadangan(teks) {
  let parsed;
  try {
    parsed = JSON.parse(teks);
  } catch (e) {
    throw new Error('Berkas cadangan tidak valid (bukan JSON).');
  }

  const d = dataCadanganPRD(parsed);
  const wajib = [
    'os_kelas', 'os_mapel', 'os_kelasMapel',
    'os_komponen', 'os_siswa', 'os_nilai'
  ];
  for (const k of wajib) {
    if (!Array.isArray(d[k])) {
      throw new Error('Berkas cadangan rusak atau tidak lengkap.');
    }
  }

  return db.transaction(
    'rw',
    db.os_kelas, db.os_mapel, db.os_kelasMapel,
    db.os_komponen, db.os_siswa, db.os_nilai, db.os_cadanganTerakhir,
    async () => {
      await Promise.all([
        db.os_kelas.clear(),
        db.os_mapel.clear(),
        db.os_kelasMapel.clear(),
        db.os_komponen.clear(),
        db.os_siswa.clear(),
        db.os_nilai.clear()
      ]);

      if (d.os_kelas.length) await db.os_kelas.bulkPut(d.os_kelas);
      if (d.os_mapel.length) await db.os_mapel.bulkPut(d.os_mapel);
      if (d.os_kelasMapel.length) await db.os_kelasMapel.bulkPut(d.os_kelasMapel);
      if (d.os_komponen.length) await db.os_komponen.bulkPut(d.os_komponen);
      if (d.os_siswa.length) await db.os_siswa.bulkPut(d.os_siswa);
      if (d.os_nilai.length) await db.os_nilai.bulkPut(d.os_nilai);

      try {
        await db.os_cadanganTerakhir.put({
          id_cadangan: 1, waktu_terakhir: Date.now()
        });
      } catch (e) {
        /* abaikan */
      }

      return {
        kelas: d.os_kelas.length,
        mapel: d.os_mapel.length,
        siswa: d.os_siswa.length,
        komponen: d.os_komponen.length,
        nilai: d.os_nilai.length
      };
    }
  );
}

async function waktuCadanganTerakhir() {
  try {
    const rec = await db.os_cadanganTerakhir.get(1);
    return rec ? rec.waktu_terakhir : null;
  } catch (e) {
    return null;
  }
}
