import React from 'react';
import {
  FaPaw, FaHome, FaCalendarAlt, FaClock, FaUserMd, FaUsers, FaClipboardList,
  FaUserClock, FaSearch, FaHourglassHalf, FaNotesMedical, FaGlobe, FaChartBar,
} from 'react-icons/fa';

// Shared "System" section shown for every role
const systemCommon = [
  { name: 'Home Page', path: '/', icon: <FaGlobe />, end: true },
];

// Sidebar navigation, grouped into labelled sections (MAIN / SYSTEM)
export const sidebarSections = {
  ADMIN: [
    {
      label: 'Main',
      items: [
        { name: 'Dashboard', path: '/admin/dashboard', icon: <FaHome /> },
        { name: 'Pending Doctors', path: '/admin/pending-doctors', icon: <FaUserClock /> },
        { name: 'Users', path: '/admin/users', icon: <FaUsers /> },
        { name: 'Appointments', path: '/admin/appointments', icon: <FaClipboardList /> },
      ],
    },
    {
      label: 'Analytics',
      items: [
        { name: 'Reports', path: '/admin/analytics', icon: <FaChartBar /> },
      ],
    },
    { label: 'System', items: systemCommon },
  ],
  DOCTOR: [
    {
      label: 'Main',
      items: [
        { name: 'Dashboard', path: '/doctor/dashboard', icon: <FaHome /> },
        { name: 'Appointments', path: '/doctor/appointments', icon: <FaCalendarAlt /> },
        { name: 'Patients', path: '/doctor/patients', icon: <FaNotesMedical /> },
        { name: 'Availability', path: '/doctor/availability', icon: <FaClock /> },
        { name: 'Reminders', path: '/doctor/reminders', icon: <FaHourglassHalf /> },
      ],
    },
    {
      label: 'System',
      items: [
        { name: 'My Profile', path: '/doctor/profile', icon: <FaUserMd /> },
        ...systemCommon,
      ],
    },
  ],
  PET_OWNER: [
    {
      label: 'Main',
      items: [
        { name: 'Dashboard', path: '/owner/dashboard', icon: <FaHome /> },
        { name: 'My Pets', path: '/owner/pets', icon: <FaPaw /> },
        { name: 'Appointments', path: '/owner/appointments', icon: <FaCalendarAlt /> },
        { name: 'Find a Vet', path: '/search-doctors', icon: <FaSearch /> },
      ],
    },
    { label: 'System', items: systemCommon },
  ],
};

export const roleLabels = {
  ADMIN: 'Administrator',
  DOCTOR: 'Veterinarian',
  PET_OWNER: 'Pet Owner',
};

