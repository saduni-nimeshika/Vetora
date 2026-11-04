import React, { useState } from 'react';
import { formatVisitDate, formatVisitTime } from '../../utils/dateFormat';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FaCheckCircle, FaPlus, FaTrash, FaNotesMedical, FaPrescriptionBottle, FaBell } from 'react-icons/fa';
import api from '../../api/axios';

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return localDate(d); };

const emptyRx = () => ({ medicationName: '', dosage: '', frequency: '', duration: '', instructions: '' });
const isBlankRx = (r) => Object.values(r).every((v) => !v.trim());

const Section = ({ icon: Icon, title, hint, children }) => (
  <section className="border border-ink-100 rounded-xl p-4">
    <div className="flex items-center gap-2 mb-3">
      <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center text-sm"><Icon /></span>
      <div>
        <h4 className="font-semibold text-ink-900 leading-tight">{title}</h4>
        {hint && <p className="text-xs text-ink-500">{hint}</p>}
      </div>
    </div>
    {children}
  </section>
);

/**
 * Opens when the doctor clicks "Complete" on an approved appointment.
 * One request saves the medical record + prescriptions (+ follow-up reminder)
 * and marks the appointment COMPLETED. Nothing is saved if the doctor closes it.
 */
const CompleteVisitModal = ({ app, onClose, onDone }) => {
  const [form, setForm] = useState({ diagnosis: '', treatment: '', notes: '' });
  const [rx, setRx] = useState([]);
  const [followUp, setFollowUp] = useState({ date: '', message: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setRxField = (i, key, value) => setRx((rows) => rows.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));

  const close = () => { if (!saving) onClose(); };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.diagnosis.trim()) return setError('Please enter a diagnosis (e.g. “Routine check-up”).');

    const filled = rx.filter((r) => !isBlankRx(r));
    const bad = filled.findIndex((r) => !r.medicationName.trim() || !r.dosage.trim() || !r.frequency.trim() || !r.duration.trim());
    if (bad !== -1) return setError(`Prescription ${rx.indexOf(filled[bad]) + 1}: medication, dosage, frequency and duration are all required.`);

    const payload = {
      diagnosis: form.diagnosis.trim(),
      treatment: form.treatment.trim() || undefined,
      notes: form.notes.trim() || undefined,
      prescriptions: filled.map((r) => ({
        medicationName: r.medicationName.trim(),
        dosage: r.dosage.trim(),
        frequency: r.frequency.trim(),
        duration: r.duration.trim(),
        instructions: r.instructions.trim() || undefined,
      })),
      followUpDate: followUp.date || undefined,
      followUpMessage: followUp.date && followUp.message.trim() ? followUp.message.trim() : undefined,
    };

    try {
      setSaving(true);
      setError('');
      await api.put(`/api/v1/doctor/appointments/${app.id}/complete`, payload);
      toast.success('Visit completed. Record saved and the owner has been notified.');
      onDone();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not complete the visit. Nothing was saved — please try again.');
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={close}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
        className="bg-white rounded-2xl shadow-elevated w-full max-w-2xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-ink-100">
          <h3 className="text-lg font-bold text-ink-900 flex items-center gap-2">
            <FaCheckCircle className="text-primary-600" /> Complete visit
          </h3>
          <p className="text-sm text-ink-500 mt-1">
            <b className="text-ink-800">{app.petName}</b> · {app.ownerName} · {formatVisitDate(app.appointmentDate)} · {formatVisitTime(app.appointmentTime)}
          </p>
        </div>

        <form onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <Section icon={FaNotesMedical} title="Medical record" hint="Saved to the pet’s medical history">
            <div className="space-y-3">
              <div>
                <label className="form-label">Diagnosis <span className="text-red-500">*</span></label>
                <input className="input-field" autoFocus maxLength={255} value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="e.g. Severe skin allergy" />
              </div>
              <div>
                <label className="form-label">Treatment</label>
                <input className="input-field" value={form.treatment}
                  onChange={(e) => setForm({ ...form, treatment: e.target.value })} placeholder="e.g. Antihistamine + steroid cream" />
              </div>
              <div>
                <label className="form-label">Notes</label>
                <textarea className="textarea-field" rows="3" value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Observations, advice for the owner…" />
              </div>
            </div>
          </Section>

          <Section icon={FaPrescriptionBottle} title="Prescriptions" hint="Optional — add one row per medication">
            {rx.length === 0 && <p className="text-sm text-ink-400 mb-3">No medication prescribed.</p>}
            <div className="space-y-3">
              {rx.map((r, i) => (
                <div key={i} className="rounded-lg bg-ink-50 p-3">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input className="input-field sm:col-span-2" placeholder="Medication *" value={r.medicationName}
                      onChange={(e) => setRxField(i, 'medicationName', e.target.value)} />
                    <input className="input-field" placeholder="Dosage * (e.g. 5 mg)" value={r.dosage}
                      onChange={(e) => setRxField(i, 'dosage', e.target.value)} />
                    <input className="input-field" placeholder="Frequency * (e.g. twice daily)" value={r.frequency}
                      onChange={(e) => setRxField(i, 'frequency', e.target.value)} />
                    <input className="input-field" placeholder="Duration * (e.g. 7 days)" value={r.duration}
                      onChange={(e) => setRxField(i, 'duration', e.target.value)} />
                    <input className="input-field" placeholder="Instructions (optional)" value={r.instructions}
                      onChange={(e) => setRxField(i, 'instructions', e.target.value)} />
                  </div>
                  <button type="button" onClick={() => setRx((rows) => rows.filter((_, idx) => idx !== i))}
                    className="mt-2 text-xs text-red-600 hover:underline inline-flex items-center gap-1"><FaTrash className="text-[10px]" /> Remove</button>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setRx((rows) => [...rows, emptyRx()])}
              className="mt-3 text-sm font-semibold text-primary-700 hover:underline inline-flex items-center gap-1.5">
              <FaPlus className="text-xs" /> Add medication
            </button>
          </Section>

          <Section icon={FaBell} title="Follow-up reminder" hint="Optional — the owner gets a reminder on that date">
            <div className="grid sm:grid-cols-3 gap-2">
              <input type="date" className="input-field" min={tomorrow()} value={followUp.date}
                onChange={(e) => setFollowUp({ ...followUp, date: e.target.value })} />
              <input className="input-field sm:col-span-2" placeholder="Message (optional)" disabled={!followUp.date}
                value={followUp.message} onChange={(e) => setFollowUp({ ...followUp, message: e.target.value })} />
            </div>
          </Section>

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        </form>

        <div className="px-6 py-4 border-t border-ink-100 flex gap-3 justify-end">
          <button type="button" onClick={close} disabled={saving} className="btn-secondary">Cancel</button>
          <button type="button" onClick={submit} disabled={saving} className="btn-primary disabled:opacity-60">
            {saving ? 'Saving…' : 'Complete visit'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default CompleteVisitModal;


