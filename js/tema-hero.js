const ornaments = {
  nataru: ['topi-santa', 'pohon-natal'],
  ramadan: ['bulan-ramadan', 'lentera-ramadan'],
  lebaran: ['ketupat-gantung', 'bulan-ramadan'],
  kemerdekaan: ['pita-merdeka', 'merah-putih'],
  imlek: ['lampion-imlek', 'lampion-imlek'],
  valentine: ['hati-valentine', 'hati-valentine'],
  nyepi: ['bulan-ramadan', 'gapura-nyepi'],
  waisak: ['kuncup-waisak', 'kuncup-waisak'],
  iduladha: ['bulan-ramadan', 'bukit-iduladha'],
  batik: ['kipas-batik', 'kipas-batik'],
};

function ornament(file, slot) {
  return `<span class="season-prop ${slot}"><img src="/assets/tema/${file}.webp" alt="" decoding="async"></span>`;
}

export function buatOrnamen(id) {
  const [left, right] = ornaments[id];
  return ornament(left, 'season-prop-left') + ornament(right, 'season-prop-right');
}
