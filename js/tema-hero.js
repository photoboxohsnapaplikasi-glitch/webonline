const ornaments = {
  nataru: ['pohon-natal', 'topi-santa', 'salju-natal'],
  ramadan: ['bulan-ramadan', 'lentera-ramadan', 'bulan-ramadan'],
  lebaran: ['ketupat-gantung', 'mudik-ketupat', 'ketupat-gantung'],
  kemerdekaan: ['pita-merdeka', 'merah-putih', 'pita-merdeka'],
  imlek: ['lampion-imlek', 'lampion-imlek', 'barongsai'],
  valentine: ['hati-valentine', 'surat-valentine', 'hati-valentine'],
  nyepi: ['bulan-ramadan', 'gapura-nyepi', 'bulan-nyepi'],
  waisak: ['kuncup-waisak', 'teratai-waisak', 'kuncup-waisak'],
  iduladha: ['bukit-iduladha', 'bulan-ramadan', 'bukit-iduladha'],
  batik: ['kipas-batik', 'kipas-batik', 'kain-batik'],
};

function ornament(file, slot) {
  return `<span class="season-prop ${slot}"><img src="/assets/tema/${file}.webp" alt="" decoding="async"></span>`;
}

export function buatGantungan(id) {
  const [front, corner, accent] = ornaments[id];
  return `<div class="season-garland">
    <div class="season-cord">${'<i></i>'.repeat(9)}</div>
    ${ornament(front, 'season-hanging season-hanging-first')}
    ${ornament(accent, 'season-hanging season-hanging-second')}
    ${ornament(corner, 'season-hanging season-hanging-third')}
  </div>`;
}

export function buatKolase(id) {
  const [front, corner, accent] = ornaments[id];
  const strips = [[0, 2, 1], [2, 3, 0], [1, 0, 3], [3, 1, 2]]
    .map((poses, index) => `<div class="season-strip season-strip-${index + 1}">
      ${poses.map(pose => `<i class="season-pose season-pose-${pose}"></i>`).join('')}
    </div>`).join('');

  return `<div class="season-collage">${strips}
    ${ornament(corner, 'season-corner')}
    ${ornament(front, 'season-floor')}
    ${ornament(accent, 'season-float')}
  </div>`;
}
