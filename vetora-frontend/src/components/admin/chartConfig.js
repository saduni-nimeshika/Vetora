import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler);

export const OWNER_COLOR = '#10b981';
export const DOCTOR_COLOR = '#3b82f6';

export const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: {
      position: 'top',
      align: 'end',
      labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, color: '#525c69', font: { size: 12 } },
    },
    tooltip: { backgroundColor: '#1a1d23', padding: 10, cornerRadius: 10 },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#8f99a6' } },
    y: { beginAtZero: true, ticks: { precision: 0, color: '#8f99a6' }, grid: { color: '#eef0f2' }, border: { display: false } },
  },
};
