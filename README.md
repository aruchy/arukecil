# AruKecil PWA (v1)

Aplikasi PWA offline-first lokal untuk mencatat profil anak, pertumbuhan (kurva referensi WHO), perkembangan (milestone CDC/KPSP + ide stimulasi), imunisasi (jadwal referensi IDAI/Buku KIA), kesehatan, kebiasaan harian dan kebutuhan, serta linimasa memori anak.

Seluruh data tersimpan lokal di browser perangkat (IndexedDB) tanpa akun, tanpa server, dan tanpa mengirim data anak ke internet.

## Daftar File Inti

- `index.html`: Shell aplikasi dan seluruh layar (Beranda, Tumbuh, Kembang, Sehat, Memori, Harian & Kebutuhan, Profil).
- `styles.css`: Token warna terang/gelap, layout mobile-first 390px + desktop max 720px, animasi GPU, dan stylesheet cetak 1 halaman (`@media print`).
- `data.js`: Referensi statis pita WHO (BB/TB 0 sampai 60 bulan), checklist milestone CDC/KPSP, jadwal referensi imunisasi IDAI/Buku KIA, ide stimulasi rumah, dan builder data contoh opsional.
- `db.js`: Wrapper IndexedDB (`arukecil-db`), hash password lokal SHA-256 bergaram, kompresor foto kanvas lokal, serta export/import JSON backup dengan validasi skema.
- `app.js`: Logika UI, grafik SVG interaktif, CRUD seluruh fitur, dan registrasi Service Worker.
- `sw.js`: Service Worker cache-first (`arukecil-shell-v1`) dengan `skipWaiting`, `clients.claim`, dan pembersihan cache lama otomatis.
- `manifest.webmanifest` & `icons/`: Manifest installable PWA (`name: "AruKecil"`, ikon 192px, 512px, maskable, dan Apple touch icon 180px).

## Menjalankan Secara Lokal

Service Worker membutuhkan konteks aman (`https://` atau `http://localhost`). Jangan membuka `index.html` langsung lewat `file://`.

```bash
cd /root/aruna-profile-pwa
python3 -m http.server 8765
```

Buka `http://localhost:8765/` di browser.

## Catatan Keamanan Password Gate

Saat pertama kali dibuka, aplikasi meminta Anda membuat password lokal (minimal 4 karakter). Password di-hash menggunakan SHA-256 dengan garam acak di browser (`localStorage` + `IndexedDB`). Setelah satu kali berhasil masuk di perangkat tersebut, aplikasi tidak akan menanyakan ulang sampai Anda menekan tombol **Kunci sekarang** di halaman Profil.

Catatan jujur: fitur ini adalah **kunci layar lokal di sisi antarmuka saja**, bukan enkripsi terhadap isi database IndexedDB di browser. Untuk memindahkan data antar HP atau berjaga-jaga dari pembersihan data browser, gunakan tombol **Export JSON** secara berkala.

## Rencana Deploy ke GitHub Pages (Nanti)

Target deploy yang direncanakan: `https://aruchy.github.io/arukecil/`

1. Pastikan seluruh path pada `index.html`, `manifest.webmanifest`, dan `sw.js` tetap relatif (`./`) agar berjalan mulus di subpath `/arukecil/`.
2. Saat mengunggah perubahan ke repositori `arukecil` (branch `main` atau `gh-pages`), pastikan seluruh file berikut ikut terunggah:
   `index.html`, `styles.css`, `data.js`, `db.js`, `app.js`, `sw.js`, `manifest.webmanifest`, dan folder `icons/`.
3. **Aturan wajib setiap kali mengubah file shell (`index.html`, `styles.css`, `data.js`, `db.js`, `app.js`):** naikkan versi `CACHE_NAME` di `sw.js` (misal dari `arukecil-shell-v1` ke `arukecil-shell-v2`) sebelum commit/deploy agar klien yang sudah terpasang menerima pembaruan.
4. Setelah deploy aktif di Pages, buka sekali dalam kondisi online, tunggu Service Worker aktif, lalu uji muat ulang dalam kondisi Airplane Mode.

## Catatan & Batasan Medis

- Kurva WHO, checklist milestone CDC/KPSP, dan jadwal imunisasi IDAI/Buku KIA ditampilkan hanya sebagai **referensi pengingat umum**, bukan alat diagnosis medis.
- Tidak ada data anak yang dikarang atau disimpan permanen secara bawaan. Tombol **Muat data contoh** hanya opsional dan dapat dihapus kapan saja.
