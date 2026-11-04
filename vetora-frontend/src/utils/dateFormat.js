// Friendly date / time formatting for appointment lists.
// Input comes from Spring as "YYYY-MM-DD" and "HH:mm:ss" strings.

const parseLocalDate = (value) => {
  if (!value) return null;
  if (Array.isArray(value)) return new Date(value[0], value[1] - 1, value[2]);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// "2026-11-03" -> "Tue, 3 Nov 2026"
export const formatVisitDate = (value) => {
  const d = parseLocalDate(value);
  if (!d) return value || '';
  const weekday = d.toLocaleString('en', { weekday: 'short' });
  const month = d.toLocaleString('en', { month: 'short' });
  return `${weekday}, ${d.getDate()} ${month} ${d.getFullYear()}`;
};

// "14:30:00" -> "2:30 PM"
export const formatVisitTime = (value) => {
  if (!value) return '';
  const raw = Array.isArray(value) ? `${value[0]}:${value[1]}` : String(value);
  const m = /^(\d{1,2}):(\d{2})/.exec(raw);
  if (!m) return raw;
  let h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${suffix}`;
};
