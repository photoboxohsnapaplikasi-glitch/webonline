// Ruang waktu-nyata: Supabase Realtime (sinyal + pesan) dan WebRTC mesh (video/suara).
import { CFG } from './config.js';
let sbP;
export function supa() {
  if (!sbP) sbP = import('https://esm.sh/@supabase/supabase-js@2.45.4').then((m) => m.createClient(CFG.supabaseUrl, CFG.supabaseKey, { realtime: { params: { eventsPerSecond: 30 } } }));
  return sbP;
}
export const myId = () => { let v = sessionStorage.getItem('kb_pid'); if (!v) { v = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); sessionStorage.setItem('kb_pid', v); } return v; };

// opts: {create:boolean, cap:number, meta:object, stream:MediaStream|null}
export async function joinRoom(name, opts = {}) {
  const sb = await supa(), id = myId(), handlers = {}, pcs = new Map();
  let stream = opts.stream || null, peers = [], left = false, meta = { ...(opts.meta || {}) };
  const emit = (ev, ...a) => (handlers[ev] || []).forEach((f) => { try { f(...a); } catch (e) { console.error(e); } });
  const ch = sb.channel('kb:' + name, { config: { broadcast: { self: false, ack: false }, presence: { key: id, enabled: true } } });
  const send = (payload) => ch.send({ type: 'broadcast', event: 'm', payload: { from: id, ...payload } });

  function pcFor(pid) {
    if (pcs.has(pid)) return pcs.get(pid);
    const pc = new RTCPeerConnection({ iceServers: CFG.iceServers });
    const st = { pc, polite: id > pid, making: false, ignore: false, pendingIce: [], incoming: Promise.resolve(), remote: new MediaStream() };
    pcs.set(pid, st);
    if (stream) stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onnegotiationneeded = async () => { try { st.making = true; await pc.setLocalDescription(); send({ to: pid, rtc: { d: pc.localDescription } }); } catch (e) { console.warn(e); } finally { st.making = false; } };
    pc.onicecandidate = ({ candidate }) => candidate && send({ to: pid, rtc: { c: candidate } });
    pc.ontrack = (e) => {
      if (!st.remote.getTracks().includes(e.track)) st.remote.addTrack(e.track);
      emit('stream', pid, st.remote);
      e.track.addEventListener('unmute', () => emit('stream', pid, st.remote));
      e.track.addEventListener('ended', () => { st.remote.removeTrack(e.track); emit('stream', pid, st.remote); }, { once: true });
    };
    let reconnectTimer;
    pc.onconnectionstatechange = () => {
      emit('conn', pid, pc.connectionState);
      clearTimeout(reconnectTimer);
      if (pc.connectionState === 'failed') pc.restartIce?.();
      else if (pc.connectionState === 'disconnected') reconnectTimer = setTimeout(() => {
        if (!left && pc.connectionState === 'disconnected') pc.restartIce?.();
      }, 4000);
    };
    if (!st.polite && !stream) { /* tanpa media: buka kanal data agar koneksi tetap terbentuk */ pc.createDataChannel('k'); }
    return st;
  }
  function onRtc(pid, { d, c }) {
    const st = pcFor(pid), pc = st.pc;
    st.incoming = st.incoming.then(async () => {
      if (left || pc.signalingState === 'closed') return;
      if (d) {
        const collide = d.type === 'offer' && (st.making || pc.signalingState !== 'stable');
        st.ignore = !st.polite && collide;
        if (st.ignore) { st.pendingIce.length = 0; return; }
        await pc.setRemoteDescription(d);
        for (const candidate of st.pendingIce.splice(0)) {
          await pc.addIceCandidate(candidate).catch(console.warn);
        }
        if (d.type === 'offer') { await pc.setLocalDescription(); send({ to: pid, rtc: { d: pc.localDescription } }); }
      } else if (c && !st.ignore) {
        if (!pc.remoteDescription) st.pendingIce.push(c);
        else await pc.addIceCandidate(c);
      }
    }).catch(e => console.warn('rtc', e));
  }
  function syncPeers() {
    const s = ch.presenceState(); const list = Object.entries(s).map(([k, v]) => ({ id: k, ...v[0] })).sort((a, b) => (a.at - b.at) || (a.id < b.id ? -1 : 1));
    peers = list; const ids = new Set(list.map((p) => p.id));
    if (opts.rtc !== false) { for (const p of list) if (p.id !== id && !pcs.has(p.id) && id < p.id) pcFor(p.id); }
    for (const [pid, st] of pcs) if (!ids.has(pid)) { st.pc.close(); pcs.delete(pid); emit('gone', pid); }
    emit('peers', list);
  }
  ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload.to && payload.to !== id) return; if (payload.rtc) return onRtc(payload.from, payload.rtc); emit('msg', payload); });
  ch.on('presence', { event: 'sync' }, syncPeers);

  await new Promise((res, rej) => {
    let done = false, grace = null; const to = setTimeout(() => rej(new Error('timeout')), 20000);
    const others = () => Object.entries(ch.presenceState()).map(([k, v]) => ({ id: k, ...v[0] })).filter((p) => p.id !== id);
    const enter = async () => {
      if (done) return; const cur = others();
      // Penggabung: beri jeda singkat, daftar hadir kadang datang sedikit terlambat.
      if (!opts.create && !cur.length) { grace ||= setTimeout(() => { if (!done && !others().length) { done = true; clearTimeout(to); rej(new Error('notfound')); } }, 4000); return; }
      done = true; clearTimeout(to); clearTimeout(grace);
      const cap = cur.find((p) => p.cap)?.cap || opts.cap || 99;
      if (cur.length >= cap) return rej(new Error('full'));
      await ch.track({ at: Date.now(), ...meta, ...(opts.create ? { cap: opts.cap || 99, host: true } : {}) }); res();
    };
    ch.on('presence', { event: 'sync' }, enter);
    ch.subscribe((status) => { if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(to); rej(new Error('connect')); } });
  }).catch(async (e) => { await sb.removeChannel(ch); throw e; });

  return {
    id, send,
    get peers() { return peers; },
    on(ev, f) { (handlers[ev] ||= []).push(f); if (ev === 'peers' && peers.length) f(peers); return this; },
    remote: (pid) => pcs.get(pid)?.remote,
    async update(m) { meta = { ...meta, ...m }; const me = peers.find((p) => p.id === id) || {}; return ch.track({ ...me, ...meta, id: undefined }); },
    setStream(s) { // ganti/menambah media lokal
      for (const { pc } of pcs.values()) { const senders = pc.getSenders(); for (const t of s.getTracks()) { const sd = senders.find((x) => x.track?.kind === t.kind); if (sd) sd.replaceTrack(t); else pc.addTrack(t, s); } }
      stream = s;
    },
    async leave() { if (left) return; left = true; for (const { pc } of pcs.values()) pc.close(); pcs.clear(); try { await ch.untrack(); await sb.removeChannel(ch); } catch { } },
  };
}
