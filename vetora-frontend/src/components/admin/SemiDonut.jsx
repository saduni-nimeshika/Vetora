import React, { useState } from 'react';

/**
 * Half-donut chart drawn in plain SVG (like the "Appointments by Type" reference),
 * with the total in the middle and a legend underneath showing count + percentage.
 * items: [{ label, value, color }]
 */
const SemiDonut = ({ items, centerLabel = 'Total', emptyText = 'No data yet' }) => {
  const [active, setActive] = useState(null);
  const total = items.reduce((s, i) => s + i.value, 0);

  const cx = 100;
  const cy = 100;
  const r = 78;
  const sw = 26;
  const point = (theta) => [cx + r * Math.cos(theta), cy - r * Math.sin(theta)];
  const arc = (a0, a1) => {
    const [x0, y0] = point(a0);
    const [x1, y1] = point(a1);
    return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };

  // Build the segments left -> right across the top (angle PI -> 0)
  const visible = items.map((it, idx) => ({ ...it, idx })).filter((it) => it.value > 0);
  const gap = visible.length > 1 ? 0.03 : 0;
  let cum = 0;
  const segments = visible.map((it) => {
    const f = it.value / total;
    let a0 = Math.PI - Math.PI * cum - gap / 2;
    let a1 = Math.PI - Math.PI * (cum + f) + gap / 2;
    cum += f;
    if (a0 <= a1) {
      const mid = (a0 + a1) / 2;
      a0 = mid + 0.002;
      a1 = mid - 0.002;
    }
    return { ...it, d: arc(a0, a1) };
  });

  const shown = active !== null ? items[active] : null;

  return (
    <div>
      <svg viewBox="0 0 200 114" className="w-full max-w-[300px] mx-auto block" role="img" aria-label="Distribution chart">
        {/* Track */}
        <path d={arc(Math.PI, 0)} fill="none" stroke="#eef0f2" strokeWidth={sw} />
        {total > 0 &&
          segments.map((s) => (
            <path
              key={s.label}
              d={s.d}
              fill="none"
              stroke={s.color}
              strokeWidth={active === s.idx ? sw + 4 : sw}
              opacity={active === null || active === s.idx ? 1 : 0.45}
              style={{ transition: 'all 150ms ease', cursor: 'pointer' }}
              onMouseEnter={() => setActive(s.idx)}
              onMouseLeave={() => setActive(null)}
            >
              <title>{`${s.label}: ${s.value}`}</title>
            </path>
          ))}
        {total > 0 ? (
          <>
            <text x="100" y="92" textAnchor="middle" fontSize="28" fontWeight="800" className="fill-ink-900">
              {shown ? shown.value : total}
            </text>
            <text x="100" y="107" textAnchor="middle" fontSize="10" className="fill-ink-400">
              {shown ? shown.label : centerLabel}
            </text>
          </>
        ) : (
          <text x="100" y="95" textAnchor="middle" fontSize="11" className="fill-ink-400">
            {emptyText}
          </text>
        )}
      </svg>

      {/* Legend */}
      <ul className="mt-4 space-y-2">
        {items.map((it, idx) => (
          <li
            key={it.label}
            onMouseEnter={() => setActive(idx)}
            onMouseLeave={() => setActive(null)}
            className={`flex items-center gap-2.5 text-sm rounded-lg px-1.5 py-0.5 transition-colors ${
              active === idx ? 'bg-ink-50' : ''
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: it.color }} />
            <span className="text-ink-600 flex-1 truncate">{it.label}</span>
            <span className="font-bold text-ink-800 tabular-nums">{it.value}</span>
            <span className="text-xs text-ink-400 w-10 text-right tabular-nums">
              {total > 0 ? `${Math.round((it.value / total) * 100)}%` : '0%'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SemiDonut;

