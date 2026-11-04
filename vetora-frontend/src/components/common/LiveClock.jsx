import React, { useEffect, useState } from 'react';
import { FaRegCalendarAlt, FaRegClock } from 'react-icons/fa';
import { formatVisitDate, formatVisitTime } from '../../utils/dateFormat';

const pad = (n) => String(n).padStart(2, '0');

// Today's date + current time, refreshed every 15 seconds
const LiveClock = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const iso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return (
    <div className="flex items-center gap-3 text-sm text-ink-600" title="Today">
      <span className="hidden md:flex items-center gap-1.5">
        <FaRegCalendarAlt className="text-primary-600 text-xs" />
        {formatVisitDate(iso)}
      </span>
      <span className="flex items-center gap-1.5 font-semibold text-ink-800 tabular-nums">
        <FaRegClock className="text-primary-600 text-xs" />
        {formatVisitTime(`${now.getHours()}:${pad(now.getMinutes())}`)}
      </span>
    </div>
  );
};

export default LiveClock;
