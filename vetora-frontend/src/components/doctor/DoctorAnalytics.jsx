import React, { useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { FaChartLine, FaArrowUp, FaArrowDown, FaMinus } from 'react-icons/fa';
import SemiDonut from '../admin/SemiDonut';
import { baseOptions, OWNER_COLOR, DOCTOR_COLOR } from '../admin/chartConfig';
import { computeAnalytics, deltaPct } from '../admin/analyticsUtils';

const RANGES = [
  { months: 3, label: '3M' },
  { months: 6, label: '6M' },
  { months: 12, label: '12M' },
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

// Monthly activity for the logged-in doctor, based on the visit date of each appointment
const DoctorAnalytics = ({ appointments = [] }) => {
  const [range, setRange] = useState(6);
  const d = useMemo(
    () => computeAnalytics([], appointments, [], range, 'appointmentDate'),
    [appointments, range],
  );

  const chart = {
    labels: d.labels,
    datasets: [
      {
        label: 'Scheduled', data: d.bookedSeries, borderColor: DOCTOR_COLOR, backgroundColor: 'rgba(59, 130, 246, 0.10)',
        fill: true, tension: 0.35, pointRadius: 3, pointBackgroundColor: DOCTOR_COLOR,
      },
      {
        label: 'Completed', data: d.completedSeries, borderColor: OWNER_COLOR, backgroundColor: 'rgba(16, 185, 129, 0.08)',
        fill: true, tension: 0.35, pointRadius: 3, pointBackgroundColor: OWNER_COLOR,
      },
    ],
  };

  return (
    <div className="grid lg:grid-cols-3 gap-4 mb-6">
      <div className="card lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-ink-900 font-display flex items-center gap-2">
              <FaChartLine className="text-primary-600" /> Monthly Appointments
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-400">
              <span><b className="text-ink-700">{d.booked.cur}</b> in the last {range} months</span>
              <Delta cur={d.booked.cur} prev={d.booked.prev} />
              <span>&middot; {d.completionRate}% completed</span>
            </div>
          </div>
          <div className="inline-flex bg-ink-100 rounded-xl p-1">
            {RANGES.map((r) => (
              <button
                key={r.months}
                type="button"
                onClick={() => setRange(r.months)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  range === r.months ? 'bg-white text-primary-700 shadow-soft' : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="h-64"><Line data={chart} options={baseOptions} /></div>
      </div>

      <div className="card">
        <h3 className="font-bold text-ink-900 font-display">Appointments by Status</h3>
        <p className="text-xs text-ink-400 mb-4">Visits in the last {range} months</p>
        <SemiDonut items={d.statusItems} centerLabel="Total" emptyText="No appointments yet" />
      </div>
    </div>
  );
};

export default DoctorAnalytics;
