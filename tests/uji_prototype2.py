"""Uji otomatis Prototype 2 — Kelola Nilai Rapor (model PRD).

Fokus:
  FR-07 tabel input nilai Tugas/PTS/PAS,
  FR-08 pengaturan komponen Tugas Harian, PTS opsional, PAS,
  FR-09 hitung otomatis sesuai PRD §4.2,
  FR-10 simpan & bertahan,
  FR-11 validasi nilai 0–100,
  FR-12 salin nilai ke papan klip,
  FR-16 impor ulang menjaga nilai.

Menjalankan server statis lokal lalu memeriksa alur dengan Chrome/Edge
(Playwright). Server memakai port 8766.

Pemakaian:  python tests/uji_prototype2.py
"""
import os
import socket
import subprocess
import sys
import time

PROYEK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURE = os.path.join(PROYEK, "tests", "fixture")
PORT = 8766
BASE = "http://127.0.0.1:%d/" % PORT

gagal = []
langkah_ke = [0]


def langkah(teks):
    langkah_ke[0] += 1
    print("\n[%02d] %s" % (langkah_ke[0], teks), flush=True)


def ok(teks):
    print("     OK  " + teks, flush=True)


def periksa(kondisi, teks):
    if kondisi:
        ok(teks)
    else:
        gagal.append(teks)
        print("  GAGAL  " + teks, flush=True)
    return kondisi


def port_bebas(port):
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) != 0


def mulai_server():
    proses = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=PROYEK,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(60):
        if not port_bebas(PORT):
            return proses
        time.sleep(0.2)
    raise RuntimeError("Server statis tidak dapat dijalankan di port %d" % PORT)


def luncurkan(playwright):
    paksa = os.environ.get("BROWSER_KANAL")
    kanal = (paksa,) if paksa else ("chrome", "msedge")
    for nama in kanal:
        try:
            browser = playwright.chromium.launch(channel=nama, headless=True)
            print("     browser: " + nama, flush=True)
            return browser
        except Exception:
            if paksa:
                raise
    return playwright.chromium.launch(headless=True)


def km_terbuka(halaman):
    return int(halaman.evaluate(
        "(() => new URLSearchParams((location.hash.split('?')[1]||'')).get('km') || 0)()"))


def siapkan_komponen(halaman):
    """Bila belum ada komponen, simpan bawaan Tugas 1 / PTS / PAS."""
    halaman.wait_for_selector("#tombol-simpan, .keadaan-kosong", timeout=8000)
    if halaman.locator(".keadaan-kosong").count():
        halaman.click("a[href^='#/komponen']")
        halaman.wait_for_selector("#simpan-komponen", timeout=8000)
        halaman.click("#simpan-komponen")
    halaman.wait_for_selector(".baris-siswa", timeout=8000)


def impor(halaman, nama_berkas, isi_kelas="", semester=""):
    halaman.goto(BASE + "#/impor")
    halaman.wait_for_selector("#berkas-template", state="attached")
    halaman.set_input_files("#berkas-template", os.path.join(FIXTURE, nama_berkas))
    halaman.wait_for_selector("#area-modal:not([hidden]) #inp-kelas")
    if isi_kelas:
        halaman.fill("#inp-kelas", isi_kelas)
    if semester:
        halaman.fill("#inp-semester", semester)
    halaman.click("#area-modal button:has-text('Simpan')")
    halaman.wait_for_selector("#area-modal[hidden]", state="attached", timeout=8000)


