# KilasBooth

Bilik foto online: sendiri, berdua jarak jauh, atau rame-rame (3–4 orang), plus Ruang Karya
(Jelajah Kota 3D, Rakit Bareng, Kaset Suara, Surat, Radio). Situs statis, tanpa proses build.

## Menjalankan di komputer
```
python3 -m http.server 8080
```
Buka http://localhost:8080. Kamera hanya aktif di `localhost` atau `https`.

## Memasang online (GitHub + Vercel)
1. Buat repositori baru di GitHub, unggah seluruh isi folder ini (Add file > Upload files).
2. Di vercel.com: Add New > Project > pilih repositori > Framework Preset **Other** > Deploy.
3. Selesai. Tidak ada perintah build maupun variabel lingkungan.

## Supabase
Dipakai untuk bilik bareng (Realtime), tautan surat/kaset/rakit, radio, sorotan, dan masukan.
Untuk memakai proyek Supabase sendiri:
1. Buat proyek di supabase.com.
2. SQL Editor > tempel isi `supabase/skema.sql` > Run.
3. Project Settings > API: salin **Project URL** dan kunci **anon public** ke `js/config.js`
   (`supabaseUrl`, `supabaseKey`).

## Mengubah isi
- Nama merek, email, Instagram: `js/config.js`
- Menu dan kaki halaman: `js/common.js` (`NAV`, `shell`)
- Gaya strip, bingkai, filter: `js/frames.js`
- Latar virtual: `js/latar.js`
- Warna dan huruf: `css/app.css` (`:root`)
- Kiriman pengguna (sorotan, radio, masukan): tabel `kb_items` di Supabase; hapus baris untuk moderasi.

## Frame Sendiri (berbayar)

- Jalankan `supabase/skema-frame.sql` di SQL Editor Supabase (sekali saja).
- Buka `/admin.html`, buat sandi admin, lalu isi nomor WhatsApp, harga, dan gambar QRIS.
- Developer yang sudah masuk di `/admin.html` memakai `/frame.html` gratis.
- Pengguna lain melihat layar bayar (QRIS + WhatsApp). Setelah bayar, buat kode buka di `/admin.html` dan kirim ke pembeli. Satu kode berlaku untuk satu perangkat; tombol "Lepas" mengizinkan pindah perangkat.
- Frame terbaik berupa PNG dengan lubang transparan di tiap tempat foto.
