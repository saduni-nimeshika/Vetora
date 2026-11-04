import React from 'react';
import { Bar } from 'react-chartjs-2';
import { OWNER_COLOR, DOCTOR_COLOR, baseOptions } from './chartConfig';

// Stacked monthly sign-ups (pet owners + doctors). `d` comes from computeAnalytics().
const options = {
  ...baseOptions,
  scales: {
    ...baseOptions.scales,
    x: { ...baseOptions.scales.x, stacked: true },
    y: { ...baseOptions.scales.y, stacked: true },
  },
};

const RegistrationsBar = ({ d }) => {
  const data = {
    labels: d.labels,
    datasets: [
      { label: 'Pet Owners', data: d.ownerSeries, backgroundColor: OWNER_COLOR, borderRadius: 6, maxBarThickness: 34 },
      { label: 'Doctors', data: d.doctorSeries, backgroundColor: DOCTOR_COLOR, borderRadius: 6, maxBarThickness: 34 },
    ],
  };
  return <Bar data={data} options={options} />;
};

export default RegistrationsBar;
