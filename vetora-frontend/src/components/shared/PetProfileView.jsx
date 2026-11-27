import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { formatVisitDate, formatVisitTime } from '../../utils/dateFormat';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler,
} from 'chart.js';
import {
  FaArrowLeft, FaFileMedical, FaSyringe, FaPrescription, FaWeight, FaCalendar,
  FaHourglassHalf, FaPlus, FaEdit, FaDownload, FaEye, FaTrash, FaPencilAlt, FaLock,
  FaXRay, FaImage, FaVial, FaFlask, FaFileAlt,
  FaVenusMars, FaBirthdayCake, FaUser, FaCloudUploadAlt,
  FaExclamationTriangle, FaNotesMedical, FaHistory, FaUndo, FaTrashRestore,
} from 'react-icons/fa';
import api from '../../api/axios';
import { formatDoctorName } from '../../utils/doctorName';
import { downloadPrescriptionPdf } from '../../utils/prescriptionPdf';

// Filler is required for the gradient `fill: true` under the weight line.
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

/* ───────────────────────── helpers ───────────────────────── */

const pad = (n) => String(n).padStart(2, '0');
// Local (not UTC) yyyy-mm-dd — toISOString() gives "yesterday" in Sri Lanka before 5:30 AM.
const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const parseDate = (s) => {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmtDate = (s, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  const d = parseDate(s);
  return d ? d.toLocaleDateString(undefined, opts) : '—';
};
const petAge = (dob) => {
  const b = parseDate(dob);
  if (!b) return null;
  const now = new Date();
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months -= 1;
  if (months < 0) return null;
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
};
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const CATEGORIES = {
  XRAY: { label: 'X-Ray', icon: FaXRay, tone: 'bg-sky-100 text-sky-700' },
  SCAN: { label: 'Scan', icon: FaImage, tone: 'bg-violet-100 text-violet-700' },
  BLOOD_TEST: { label: 'Blood Test', icon: FaVial, tone: 'bg-rose-100 text-rose-700' },
  LAB: { label: 'Lab Result', icon: FaFlask, tone: 'bg-amber-100 text-amber-700' },
  OTHER: { label: 'Other', icon: FaFileAlt, tone: 'bg-ink-100 text-ink-600' },
};

const statusBadge = (s) =>
  s === 'COMPLETED' || s === 'DONE' ? 'badge-success'
    : s === 'PENDING' || s === 'TO_DO' ? 'badge-warning'
    : s === 'CANCELLED' || s === 'REJECTED' ? 'badge-danger' : 'badge-neutral';

const ENDPOINTS = {
  owner: {
    pet: (id) => `/api/v1/owner/pets/${id}`,
    records: (id) => `/api/v1/owner/medical-records/pet/${id}`,
    vaccinations: (id) => `/api/v1/owner/vaccinations/pet/${id}`,
    prescriptions: (id) => `/api/v1/owner/prescriptions/pet/${id}`,
    reminders: (id) => `/api/v1/owner/reminders/pet/${id}`,
    weight: (id) => `/api/v1/owner/pets/${id}/weight-history`,
    reports: (id) => `/api/v1/owner/pets/${id}/reports`,
    download: (rid) => `/api/v1/owner/reports/${rid}/download`,
    appointments: () => '/api/v1/owner/appointments',
  },
  doctor: {
    pet: (id) => `/api/v1/doctor/pets/${id}`,
    records: (id) => `/api/v1/doctor/medical-records/pet/${id}`,
    vaccinations: (id) => `/api/v1/doctor/vaccinations/pet/${id}`,
    prescriptions: (id) => `/api/v1/doctor/prescriptions/pet/${id}`,
    reminders: (id) => `/api/v1/doctor/reminders/pet/${id}`,
    weight: (id) => `/api/v1/doctor/pets/${id}/weight-history`,
    reports: (id) => `/api/v1/doctor/pets/${id}/reports`,
    download: (rid) => `/api/v1/doctor/reports/${rid}/download`,
    appointments: () => '/api/v1/doctor/appointments',
  },
};

/* ───────────────────────── small UI pieces ───────────────────────── */

// Owner name for the prescription PDF: use the pet's owner if the API sends it, else the logged-in user.
const getOwnerName = (pet) => {
  if (pet?.ownerName) return pet.ownerName;
  try { return JSON.parse(localStorage.getItem('user') || '{}').name || ''; } catch { return ''; }
};

const SectionHead = ({ title, hint, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
    <div>
      <h3 className="text-lg font-bold text-ink-900 font-display">{title}</h3>
      {hint && <p className="text-sm text-ink-500">{hint}</p>}
    </div>
    {action}
  </div>
);

const Empty = ({ icon: Icon, text, sub }) => (
  <div className="text-center py-12">
    <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-ink-50 flex items-center justify-center text-ink-300 text-xl">
      <Icon />
    </div>
    <p className="text-ink-600 font-medium">{text}</p>
    {sub && <p className="text-sm text-ink-400 mt-1">{sub}</p>}
  </div>
);

const DataTable = ({ columns, rows, highlightId, rowPrefix }) => (
  <div className="overflow-x-auto rounded-xl border border-ink-100">
    <table className="w-full text-sm text-left">
      <thead className="bg-ink-50 text-ink-500">
        <tr>
          {columns.map((c) => (
            <th key={c.label} className={`px-4 py-3 font-semibold whitespace-nowrap ${c.className || ''}`}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-ink-100 bg-white">
        {rows.map((r) => (
          <tr key={r.id} id={rowPrefix ? `${rowPrefix}-${r.id}` : undefined}
            className={`align-top hover:bg-ink-50/60 ${highlightId != null && String(highlightId) === String(r.id) ? 'bg-primary-50 ring-2 ring-inset ring-primary-300' : ''}`}>
            {columns.map((c) => (
              <td key={c.label} className={`px-4 py-3 text-ink-700 ${c.className || ''}`}>{c.render(r)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Item = ({ children }) => <div className="border border-ink-100 rounded-xl p-4 bg-white">{children}</div>;

/* ───────────────────────── upload modal (doctor) ───────────────────────── */

const MAX_MB = 10;
const OK_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const UploadModal = ({ petId, petName, onClose, onDone }) => {
  const [form, setForm] = useState({ category: 'BLOOD_TEST', title: '', reportDate: todayLocal(), notes: '' });
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const pick = (f) => {
    if (!f) return;
    if (!OK_TYPES.includes(f.type)) return setError('Only PDF, JPG, PNG or WEBP files are allowed');
    if (f.size > MAX_MB * 1024 * 1024) return setError(`File is too large (max ${MAX_MB} MB)`);
    setError('');
    setFile(f);
    if (!form.title) setForm((p) => ({ ...p, title: f.name.replace(/\.[^.]+$/, '') }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Please give the report a title');
    if (!file) return setError('Please choose a file');
    const data = new FormData();
    data.append('category', form.category);
    data.append('title', form.title.trim());
    data.append('reportDate', form.reportDate);
    if (form.notes.trim()) data.append('notes', form.notes.trim());
    data.append('file', file);
    try {
      setSaving(true);
      setError('');
      await api.post(`/api/v1/doctor/pets/${petId}/reports`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (ev) => ev.total && setProgress(Math.round((ev.loaded * 100) / ev.total)),
      });
      toast.success('Report uploaded');
      onDone();
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content !max-w-lg">
        <h3 className="section-title"><FaCloudUploadAlt className="text-primary-600" /> Upload report for {petName}</h3>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <span className="block text-sm font-medium text-ink-700 mb-1.5">Report type</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(CATEGORIES).map(([key, c]) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setForm({ ...form, category: key })}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    form.category === key ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-ink-600 border-ink-200 hover:border-primary-300'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Title</label>
              <input className="input-field" value={form.title} placeholder="e.g. CBC – full blood count"
                onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Report date</label>
              <input type="date" className="input-field" value={form.reportDate} max={todayLocal()}
                onChange={(e) => setForm({ ...form, reportDate: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1">Findings / notes for the owner (optional)</label>
            <textarea rows={3} className="input-field" value={form.notes} placeholder="Short summary of what the report shows"
              onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
            className="cursor-pointer border-2 border-dashed border-ink-200 hover:border-primary-400 rounded-xl p-5 text-center transition-colors"
          >
            <input ref={inputRef} type="file" hidden accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => pick(e.target.files?.[0])} />
            {file ? (
              <p className="text-sm text-ink-700"><span className="font-semibold">{file.name}</span> · {fmtSize(file.size)}
                <span className="block text-xs text-primary-600 mt-1">Click to choose a different file</span></p>
            ) : (
              <>
                <FaCloudUploadAlt className="mx-auto text-2xl text-ink-300 mb-1" />
                <p className="text-sm text-ink-600">Drop a file here or <span className="text-primary-600 font-semibold">browse</span></p>
                <p className="text-xs text-ink-400 mt-1">PDF, JPG, PNG or WEBP · up to {MAX_MB} MB</p>
              </>
            )}
          </div>

          {saving && (
            <div className="h-1.5 rounded-full bg-ink-100 overflow-hidden">
              <div className="h-full bg-primary-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={saving} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-60">
              {saving ? `Uploading ${progress}%` : 'Upload report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ───────────────────────── weight modal (owner) ───────────────────────── */

const WeightModal = ({ petId, petName, editing, onClose, onDone }) => {
  const [form, setForm] = useState({
    weight: editing ? String(editing.weight) : '',
    recordedDate: editing ? editing.recordedDate : todayLocal(),
    notes: editing?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const w = parseFloat(form.weight);
    if (!w || w <= 0) return setError('Please enter a valid weight');
    const payload = { weight: w, recordedDate: form.recordedDate || undefined, notes: form.notes || undefined };
    try {
      setSaving(true);
      if (editing) await api.put(`/api/v1/owner/pets/weight/${editing.id}`, payload);
      else await api.post(`/api/v1/owner/pets/${petId}/weight`, payload);
      onDone();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save weight. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content !max-w-sm">
        <h3 className="section-title"><FaWeight className="text-primary-600" /> {editing ? 'Edit weight entry' : `Log ${petName}'s weight`}</h3>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1">Weight (kg)</label>
            <input type="number" step="0.1" min="0.1" autoFocus className="input-field" placeholder="e.g. 4.5"
              value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1">Date</label>
            <input type="date" className="input-field" max={todayLocal()}
              value={form.recordedDate} onChange={(e) => setForm({ ...form, recordedDate: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1">Notes (optional)</label>
            <input type="text" className="input-field" placeholder="e.g. After vet visit"
              value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-60">
              {saving ? 'Saving…' : editing ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Edit history of one medical record / prescription (who changed what, and when)
const HistoryModal = ({ isDoctor, type, id, title, onClose }) => {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.get(`/api/v1/${isDoctor ? 'doctor' : 'owner'}/record-history/${type}/${id}`)
      .then((res) => { if (alive) setItems(res.data?.history || []); })
      .catch((err) => { if (alive) setError(err.response?.data?.error || 'Could not load the edit history'); });
    return () => { alive = false; };
  }, [isDoctor, type, id]);

  const when = (v) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content !max-w-lg">
        <h3 className="section-title"><FaHistory className="text-primary-600" /> Edit history</h3>
        <p className="text-sm text-ink-500 mb-4">{title}</p>

        {error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : items === null ? (
          <p className="text-sm text-ink-400">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-ink-400">No detailed changes were recorded for this entry (it may have been edited before history tracking was added).</p>
        ) : (
          <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
            {items.map((h) => (
              <div key={h.id} className="border border-ink-100 rounded-xl p-3 bg-white">
                <p className="text-xs text-ink-500 mb-2">
                  <span className="font-semibold text-ink-700">{h.action === 'DELETED' ? 'Deleted' : h.action === 'RESTORED' ? 'Restored' : 'Edited'}</span>
                  {h.editedBy ? <> by <span className="font-semibold text-ink-700">{formatDoctorName(h.editedBy)}</span></> : null}
                  {' · '}{when(h.editedAt)}
                </p>
                {(h.changes || []).map((c, i) => (
                  <div key={i} className="text-sm mb-1.5 last:mb-0">
                    <span className="font-semibold text-ink-800">{c.field}: </span>
                    <span className="text-red-600 line-through break-words">{c.from || '(empty)'}</span>
                    <span className="mx-1.5 text-ink-400">→</span>
                    <span className="text-emerald-700 break-words">{c.to || '(empty)'}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="pt-4">
          <button type="button" onClick={onClose} className="btn-secondary w-full">Close</button>
        </div>
      </div>
    </div>
  );
};

/* ───────────────────────── main view ───────────────────────── */

const TAB_KEYS = ['medical', 'reports', 'vaccinations', 'prescriptions', 'weight', 'appointments', 'reminders'];

const PetProfileView = ({ role }) => {
  const isDoctor = role === 'doctor';
  const A = ENDPOINTS[role];
  const { petId } = useParams();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [failed, setFailed] = useState([]);
  const [pet, setPet] = useState(null);
  const [data, setData] = useState({
    records: [], vaccinations: [], prescriptions: [], reminders: [], appointments: [], weight: [], reports: [],
  });

  const wanted = searchParams.get('tab');
  const [tab, setTab] = useState(TAB_KEYS.includes(wanted) ? wanted : 'medical');
  useEffect(() => { if (TAB_KEYS.includes(wanted)) setTab(wanted); }, [wanted]);

  const [reportFilter, setReportFilter] = useState('ALL');
  const [showUpload, setShowUpload] = useState(false);
  const [weightModal, setWeightModal] = useState({ open: false, editing: null });
  const [historyFor, setHistoryFor] = useState(null); // { type: 'medical' | 'prescription', id, title }
  // Doctor-only "Deleted" views (soft-deleted records that can be restored)
  const [showDeleted, setShowDeleted] = useState({ medical: false, prescriptions: false });
  const [deletedData, setDeletedData] = useState({ records: [], prescriptions: [] });
  const [busyId, setBusyId] = useState(null);
  // Cross-link between a medical record and the visit (appointment) it was written for
  const [focus, setFocus] = useState({ tab: null, id: null });
  const jumpTo = (nextTab, prefix, id) => {
    setFocus({ tab: nextTab, id });
    setTab(nextTab);
    setTimeout(() => document.getElementById(`${prefix}-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get(A.pet(petId));
      setPet(res.data?.pet || res.data);
    } catch (err) {
      setPet(null);
      setLoadError(err.response?.data?.error || 'Could not load this pet profile.');
      setLoading(false);
      return;
    }

    const missed = [];
    const grab = async (label, url, key) => {
      try {
        const r = await api.get(url);
        return r.data?.[key] || [];
      } catch {
        missed.push(label);
        return [];
      }
    };
    const [records, vaccinations, prescriptions, reminders, appts, weight, reports] = await Promise.all([
      grab('Medical records', A.records(petId), 'records'),
      grab('Vaccinations', A.vaccinations(petId), 'vaccinations'),
      grab('Prescriptions', A.prescriptions(petId), 'prescriptions'),
      grab('Reminders', A.reminders(petId), 'reminders'),
      grab('Appointments', A.appointments(), 'appointments'),
      grab('Weight history', A.weight(petId), 'history'),
      grab('Reports', A.reports(petId), 'reports'),
    ]);
    setData({
      records, vaccinations, prescriptions, weight, reports,
      reminders: [...reminders].sort((a, b) => new Date(a.reminderDateTime) - new Date(b.reminderDateTime)),
      // The API returns every appointment for this user — keep only this pet's.
      appointments: appts.filter((a) => String(a.petId) === String(petId)),
    });
    setFailed(missed);
    setLoading(false);
  }, [petId, role]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  // Doctors can only edit / delete what they wrote themselves (the API enforces this too)
  const myId = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}').id; } catch { return null; } })();
  const canManage = (item) => isDoctor && myId != null && String(item.doctorId) === String(myId);

  // A record counts as edited when it was changed after it was first saved
  const wasEdited = (item) => item.createdAt && item.updatedAt && (new Date(item.updatedAt) - new Date(item.createdAt)) > 2000;
  const editedChip = (type, item, title) => (wasEdited(item) ? (
    <button type="button" onClick={() => setHistoryFor({ type, id: item.id, title })}
      title="See what was changed"
      className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-full px-2 py-0.5 align-middle">
      <FaHistory className="text-[9px]" /> Edited
    </button>
  ) : null);

  const deleteRecord = async (r) => {
    if (!window.confirm(`Delete the medical record "${r.diagnosis}"? It will be hidden from the owner and doctors.`)) return;
    try {
      await api.delete(`/api/v1/doctor/medical-records/${r.id}`);
      toast.success('Medical record deleted');
      const res = await api.get(A.records(petId));
      setData((d) => ({ ...d, records: res.data?.records || [] }));
      if (showDeleted.medical) loadDeleted('medical');
    } catch (err) { toast.error(err.response?.data?.error || 'Could not delete record'); }
  };

  // ── "Deleted" views + restore (doctor only) ──
  const loadDeleted = async (kind) => {
    try {
      if (kind === 'medical') {
        const res = await api.get(`/api/v1/doctor/medical-records/pet/${petId}/deleted`);
        setDeletedData((d) => ({ ...d, records: res.data?.records || [] }));
      } else {
        const res = await api.get(`/api/v1/doctor/prescriptions/pet/${petId}/deleted`);
        setDeletedData((d) => ({ ...d, prescriptions: res.data?.prescriptions || [] }));
      }
    } catch (err) { toast.error(err.response?.data?.error || 'Could not load deleted items'); }
  };
  const toggleDeleted = async (kind) => {
    const next = !showDeleted[kind];
    if (next) await loadDeleted(kind);
    setShowDeleted((s) => ({ ...s, [kind]: next }));
  };
  const restoreRecord = async (r) => {
    try {
      await api.put(`/api/v1/doctor/medical-records/${r.id}/restore`);
      toast.success('Medical record restored');
      const res = await api.get(A.records(petId));
      setData((d) => ({ ...d, records: res.data?.records || [] }));
      loadDeleted('medical');
    } catch (err) { toast.error(err.response?.data?.error || 'Could not restore record'); }
  };
  const restorePrescription = async (p) => {
    try {
      await api.put(`/api/v1/doctor/prescriptions/${p.id}/restore`);
      toast.success('Prescription restored');
      const res = await api.get(A.prescriptions(petId));
      setData((d) => ({ ...d, prescriptions: res.data?.prescriptions || [] }));
      loadDeleted('prescription');
    } catch (err) { toast.error(err.response?.data?.error || 'Could not restore prescription'); }
  };
  const deletedToggleBtn = (kind, count) => (
    <button type="button" onClick={() => toggleDeleted(kind)} className="btn-secondary btn-sm">
      <FaTrashRestore /> {showDeleted[kind] ? 'Hide deleted' : 'Deleted'}{showDeleted[kind] && count ? ` (${count})` : ''}
    </button>
  );
  const deletePrescription = async (p) => {
    if (!window.confirm(`Delete the prescription "${p.medicationName}"?`)) return;
    try {
      await api.delete(`/api/v1/doctor/prescriptions/${p.id}`);
      toast.success('Prescription deleted');
      const res = await api.get(A.prescriptions(petId));
      setData((d) => ({ ...d, prescriptions: res.data?.prescriptions || [] }));
      if (showDeleted.prescriptions) loadDeleted('prescription');
    } catch (err) { toast.error(err.response?.data?.error || 'Could not delete prescription'); }
  };
  const rowActions = (editTo, onDelete) => (
    <div className="flex items-center gap-1">
      <Link to={editTo} title="Edit" className="p-1.5 rounded text-ink-400 hover:text-primary-600 hover:bg-primary-50"><FaEdit className="text-xs" /></Link>
      <button type="button" onClick={onDelete} title="Delete" className="p-1.5 rounded text-ink-400 hover:text-red-600 hover:bg-red-50"><FaTrash className="text-xs" /></button>
    </div>
  );

  const reloadReports = async () => {
    try {
      const r = await api.get(A.reports(petId));
      setData((d) => ({ ...d, reports: r.data?.reports || [] }));
    } catch { toast.error('Could not refresh reports'); }
  };
  const reloadWeight = async () => {
    try {
      const [p, w] = await Promise.all([api.get(A.pet(petId)), api.get(A.weight(petId))]);
      setPet(p.data?.pet || p.data);
      setData((d) => ({ ...d, weight: w.data?.history || [] }));
    } catch { load(); }
  };

  /* ── report file actions ── */
  const fetchBlob = async (r) => {
    const res = await api.get(A.download(r.id), { responseType: 'blob' });
    return new Blob([res.data], { type: r.contentType });
  };
  const downloadReport = async (r) => {
    try {
      setBusyId(r.id);
      const url = URL.createObjectURL(await fetchBlob(r));
      const a = document.createElement('a');
      a.href = url;
      a.download = r.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch { toast.error('Download failed. Please try again.'); }
    finally { setBusyId(null); }
  };
  const viewReport = async (r) => {
    const w = window.open('', '_blank'); // open synchronously so popup blockers allow it
    try {
      setBusyId(r.id);
      const url = URL.createObjectURL(await fetchBlob(r));
      if (w) w.location.href = url; else toast.error('Allow pop-ups to preview, or use Download');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { if (w) w.close(); toast.error('Could not open the report'); }
    finally { setBusyId(null); }
  };
  const deleteReport = async (r) => {
    if (!window.confirm(`Delete "${r.title}"? This can't be undone.`)) return;
    try {
      await api.delete(`/api/v1/doctor/reports/${r.id}`);
      toast.success('Report deleted');
      reloadReports();
    } catch (err) { toast.error(err.response?.data?.error || 'Could not delete report'); }
  };

  /* ── weight actions (owner only) ── */
  const deleteWeight = async (r) => {
    if (!window.confirm(`Delete the ${r.weight} kg entry from ${fmtDate(r.recordedDate)}?`)) return;
    try {
      await api.delete(`/api/v1/owner/pets/weight/${r.id}`);
      toast.success('Weight entry deleted');
      reloadWeight();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to delete entry'); }
  };

  /* ── derived ── */
  const weightChart = useMemo(() => {
    const vals = data.weight.map((r) => r.weight);
    if (!vals.length) return null;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const padY = Math.max((hi - lo) * 0.4, 0.5);
    return {
      data: {
        labels: data.weight.map((r) => fmtDate(r.recordedDate, { month: 'short', day: 'numeric' })),
        datasets: [{
          data: vals, borderColor: '#059669', borderWidth: 2.5, fill: true, tension: 0.35,
          backgroundColor: (ctx) => {
            const { chart } = ctx;
            if (!chart.chartArea) return 'rgba(5,150,105,0.12)';
            const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
            g.addColorStop(0, 'rgba(5,150,105,0.28)');
            g.addColorStop(1, 'rgba(5,150,105,0)');
            return g;
          },
          pointBackgroundColor: '#059669', pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 4, pointHoverRadius: 6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { label: (i) => `${i.formattedValue} kg` } } },
        scales: {
          y: { min: Math.max(0, +(lo - padY).toFixed(1)), max: +(hi + padY).toFixed(1),
            ticks: { callback: (v) => `${v} kg`, font: { size: 11 } }, grid: { color: 'rgba(0,0,0,0.06)' }, border: { display: false } },
          x: { grid: { display: false }, ticks: { font: { size: 11 } }, border: { display: false } },
        },
      },
    };
  }, [data.weight]);

  const reportCounts = useMemo(() => {
    const c = { ALL: data.reports.length };
    data.reports.forEach((r) => { c[r.category] = (c[r.category] || 0) + 1; });
    return c;
  }, [data.reports]);
  const shownReports = reportFilter === 'ALL' ? data.reports : data.reports.filter((r) => r.category === reportFilter);

  /* ── loading / error ── */
  if (loading) {
    return <div className="flex justify-center items-center h-64"><div className="spinner w-12 h-12" /></div>;
  }
  if (!pet) {
    return (
      <div className="empty-state">
        <p className="text-ink-500">{loadError || 'Pet not found'}</p>
        <button onClick={load} className="btn-secondary btn-sm mt-3">Try again</button>
      </div>
    );
  }

  const backTo = isDoctor ? '/doctor/patients' : '/owner/pets';
  const q = `petId=${pet.id}&petName=${encodeURIComponent(pet.name)}`;
  const age = petAge(pet.dateOfBirth);
  const weightText = pet.weight ? `${pet.weight} kg` : '—';

  // Quick facts shown under the name (all derived from data already loaded)
  const lastVisit = data.appointments
    .filter((a) => a.status === 'COMPLETED')
    .map((a) => String(a.appointmentDate).slice(0, 10))
    .sort()
    .pop();
  const nextVaccine = data.vaccinations
    .filter((v) => v.isActive !== false && v.nextVaccinationDate && String(v.nextVaccinationDate).slice(0, 10) >= todayLocal())
    .map((v) => ({ name: v.vaccineName, date: String(v.nextVaccinationDate).slice(0, 10) }))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const quickFacts = [
    { label: 'Date of birth', value: pet.dateOfBirth ? fmtDate(pet.dateOfBirth) : '—', sub: age },
    { label: 'Colour', value: pet.color || '—' },
    { label: 'Last visit', value: lastVisit ? fmtDate(lastVisit) : 'No visits yet' },
    { label: 'Next vaccine due', value: nextVaccine ? fmtDate(nextVaccine.date) : '—', sub: nextVaccine?.name, tone: nextVaccine ? 'text-amber-700' : '' },
  ];

  const tabs = [
    { key: 'medical', label: 'Medical', icon: <FaNotesMedical />, count: data.records.length },
    { key: 'reports', label: 'Reports', icon: <FaFileMedical />, count: data.reports.length },
    { key: 'vaccinations', label: 'Vaccines', icon: <FaSyringe />, count: data.vaccinations.length },
    { key: 'prescriptions', label: 'Prescriptions', icon: <FaPrescription />, count: data.prescriptions.length },
    { key: 'weight', label: 'Weight', icon: <FaWeight />, count: data.weight.length },
    { key: 'appointments', label: 'Appointments', icon: <FaCalendar />, count: data.appointments.length },
    { key: 'reminders', label: 'Reminders', icon: <FaHourglassHalf />, count: data.reminders.filter((r) => !r.isSent).length },
  ];

  const addLink = (to, label) => (
    <Link to={to} className="btn-primary btn-sm"><FaPlus /> {label}</Link>
  );

  /* ───────── render ───────── */
  return (
    <div className="w-full">
      <Link to={backTo} className="inline-flex items-center gap-2 text-ink-500 hover:text-ink-800 mb-4 text-sm font-medium">
        <FaArrowLeft /> {isDoctor ? 'Back to Patients' : 'Back to Pets'}
      </Link>

      {/* Header + tab bar */}
      <div className="card !p-0 overflow-hidden mb-5">
        <div className="h-28 bg-gradient-to-r from-primary-600 to-primary-800" />
        <div className="px-6 pb-5 flex flex-wrap items-start gap-x-5 gap-y-3">
          <div className="-mt-14 w-28 h-28 rounded-2xl overflow-hidden border-4 border-white shadow-elevated bg-primary-100 shrink-0">
            {pet.profileImage
              ? <img src={pet.profileImage} alt={pet.name} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-5xl">🐾</div>}
          </div>
          <div className="flex-1 min-w-[200px] pt-3">
            <h2 className="text-3xl font-bold text-ink-900 font-display leading-tight">{pet.name}</h2>
            <p className="text-base text-ink-500 mt-0.5">
              {[pet.species, pet.breed].filter(Boolean).join(' · ')}
              {isDoctor && pet.ownerName && <> · <FaUser className="inline -mt-0.5 text-xs" /> {pet.ownerName}</>}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="badge-neutral !text-sm"><FaVenusMars className="text-xs" /> {pet.gender || 'N/A'}</span>
              <span className="badge-info !text-sm"><FaBirthdayCake className="text-xs" /> {age || 'N/A'}</span>
              <span className="badge-success !text-sm"><FaWeight className="text-xs" /> {weightText}</span>
            </div>
          </div>
          {!isDoctor && (
            <div className="flex gap-2 pt-3">
              <Link to={`/owner/appointments/book?petId=${pet.id}`} className="btn-primary"><FaCalendar /> Book</Link>
              <Link to={`/owner/pets/edit/${pet.id}`} className="btn-secondary"><FaEdit /> Edit</Link>
            </div>
          )}
        </div>

        <div className="mx-6 mb-5 grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickFacts.map((f) => (
            <div key={f.label} className="rounded-xl bg-ink-50 px-4 py-3 min-w-0">
              <p className="text-xs text-ink-500">{f.label}</p>
              <p className={`text-base font-semibold text-ink-900 truncate ${f.tone || ''}`}>{f.value}</p>
              {f.sub && <p className="text-xs text-ink-400 truncate">{f.sub}</p>}
            </div>
          ))}
        </div>

        <nav className="border-t border-ink-100 px-2 flex overflow-x-auto" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => { setFocus({ tab: null, id: null }); setTab(t.key); }}
              className={`shrink-0 flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-400 ${
                tab === t.key ? 'border-primary-600 text-primary-700' : 'border-transparent text-ink-500 hover:text-ink-800'
              }`}
            >
              <span className="text-base">{t.icon}</span>
              {t.label}
              {t.count > 0 && (
                <span className={`text-xs font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center ${
                  tab === t.key ? 'bg-primary-600 text-white' : 'bg-ink-100 text-ink-500'
                }`}>{t.count}</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {failed.length > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <FaExclamationTriangle className="shrink-0" />
          <span className="flex-1">Couldn’t load: {failed.join(', ')}.</span>
          <button onClick={load} className="font-semibold underline">Retry</button>
        </div>
      )}

      <div className="card">
        {/* MEDICAL */}
        {tab === 'medical' && (
          <>
            <SectionHead title="Medical history" hint="Diagnoses and treatments, newest first"
              action={isDoctor && (
                <div className="flex items-center gap-2">
                  {deletedToggleBtn('medical', deletedData.records.length)}
                  {addLink(`/doctor/medical-record?${q}`, 'Add record')}
                </div>
              )} />
            {data.records.length === 0 ? <Empty icon={FaNotesMedical} text="No medical records yet" /> : (
              <DataTable rows={data.records} rowPrefix="record" highlightId={focus.tab === 'medical' ? focus.id : null} columns={[
                { label: 'Date', className: 'whitespace-nowrap', render: (r) => fmtDate(r.recordDate) },
                { label: 'Diagnosis', className: 'font-semibold text-ink-900 min-w-[160px]', render: (r) => <>{r.diagnosis}{editedChip('medical', r, r.diagnosis)}</> },
                { label: 'Treatment', className: 'min-w-[160px]', render: (r) => r.treatment || <span className="text-ink-300">—</span> },
                { label: 'Notes', className: 'min-w-[240px] text-ink-500', render: (r) => r.notes || <span className="text-ink-300">—</span> },
                { label: 'Doctor', className: 'whitespace-nowrap', render: (r) => formatDoctorName(r.doctorName) },
                { label: 'Visit', className: 'whitespace-nowrap', render: (r) => {
                  if (!r.appointmentId) return <span className="text-ink-300">—</span>;
                  const appt = data.appointments.find((a) => String(a.id) === String(r.appointmentId));
                  return (
                    <button type="button" onClick={() => jumpTo('appointments', 'appt', r.appointmentId)}
                      className="inline-flex items-center gap-1.5 text-primary-700 font-semibold hover:underline"
                      title="See the visit this record belongs to">
                      <FaCalendar className="text-xs" /> {appt ? fmtDate(appt.appointmentDate) : 'View visit'}
                    </button>
                  );
                } },
                ...(isDoctor ? [{
                  label: 'Actions',
                  render: (r) => (canManage(r)
                    ? rowActions(`/doctor/medical-record?${q}&edit=${r.id}`, () => deleteRecord(r))
                    : <span className="text-ink-300" title="Written by another doctor">—</span>),
                }] : []),
              ]} />
            )}

            {isDoctor && showDeleted.medical && (
              <div className="mt-6">
                <h4 className="text-sm font-bold text-ink-700 mb-2">Deleted medical records</h4>
                {deletedData.records.length === 0 ? (
                  <p className="text-sm text-ink-400">No deleted records.</p>
                ) : (
                  <DataTable rows={deletedData.records} columns={[
                    { label: 'Date', className: 'whitespace-nowrap', render: (r) => fmtDate(r.recordDate) },
                    { label: 'Diagnosis', className: 'font-semibold text-ink-900 min-w-[160px]', render: (r) => r.diagnosis },
                    { label: 'Treatment', className: 'min-w-[160px]', render: (r) => r.treatment || <span className="text-ink-300">—</span> },
                    { label: 'Notes', className: 'min-w-[200px] text-ink-500', render: (r) => r.notes || <span className="text-ink-300">—</span> },
                    { label: 'Restore', render: (r) => (
                      <button type="button" onClick={() => restoreRecord(r)} className="btn-secondary btn-sm whitespace-nowrap">
                        <FaUndo /> Restore
                      </button>
                    ) },
                  ]} />
                )}
              </div>
            )}
          </>
        )}

        {/* REPORTS */}
        {tab === 'reports' && (
          <>
            <SectionHead
              title="Reports & results"
              hint={isDoctor ? 'X-rays, scans and lab results you upload are visible to the owner' : 'Download X-rays, scans and lab results shared by your vet'}
              action={isDoctor && (
                <button onClick={() => setShowUpload(true)} className="btn-primary btn-sm"><FaCloudUploadAlt /> Upload report</button>
              )}
            />
            {data.reports.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {['ALL', ...Object.keys(CATEGORIES)].filter((k) => k === 'ALL' || reportCounts[k]).map((k) => (
                  <button key={k} onClick={() => setReportFilter(k)}
                    className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${
                      reportFilter === k ? 'bg-ink-900 text-white border-ink-900' : 'bg-white text-ink-600 border-ink-200 hover:border-ink-400'
                    }`}>
                    {k === 'ALL' ? 'All' : CATEGORIES[k].label} <span className="opacity-60">{reportCounts[k]}</span>
                  </button>
                ))}
              </div>
            )}
            {shownReports.length === 0 ? (
              <Empty icon={FaFileMedical} text="No reports yet"
                sub={isDoctor ? 'Upload a blood test, X-ray or scan to share it with the owner.' : 'When your vet uploads a report it will appear here.'} />
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {shownReports.map((r) => {
                  const c = CATEGORIES[r.category] || CATEGORIES.OTHER;
                  const Icon = c.icon;
                  return (
                    <Item key={r.id}>
                      <div className="flex gap-3">
                        <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 ${c.tone}`}><Icon /></span>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-semibold text-ink-900 truncate" title={r.title}>{r.title}</h4>
                          <p className="text-xs text-ink-500">{c.label} · {fmtDate(r.reportDate)} · {formatDoctorName(r.doctorName)}</p>
                          {r.notes && <p className="text-sm text-ink-600 mt-1.5 line-clamp-3">{r.notes}</p>}
                          <p className="text-xs text-ink-400 mt-1.5 truncate">{r.fileName} · {fmtSize(r.fileSize)}</p>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button onClick={() => viewReport(r)} disabled={busyId === r.id} className="btn-secondary btn-sm flex-1 disabled:opacity-60"><FaEye /> View</button>
                        <button onClick={() => downloadReport(r)} disabled={busyId === r.id} className="btn-primary btn-sm flex-1 disabled:opacity-60"><FaDownload /> Download</button>
                        {canManage(r) && (
                          <button onClick={() => deleteReport(r)} title="Delete report"
                            className="px-3 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors"><FaTrash /></button>
                        )}
                      </div>
                    </Item>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* VACCINATIONS */}
        {tab === 'vaccinations' && (
          <>
            <SectionHead title="Vaccinations" action={isDoctor && addLink(`/doctor/vaccinations/new?${q}`, 'Add vaccine')} />
            {data.vaccinations.length === 0 ? <Empty icon={FaSyringe} text="No vaccinations recorded" /> : (
              <DataTable rows={data.vaccinations} columns={[
                { label: 'Vaccine', className: 'font-semibold text-ink-900 min-w-[160px]', render: (v) => v.vaccineName },
                { label: 'Given', className: 'whitespace-nowrap', render: (v) => fmtDate(v.vaccinationDate) },
                { label: 'Next due', className: 'whitespace-nowrap text-amber-700', render: (v) => (v.nextVaccinationDate ? fmtDate(v.nextVaccinationDate) : '—') },
                { label: 'Status', render: (v) => <span className={v.isActive ? 'badge-success' : 'badge-neutral'}>{v.isActive ? 'Active' : 'Inactive'}</span> },
                { label: 'Notes', className: 'min-w-[200px] text-ink-500', render: (v) => v.notes || '—' },
              ]} />
            )}
          </>
        )}

        {/* PRESCRIPTIONS */}
        {tab === 'prescriptions' && (
          <>
            <SectionHead
              title="Prescriptions"
              action={isDoctor
                ? (
                  <div className="flex items-center gap-2">
                    {deletedToggleBtn('prescriptions', deletedData.prescriptions.length)}
                    {addLink(`/doctor/prescriptions/new?${q}`, 'Add prescription')}
                  </div>
                )
                : data.prescriptions.length > 0 && (
                  <button onClick={() => downloadPrescriptionPdf(data.prescriptions, getOwnerName(pet))} className="btn-primary btn-sm">
                    <FaDownload /> Download all (PDF)
                  </button>
                )}
            />
            {data.prescriptions.length === 0 ? <Empty icon={FaPrescription} text="No prescriptions yet" /> : (
              <DataTable rows={data.prescriptions} columns={[
                { label: 'Medication', className: 'font-semibold text-ink-900 min-w-[150px]', render: (p) => <>{p.medicationName}{editedChip('prescription', p, p.medicationName)}</> },
                { label: 'Dosage', className: 'whitespace-nowrap', render: (p) => p.dosage || '—' },
                { label: 'Frequency', className: 'whitespace-nowrap', render: (p) => p.frequency || '—' },
                { label: 'Duration', className: 'whitespace-nowrap', render: (p) => p.duration || '—' },
                { label: 'Instructions', className: 'min-w-[200px] text-ink-500', render: (p) => p.instructions || '—' },
                { label: 'Doctor', className: 'whitespace-nowrap', render: (p) => (p.doctorName ? formatDoctorName(p.doctorName) : '—') },
                { label: 'Status', render: (p) => <span className={p.isActive ? 'badge-success' : 'badge-neutral'}>{p.isActive ? 'Active' : 'Inactive'}</span> },
                ...(isDoctor ? [{
                  label: 'Actions',
                  render: (p) => (canManage(p)
                    ? rowActions(`/doctor/prescriptions/new?${q}&edit=${p.id}`, () => deletePrescription(p))
                    : <span className="text-ink-300" title="Written by another doctor">—</span>),
                }] : [{
                  label: 'PDF',
                  render: (p) => (
                    <button onClick={() => downloadPrescriptionPdf([p], getOwnerName(pet))} className="btn-primary btn-sm whitespace-nowrap">
                      <FaDownload /> Download
                    </button>
                  ),
                }]),
              ]} />
            )}

            {isDoctor && showDeleted.prescriptions && (
              <div className="mt-6">
                <h4 className="text-sm font-bold text-ink-700 mb-2">Deleted prescriptions</h4>
                {deletedData.prescriptions.length === 0 ? (
                  <p className="text-sm text-ink-400">No deleted prescriptions.</p>
                ) : (
                  <DataTable rows={deletedData.prescriptions} columns={[
                    { label: 'Medication', className: 'font-semibold text-ink-900 min-w-[150px]', render: (p) => p.medicationName },
                    { label: 'Dosage', className: 'whitespace-nowrap', render: (p) => p.dosage || '—' },
                    { label: 'Frequency', className: 'whitespace-nowrap', render: (p) => p.frequency || '—' },
                    { label: 'Duration', className: 'whitespace-nowrap', render: (p) => p.duration || '—' },
                    { label: 'Restore', render: (p) => (
                      <button type="button" onClick={() => restorePrescription(p)} className="btn-secondary btn-sm whitespace-nowrap">
                        <FaUndo /> Restore
                      </button>
                    ) },
                  ]} />
                )}
              </div>
            )}
          </>
        )}

        {/* WEIGHT */}
        {tab === 'weight' && (
          <>
            <SectionHead
              title="Weight tracking"
              hint={isDoctor ? 'Logged by the owner or recorded at the clinic' : 'Log readings at home — your vet can see them too'}
              action={!isDoctor && (
                <button onClick={() => setWeightModal({ open: true, editing: null })} className="btn-primary btn-sm"><FaPlus /> Log weight</button>
              )}
            />
            {!weightChart ? (
              <Empty icon={FaWeight} text="No weight entries yet"
                sub={isDoctor ? undefined : `Log the first one to start tracking ${pet.name}'s weight.`} />
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {(() => {
                    const first = data.weight[0].weight;
                    const last = data.weight[data.weight.length - 1].weight;
                    const diff = +(last - first).toFixed(1);
                    return [
                      ['Current', `${last} kg`],
                      ['Change', data.weight.length > 1 ? `${diff > 0 ? '+' : ''}${diff} kg` : '—'],
                      ['Entries', data.weight.length],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-ink-50 px-4 py-3">
                        <p className="text-xs text-ink-500">{k}</p>
                        <p className="text-lg font-bold text-ink-900">{v}</p>
                      </div>
                    ));
                  })()}
                </div>
                <div className="h-56 mb-5"><Line data={weightChart.data} options={weightChart.options} /></div>
                <div className="divide-y divide-ink-100 border border-ink-100 rounded-xl">
                  {[...data.weight].reverse().map((r) => {
                    const mine = r.source === 'OWNER';
                    return (
                      <div key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                        <span className="font-semibold text-ink-900 w-20">{r.weight} kg</span>
                        <span className="text-ink-500 w-28">{fmtDate(r.recordedDate)}</span>
                        <span className={`flex-1 truncate ${mine ? 'text-ink-500' : 'text-primary-600 font-medium'}`}>
                          {mine ? 'Owner' : (r.recordedByName || 'Doctor')}
                          {r.notes && <span className="text-ink-400 font-normal"> · {r.notes}</span>}
                          {r.editedByName && <span className="text-amber-600 font-normal"> · corrected by {r.editedByName}</span>}
                        </span>
                        {!isDoctor && (mine ? (
                          <span className="flex gap-1 shrink-0">
                            <button onClick={() => setWeightModal({ open: true, editing: r })} title="Edit"
                              className="p-1.5 rounded text-ink-400 hover:text-primary-700 hover:bg-primary-50"><FaPencilAlt className="text-xs" /></button>
                            <button onClick={() => deleteWeight(r)} title="Delete"
                              className="p-1.5 rounded text-ink-400 hover:text-red-600 hover:bg-red-50"><FaTrash className="text-xs" /></button>
                          </span>
                        ) : (
                          <FaLock className="text-ink-300 text-xs shrink-0" title="Recorded by a doctor — ask your vet to correct it" />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* APPOINTMENTS */}
        {tab === 'appointments' && (
          <>
            <SectionHead title="Appointments" action={!isDoctor && (
              <Link to={`/owner/appointments/book?petId=${pet.id}`} className="btn-primary btn-sm"><FaPlus /> Book</Link>
            )} />
            {data.appointments.length === 0 ? <Empty icon={FaCalendar} text={`No appointments for ${pet.name}`} /> : (
              <DataTable rows={data.appointments} rowPrefix="appt" highlightId={focus.tab === 'appointments' ? focus.id : null} columns={[
                { label: 'Date', className: 'whitespace-nowrap', render: (a) => fmtDate(a.appointmentDate) },
                { label: 'Time', className: 'whitespace-nowrap', render: (a) => formatVisitTime(a.appointmentTime) },
                { label: 'Doctor', className: 'font-semibold text-ink-900 whitespace-nowrap', render: (a) => formatDoctorName(a.doctorName) },
                { label: 'Status', render: (a) => <span className={statusBadge(a.status)}>{a.status}</span> },
                { label: 'Notes', className: 'min-w-[200px] text-ink-500', render: (a) => a.notes || '—' },
                { label: 'Record', className: 'whitespace-nowrap', render: (a) => {
                  const rec = data.records.find((r) => String(r.appointmentId) === String(a.id));
                  return rec ? (
                    <button type="button" onClick={() => jumpTo('medical', 'record', rec.id)}
                      className="inline-flex items-center gap-1.5 text-primary-700 font-semibold hover:underline"
                      title="See the medical record from this visit">
                      <FaNotesMedical className="text-xs" /> View record
                    </button>
                  ) : <span className="text-ink-300">—</span>;
                } },
              ]} />
            )}
          </>
        )}

        {/* REMINDERS */}
        {tab === 'reminders' && (
          <>
            <SectionHead title="Reminders" action={isDoctor && addLink(`/doctor/reminders?${q}`, 'Manage')} />
            {data.reminders.length === 0 ? <Empty icon={FaHourglassHalf} text="No reminders set" /> : (
              <DataTable rows={data.reminders} columns={[
                { label: 'When', className: 'whitespace-nowrap', render: (r) => new Date(r.reminderDateTime).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) },
                { label: 'Reminder', className: 'font-semibold text-ink-900 min-w-[220px]', render: (r) => r.message },
                { label: 'Doctor', className: 'whitespace-nowrap', render: (r) => (r.doctorName ? formatDoctorName(r.doctorName) : '—') },
                { label: 'Status', render: (r) => <span className={r.isSent ? 'badge-success' : 'badge-warning'}>{r.isSent ? 'Sent' : 'Pending'}</span> },
              ]} />
            )}
          </>
        )}
      </div>

      {showUpload && (
        <UploadModal petId={pet.id} petName={pet.name} onClose={() => setShowUpload(false)}
          onDone={() => { setShowUpload(false); reloadReports(); }} />
      )}
      {historyFor && (
        <HistoryModal isDoctor={isDoctor} type={historyFor.type} id={historyFor.id} title={historyFor.title}
          onClose={() => setHistoryFor(null)} />
      )}
      {weightModal.open && (
        <WeightModal petId={pet.id} petName={pet.name} editing={weightModal.editing}
          onClose={() => setWeightModal({ open: false, editing: null })}
          onDone={() => { setWeightModal({ open: false, editing: null }); reloadWeight(); }} />
      )}
    </div>
  );
};

export default PetProfileView;





