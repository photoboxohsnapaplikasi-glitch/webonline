// ZIP tanpa kompresi: file foto/video sudah terkompresi dan bisa langsung disatukan.
const tulis = (view, offset, value, bytes) => bytes === 2 ? view.setUint16(offset, value, true) : view.setUint32(offset, value, true);
function crc32(data) {
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}
export async function zipFiles(files) {
  const encoder = new TextEncoder(), body = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const [blob, name] of files) {
    const bytes = new Uint8Array(await blob.arrayBuffer()), title = encoder.encode(name), crc = crc32(bytes);
    if (title.length > 65535 || bytes.length > 0xffffffff) throw new Error('File terlalu besar untuk ZIP');
    const local = new Uint8Array(30 + title.length), lv = new DataView(local.buffer);
    tulis(lv, 0, 0x04034b50, 4); tulis(lv, 4, 20, 2); tulis(lv, 14, crc, 4);
    tulis(lv, 18, bytes.length, 4); tulis(lv, 22, bytes.length, 4); tulis(lv, 26, title.length, 2);
    local.set(title, 30); body.push(local, blob);
    const central = new Uint8Array(46 + title.length), cv = new DataView(central.buffer);
    tulis(cv, 0, 0x02014b50, 4); tulis(cv, 4, 20, 2); tulis(cv, 6, 20, 2);
    tulis(cv, 16, crc, 4); tulis(cv, 20, bytes.length, 4); tulis(cv, 24, bytes.length, 4);
    tulis(cv, 28, title.length, 2); tulis(cv, 42, offset, 4); central.set(title, 46);
    directory.push(central); directorySize += central.length; offset += local.length + bytes.length;
  }
  if (files.length > 65535 || offset > 0xffffffff) throw new Error('Arsip ZIP terlalu besar');
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  tulis(ev, 0, 0x06054b50, 4); tulis(ev, 8, files.length, 2); tulis(ev, 10, files.length, 2);
  tulis(ev, 12, directorySize, 4); tulis(ev, 16, offset, 4);
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
