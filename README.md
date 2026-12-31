# Long Distance Photobox

Bilik foto online: sendiri, berdua jarak jauh, atau rame-rame (3–4 orang), plus Pojok Seru
(Kota Mini 3D, Susun Bareng, Pesan Suara, Surat, Radio). Situs statis. Halaman Indonesia menjadi sumber untuk versi Inggris saat build.

## Menjalankan di komputer
```
python3 -m http.server 8080
```
Buka http://localhost:8080. Kamera hanya aktif di `localhost` atau `https`.

## Memasang online (GitHub + Vercel)
1. Buat repositori baru di GitHub, unggah seluruh isi folder ini (Add file > Upload files).
2. Di vercel.com: Add New > Project > pilih repositori > Framework Preset **Other** > Deploy.
3. Gunakan setelan di `vercel.json`. Vercel menjalankan `npm run build` dan menyajikan folder `dist`. Hapus pengaturan proyek yang menimpa perintah build atau direktori keluaran jika ada.

## Halaman yang diindeks

Jalankan `npm ci` dan `npm test` dengan Node 24 untuk membangun situs dan memeriksa hasil. Untuk pratinjau lokal dengan URL bersih, arahkan server ke `dist/` dan gunakan aturan di `vercel.json`. Server Python di atas hanya untuk membuka berkas sumber.

- Ubah konten Indonesia di HTML sumber dan padanan Inggris di `js/en.js`. Gunakan jalur relatif antarhalaman agar tautan di /en tetap menuju halaman Inggris. Modul `js/i18n.js` juga menerjemahkan isi dinamis setelah dimuat.
- Tambahkan kedua URL ke `sitemap.xml` hanya untuk halaman publik yang boleh diindeks. Sertakan canonical mandiri dan tautan bahasa timbal balik. Periksa tampilan kedua bahasa dengan JavaScript dinonaktifkan dan diaktifkan.
- Sebelum rilis, uji /en, /en/photobooth-online, /en/paket, perpindahan bahasa dan alur kamera di pratinjau Vercel. Setelah rilis, periksa /photobooth-online dan /paket di Search Console. Kirim ulang sitemap bila Google belum membaca pembaruannya.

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

## Biaya admin per transaksi

Untuk situs yang sudah memakai DOKU, lakukan pembaruan ini sekali. Push ke GitHub saja tidak memperbarui Supabase.

1. Jalankan [skema-biaya-admin.sql](supabase/skema-biaya-admin.sql) di SQL Editor proyek Supabase situs, setelah skema backend dan pembayaran yang sudah ada. Tarif awal Rp0. Invoice lama tidak berubah.
2. Deploy fungsi [bayar](supabase/functions/bayar/index.ts) dari root repo dengan Supabase CLI yang sudah login. Endpoint menerima notifikasi DOKU bertanda tangan dan checkout tamu, jadi gunakan konfigurasi publik yang sama dengan integrasi sebelumnya.

   ```sh
   supabase functions deploy bayar --project-ref phbvqsxoktrrgkuwnopy --no-verify-jwt
   ```

3. Setelah situs diperbarui, buka **Admin → Pembayaran → Biaya admin**. Masukkan rupiah bulat, misalnya `500`, lalu pilih **Simpan biaya admin**. Isi `0` untuk mematikan. Uji pesanan di Sandbox sebelum memakai tarif baru di Production.

Biaya berlaku satu kali per pesanan berbayar di semua metode pembayaran. Total pesanan cetak sudah termasuk biaya meski terdiri dari beberapa lembar. Kolom `kb_bayar.nominal` dan `kb_pesanan.total` adalah total akhir. Subtotal produk sama dengan total dikurangi `biaya_admin`. Tarif tersimpan terpisah dari setelan umum di `kb_setelan.biaya_admin`.

Untuk QRIS manual, isi harga premium dengan satu nominal seperti `Rp10.000`. Jika harga berupa deskripsi, pembeli diminta mengonfirmasi total melalui WhatsApp. Admin tetap perlu memeriksa bukti pembayaran manual.

Uji perhitungan dan permintaan DOKU tanpa transaksi asli dengan `node --test tests/biaya-admin.test.mjs` (Node 24).

## Frame Buatanmu (berbayar)

- Jalankan `supabase/skema-frame.sql` di SQL Editor Supabase (sekali saja).
- Buka `/admin.html`, buat sandi admin, lalu isi nomor WhatsApp, harga, dan gambar QRIS.
- Developer yang sudah masuk di `/admin.html` memakai `/frame.html` gratis.
- Pengguna lain melihat layar bayar (QRIS + WhatsApp). Setelah bayar, buat kode aktivasi di `/admin.html` dan kirim ke pembeli. Satu kode berlaku untuk satu perangkat; tombol "Lepas" mengizinkan pindah perangkat.
- Frame terbaik berupa PNG dengan lubang transparan di tiap tempat foto.

## Trafik web

Jalankan versi terbaru `supabase/skema-trafik.sql` di SQL Editor proyek Supabase LDP. Bila skema lama sudah aktif, jalankan ulang file untuk menambah ringkasan per jam tanpa menghapus riwayat.

Masuk ke backend LDP dan buka **Trafik web**. Pilih **Hari ini** untuk melihat tampilan halaman dan perkiraan jumlah browser per jam dengan pembaruan setiap menit selama tab terlihat. Rentang tanggal memakai WIB. Satu browser bisa tercatat di beberapa jam, sehingga jumlah pengunjung harian dihitung terpisah.

Data mulai terkumpul sejak pencatat kunjungan terpasang dan SQL aktif. Untuk memeriksa pencatatan, kunjungi LDP dari browser yang tidak sedang masuk admin, lalu klik **Muat ulang**. Pencatat memakai ID acak yang disimpan di browser dan hanya mengirim jalur halaman, tanpa query URL.
Harga akses frame custom dan cetak booth ada di menu **Paket & addon**.
