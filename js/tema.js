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
  }, {
    id: 'nyepi',
    nama: 'Nyepi',
    variasi: [
      ['Langit Hening', 'Bintang berpendar perlahan.', '#7779a8', '#e5e7f9', 'twinkle', '✦'],
      ['Bulan Caka', 'Bulan sabit melayang pelan.', '#865cab', '#ebdff4', 'float', '☾'],
      ['Siluet Fajar', 'Siluet gunung muncul perlahan.', '#527887', '#c1dbe1', 'unfold', 'mountain'],
    ],
  }, {
    id: 'waisak',
    nama: 'Waisak',
    variasi: [
      ['Teratai Mekar', 'Kelopak teratai terbuka perlahan.', '#a95686', '#f4cfe0', 'unfold', 'lotus'],
      ['Cahaya Lentera', 'Lentera kecil berayun lembut.', '#ae7430', '#f5dda4', 'sway', 'lantern'],
      ['Embun Pagi', 'Titik cahaya berpendar di sekitar teratai.', '#7770a7', '#e9def7', 'twinkle', '✧'],
    ],
  }, {
    id: 'iduladha',
    nama: 'Iduladha',
    variasi: [
      ['Bulan Zulhijah', 'Bulan sabit melayang di atas perbukitan.', '#7f622b', '#f3dfaa', 'float', '☾'],
      ['Bukit Fajar', 'Siluet bukit muncul saat fajar.', '#4f8062', '#c9dfc0', 'unfold', 'mountain'],
      ['Cahaya Takbir', 'Kilau lembut di sela ornamen geometris.', '#438377', '#c3e3d5', 'twinkle', '✦'],
    ],
  }, {
    id: 'batik',
    nama: 'Hari Batik Nasional',
    variasi: [
      ['Kawung Sogan', 'Ornamen kawung terbuka perlahan.', '#985832', '#ecd0a2', 'unfold', 'kawung'],
      ['Kawung Pesisir', 'Motif melayang pelan di tepi foto.', '#267481', '#c5ebe3', 'float', 'kawung'],
      ['Kawung Senja', 'Pola kawung berpendar bergantian.', '#a34d62', '#efc0d1', 'twinkle', 'kawung'],
    ],
  }
];
export function pilihanTema(id, variasi=0) {
 const h=TEMA_HARI_BESAR.find(t=>t.id===id);
 if(!h?.variasi)return null;
 const n = [0, 1, 2].includes(Number(variasi)) ? Number(variasi) : 0;
 const v = h.variasi[n];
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
 const shape = ['ketupat', 'lantern', 'flag', 'mountain', 'lotus', 'kawung'].includes(t.simbol);
 const symbols = Array.from({length:12}, (_, i) => {
   const x = (i * 37 + 9) % 95;
   const y = (i * 23 + 7) % 85;
   return `<i class="tema-symbol ${shape ? t.simbol : ''}" style="--x:${x}%;--y:${y}%;--delay:${i * -.67}s">${shape ? '' : t.simbol}</i>`;
 });
 return `<div class="tema-art" aria-hidden="true" data-motion="${t.motion}">${symbols.join('')}</div>`;
}
export function terapkanTema(settings) {
 const preview = /^#tema-preview=([a-z]+):([0-2])$/.exec(location.hash);
 const theme = preview ? pilihanTema(preview[1], preview[2]) : temaTerpilih(settings);
 const hero = document.querySelector('.hero');
 const stage = hero?.querySelector('.stage');
 if (!theme || !stage) return;
 const en = document.documentElement.lang === 'en';
 const body = document.body;
 body.dataset.tema = theme.id;
 body.dataset.temaVariant = theme.variasi;

 const trim = document.createElement('div');
 trim.className = 'season-trim';
 trim.setAttribute('aria-hidden', 'true');
 trim.innerHTML = '<div class="season-garland"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
 hero.prepend(trim);

 const scene = document.createElement('div');
 scene.className = 'season-scenery';
 scene.setAttribute('aria-hidden', 'true');
 for (const decoration of [trim, scene]) {
   decoration.style.setProperty('--season-color', theme.warna);
   decoration.style.setProperty('--season-highlight', theme.latar);
 }
 scene.innerHTML = dekorTema(theme) +
   '<div class="season-print season-print-left"></div><div class="season-print season-print-right"></div>' +
   '<div class="season-ornament season-ornament-left"></div><div class="season-ornament season-ornament-right"></div>';
 stage.prepend(scene);
 if (theme.id === 'nataru') {
   const train = document.createElement('span');
   train.className = 'season-santa-train';
   train.innerHTML = '<img src="/assets/tema/santa-express.webp" alt="" width="600" height="300"><i></i>';
   scene.append(train);
   if ('IntersectionObserver' in window) {
     const observer = new IntersectionObserver(([entry]) => {
       if (!entry.isIntersecting) return;
       train.classList.add('season-train-playing');
       observer.disconnect();
     }, {threshold: .85});
     observer.observe(train);
   } else {
     train.classList.add('season-train-playing');
   }
 }

 const control = document.createElement('div');
 control.className = 'season-controls';
 const label = document.createElement('span');
 label.textContent = theme.judul;
 const button = document.createElement('button');
 button.type = 'button';
 button.setAttribute('aria-pressed', 'false');
 button.textContent = en ? 'Pause seasonal motion' : 'Jeda animasi tema';
 button.onclick = () => {
   const paused = hero.classList.toggle('tema-paused');
   button.setAttribute('aria-pressed', String(paused));
 };
 if (preview) {
   const exit = document.createElement('a');
   exit.href = location.pathname;
   exit.textContent = en ? 'Exit preview' : 'Keluar dari pratinjau';
   label.textContent = (en ? 'Preview · ' : 'Pratinjau · ') + theme.judul;
   control.append(exit);
 }
 control.prepend(label, button);
 hero.querySelector('.trust').after(control);
}
