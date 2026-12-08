// Oh Snap Photobox → Google Drive. Tempel di script.google.com, lalu Deploy sebagai Web app
// (Execute as: Me, Who has access: Anyone). Kunci diisi otomatis dari halaman admin.
const KUNCI = '__KUNCI__';
const FOLDER_UTAMA = 'Oh Snap Photobox';

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (!KUNCI || p.kunci !== KUNCI) return balas({ ok: false, error: 'kunci salah' });
    const utama = folderUtama();
    if (p.aksi === 'tes') return balas({ ok: true, folder: utama.getId(), nama: FOLDER_UTAMA });
    let f;
    if (p.folderId) f = DriveApp.getFolderById(p.folderId);
    else { f = utama.createFolder(p.folder || ('Sesi ' + new Date().toISOString())); bagikan(f); }
    const file = f.createFile(Utilities.newBlob(Utilities.base64Decode(p.data), p.mime, p.nama));
    bagikan(file);
    return balas({ ok: true, id: file.getId(), folderId: f.getId() });
  } catch (err) {
    return balas({ ok: false, error: String(err) });
  }
}

function folderUtama() {
  const it = DriveApp.getFoldersByName(FOLDER_UTAMA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_UTAMA);
}
function bagikan(x) { try { x.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {} }
function balas(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
// Jalankan sekali dari editor untuk memberi izin akses Drive.
function izinkan() { folderUtama(); }
