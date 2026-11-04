import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { FaUserCheck, FaUserTimes, FaStethoscope, FaUndo } from 'react-icons/fa';
import { formatDoctorName } from '../../utils/doctorName';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const quickReasons = [
  'SLVC registration number could not be verified',
  'Qualifications are incomplete or unclear',
  'Clinic details are missing',
];

const PendingDoctors = () => {
  const [pending, setPending] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [tab, setTab] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    try {
      const [p, r] = await Promise.all([
        api.get('/api/v1/admin/doctors/pending'),
        api.get('/api/v1/admin/doctors/rejected'),
      ]);
      setPending(p.data || []);
      setRejected(r.data || []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast.error('Could not load doctors');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (doctor) => {
    setBusyId(doctor.id);
    try {
      await api.put(`/api/v1/admin/doctors/${doctor.id}/approve`);
      toast.success(`${formatDoctorName(doctor.user?.name)} approved. They can now log in.`);
      await fetchDoctors();
    } catch (error) {
      toast.error('Failed to approve doctor');
    } finally {
      setBusyId(null);
    }
  };

  const openReject = (doctor) => {
    setRejectTarget(doctor);
    setReason('');
  };

  const closeReject = () => {
    if (busyId) return;
    setRejectTarget(null);
    setReason('');
  };

  const confirmReject = async () => {
    if (!rejectTarget || reason.trim().length < 3) return;
    setBusyId(rejectTarget.id);
    try {
      await api.put(`/api/v1/admin/doctors/${rejectTarget.id}/reject?reason=${encodeURIComponent(reason.trim())}`);
      toast.success('Registration rejected. The doctor was e-mailed your reason.');
      setRejectTarget(null);
      setReason('');
      await fetchDoctors();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to reject registration');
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

  const list = tab === 'PENDING' ? pending : rejected;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="w-full">
      <motion.div variants={itemVariants} className="page-header">
        <h1 className="page-title">
          <FaStethoscope className="text-primary-600" /> Doctor Approvals
        </h1>
      </motion.div>

      <motion.div variants={itemVariants} className="flex gap-2 mb-5">
        {[
          { key: 'PENDING', label: 'Pending', count: pending.length },
          { key: 'REJECTED', label: 'Rejected', count: rejected.length },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === t.key ? 'bg-primary-600 text-white shadow-soft' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
            }`}
          >
            {t.label}
            <span className="ml-1 opacity-70">({t.count})</span>
          </button>
        ))}
      </motion.div>

      {list.length === 0 ? (
        <motion.div variants={itemVariants} className="empty-state">
          <FaStethoscope className="text-5xl text-ink-300 mb-3" />
          <p className="text-ink-500">
            {tab === 'PENDING' ? 'No doctors are waiting for approval' : 'No rejected registrations'}
          </p>
        </motion.div>
      ) : (
        <div className="grid gap-4">
          {list.map((doctor) => (
            <motion.div key={doctor.id} variants={itemVariants} className="card">
              <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
                <div>
                  <h3 className="text-lg font-bold text-ink-900">{formatDoctorName(doctor.user?.name)}</h3>
                  <p className="text-ink-500 text-sm">{doctor.user?.email}</p>
                  <div className="mt-2 text-sm text-ink-600 space-y-0.5">
                    <p><span className="text-ink-400">Specialisation:</span> {doctor.specialisation}</p>
                    <p><span className="text-ink-400">Clinic:</span> {doctor.clinicName}</p>
                    <p><span className="text-ink-400">Location:</span> {doctor.city}, {doctor.district}</p>
                    <p><span className="text-ink-400">Qualifications:</span> {doctor.qualifications}</p>
                  </div>

                  {tab === 'REJECTED' && (
                    <div className="mt-3 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                      <p className="font-semibold">Rejected{doctor.rejectedAt ? ` on ${new Date(doctor.rejectedAt).toLocaleDateString()}` : ''}</p>
                      <p className="mt-0.5">Reason: {doctor.rejectionReason || 'No reason recorded'}</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => handleApprove(doctor)}
                    disabled={busyId === doctor.id}
                    className="btn-primary"
                  >
                    {tab === 'REJECTED' ? <><FaUndo /> Approve instead</> : <><FaUserCheck /> Approve</>}
                  </button>
                  {tab === 'PENDING' && (
                    <button
                      onClick={() => openReject(doctor)}
                      disabled={busyId === doctor.id}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50"
                    >
                      <FaUserTimes /> Reject
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Reject window: a reason is required and is e-mailed to the doctor */}
      <AnimatePresence>
        {rejectTarget && (
          <motion.div
            key="reject-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
            onClick={closeReject}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl shadow-elevated w-full max-w-md p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold text-ink-900">Reject this registration?</h3>
              <p className="mt-1 text-sm text-ink-500">
                {formatDoctorName(rejectTarget.user?.name)} ({rejectTarget.user?.email})
              </p>
              <p className="mt-3 text-xs text-ink-500">
                The account is <b>not deleted</b>. The doctor will be e-mailed your reason and cannot log in until you approve
                them. You can reverse this later from the Rejected tab.
              </p>

              <label className="form-label mt-4">Reason (required, sent to the doctor)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {quickReasons.map((r) => (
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
                rows="3"
                maxLength={250}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Tell the doctor what needs to be fixed"
              />

              <div className="mt-5 flex gap-3 justify-end">
                <button type="button" onClick={closeReject} disabled={!!busyId} className="btn-secondary">
                  Go back
                </button>
                <button
                  type="button"
                  onClick={confirmReject}
                  disabled={!!busyId || reason.trim().length < 3}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {busyId ? 'Please wait...' : 'Reject registration'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default PendingDoctors;