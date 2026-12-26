export async function uploadBatch(files, status, saveFile) {
  let added = 0;
  const failures = [];
  for (const [index, file] of files.entries()) {
    status.textContent = `Memproses ${index + 1} dari ${files.length} file · ${file.name}`;
    try {
      const result = await saveFile(file);
      added += result.added;
      failures.push(...(result.failures || []));
    } catch {
      failures.push(file.name);
    }
  }
  return { added, failures };
}

export function showBatchResult(status, { added, failures }, label, nextStep = '') {
  status.textContent = `${added} ${label} ditambahkan.${added && nextStep ? ' ' + nextStep : ''}`;
  if (!failures.length) return;
  const details = document.createElement('details');
  details.className = 'small';
  const summary = document.createElement('summary');
  summary.textContent = `${failures.length} gagal ditambahkan`;
  const list = document.createElement('ul');
  for (const name of failures) {
    const item = document.createElement('li');
    item.textContent = name;
    list.append(item);
  }
  details.append(summary, list);
  status.append(details);
}
