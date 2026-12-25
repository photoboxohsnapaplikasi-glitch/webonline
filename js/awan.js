// Penyimpanan awan (Supabase): tautan surat/kaset, radio, sorotan, masukan.
import { supa } from './rt.js';
import { CFG, uid } from './common.js';
export async function putItem(kind, data, id = uid(14)) {
  const sb = await supa(); const { error } = await sb.from('kb_items').insert({ id, kind, data });
  if (error) throw error; return id;
}
// Kabari admin lewat WhatsApp (fungsi server `wa`); gagal pun tidak mengganggu pengunjung.
export function notifWA(id) {
  fetch(CFG.supabaseUrl + '/functions/v1/wa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'masukan', id }), keepalive: true }).catch(() => {});
}
export async function getItem(id) {
  const sb = await supa(); const { data, error } = await sb.rpc('kb_get', { p_id: id });
  if (error) throw error; return data;
}
export async function listItems(kind, limit = 40) {
  const sb = await supa(); const { data, error } = await sb.from('kb_items').select('id,data,created_at').eq('kind', kind).order('created_at', { ascending: false }).limit(limit);
  if (error) throw error; return data || [];
}
// Always fetch the public wall from the database so removals cannot be served from cache.
export async function listPublicSpots(limit = 12) {
  const url = new URL(CFG.supabaseUrl + '/rest/v1/kb_items');
  url.searchParams.set('select', 'id,data,created_at');
  url.searchParams.set('kind', 'eq.sorotan');
  url.searchParams.set('order', 'created_at.desc');
  url.searchParams.set('limit', String(limit));
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { apikey: CFG.supabaseKey, Authorization: `Bearer ${CFG.supabaseKey}` },
  });
  if (!response.ok) throw new Error('Gagal memuat foto yang tayang');
  return response.json();
}
export async function upload(blob, folder = 'u') {
  const sb = await supa(); const ext = (blob.type.split('/')[1] || 'bin').split(';')[0];
  const path = `${folder}/${Date.now().toString(36)}-${uid(10)}.${ext}`;
  const { error } = await sb.storage.from(CFG.bucket).upload(path, blob, { contentType: blob.type.split(';')[0], cacheControl: '31536000' });
  if (error) throw error; return sb.storage.from(CFG.bucket).getPublicUrl(path).data.publicUrl;
}
