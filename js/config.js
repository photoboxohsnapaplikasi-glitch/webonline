// Pengaturan situs. Ubah nilai di sini sesuai kebutuhan Anda.
export const CFG = {
  brand: 'Long Distance Photobox by Oh Snap',
  tagline: 'Jauh di mata, tetap satu frame.',
  email: 'halo@ohsnap.id',
  instagram: 'ohsnap_photobox', tiktok: 'ohsnap_photobox', wa: '6285117548242',
  // Nilai cadangan. Cabang, harga cetak, sosmed, dan WA diatur dari /admin.
  cabang: [{ kode: 'CLP', nama: 'Cilacap' }, { kode: 'MJG', nama: 'Majenang' }, { kode: 'PKL', nama: 'Pekalongan' }, { kode: 'PML', nama: 'Pemalang' }, { kode: 'KDR', nama: 'Kediri' }],
  hargaCetak: 15000, ukuranCetak: '6x4',
  // Supabase: dipakai untuk bilik bareng (waktu-nyata) dan tautan berbagi.
  supabaseUrl: 'https://phbvqsxoktrrgkuwnopy.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoYnZxc3hva3RycmdrdXdub3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MjkxMjMsImV4cCI6MjExMjEwNTEyM30.uPpFBASa1puUQm3I2ZWOGHcyP3PECY5crhFOzbU3BDc',
  // Client ID OAuth Google (publik, bukan rahasia) untuk tombol Sign in with Google.
  googleClientId: '617166025858-rtdnqscktopo1edrak39r846270av4aa.apps.googleusercontent.com',
  bucket: 'kilas-media',
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
};
