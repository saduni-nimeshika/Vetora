// Pure helpers for the admin analytics section (no React / chart dependencies)

// Spring may send LocalDateTime as an ISO string or as [y, m, d, h, mi, s]
export const toDate = (v) => {
  if (!v) return null;
  if (Array.isArray(v)) {
    const [y, m, d, h = 0, mi = 0, s = 0] = v;
    return new Date(y, m - 1, d, h, mi, s);
  }
  // "YYYY-MM-DD" (LocalDate) must be read as a local day, not UTC midnight
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const monthKey = (d) => `${d.getFullYear()}-${d.getMonth()}`;

// The last `n` calendar months ending with the current month (oldest first)
export const buildMonths = (n, now = new Date()) => {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mon = d.toLocaleString('en', { month: 'short' });
    out.push({
      key: monthKey(d),
      date: d,
      label: n > 6 ? `${mon} '${String(d.getFullYear()).slice(2)}` : mon,
    });
  }
  return out;
};

// How many items fall in each month bucket
export const countByMonth = (items, getDate, months, predicate = () => true) => {
  const idx = new Map(months.map((m, i) => [m.key, i]));
  const counts = months.map(() => 0);
  items.forEach((it) => {
    if (!predicate(it)) return;
    const d = getDate(it);
    if (!d) return;
    const i = idx.get(monthKey(d));
    if (i !== undefined) counts[i] += 1;
  });
  return counts;
};

// Current period (the selected months) vs the equally long period before it
export const periodBounds = (months) => {
  const start = months[0].date;
  const prevStart = new Date(start.getFullYear(), start.getMonth() - months.length, 1);
  return { start, prevStart };
};

export const periodCompare = (items, getDate, months, predicate = () => true) => {
  const { start, prevStart } = periodBounds(months);
  let cur = 0;
  let prev = 0;
  items.forEach((it) => {
    if (!predicate(it)) return;
    const d = getDate(it);
    if (!d) return;
    if (d >= start) cur += 1;
    else if (d >= prevStart) prev += 1;
  });
  return { cur, prev };
};

// % change; null when there is no previous data to compare with
export const deltaPct = (cur, prev) => {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
};

export const STATUS_META = [
  { key: 'PENDING', label: 'Pending', color: '#f59e0b' },
  { key: 'APPROVED', label: 'Approved', color: '#3b82f6' },
  { key: 'COMPLETED', label: 'Completed', color: '#10b981' },
  { key: 'REJECTED', label: 'Rejected', color: '#ef4444' },
  { key: 'CANCELLED', label: 'Cancelled', color: '#9ca3af' },
];

export const SPECIES_COLORS = ['#3b82f6', '#10b981', '#ef4444', '#f59e0b', '#8b5cf6'];

// Group pets by species: top 4 + "Other"
export const groupSpecies = (pets) => {
  const map = new Map();
  pets.forEach((p) => {
    const raw = (p.species || 'Other').trim();
    const name = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : 'Other';
    map.set(name, (map.get(name) || 0) + 1);
  });
  const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).reduce((s, [, v]) => s + v, 0);
  if (rest > 0) top.push(['Other', rest]);
  return top.map(([label, value], i) => ({ label, value, color: SPECIES_COLORS[i % SPECIES_COLORS.length] }));
};

// ---------------------------------------------------------------------------
// One-shot computation used by the dashboard chart and the Analytics page
// ---------------------------------------------------------------------------
// apptDateKey: which appointment field decides its month.
//   'createdAt'       -> when it was booked (admin view)
//   'appointmentDate' -> when the visit happens (doctor view)
export const computeAnalytics = (users = [], appointments = [], pets = [], range = 6, apptDateKey = 'createdAt') => {
  const months = buildMonths(range);
  const { start } = periodBounds(months);

  const userDate = (u) => toDate(u.createdAt);
  const apptDate = (a) => toDate(a[apptDateKey]) || toDate(a.createdAt) || toDate(a.appointmentDate);
  const petDate = (p) => toDate(p.createdAt);

  const owners = users.filter((u) => u.role === 'PET_OWNER');
  const doctors = users.filter((u) => u.role === 'DOCTOR');
  const activePets = pets.filter((p) => p.isActive !== false);

  const ownerSeries = countByMonth(owners, userDate, months);
  const doctorSeries = countByMonth(doctors, userDate, months);
  const bookedSeries = countByMonth(appointments, apptDate, months);
  const completedSeries = countByMonth(appointments, apptDate, months, (a) => a.status === 'COMPLETED');

  const regs = periodCompare([...owners, ...doctors], userDate, months);
  const booked = periodCompare(appointments, apptDate, months);
  const newPets = periodCompare(activePets, petDate, months);

  const inPeriod = appointments.filter((a) => {
    const d = apptDate(a);
    return d && d >= start;
  });
  const statusItems = STATUS_META.map((s) => ({
    label: s.label,
    color: s.color,
    value: inPeriod.filter((a) => a.status === s.key).length,
  }));
  const completed = statusItems.find((s) => s.label === 'Completed')?.value || 0;
  const totalInPeriod = inPeriod.length;

  return {
    range,
    months,
    labels: months.map((m) => m.label),
    ownerSeries, doctorSeries, bookedSeries, completedSeries,
    regs, booked, newPets,
    statusItems, completed, totalInPeriod,
    completionRate: totalInPeriod > 0 ? Math.round((completed / totalInPeriod) * 100) : 0,
    speciesItems: groupSpecies(activePets),
    activePetCount: activePets.length,
  };
};

// ---------------------------------------------------------------------------
// CSV report (opens cleanly in Excel / Google Sheets)
// ---------------------------------------------------------------------------
const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const buildCsv = (d) => {
  const rows = [];
  rows.push(['Vetora Analytics Report']);
  rows.push(['Period', `Last ${d.range} months`]);
  rows.push(['Generated', new Date().toLocaleString()]);
  rows.push([]);
  rows.push(['Summary', 'This period', 'Previous period']);
  rows.push(['New registrations', d.regs.cur, d.regs.prev]);
  rows.push(['Appointments booked', d.booked.cur, d.booked.prev]);
  rows.push(['Pets added', d.newPets.cur, d.newPets.prev]);
  rows.push(['Completion rate (%)', d.completionRate]);
  rows.push([]);
  rows.push(['Month', 'Pet owners', 'Doctors', 'Total registrations', 'Appointments booked', 'Appointments completed']);
  d.months.forEach((m, i) => {
    rows.push([
      m.date.toLocaleString('en', { month: 'long', year: 'numeric' }),
      d.ownerSeries[i], d.doctorSeries[i], d.ownerSeries[i] + d.doctorSeries[i],
      d.bookedSeries[i], d.completedSeries[i],
    ]);
  });
  rows.push([]);
  rows.push(['Appointment status (booked in period)', 'Count']);
  d.statusItems.forEach((s) => rows.push([s.label, s.value]));
  rows.push([]);
  rows.push(['Pets by species (all active pets)', 'Count']);
  d.speciesItems.forEach((s) => rows.push([s.label, s.value]));
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
};

export const downloadCsv = (d) => {
  const blob = new Blob([buildCsv(d)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vetora-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};


