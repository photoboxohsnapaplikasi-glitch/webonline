import { $, esc, toast } from './common.js';
import { TEMA_HARI_BESAR, pilihanTema, dekorTema } from './tema.js';
export function pasangTema({cur,simpan}) {
 const host=$('[data-p="tema"]');
 host.innerHTML='<div class="top"><div><h2>Tema hari besar</h2><p class="mute small">Pilih satu dari tiga desain, lihat gerakannya, lalu aktifkan.</p></div><button class="btn pri" id="tmS">Simpan tema</button></div><div class="pnl col"><label class="f" for="tmI">Hari besar</label><select class="inp" id="tmI">'+TEMA_HARI_BESAR.map(t=>'<option value="'+t.id+'">'+esc(t.nama)+'</option>').join('')+'</select><div class="row between"><label class="chk"><input type="checkbox" id="tmA"> Aktifkan tema pilihan</label><button type="button" class="btn sm" id="tmPause" aria-pressed="false">Jeda animasi</button></div><div class="tema-grid" id="tmChoices"></div><div class="g2"><div><label class="f" for="tmM">Tanggal mulai (opsional)</label><input class="inp" type="date" id="tmM"></div><div><label class="f" for="tmE">Tanggal selesai (opsional)</label><input class="inp" type="date" id="tmE"></div></div><p class="small mute">Kosongkan tanggal untuk aktivasi langsung. Tema kembali normal setelah tanggal selesai. Jadwal mengikuti tanggal perangkat pengunjung. Perubahan dapat memerlukan hingga 5 menit.</p><p id="tmStatus" role="status"></p></div>';
 const preview = document.createElement('a');
 preview.className = 'btn sm';
 preview.target = '_blank';
 preview.rel = 'noopener';
 preview.textContent = 'Lihat di beranda ↗';
 $('#tmChoices').after(preview);
 const syncPreview = () => {
   const id = $('#tmI').value;
   preview.classList.toggle('hide', id === 'normal');
   preview.href = '/#tema-preview=' + id + ':' + variasi;
 };
 let variasi=0,dirty=false;
 const draw=()=>{const id=$('#tmI').value;$('#tmChoices').innerHTML=id==='normal'?'<p class="mute">Tampilan utama tanpa dekorasi musiman.</p>':[0,1,2].map(n=>{const t=pilihanTema(id,n);return '<button type="button" class="tema-choice" data-variant="'+n+'" aria-pressed="'+(n===variasi)+'"><div class="tema-scene" style="--tema-accent:'+t.warna+';--tema-bg:'+t.latar+'">'+dekorTema(t)+'<div class="tema-copy"><small>'+t.nama+'</small><h3>'+t.judul+'</h3></div></div><span><b>'+t.judul+'</b><small>'+t.sub+'</small><small>'+(n===variasi?'✓ Dipilih':'Pilih desain ini')+'</small></span></button>'}).join('');};
 const load=()=>{if(dirty)return;const t=cur().tema||{};$('#tmI').value=t.id||'normal';variasi=t.variasi||0;$('#tmA').checked=!!t.aktif;$('#tmM').value=t.mulai||'';$('#tmE').value=t.selesai||'';draw();};
 $('#tmI').onchange=()=>{dirty=true;variasi=0;draw();};
 $('#tmChoices').onclick=e=>{const b=e.target.closest('[data-variant]');if(b){dirty=true;variasi=+b.dataset.variant;draw();$('#tmChoices [data-variant="'+variasi+'"]').focus();}};
 ['tmA','tmM','tmE'].forEach(id=>$('#'+id).onchange=()=>{dirty=true;});
 $('#tmPause').onclick=e=>{const paused=host.classList.toggle('tema-paused');e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'Putar animasi':'Jeda animasi';};
 host.addEventListener('change', syncPreview);
 $('#tmChoices').addEventListener('click', syncPreview);
 $('#tmS').onclick=async()=>{const b=$('#tmS'),tema={aktif:$('#tmA').checked,id:$('#tmI').value,variasi,mulai:$('#tmM').value,selesai:$('#tmE').value};if(tema.mulai&&tema.selesai&&tema.mulai>tema.selesai)return toast('Tanggal mulai harus sebelum tanggal selesai');b.disabled=true;try{if(await simpan({tema})){cur().tema=tema;dirty=false;$('#tmStatus').textContent='Tema '+(pilihanTema(tema.id,variasi)?.judul||'utama')+' tersimpan.';toast('Tema tersimpan');}else toast('Gagal menyimpan');}catch{toast('Gagal menyimpan');}finally{b.disabled=false;}};
 const refresh = () => { load(); syncPreview(); };
 refresh();
 return refresh;
}
