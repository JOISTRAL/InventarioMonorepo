export function paginate<T>(rows: T[], page: number, perPage: number) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * perPage;
  const slice = rows.slice(start, start + perPage);
  return { slice, page: p, pages, total };
}

export function fmt(n: number) {
  try { return new Intl.NumberFormat().format(n); }
  catch { return String(n); }
}

// Umbral por defecto = 5 (puedes cambiarlo al que uses en tu UI)
export function isLowStock(qty: number, threshold = 5) {
  return (qty ?? 0) <= threshold;
}
