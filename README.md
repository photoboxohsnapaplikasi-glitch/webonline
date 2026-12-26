# Long Distance Photobox

Bilik foto online: sendiri, berdua jarak jauh, atau rame-rame (3–4 orang), plus Pojok Seru
(Kota Mini 3D, Susun Bareng, Pesan Suara, Surat, Radio). Situs statis, tanpa proses build.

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
Dipakai untuk bilik bareng (Realtime), link surat/kaset/rakit, radio, sorotan, dan masukan.
Sudah terpasang di proyek Supabase khusus photobox (`phbvqsxoktrrgkuwnopy`, Singapura), terpisah dari proyek QC.
Untuk pindah ke proyek lain:
1. Buat proyek di supabase.com.
2. SQL Editor > jalankan `supabase/skema.sql`, lalu `supabase/skema-frame.sql`.
3. Project Settings > API: salin **Project URL** dan kunci **anon public** ke `js/config.js`
   (`supabaseUrl`, `supabaseKey`).

Untuk mengaktifkan dua unduhan lengkap gratis setelah login Google, jalankan
`supabase/skema-hd-gratis.sql` sekali di SQL Editor proyek Supabase yang dipakai situs.
Jatah akun disimpan di server dan tidak direset tiap bulan; jatah tamu disimpan di browser.

## Mengubah isi
- Cabang, harga cetak, ukuran, Instagram, TikTok, email, WhatsApp, QRIS: dari `/admin.html` (tanpa edit kode). `js/config.js` hanya nilai cadangan.
- Nama merek: `js/config.js`
- Menu dan kaki halaman: `js/common.js` (`NAV`, `shell`)
- Gaya strip, bingkai, filter: `js/frames.js`
- Latar virtual: `js/latar.js`
- Warna dan huruf: `css/app.css` (`:root`)
- Kiriman pengguna (sorotan, radio, masukan): tabel `kb_items` di Supabase; hapus baris untuk moderasi.

## Frame Buatanmu (berbayar)

- Jalankan `supabase/skema-frame.sql` di SQL Editor Supabase (sekali saja).
- Buka `/admin.html`, buat sandi admin, lalu isi nomor WhatsApp, harga, dan gambar QRIS.
- Developer yang sudah masuk di `/admin.html` memakai `/frame.html` gratis.
- Pengguna lain melihat layar bayar (QRIS + WhatsApp). Setelah bayar, buat kode aktivasi di `/admin.html` dan kirim ke pembeli. Satu kode berlaku untuk satu perangkat; tombol "Lepas" mengizinkan pindah perangkat.
- Frame terbaik berupa PNG dengan lubang transparan di tiap tempat foto.

## Trafik web

Jalankan `supabase/skema-trafik.sql` sekali di SQL Editor proyek Supabase situs.
Menu admin **Trafik web** menampilkan kunjungan, perkiraan pengunjung berdasarkan
ID acak browser, dan halaman terpopuler. Data baru terkumpul setelah SQL aktif,
dan rentang tanggal memakai Asia/Jakarta. Pencatatan tidak menyimpan query URL.
Harga akses frame custom dan cetak booth ada di menu **Harga frame & cetak**.
