import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BadgeCheck, FileCheck2, FileCheck2 as IdCard, Loader2, School, ShieldCheck, UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import VerifiedStudentBadge from './VerifiedStudentBadge.jsx';

const EMPTY_VERIFICATION = {
  status: 'not_submitted',
  school: { name: '', city: '', rollNumber: '', classLevel: '' },
  documents: { aadhaarCard: false, schoolIdCard: false },
};
const SCHOOL_CLASSES = [6, 7, 8, 9, 10, 11, 12];

export default function StudentIdentityVerificationPanel({ onVerified }) {
  const [verification, setVerification] = useState(EMPTY_VERIFICATION);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const [form, setForm] = useState({ schoolName: '', schoolCity: '', classLevel: '', schoolRollNumber: '' });
  const [aadhaarCard, setAadhaarCard] = useState(null);
  const [schoolIdCard, setSchoolIdCard] = useState(null);
  const aadhaarRef = useRef(null);
  const schoolRef = useRef(null);

  const applyVerification = (value) => {
    const next = { ...EMPTY_VERIFICATION, ...(value || {}), school: { ...EMPTY_VERIFICATION.school, ...(value?.school || {}) }, documents: { ...EMPTY_VERIFICATION.documents, ...(value?.documents || {}) } };
    setVerification(next);
    setForm({ schoolName: next.school.name || '', schoolCity: next.school.city || '', classLevel: next.school.classLevel || '', schoolRollNumber: next.school.rollNumber || '' });
    if (next.status === 'verified') onVerified?.(next);
  };

  const load = () => {
    setLoading(true);
    api.get('/ai-classroom/verification/me')
      .then(({ data }) => applyVerification(data))
      .catch((error) => toast.error(error.response?.data?.message || 'Verification status could not be loaded'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const selectFile = (event, setter) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      event.target.value = '';
      return toast.error('Choose a JPG, PNG, WebP or PDF document');
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      return toast.error('Document must be 5 MB or smaller');
    }
    setter(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!aadhaarCard && !verification.documents.aadhaarCard) return toast.error('Upload a masked Aadhaar card');
    if (!schoolIdCard && !verification.documents.schoolIdCard) return toast.error('Upload your current school ID');
    if (!consent) return toast.error('Accept the verification consent');
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    payload.append('consentAccepted', 'true');
    if (aadhaarCard) payload.append('aadhaarCard', aadhaarCard);
    if (schoolIdCard) payload.append('schoolIdCard', schoolIdCard);
    setSubmitting(true);
    try {
      const { data } = await api.post('/ai-classroom/verification/submit', payload, { headers: { 'Content-Type': 'multipart/form-data' } });
      applyVerification(data.verification);
      setAadhaarCard(null);
      setSchoolIdCard(null);
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Verification could not be submitted');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="card grid min-h-[260px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={28} /></div>;

  const retainedRecordComplete = Boolean(verification.documents.aadhaarCard && verification.documents.schoolIdCard && verification.school.classLevel);

  if (verification.status === 'verified' && retainedRecordComplete) return (
    <div className="card max-w-3xl border border-blue-100 p-6 sm:p-8">
      <div className="flex items-start gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blue-50"><VerifiedStudentBadge size={28} /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-xl font-extrabold text-slate-900">Identity check complete</h2><VerifiedStudentBadge size={18} /></div><p className="mt-2 text-sm leading-6 text-slate-500">Your blue trust tick is active across the student panel. Protected documents remain securely stored and are view-only for authorized admins during future checks.</p><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-blue-600">Method: {(verification.verificationMethod || 'manual_document').replaceAll('_', ' ')}</p></div></div>
    </div>
  );

  if (verification.status === 'pending') return (
    <div className="card max-w-3xl border border-amber-100 p-6 sm:p-8"><div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Loader2 className="animate-spin" size={22} /></span><div><h2 className="font-display text-xl font-extrabold text-slate-900">Verification under review</h2><p className="mt-2 text-sm leading-6 text-slate-500">Your masked Aadhaar and current school proof are available only to authorized admins. You will receive a notification after final approval.</p><p className="mt-3 text-xs font-semibold text-amber-700">Submitted {verification.submittedAt ? new Date(verification.submittedAt).toLocaleString('en-IN') : ''}</p></div></div></div>
  );

  const uploads = [
    { label: 'Masked Aadhaar card', hint: 'Mask the first 8 digits before upload', file: aadhaarCard, existing: verification.documents.aadhaarCard, ref: aadhaarRef, setter: setAadhaarCard },
    { label: 'Current school ID', hint: 'Name, school and photo should be clear', file: schoolIdCard, existing: verification.documents.schoolIdCard, ref: schoolRef, setter: setSchoolIdCard },
  ];

  return (
    <form onSubmit={submit} className="card max-w-3xl border border-slate-100 p-6 sm:p-8">
      <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-600"><BadgeCheck size={23} /></span><div><h2 className="font-display text-xl font-extrabold text-slate-900">Earn your Ace Verified badge</h2><p className="mt-1 text-sm leading-6 text-slate-500">A distinct Ace2Examz trust mark awarded after identity and current-school review. Your Aadhaar details are never displayed.</p></div></div>
      {verification.status === 'verified' && !retainedRecordComplete && <div className="mt-5 flex gap-2 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs leading-5 text-blue-800"><AlertTriangle className="mt-0.5 shrink-0" size={16} /><span><b>Refresh the old record.</b> The earlier storage policy did not retain all files/class data. Submit the missing details once for the protected read-only archive.</span></div>}
      {verification.status === 'rejected' && <div className="mt-5 flex gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-5 text-rose-800"><AlertTriangle className="mt-0.5 shrink-0" size={16} /><span><b>Correction required.</b> {verification.reviewNote || 'Please submit clear, matching documents again.'} Existing documents remain securely available to authorized admins.</span></div>}
      <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-5 text-blue-900"><p className="flex items-center gap-2 font-extrabold"><ShieldCheck size={15} /> Secure verification design</p><p className="mt-1 text-blue-700">This uses explicit-consent masked-document review. Submitted files remain protected, read-only, and available only to authorized admins for future checks.</p></div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label><span className="label flex items-center gap-1"><School size={13} /> School name</span><input className="input" required value={form.schoolName} onChange={(event) => setForm({ ...form, schoolName: event.target.value })} /></label>
        <label><span className="label">School Address</span><input className="input" autoComplete="street-address" required value={form.schoolCity} onChange={(event) => setForm({ ...form, schoolCity: event.target.value })} /></label>
        <label><span className="label">Choose the class</span><select className="input" required value={form.classLevel} onChange={(event) => setForm({ ...form, classLevel: event.target.value })}><option value="">Select class</option>{SCHOOL_CLASSES.map((value) => <option key={value} value={value}>Class {value}</option>)}</select></label>
        <label><span className="label">Roll number</span><input className="input" required value={form.schoolRollNumber} onChange={(event) => setForm({ ...form, schoolRollNumber: event.target.value })} /></label>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{uploads.map((upload) => <div key={upload.label} className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4"><p className="flex items-center gap-2 text-sm font-extrabold text-slate-800"><IdCard size={16} className="text-blue-600" /> {upload.label}</p><p className="mt-1 text-[10px] text-slate-500">{upload.file ? `${upload.file.name} · ${(upload.file.size / 1024 / 1024).toFixed(2)} MB` : upload.existing ? 'Protected file already submitted · choose to replace' : upload.hint}</p><input ref={upload.ref} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => selectFile(event, upload.setter)} className="sr-only" /><button type="button" onClick={() => upload.ref.current?.click()} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-extrabold text-blue-700"><UploadCloud size={14} /> {upload.file || upload.existing ? 'Replace file' : 'Choose file'}</button></div>)}</div>
      <label className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-600"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 accent-blue-600" /><span>I voluntarily consent to processing these documents only for student identity, school enrollment and certificate eligibility verification. I confirm that the Aadhaar card is masked.</span></label>
      <button type="submit" disabled={submitting} className="btn-primary mt-5 inline-flex items-center gap-2"><FileCheck2 size={15} /> {submitting ? 'Submitting securely…' : verification.status === 'verified' ? 'Submit refreshed record' : 'Submit verification request'}</button>
    </form>
  );
}
