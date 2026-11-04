import React, { useEffect, useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import api from '../../api/axios';
import {
  FaArrowUp, FaArrowDown, FaMinus, FaUserPlus, FaCalendarPlus, FaPaw, FaCheckCircle,
  FaChartLine, FaPrint, FaFileCsv,
} from 'react-icons/fa';
import SemiDonut from './SemiDonut';
import RegistrationsBar from './RegistrationsBar';
import { OWNER_COLOR, DOCTOR_COLOR, baseOptions } from './chartConfig';
import { computeAnalytics, deltaPct, downloadCsv } from './analyticsUtils';

const RANGES = [
  { months: 3, label: '3 Months' },
  { months: 6, label: '6 Months' },
  { months: 12, label: '12 Months' },
];

const Delta = ({ cur, prev }) => {
  const pct = deltaPct(cur, prev);
  if (pct === null) return <span className="badge bg-primary-50 text-primary-700">New</span>;
  if (pct === 0) return <span className="badge-neutral"><FaMinus className="text-[9px]" /> 0%</span>;
  const up = pct > 0;
  return (
    <span className={up ? 'badge-success' : 'badge-danger'}>
      {up ? <FaArrowUp className="text-[9px]" /> : <FaArrowDown className="text-[9px]" />}
      {Math.abs(pct)}%
    </span>
  );
};

const KpiCard = ({ icon, tint, label, value, cur, prev, sub }) => (
  <div className="card !p-5 print:break-inside-avoid">
    <div className="flex items-start justify-between mb-3">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-base ${tint}`}>{icon}</span>
      {cur !== undefined && <Delta cur={cur} prev={prev} />}
    </div>
    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{label}</p>
    <p className="text-2xl font-extrabold text-ink-900 font-display leading-tight mt-0.5">{value}</p>
    <p className="text-xs text-ink-400 mt-1">{sub}</p>
  </div>
);

const ChartCard = ({ title, subtitle, className = '', children }) => (
  <div className={`card print:break-inside-avoid print:shadow-none ${className}`}>
    <h3 className="font-bold text-ink-900 font-display">{title}</h3>
    <p className="text-xs text-ink-400 mb-4">{subtitle}</p>
    {children}
  </div>
);

const AdminAnalytics = () => {
  const [range, setRange] = useState(6);
  const [loading, setLoading] = useState(true);
  const [raw, setRaw] = useState({ users: [], appointments: [], pets: [] });

  useEffect(() => {
    const load = async () => {
      try {
        const [usersRes, apptRes, petsRes] = await Promise.all([
          api.get('/api/v1/admin/users'),
          api.get('/api/v1/admin/appointments'),
          api.get('/api/v1/owner/pets/admin/all'),
        ]);
        setRaw({
          users: usersRes.data || [],
          appointments: apptRes.data?.appointments || [],
          pets: petsRes.data?.pets || [],
        });
      } catch (error) {
        console.error('Error loading analytics:', error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const d = useMemo(
    () => computeAnalytics(raw.users, raw.appointments, raw.pets, range),
    [raw, range],
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="spinner w-12 h-12" />
      </div>
    );
  }

  const trendChart = {
    labels: d.labels,
    datasets: [
      {
        label: 'Booked', data: d.bookedSeries, borderColor: DOCTOR_COLOR, backgroundColor: 'rgba(59, 130, 246, 0.10)',
        fill: true, tension: 0.35, pointRadius: 3, pointBackgroundColor: DOCTOR_COLOR,
      },
      {
        label: 'Completed', data: d.completedSeries, borderColor: OWNER_COLOR, backgroundColor: 'rgba(16, 185, 129, 0.08)',
        fill: true, tension: 0.35, pointRadius: 3, pointBackgroundColor: OWNER_COLOR,
      },
    ],
  };

  const periodText = `last ${range} months`;
  const compareText = `vs previous ${range} months`;
  const sum = (arr) => arr.reduce((s, v) => s + v, 0);

  return (
    <div className="w-full">
      {/* Print-only report heading */}
      <div className="hidden print:block mb-6 pb-4 border-b border-ink-200">
        <h1 className="text-2xl font-extrabold text-ink-900">Vetora Analytics Report</h1>
        <p className="text-sm text-ink-500 mt-1">
          Period: {periodText} &middot; Generated {new Date().toLocaleString()}
        </p>
      </div>

      {/* Page header + actions */}
      <div className="page-header print:hidden">
        <div>
          <h1 className="page-title"><FaChartLine className="text-primary-600" /> Analytics &amp; Reports</h1>
          <p className="page-subtitle">Monthly sign-ups, bookings and activity across Vetora</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-ink-100 rounded-xl p-1">
            {RANGES.map((r) => (
              <button
                key={r.months}
                type="button"
                onClick={() => setRange(r.months)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  range === r.months ? 'bg-white text-primary-700 shadow-soft' : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => window.print()} className="btn-secondary btn-sm">
            <FaPrint /> Print / PDF
          </button>
          <button type="button" onClick={() => downloadCsv(d)} className="btn-primary btn-sm">
            <FaFileCsv /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <KpiCard
          icon={<FaUserPlus />} tint="bg-blue-100 text-blue-600" label="New Registrations"
          value={d.regs.cur} cur={d.regs.cur} prev={d.regs.prev} sub={compareText}
        />
        <KpiCard
          icon={<FaCalendarPlus />} tint="bg-purple-100 text-purple-600" label="Appointments Booked"
          value={d.booked.cur} cur={d.booked.cur} prev={d.booked.prev} sub={compareText}
        />
        <KpiCard
          icon={<FaPaw />} tint="bg-pink-100 text-pink-600" label="Pets Added"
          value={d.newPets.cur} cur={d.newPets.cur} prev={d.newPets.prev} sub={compareText}
        />
        <KpiCard
          icon={<FaCheckCircle />} tint="bg-primary-100 text-primary-600" label="Completion Rate"
          value={`${d.completionRate}%`} sub={`${d.completed} of ${d.totalInPeriod} booked (${periodText})`}
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <ChartCard
          title="User Registrations"
          subtitle="New pet owners and doctors who signed up each month"
          className="lg:col-span-2"
        >
          <div className="h-72"><RegistrationsBar d={d} /></div>
        </ChartCard>

        <ChartCard title="Appointments by Status" subtitle={`Booked in the ${periodText}`}>
          <SemiDonut items={d.statusItems} centerLabel="Total" emptyText="No appointments yet" />
        </ChartCard>

        <ChartCard
          title="Appointments Trend"
          subtitle="Booked per month, and how many of those were completed"
          className="lg:col-span-2"
        >
          <div className="h-72"><Line data={trendChart} options={baseOptions} /></div>
        </ChartCard>

        <ChartCard title="Pets by Species" subtitle={`${d.activePetCount} active pets registered`}>
          <SemiDonut items={d.speciesItems} centerLabel="Pets" emptyText="No pets yet" />
        </ChartCard>
      </div>

      {/* Monthly breakdown table (the data behind the report) */}
      <div className="card print:break-inside-avoid print:shadow-none">
        <h3 className="font-bold text-ink-900 font-display">Monthly Breakdown</h3>
        <p className="text-xs text-ink-400 mb-4">The numbers behind the charts</p>
        <div className="table-wrap !shadow-none">
          <table className="table-base">
            <thead>
              <tr>
                <th>Month</th>
                <th className="text-right">Pet Owners</th>
                <th className="text-right">Doctors</th>
                <th className="text-right">Total Sign-ups</th>
                <th className="text-right">Booked</th>
                <th className="text-right">Completed</th>
              </tr>
            </thead>
            <tbody>
              {d.months.map((m, i) => (
                <tr key={m.key}>
                  <td className="font-medium text-ink-800">
                    {m.date.toLocaleString('en', { month: 'long', year: 'numeric' })}
                  </td>
                  <td className="text-right tabular-nums">{d.ownerSeries[i]}</td>
                  <td className="text-right tabular-nums">{d.doctorSeries[i]}</td>
                  <td className="text-right tabular-nums font-semibold">{d.ownerSeries[i] + d.doctorSeries[i]}</td>
                  <td className="text-right tabular-nums">{d.bookedSeries[i]}</td>
                  <td className="text-right tabular-nums">{d.completedSeries[i]}</td>
                </tr>
              ))}
              <tr className="bg-ink-50 font-bold text-ink-900">
                <td className="px-4 py-3.5">Total</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{sum(d.ownerSeries)}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{sum(d.doctorSeries)}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{sum(d.ownerSeries) + sum(d.doctorSeries)}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{sum(d.bookedSeries)}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{sum(d.completedSeries)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminAnalytics;

