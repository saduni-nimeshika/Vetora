import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { FaUsers, FaUserShield, FaStethoscope, FaPaw, FaBan, FaUndo } from 'react-icons/fa';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const roleMeta = {
  ADMIN: { label: 'Admins', icon: <FaUserShield />, badge: 'badge bg-purple-100 text-purple-700', stat: 'bg-purple-100 text-purple-600' },
  DOCTOR: { label: 'Doctors', icon: <FaStethoscope />, badge: 'badge-success', stat: 'bg-emerald-100 text-emerald-600' },
  PET_OWNER: { label: 'Pet Owners', icon: <FaPaw />, badge: 'badge-info', stat: 'bg-blue-100 text-blue-600' },
};
const roleFilters = ['ALL', 'ADMIN', 'DOCTOR', 'PET_OWNER'];

const suspendReasons = [
  'Violation of the terms of use',
  'Suspicious or fraudulent activity',
  'Reported by other users',
];

// The real account state (not a fixed label)
const accountStatus = (u) => {
  if (u.suspended) return { key: 'SUSPENDED', label: 'Suspended', cls: 'badge-danger' };
  if (u.isVerified === false) return { key: 'UNVERIFIED', label: 'E-mail not verified', cls: 'badge-warning' };
  return { key: 'ACTIVE', label: 'Active', cls: 'badge-success' };
};