def main():
    from playwright.sync_api import sync_playwright

    server = mulai_server()
    kesalahan_konsol = []

    try:
        with sync_playwright() as pw:
            browser = luncurkan(pw)
            konteks = browser.new_context(
                viewport={"width": 1280, "height": 900},
                accept_downloads=True)
            konteks.grant_permissions(["clipboard-read", "clipboard-write"])
            halaman = konteks.new_page()

            def pada_konsol(pesan):
                if pesan.type != "error":
                    return
                lokasi = pesan.location or {}
                url = lokasi.get("url", "") if isinstance(lokasi, dict) else ""
                if "favicon" in url or "favicon" in pesan.text:
                    return
                if ".well-known" in url or ".well-known" in pesan.text:
                    return
                kesalahan_konsol.append("console: " + pesan.text + (" @ " + url if url else ""))

            halaman.on("pageerror", lambda e: kesalahan_konsol.append("pageerror: " + str(e)))
            halaman.on("console", pada_konsol)

            # ---------------------------------------------------------- 1
            langkah("FR-07/FR-09 — impor, siapkan komponen, tabel Tugas/PTS/PAS")
            impor(halaman, "template_bahasa_indonesia.xlsx", semester="Semester Ganjil")
            siapkan_komponen(halaman)
            km = km_terbuka(halaman)
            periksa(km == 1, "pasangan pertama memakai km=1 (dapat %s)" % km)
            jumlah = halaman.locator(".baris-siswa").count()
            periksa(jumlah == 40, "40 baris siswa di tabel nilai (dapat %d)" % jumlah)
            periksa(halaman.locator("#tombol-simpan").count() == 1, "tombol Simpan Nilai tampil")
            periksa(halaman.locator("#tombol-salin").count() == 1, "tombol Salin Nilai Rapor tampil")
            periksa(halaman.locator("#tombol-ekspor").count() == 0, "tombol Ekspor .xlsx sudah dihapus")
            periksa(halaman.locator(".tautan-nama").count() == 0, "tautan Rinci/halaman siswa sudah dihapus")

            headers = halaman.locator(".tabel-nilai thead th").all_inner_texts()
            periksa("Tugas 1" in headers, "kolom Tugas 1 tampil: %r" % headers)
            periksa("PTS" in headers, "kolom PTS tampil")
            periksa("PAS" in headers, "kolom PAS tampil")
            periksa("HARIAN" not in headers and "UTS" not in headers,
                    "kolom model lama tidak tampil")
            periksa(halaman.locator(".baris-siswa").first.locator(".inp-nilai").count() == 3,
                    "setiap siswa memiliki 3 input nilai")

            # ---------------------------------------------------------- 2
            langkah("FR-08 — pengaturan komponen Tugas/PTS/PAS")
            halaman.goto(BASE + "#/komponen?km=%d" % km)
            halaman.wait_for_selector("#simpan-komponen")
            periksa(halaman.locator(".tugas-baris").count() == 1, "1 komponen tugas bawaan")
            periksa(halaman.input_value("#inp-pts") == "PTS", "nama komponen PTS bawaan")
            periksa(halaman.input_value("#inp-pas") == "PAS", "nama komponen PAS bawaan")
            periksa(halaman.locator(".inp-kb").count() == 0, "input bobot bebas sudah dihapus")

            halaman.click("#tambah-tugas")
            periksa(halaman.locator(".tugas-baris").count() == 2, "baris tugas dapat ditambah")
            halaman.locator(".tugas-baris").last.locator(".inp-tugas").fill("Tugas 2")
            halaman.locator(".tugas-baris").last.locator(".hapus-tugas").click()
            periksa(halaman.locator(".tugas-baris").count() == 1, "baris tugas dapat dihapus")

            halaman.check("#tanpa-pts")
            periksa(halaman.locator("#inp-pts").is_disabled(), "input PTS nonaktif saat Tanpa PTS dicentang")
            halaman.uncheck("#tanpa-pts")
            periksa(halaman.locator("#inp-pts").is_enabled(), "input PTS aktif kembali")

            # ---------------------------------------------------------- 3
            langkah("FR-09 — hitung otomatis dengan PTS (PRD §4.2)")
            kueri = "#/pilih?km=%d" % km
            halaman.goto(BASE + kueri)
            halaman.wait_for_selector(".baris-siswa")
            baris1 = halaman.locator(".baris-siswa").nth(0)
            isi1 = baris1.locator(".inp-nilai")
            isi1.nth(0).fill("100")
            isi1.nth(1).fill("80")
            isi1.nth(2).fill("80")
            sel1 = baris1.locator(".sel-rapor")
            # NT=100, NH=(100+3*80)/4=85, NA=round((85+2*80)/3)=82
            periksa(sel1.inner_text() == "82", "rapor dengan PTS = 82 (dapat %s)" % sel1.inner_text())
            periksa("nilai-oke" in sel1.get_attribute("class"), "rapor lengkap ditandai hijau")

            baris2 = halaman.locator(".baris-siswa").nth(1)
            baris2.locator(".inp-nilai").first.fill("80")
            periksa(baris2.locator(".sel-rapor").inner_text() == "—",
                    "komponen belum lengkap = belum dihitung")

            # ---------------------------------------------------------- 4
            langkah("FR-11 — nilai di luar 0–100 ditolak saat simpan")
            isi1.nth(0).fill("150")
            halaman.click("#tombol-simpan")
            halaman.wait_for_selector(".toast:has-text('di luar 0–100')", timeout=5000)
            periksa(True, "peringatan nilai di luar 0–100 tampil")
            isi1.nth(0).fill("100")
            halaman.click("#tombol-simpan")
            halaman.wait_for_selector(".toast:has-text('Nilai tersimpan')", timeout=5000)
            periksa(True, "nilai tersimpan setelah dikoreksi")

            # ---------------------------------------------------------- 5
            langkah("FR-10 — nilai bertahan setelah muat ulang")
            halaman.reload(wait_until="load")
            halaman.wait_for_selector(".baris-siswa")
            nilai1 = halaman.locator(".baris-siswa").nth(0).locator(".inp-nilai") \
                .evaluate_all("els => els.map(e => e.value)")
            periksa(nilai1 == ["100", "80", "80"], "nilai baris 1 tersimpan: %r" % nilai1)
            periksa(halaman.locator(".baris-siswa").nth(0).locator(".sel-rapor").inner_text() == "82",
                    "rapor baris 1 tetap 82 setelah muat ulang")
            nilai2 = halaman.locator(".baris-siswa").nth(1).locator(".inp-nilai") \
                .evaluate_all("els => els.map(e => e.value)")
            periksa(nilai2 == ["80", "", ""], "nilai sebagian siswa juga tersimpan: %r" % nilai2)

            # ---------------------------------------------------------- 6
            langkah("FR-09/FR-12 — isi seluruh kelas lalu salin nilai rapor")
            halaman.evaluate(
                """(() => {
                    document.querySelectorAll('.baris-siswa').forEach((tr, i) => {
                        const v = [80 + (i % 20), 70 + (i % 25), 90 - (i % 10)];
                        const inps = tr.querySelectorAll('.inp-nilai');
                        inps.forEach((inp, j) => {
                            if (j < v.length) {
                                inp.value = v[j];
                                inp.dispatchEvent(new Event('input', { bubbles: true }));
                            }
                        });
                    });
                })()"""
            )
            halaman.wait_for_timeout(150)
            harapan = halaman.locator(".baris-siswa .sel-rapor").all_inner_texts()
            periksa(len(harapan) == 40 and all(t.isdigit() for t in harapan),
                    "40 nilai rapor terhitung otomatis")

            halaman.click("#tombol-salin")
            halaman.wait_for_selector(".toast:has-text('disalin ke papan klip')", timeout=5000)
            teks_papan = halaman.evaluate("navigator.clipboard.readText()")
            baris_papan = teks_papan.replace("\r\n", "\n").split("\n")
            periksa(baris_papan == harapan, "isian papan klip sama dengan kolom nilai rapor")
            periksa(len(baris_papan) == 40, "40 baris nilai disalin")

            # ---------------------------------------------------------- 7
            langkah("FR-08/FR-09 — PTS opsional mengubah rumus")
            halaman.goto(BASE + "#/komponen?km=%d" % km)
            halaman.wait_for_selector("#simpan-komponen")
            halaman.check("#tanpa-pts")
            halaman.click("#simpan-komponen")
            halaman.wait_for_selector(".baris-siswa", timeout=8000)

            baris1 = halaman.locator(".baris-siswa").nth(0)
            periksa(baris1.locator(".inp-nilai").count() == 2,
                    "tanpa PTS menyisakan input Tugas dan PAS")
            baris1.locator(".inp-nilai").nth(0).fill("100")
            baris1.locator(".inp-nilai").nth(1).fill("80")
            # NT=100, NH=NT=100, NA=round((100+2*80)/3)=87
            periksa(baris1.locator(".sel-rapor").inner_text() == "87",
                    "rapor tanpa PTS = 87 (dapat %s)" % baris1.locator(".sel-rapor").inner_text())
            halaman.click("#tombol-simpan")
            halaman.wait_for_selector(".toast:has-text('Nilai tersimpan')", timeout=5000)

            halaman.goto(BASE + "#/komponen?km=%d" % km)
            halaman.wait_for_selector("#simpan-komponen")
            halaman.uncheck("#tanpa-pts")
            halaman.click("#simpan-komponen")
            halaman.wait_for_selector(".baris-siswa", timeout=8000)
            periksa(halaman.locator(".baris-siswa").first.locator(".inp-nilai").count() == 3,
                    "PTS dapat diaktifkan kembali")

            # ---------------------------------------------------------- 8
            langkah("FR-16 — impor ulang tidak menghapus nilai")
            impor(halaman, "template_bahasa_indonesia.xlsx", semester="Semester Ganjil")
            halaman.wait_for_selector(".baris-siswa")
            periksa(halaman.locator(".baris-siswa").count() == 40, "impor ulang tetap 40 siswa")
            nilai_akhir = halaman.locator(".baris-siswa").nth(0).locator(".inp-nilai") \
                .evaluate_all("els => els.map(e => e.value)")
            periksa(nilai_akhir[0] == "100" and nilai_akhir[-1] == "80",
                    "nilai Tugas/PAS tetap ada setelah impor ulang: %r" % nilai_akhir)

            # ---------------------------------------------------------- 9
            langkah("Tampilan ponsel (390 px) tetap rapi")
            halaman.set_viewport_size({"width": 390, "height": 844})
            for rute, penanda in (("#/pilih?km=%d" % km, "Input Nilai Rapor"),
                                  ("#/komponen?km=%d" % km, "Atur Komponen Penilaian")):
                halaman.goto(BASE + rute)
                halaman.wait_for_selector("h1:has-text('%s')" % penanda)
                lebar = halaman.evaluate(
                    "[document.documentElement.scrollWidth, window.innerWidth]")
                periksa(lebar[0] <= lebar[1] + 1,
                        "%s tidak meluber horizontal (%d <= %d)" % (rute, lebar[0], lebar[1]))
            halaman.set_viewport_size({"width": 1280, "height": 900})

            # ---------------------------------------------------------- 10
            langkah("Tanpa galat JavaScript di sepanjang uji")
            unik = sorted(set(kesalahan_konsol))
            for k in unik:
                print("     ! " + k, flush=True)
            periksa(len(unik) == 0, "%d galat konsol" % len(unik))

            browser.close()
    finally:
        server.terminate()

    print("\n" + "=" * 60)
    if gagal:
        print("HASIL: %d pemeriksaan GAGAL" % len(gagal))
        for g in gagal:
            print("  - " + g)
        return 1
    print("HASIL: semua pemeriksaan lulus")
    return 0


if __name__ == "__main__":
    sys.exit(main())
