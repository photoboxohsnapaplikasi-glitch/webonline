// Perekam suara sederhana (MediaRecorder).
export function recorder(maxSec = 60, onTick = () => { }) {
  let mr, chunks = [], stream, t0, iv, done;
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  return {
    get active() { return mr?.state === 'recording'; },
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = []; mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      done = new Promise((res) => { mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); clearInterval(iv); res(new Blob(chunks, { type: (mr.mimeType || mime || 'audio/webm').split(';')[0] })); }; });
      mr.start(250); t0 = Date.now();
      iv = setInterval(() => { const s = (Date.now() - t0) / 1000; onTick(s); if (s >= maxSec) this.stop(); }, 200);
    },
    stop() { if (mr?.state === 'recording') mr.stop(); return done; },
    get result() { return done; },
  };
}
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