const UsersList = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | ACTIVE | SUSPENDED
  const [target, setTarget] = useState(null); // user being suspended
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/api/v1/admin/users');
      setUsers(res.data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(() => {
    const c = { ALL: users.length, ADMIN: 0, DOCTOR: 0, PET_OWNER: 0, SUSPENDED: 0 };
    users.forEach((u) => {
      if (c[u.role] !== undefined) c[u.role] += 1;
      if (u.suspended) c.SUSPENDED += 1;
    });
    return c;
  }, [users]);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (statusFilter === 'SUSPENDED') return u.suspended;
        if (statusFilter === 'ACTIVE') return !u.suspended;
        return true;
      }),
    [users, roleFilter, statusFilter]
  );

  const openSuspend = (u) => {
    setTarget(u);
    setReason('');
  };

  const closeSuspend = () => {
    if (busyId) return;
    setTarget(null);
    setReason('');
  };

  const confirmSuspend = async () => {
    if (!target || reason.trim().length < 3) return;
    setBusyId(target.id);
    try {
      const res = await api.put(`/api/v1/admin/users/${target.id}/suspend?reason=${encodeURIComponent(reason.trim())}`);
      toast.success(res.data?.message || 'Account suspended');
      setTarget(null);
      setReason('');
      await fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to suspend account');
    } finally {
      setBusyId(null);
    }
  };

  const reinstate = async (u) => {
    setBusyId(u.id);
    try {
      const res = await api.put(`/api/v1/admin/users/${u.id}/reinstate`);
      toast.success(res.data?.message || 'Account re-activated');
      await fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to re-activate account');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="spinner w-12 h-12" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="w-full">
      <motion.div variants={itemVariants} className="page-header">
        <h1 className="page-title">
          <FaUsers className="text-primary-600" /> All Users ({users.length})
        </h1>
      </motion.div>

      {/* Users split by role, up top */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        {['ADMIN', 'DOCTOR', 'PET_OWNER'].map((role) => (
          <button
            key={role}
            onClick={() => setRoleFilter(roleFilter === role ? 'ALL' : role)}
            className={`stat-card text-left transition-all ${roleFilter === role ? 'ring-2 ring-primary-500' : ''}`}
          >
            <span className={`stat-icon ${roleMeta[role].stat}`}>{roleMeta[role].icon}</span>
            <div>
              <p className="stat-value">{counts[role]}</p>
              <p className="stat-label">{roleMeta[role].label}</p>
            </div>
          </button>
        ))}
      </motion.div>

      {/* Filters: role + account status */}
      <motion.div variants={itemVariants} className="flex flex-wrap gap-2 mb-5">
        {roleFilters.map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              roleFilter === r ? 'bg-primary-600 text-white shadow-soft' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
            }`}
          >
            {r === 'ALL' ? 'All' : roleMeta[r].label}
            <span className="ml-1 opacity-70">({counts[r]})</span>
          </button>
        ))}
        <span className="w-px bg-ink-200 mx-1" />
        {[
          { key: 'ALL', label: 'Any status' },
          { key: 'ACTIVE', label: 'Not suspended' },
          { key: 'SUSPENDED', label: `Suspended (${counts.SUSPENDED})` },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setStatusFilter(f.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              statusFilter === f.key ? 'bg-ink-800 text-white shadow-soft' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </motion.div>

      <motion.div variants={itemVariants} className="card !p-0 overflow-hidden">
        {filteredUsers.length === 0 ? (
          <p className="text-ink-400 text-center py-10">No users in this category</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-ink-50">
                <tr>
                  <th className="p-3 text-left text-sm font-semibold text-ink-500">#</th>
                  <th className="p-3 text-left text-sm font-semibold text-ink-500">Name</th>
                  <th className="p-3 text-left text-sm font-semibold text-ink-500">Email</th>
                  <th className="p-3 text-left text-sm font-semibold text-ink-500">Role</th>
                  <th className="p-3 text-left text-sm font-semibold text-ink-500">Status</th>
                  <th className="p-3 text-right text-sm font-semibold text-ink-500">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, index) => {
                  const st = accountStatus(u);
                  return (
                    <tr key={u.id} className={`border-t border-ink-100 hover:bg-ink-50 ${u.suspended ? 'bg-red-50/40' : ''}`}>
                      <td className="p-3 text-ink-400">{index + 1}</td>
                      <td className="p-3 font-semibold text-ink-800">{u.name}</td>
                      <td className="p-3 text-ink-600">{u.email}</td>
                      <td className="p-3">
                        <span className={`${roleMeta[u.role]?.badge || 'badge-neutral'} w-fit`}>
                          {roleMeta[u.role]?.icon}
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span className={st.cls}>{st.label}</span>
                          {u.role === 'DOCTOR' && u.doctorStatus === 'PENDING' && (
                            <span className="badge-warning">Pending approval</span>
                          )}
                          {u.role === 'DOCTOR' && u.doctorStatus === 'REJECTED' && (
                            <span className="badge-danger">Registration rejected</span>
                          )}
                        </div>
                        {u.suspended && u.suspensionReason && (
                          <p className="text-xs text-ink-400 mt-1 max-w-[260px] leading-snug">
                            Reason: {u.suspensionReason}
                          </p>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {u.role === 'ADMIN' ? (
                          <span className="text-xs text-ink-300">-</span>
                        ) : u.suspended ? (
                          <button
                            onClick={() => reinstate(u)}
                            disabled={busyId === u.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50"
                          >
                            <FaUndo className="text-[10px]" /> Reinstate
                          </button>
                        ) : (
                          <button
                            onClick={() => openSuspend(u)}
                            disabled={busyId === u.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
                          >
                            <FaBan className="text-[10px]" /> Suspend
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Suspend window */}
      <AnimatePresence>
        {target && (
          <motion.div
            key="suspend-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
            onClick={closeSuspend}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl shadow-elevated w-full max-w-md p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold text-ink-900">Suspend this account?</h3>
              <div className="mt-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-600 space-y-1">
                <p><span className="text-ink-400">Name:</span> <b className="text-ink-800">{target.name}</b></p>
                <p><span className="text-ink-400">E-mail:</span> <b className="text-ink-800">{target.email}</b></p>
                <p><span className="text-ink-400">Role:</span> <b className="text-ink-800">{target.role}</b></p>
              </div>
              <ul className="mt-3 text-xs text-ink-500 list-disc pl-4 space-y-0.5">
                <li>They are logged out and cannot log in again until you reinstate them.</li>
                <li>Their upcoming appointments are cancelled and the other person is notified.</li>
                {target.role === 'DOCTOR' && <li>The doctor disappears from search and cannot receive bookings.</li>}
                <li>They receive an e-mail with your reason. Nothing is deleted.</li>
              </ul>

              <label className="form-label mt-4">Reason (required)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {suspendReasons.map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setReason(r)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      reason === r ? 'bg-primary-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <textarea
                className="textarea-field"
                rows="2"
                maxLength={250}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why is this account being suspended?"
              />

              <div className="mt-5 flex gap-3 justify-end">
                <button type="button" onClick={closeSuspend} disabled={!!busyId} className="btn-secondary">
                  Go back
                </button>
                <button
                  type="button"
                  onClick={confirmSuspend}
                  disabled={!!busyId || reason.trim().length < 3}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {busyId ? 'Please wait...' : 'Suspend account'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default UsersList;

