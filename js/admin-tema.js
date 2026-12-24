import { $, esc, toast } from './common.js';
import { TEMA_HARI_BESAR, pilihanTema, dekorTema } from './tema.js';
export function pasangTema({cur,simpan}) {
 const host=$('[data-p="tema"]');
 host.innerHTML = `
   <div class="top">
     <div><h2>Tema hari besar</h2><p class="mute small">Tambahkan dekorasi dan animasi ke beranda dengan warna asli Oh Snap.</p></div>
     <button class="btn pri" id="tmS">Simpan tema</button>
   </div>
   <div class="pnl col">
     <div class="row between">
       <label class="chk"><input type="checkbox" role="switch" id="tmA"> Tampilkan dekorasi di beranda</label>
       <button type="button" class="btn sm" id="tmPause" aria-pressed="false">Jeda animasi</button>
     </div>
     <label class="f" for="tmI">Hari besar</label>
     <select class="inp" id="tmI">${TEMA_HARI_BESAR.map(t => `<option value="${t.id}">${esc(t.nama)}</option>`).join('')}</select>
     <label class="chk hide" id="tmMotionLabel"><input type="checkbox" role="switch" id="tmMotion" checked> Animasi dekorasi Natal</label>
     <div class="tema-grid" id="tmChoices"></div>
     <div class="g2">
       <div><label class="f" for="tmM">Tanggal mulai (opsional)</label><input class="inp" type="date" id="tmM"></div>
       <div><label class="f" for="tmE">Tanggal selesai (opsional)</label><input class="inp" type="date" id="tmE"></div>
     </div>
     <p class="small mute">Kosongkan jadwal untuk langsung tampil setelah disimpan. Jadwal mengikuti tanggal perangkat pengunjung. Perubahan dapat memerlukan hingga 5 menit.</p>
     <p id="tmStatus" role="status"></p>
   </div>`;
 const preview = document.createElement('a');
 preview.className = 'btn sm';
 preview.target = '_blank';
 preview.rel = 'noopener';
 preview.textContent = 'Lihat di beranda ↗';
 $('#tmChoices').after(preview);
 const syncPreview = () => {
   const id = $('#tmI').value;
   preview.classList.toggle('hide', id === 'normal');
   $('#tmMotionLabel').classList.toggle('hide', id !== 'nataru');
   preview.href = '/#tema-preview=' + id + ':' + variasi + (id === 'nataru' && !$('#tmMotion').checked ? ':diam' : '');
 };
 let variasi=0,dirty=false;
 const draw=()=>{const id=$('#tmI').value;$('#tmChoices').innerHTML=id==='normal'?'<p class="mute">Tampilan utama tanpa dekorasi musiman.</p>':[0,1,2].map(n=>{const t=pilihanTema(id,n);return '<button type="button" class="tema-choice" data-variant="'+n+'" aria-pressed="'+(n===variasi)+'"><div class="tema-scene" style="--tema-accent:#421e35;--tema-bg:#fffaf6;--season-color:'+t.warna+';--season-highlight:'+t.latar+'">'+dekorTema(t)+'<div class="tema-copy"><small>'+t.nama+'</small><h3>'+t.judul+'</h3></div></div><span><b>'+t.judul+'</b><small>'+t.sub+'</small><small>'+(n===variasi?'✓ Dipilih':'Pilih desain ini')+'</small></span></button>'}).join('');};
 const load=()=>{if(dirty)return;const t=cur().tema||{};$('#tmI').value=t.id||'normal';variasi=t.variasi||0;$('#tmA').checked=!!t.aktif;$('#tmMotion').checked=t.animasiNatal!==false;$('#tmM').value=t.mulai||'';$('#tmE').value=t.selesai||'';draw();};
 $('#tmI').onchange=()=>{dirty=true;variasi=0;draw();};
 $('#tmChoices').onclick=e=>{const b=e.target.closest('[data-variant]');if(b){dirty=true;variasi=+b.dataset.variant;draw();$('#tmChoices [data-variant="'+variasi+'"]').focus();}};
 ['tmA','tmM','tmE','tmMotion'].forEach(id=>$('#'+id).onchange=()=>{dirty=true;});
 $('#tmPause').onclick=e=>{const paused=host.classList.toggle('tema-paused');e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'Putar animasi':'Jeda animasi';};
 host.addEventListener('change', syncPreview);
 $('#tmChoices').addEventListener('click', syncPreview);
 $('#tmS').onclick = async () => {
   const button = $('#tmS');
   const tema = {
     id: $('#tmI').value,
     aktif: $('#tmA').checked && $('#tmI').value !== 'normal',
     animasiNatal: $('#tmMotion').checked,
     variasi,
     mulai: $('#tmM').value,
     selesai: $('#tmE').value,
   };
   if (tema.aktif && tema.mulai && tema.selesai && tema.mulai > tema.selesai) {
     return toast('Tanggal mulai harus sebelum tanggal selesai');
   }
   button.disabled = true;
   try {
     if (!await simpan({tema})) return toast('Gagal menyimpan');
     cur().tema = tema;
     dirty = false;
     $('#tmA').checked = tema.aktif;
     const judul = pilihanTema(tema.id, variasi)?.judul;
     const pesan = tema.aktif ? `Pengaturan dekorasi ${judul} tersimpan.` : 'Dekorasi beranda dinonaktifkan.';
     $('#tmStatus').textContent = pesan;
     toast(pesan);
   } catch {
     toast('Gagal menyimpan');
   } finally {
     button.disabled = false;
   }
 };
 const refresh = () => { load(); syncPreview(); };
 refresh();
 return refresh;
}
