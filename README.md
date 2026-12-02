# RAPI Kabupaten Bireuen — Documentation & Information Center

Prototype website mobile-friendly untuk pusat dokumentasi dan informasi kegiatan RAPI Kabupaten Bireuen.

## Isi paket
- `index.html` — halaman publik.
- `admin.html` — dashboard prototipe untuk menerbitkan, mengedit, dan menghapus dokumentasi.
- `style.css`, `app.js`, `admin.js` — tampilan dan fungsi.
- `assets/logo-rapi-bireuen.jpg` — logo resmi yang diberikan, digunakan apa adanya.
- `assets/dirgahayu-rapi-46.jpg` — materi visual HUT RAPI ke-46 yang diberikan.

## Menjalankan
1. Ekstrak ZIP.
2. Buka `index.html` di browser untuk melihat website.
3. Buka `admin.html` atau tekan tombol **Ruang Admin** untuk mengelola dokumentasi.
4. Tambahkan judul, kategori, tanggal, lokasi, keterangan, dan foto; lalu terbitkan.

## Catatan penting prototipe
Versi ini adalah frontend prototipe. Data admin disimpan di `localStorage` browser/perangkat yang digunakan. Artinya, publikasi belum otomatis tampil di perangkat pengunjung lain dan belum ada akun/login admin. Ekspor JSON tersedia sebagai cadangan. Untuk peluncuran online, tahap berikutnya adalah backend Cloudflare (Pages + Worker + D1 + R2), autentikasi admin, dan penyimpanan foto terpusat.

## Identitas visual
Warna utama hijau, putih, hitam, dengan aksen emas. Logo RAPI Kabupaten Bireuen yang diberikan dipakai sebagai logo dan favicon, tidak diganti.
