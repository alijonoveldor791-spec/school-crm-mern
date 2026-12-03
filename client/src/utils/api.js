export const api = async (path, data, method) => {
  const httpMethod = method || (data ? 'POST' : 'GET');
  const res = await fetch('/api/' + path, {
    method: httpMethod,
    headers: { 'Content-Type': 'application/json' },
    body: data && httpMethod !== 'GET' ? JSON.stringify(data) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'So‘rov bajarilmadi');
  return json;
};

export const fmt = (n) => `${Number(n || 0).toLocaleString('uz-UZ')} so‘m`;

export const fmtNum = (n) => Number(n || 0).toLocaleString('uz-UZ');

export const fmtCompact = (n) => {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)} mlrd`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} mln`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)} ming`;
  return String(v);
};

export const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const calcTeacherSalary = ({ base = 0, hours = 0, norm = 1, bonus = 0, deduction = 0 }) => {
  const safeNorm = Math.max(1, Number(norm) || 1);
  return Math.max(
    0,
    Math.round((Number(base || 0) * Number(hours || 0)) / safeNorm) + Number(bonus || 0) - Number(deduction || 0)
  );
};

export const exportCsvSafe = (filename, headers, rows) => {
  const escapeCell = (val) => {
    const raw = String(val ?? '');
    const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
