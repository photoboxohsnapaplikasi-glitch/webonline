export const TEMA_HARI_BESAR = [
  {
    "id": "normal",
    "nama": "Tema utama"
  },
  {
    "id": "nataru",
    "nama": "Natal & Tahun Baru",
    "variasi": [
      [
        "Snow Letters",
        "Kenangan hangat di akhir tahun.",
        "#a63f48",
        "#fff0e9",
        "snow",
        "❄"
      ],
      [
        "Midnight Celebration",
        "Satu frame, awal yang baru.",
        "#e7c674",
        "#172b35",
        "burst",
        "✦"
      ],
      [
        "Festive Forest",
        "Kumpulkan cerita musim perayaan.",
        "#26715d",
        "#edf4ea",
        "sway",
        "✧"
      ]
    ]
  },
  {
    "id": "ramadan",
    "nama": "Ramadan",
    "variasi": [
      [
        "Moonlit Ramadan",
        "Simpan hangatnya kebersamaan.",
        "#e4c781",
        "#163c38",
        "float",
        "☾"
      ],
      [
        "Lentera Senja",
        "Cerita kecil selepas berbuka.",
        "#a76c30",
        "#fff0d8",
        "sway",
        "lantern"
      ],
      [
        "Emerald Nights",
        "Momen teduh, kenangan utuh.",
        "#32876c",
        "#e8f4ee",
        "twinkle",
        "✦"
      ]
    ]
  },
  {
    "id": "lebaran",
    "nama": "Lebaran",
    "variasi": [
      [
        "Ketupat Garden",
        "Dekatkan hati, satukan frame.",
        "#287c63",
        "#edf5e8",
        "sway",
        "ketupat"
      ],
      [
        "Silaturahmi Gold",
        "Satu foto untuk semua rindu.",
        "#e0c27f",
        "#243d35",
        "float",
        "☾"
      ],
      [
        "Pulang Bersama",
        "Rayakan hangatnya pulang.",
        "#65854e",
        "#fff4dd",
        "rise",
        "ketupat"
      ]
    ]
  },
  {
    "id": "kemerdekaan",
    "nama": "Hari Kemerdekaan",
    "variasi": [
      [
        "Merah Putih",
        "Beda kota, satu Indonesia.",
        "#cf3445",
        "#fff0e9",
        "wave",
        "flag"
      ],
      [
        "Pesta Rakyat",
        "Rayakan cerita kita bersama.",
        "#b52b3f",
        "#fff5dc",
        "snow",
        "▰"
      ],
      [
        "Langit Merdeka",
        "Abadikan semangat hari ini.",
        "#ffe5b8",
        "#922e3b",
        "rise",
        "flag"
      ]
    ]
  },
  {
    "id": "imlek",
    "nama": "Imlek",
    "variasi": [
      [
        "Lantern Festival",
        "Harapan baru dalam satu frame.",
        "#e5bd67",
        "#7b292c",
        "sway",
        "lantern"
      ],
      [
        "Golden Wishes",
        "Simpan momen penuh kehangatan.",
        "#bc4637",
        "#fff0d4",
        "burst",
        "✦"
      ],
      [
        "Blossom Stories",
        "Cerita baru mulai di sini.",
        "#bc4860",
        "#fff1e9",
        "snow",
        "✿"
      ]
    ]
  },
  {
    "id": "valentine",
    "nama": "Valentine",
    "variasi": [
      [
        "Love Letters",
        "Jauh di mata, dekat di frame.",
        "#b83a65",
        "#ffedf2",
        "rise",
        "♡"
      ],
      [
        "Cherry Crush",
        "Foto kecil, sayang yang besar.",
        "#a83047",
        "#fff1e8",
        "float",
        "♥"
      ],
      [
        "Pink Constellation",
        "Kita, dalam satu semesta.",
        "#f6b4cd",
        "#4b2940",
        "twinkle",
        "♡"
      ]
    ]
  }
];
export function pilihanTema(id, variasi=0) {
 const h=TEMA_HARI_BESAR.find(t=>t.id===id);
 if(!h?.variasi)return null;
 const n=Math.max(0,Math.min(2,Number(variasi)||0)), v=h.variasi[n];
 return {id:h.id,nama:h.nama,variasi:n,judul:v[0],sub:v[1],warna:v[2],latar:v[3],motion:v[4],simbol:v[5]};
}
export function temaTerpilih(data={}) {
 const t=data.tema||{};
 if(!t.aktif)return null;
 const now=new Date();
 if(t.mulai&&new Date(t.mulai+'T00:00:00')>now)return null;
 if(t.selesai&&new Date(t.selesai+'T23:59:59')<now)return null;
 return pilihanTema(t.id,t.variasi);
}
export function dekorTema(t) {
 return '<div class="tema-art" aria-hidden="true" data-motion="'+t.motion+'">'+Array.from({length:12},(_,i)=>'<i class="tema-symbol '+(['ketupat','lantern','flag'].includes(t.simbol)?t.simbol:'')+'" style="--i:'+i+';--x:'+((i*37+9)%95)+'%;--y:'+((i*23+7)%85)+'%;--delay:-'+(i*.67)+'s">'+(['ketupat','lantern','flag'].includes(t.simbol)?'':t.simbol)+'</i>').join('')+'</div>';
}
export function terapkanTema(settings) {
 const t=temaTerpilih(settings), b=document.getElementById('seasonBanner');
 if(!b)return;
 if(!t){delete document.body.dataset.tema;b.classList.add('hide');return;}
 document.body.dataset.tema=t.id;
 b.style.setProperty('--tema-accent',t.warna);b.style.setProperty('--tema-bg',t.latar);
 b.className='wrap season-banner tema-scene';
 b.innerHTML=dekorTema(t)+'<div class="tema-copy"><small>'+t.nama+'</small><h2>'+t.judul+'</h2><p>'+t.sub+'</p></div><button type="button" class="tema-pause" aria-pressed="false">Jeda animasi</button>';
 b.querySelector('button').onclick=e=>{const paused=b.classList.toggle('tema-paused');e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'Putar animasi':'Jeda animasi';};
}
