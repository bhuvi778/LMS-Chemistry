import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import toast from 'react-hot-toast';
import {
  User,
  Mail,
  Phone,
  Shield,
  Calendar,
  Lock,
  Save,
  Loader2,
  Image as ImageIcon,
  LogOut,
  Smartphone,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Monitor,
  RefreshCw,
  Download,
  FileText,
  GraduationCap,
  BrainCircuit,
  CreditCard,
  AlertCircle,
  Check,
  X,
} from 'lucide-react';
import BankTransferModal from '../components/BankTransferModal.jsx';
import StudentIdentityVerificationPanel from '../components/StudentIdentityVerificationPanel.jsx';
import VerifiedStudentBadge from '../components/VerifiedStudentBadge.jsx';

export default function Profile() {
  const { user, updateProfile, logout, setUser } = useAuth();
  const location = useLocation();
  const isStudentPanel = location.pathname.startsWith('/student');
  const [tab, setTab] = useState('info'); // 'info' | 'academic' | 'password' | 'security'
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    avatar: user?.avatar || '',
  });

  // Phone verification/change state
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState(1); // 1: new phone, 2: enter OTP
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);

  const [academic, setAcademic] = useState({
    grade: user?.grade || '',
    stream: user?.stream || '',
    board: user?.board || '',
    exams: user?.exams || '',
    language: user?.language || '',
    city: user?.city || '',
    state: user?.state || '',
    category: user?.category || '',
  });
  const [skillDetails, setSkillDetails] = useState({
    grade: user?.skillDetails?.grade || '',
    board: user?.skillDetails?.board || '',
    skill: user?.skillDetails?.skill || '',
    language: user?.skillDetails?.language || '',
    state: user?.skillDetails?.state || '',
    city: user?.skillDetails?.city || '',
  });

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        avatar: user.avatar || '',
      });
      setAcademic({
        grade: user.grade || '',
        stream: user.stream || '',
        board: user.board || '',
        exams: user.exams || '',
        language: user.language || '',
        city: user.city || '',
        state: user.state || '',
        category: user.category || '',
      });
      setSkillDetails({
        grade: user.skillDetails?.grade || '',
        board: user.skillDetails?.board || '',
        skill: user.skillDetails?.skill || '',
        language: user.skillDetails?.language || '',
        state: user.skillDetails?.state || '',
        city: user.skillDetails?.city || '',
      });
    }
  }, [user]);

  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get('/categories')
      .then((res) => {
        setCategories(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        console.error('Failed to load categories', err);
      });
  }, []);

  const [pw, setPw] = useState({ currentPassword: '', password: '', confirm: '' });

  // Security/2FA state
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(false); // waiting for OTP to enable 2FA
  const [otpCode, setOtpCode] = useState('');
  const [otpSaving, setOtpSaving] = useState(false);

  // Payments / Bank Transfers state
  const [bankTransfers, setBankTransfers] = useState([]);
  const [loadingTransfers, setLoadingTransfers] = useState(false);
  const [activeTransferModal, setActiveTransferModal] = useState(null);
  const [onlinePayments, setOnlinePayments] = useState([]);
  const [vodSubscriptions, setVodSubscriptions] = useState([]);
  const [billingError, setBillingError] = useState('');

  if (!user) return null;

  const initials = (user.name || user.email || '?')
    .split(' ')
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleRequestPhoneChange = async (e) => {
    e.preventDefault();
    const trimmed = newPhone.trim();
    if (!trimmed) return toast.error('Please enter your phone number');
    if (!/^\+91\d{10}$/.test(trimmed)) {
      return toast.error('Please enter a valid +91 phone number (e.g. +919876543210)');
    }
    if (!phoneConsent) return toast.error('Please accept the communication consent');
    setPhoneBusy(true);
    try {
      await api.post('/auth/request-phone-verification', { phone: trimmed, communicationConsent: true });
      toast.success('Verification OTP sent to your WhatsApp!');
      setPhoneStep(2);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to send OTP');
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneChange = async (e) => {
    e.preventDefault();
    if (!phoneOtp.trim() || phoneOtp.trim().length !== 6) {
      return toast.error('Please enter the 6-digit OTP');
    }
    setPhoneBusy(true);
    try {
      const { data } = await api.post('/auth/verify-phone-verification', { code: phoneOtp.trim(), phone: newPhone.trim(), communicationConsent: true });
      toast.success('Phone number updated successfully!');
      setUser(data);
      setShowPhoneModal(false);
      setNewPhone('');
      setPhoneOtp('');
      setPhoneStep(1);
      setPhoneConsent(false);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Verification failed');
    } finally {
      setPhoneBusy(false);
    }
  };

  const saveInfo = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name: form.name.trim(), phone: form.phone.trim(), avatar: form.avatar.trim() });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveAcademic = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        profileType: 'academic',
        grade: academic.grade.trim(),
        stream: academic.stream.trim(),
        board: academic.board.trim(),
        exams: academic.exams.trim(),
        language: academic.language.trim(),
        city: academic.city.trim(),
        state: academic.state.trim(),
        category: academic.category.trim(),
      });
      toast.success('Academic details updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateCommunicationConsent = async (value) => {
    if (value === user.communicationConsent) return;
    setConsentBusy(true);
    try {
      const { data } = await api.put('/auth/me', { communicationConsent: value });
      setUser(data);
      toast.success(value ? 'Communication consent enabled' : 'Communication consent set to No');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Could not update consent');
    } finally {
      setConsentBusy(false);
    }
  };

  const saveSkillDetails = async (e) => {
    e.preventDefault();
    if (Object.values(skillDetails).some((value) => !value.trim())) {
      return toast.error('Please complete all Skill Details');
    }
    setSaving(true);
    try {
      await updateProfile({ profileType: 'skill', skillDetails });
      toast.success('Skill details updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.password.length < 6) return toast.error('New password must be 6+ chars');
    if (pw.password !== pw.confirm) return toast.error('Passwords do not match');
    setSaving(true);
    try {
      await updateProfile({ currentPassword: pw.currentPassword, password: pw.password });
      toast.success('Password changed');
      setPw({ currentPassword: '', password: '', confirm: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Security helpers ──
  const fetchSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const { data } = await api.get('/auth/sessions');
      setSessions(data);
    } catch { /* ignore */ }
    finally { setSessionsLoading(false); }
  }, []);

  const fetchBilling = useCallback(async () => {
    setLoadingTransfers(true);
    setBillingError('');
    const requestConfig = { params: { _refresh: Date.now() } };
    const [transfersResult, paymentsResult, subscriptionsResult] = await Promise.allSettled([
      api.get('/bank-transfer/me', requestConfig),
      api.get('/payment/me', requestConfig),
      api.get('/payment/vod-subscription/me', requestConfig),
    ]);

    if (transfersResult.status === 'fulfilled') setBankTransfers(Array.isArray(transfersResult.value.data) ? transfersResult.value.data : []);
    if (paymentsResult.status === 'fulfilled') setOnlinePayments(Array.isArray(paymentsResult.value.data) ? paymentsResult.value.data : []);
    if (subscriptionsResult.status === 'fulfilled') setVodSubscriptions(Array.isArray(subscriptionsResult.value.data) ? subscriptionsResult.value.data : []);

    const failed = [transfersResult, paymentsResult, subscriptionsResult].filter((result) => result.status === 'rejected').length;
    if (failed) setBillingError(`${failed} billing section${failed > 1 ? 's' : ''} could not be refreshed. Please retry.`);
    setLoadingTransfers(false);
  }, []);

  useEffect(() => {
    if (tab === 'security') fetchSessions();
    if (tab === 'payments') fetchBilling();
  }, [tab, fetchSessions, fetchBilling]);

  const downloadInvoice = async (payment) => {
    try {
      const response = await api.get(`/payment/invoice/${payment._id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${payment.invoiceNumber || payment._id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invoice is not available');
    }
  };

  const revokeSession = async (id) => {
    try {
      await api.delete(`/auth/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s._id !== id));
      toast.success('Session revoked');
    } catch (err) { toast.error(err.message); }
  };

  const revokeAll = async () => {
    if (!confirm('Revoke all other sessions? You will stay logged in here.')) return;
    try {
      await api.delete('/auth/sessions');
      toast.success('All other sessions revoked');
      fetchSessions();
    } catch (err) { toast.error(err.message); }
  };

  const handle2FAToggle = async () => {
    const enable = !user.twoFactorEnabled;
    setOtpSaving(true);
    try {
      const { data } = await api.put('/auth/2fa', { enable });
      if (data.requiresVerification) {
        setOtpStep(true);
        toast.success('OTP sent to your email');
      } else {
        setUser((prev) => ({ ...prev, twoFactorEnabled: false, twoFactorMethod: 'none' }));
        toast.success('2FA disabled');
      }
    } catch (err) { toast.error(err.message); }
    finally { setOtpSaving(false); }
  };

  const confirm2FA = async (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) return toast.error('Enter the 6-digit OTP');
    setOtpSaving(true);
    try {
      const { data } = await api.post('/auth/2fa/verify', { code: otpCode });
      setUser((prev) => ({ ...prev, twoFactorEnabled: true, twoFactorMethod: 'email' }));
      setOtpStep(false);
      setOtpCode('');
      toast.success(data.message || '2FA enabled');
    } catch (err) {
      toast.error(err.message);
      setOtpCode('');
    } finally { setOtpSaving(false); }
  };

  const TABS = [
    { k: 'info', l: 'Personal Info', i: User },
    { k: 'academic', l: 'Academic Details', i: GraduationCap },
    { k: 'skill', l: 'Skill Details', i: BrainCircuit },
    ...(user.role === 'student' ? [{ k: 'verification', l: 'Verification', i: ShieldCheck }] : []),
    { k: 'password', l: 'Password', i: Lock },
    { k: 'security', l: 'Security', i: ShieldCheck },
    { k: 'payments', l: 'Billing & Payments', i: CreditCard },
  ];

  return (
    <div>
      {/* Header band */}
      {!isStudentPanel ? (
        <section className="relative overflow-hidden bg-gradient-brand text-white">
          <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_20%_30%,#fff_0%,transparent_40%),radial-gradient(circle_at_80%_70%,#fff_0%,transparent_40%)]" />
          <div className="relative container-x py-12 flex flex-col sm:flex-row gap-6 items-start sm:items-center">
            <div className="relative">
              {form.avatar ? (
                <img
                  src={form.avatar}
                  alt={user.name}
                  className="w-24 h-24 rounded-2xl object-cover border-4 border-white/30 shadow-xl"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-white/20 backdrop-blur grid place-items-center text-3xl font-extrabold border-4 border-white/30 shadow-xl">
                  {initials}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-white/80 text-xs font-semibold uppercase tracking-wider">
                <Shield size={12} /> {user.role === 'admin' ? 'Admin Account' : 'Student Account'}
              </div>
              <h1 className="mt-1 flex items-center gap-2 truncate font-display text-3xl font-extrabold sm:text-4xl"><span className="truncate">{user.name}</span>{user.verifiedStudent && <VerifiedStudentBadge size={21} />}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-white/90 text-sm">
                <span className="flex items-center gap-1.5"><Mail size={14} /> {user.email}</span>
                {user.createdAt && <span className="flex items-center gap-1.5"><Calendar size={14} /> Joined {new Date(user.createdAt).toLocaleDateString()}</span>}
              </div>
            </div>
            <div className="flex gap-2">
              {user.role === 'admin' ? (
                <Link to="/admin" className="btn bg-white/20 backdrop-blur hover:bg-white/30 text-white">
                  <Shield size={16} /> Admin Panel
                </Link>
              ) : (
                <Link to="/dashboard" className="btn bg-white/20 backdrop-blur hover:bg-white/30 text-white">
                  My Dashboard
                </Link>
              )}
              <button onClick={logout} className="btn bg-white text-brand-700 hover:bg-slate-100">
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="mb-6">
          <h1 className="font-display text-2xl font-extrabold text-slate-800">My Profile</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your account information, learning details, and security.</p>
        </div>
      )}

      <section className={isStudentPanel ? "py-2" : "container-x py-10"}>
        <div className="grid lg:grid-cols-[220px,1fr] gap-8">
          {/* Tabs */}
          <aside className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 whitespace-nowrap scrollbar-none">
            {TABS.map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition text-left shrink-0 ${
                  tab === t.k ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <t.i size={16} /> {t.l}
              </button>
            ))}
          </aside>

          {/* Content */}
          <div>
            {tab === 'info' && (
              <form onSubmit={saveInfo} className="card p-6 sm:p-8 max-w-2xl">
                <h2 className="font-display text-xl font-extrabold">Personal Information</h2>
                <p className="text-slate-500 text-sm mt-1">Keep your profile up to date.</p>
                <div className="grid sm:grid-cols-2 gap-4 mt-6">
                  <div>
                    <label className="label">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input className="input !pl-9" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                    </div>
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input className="input !pl-9 bg-slate-50" value={user.email} disabled />
                    </div>
                    {user.isEmailVerified ? (
                      <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                        <ShieldCheck size={12} className="text-emerald-500" /> Email is verified.
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400 mt-1">Email is not verified.</p>
                    )}
                  </div>
                  <div>
                    <label className="label">Phone</label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">+91</span>
                        <input
                          className="input !pl-14"
                          value={form.phone ? String(form.phone).replace(/^\+?91\s?/, '') : ''}
                          disabled={isStudentPanel && user.isWhatsappVerified}
                          onChange={(e) => {
                            const val = e.target.value.replace(/^\+?91\s?/, '');
                            setForm({ ...form, phone: val ? '+91' + val : '' });
                          }}
                          placeholder="98765 43210"
                        />
                      </div>
                      {isStudentPanel && user.isWhatsappVerified && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewPhone('+91');
                            setPhoneOtp('');
                            setPhoneStep(1);
                            setPhoneConsent(false);
                            setShowPhoneModal(true);
                          }}
                          className="px-3 py-2 text-xs font-bold text-brand-700 bg-brand-50 border border-brand-200 rounded-xl hover:bg-brand-100 transition shrink-0"
                        >
                          Update
                        </button>
                      )}
                    </div>
                    {user.isWhatsappVerified ? (
                      <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                        <ShieldCheck size={12} className="text-emerald-500" /> Phone is verified on WhatsApp.
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400 mt-1">Please enter your 10-digit phone number.</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Avatar URL</label>
                    <div className="relative">
                      <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input className="input !pl-9" value={form.avatar} onChange={(e) => setForm({ ...form, avatar: e.target.value })} placeholder="https://…" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Paste a link to your profile picture.</p>
                  </div>
                  <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-black text-slate-800">Communication consent</p>
                        <p className="mt-1 text-[11px] leading-5 text-slate-500">SMS, E-mail, OBD, Google RCS and WhatsApp service, offer and update communication.</p>
                      </div>
                      <div className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1 sm:self-auto">
                        {[true, false].map((value) => (
                          <button key={String(value)} type="button" disabled={consentBusy} onClick={() => updateCommunicationConsent(value)} className={`rounded-lg px-4 py-2 text-xs font-black transition ${user.communicationConsent === value ? value ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
                            {value ? 'Yes' : 'No'}
                          </button>
                        ))}
                      </div>
                    </div>
                    {user.communicationConsentUpdatedAt && <p className="mt-2 text-[10px] font-semibold text-slate-400">Updated {new Date(user.communicationConsentUpdatedAt).toLocaleString('en-IN')}</p>}
                  </div>
                </div>
                <button disabled={saving} className="btn-primary mt-6">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Save Changes
                </button>
              </form>
            )}

            {tab === 'academic' && (
              <form onSubmit={saveAcademic} className="card p-6 sm:p-8 max-w-2xl">
                <h2 className="font-display text-xl font-extrabold">Academic Details</h2>
                <p className="text-slate-500 text-sm mt-1">Your educational background helps us personalise content for you.</p>
                <div className="grid sm:grid-cols-2 gap-4 mt-6">
                  <div>
                    <label className="label">Class</label>
                    <select className="input" value={academic.grade} onChange={(e) => setAcademic({ ...academic, grade: e.target.value })} required>
                      <option value="">Select Class</option>
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="Class 12+">Class 12+</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Stream</label>
                    <select className="input" value={academic.stream} onChange={(e) => setAcademic({ ...academic, stream: e.target.value })} required>
                      <option value="">Select Stream</option>
                      <option value="Medical">Medical</option>
                      <option value="Non-Medical">Non-Medical</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Board</label>
                    <select className="input" value={academic.board} onChange={(e) => setAcademic({ ...academic, board: e.target.value })} required>
                      <option value="">Select Board</option>
                      <option value="CBSE">CBSE</option>
                      <option value="IB">IB</option>
                      <option value="ICSE">ICSE</option>
                      <option value="IGCSE">IGCSE</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Target</label>
                    <select className="input" value={academic.exams} onChange={(e) => setAcademic({ ...academic, exams: e.target.value })} required>
                      <option value="">Select Target</option>
                      <option value="JEE">JEE</option>
                      <option value="NEET">NEET</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Preferred Language</label>
                    <select className="input" value={academic.language} onChange={(e) => setAcademic({ ...academic, language: e.target.value })} required>
                      <option value="">Select Language</option>
                      <option value="English">English</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">State</label>
                    <input
                      type="text"
                      className="input"
                      value={academic.state}
                      onChange={(e) => setAcademic({ ...academic, state: e.target.value })}
                      placeholder="Enter State"
                      required
                    />
                  </div>
                  <div>
                    <label className="label">City</label>
                    <input
                      type="text"
                      className="input"
                      value={academic.city}
                      onChange={(e) => setAcademic({ ...academic, city: e.target.value })}
                      placeholder="Enter City"
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Exam Category</label>
                    <select className="input" value={academic.category} onChange={(e) => setAcademic({ ...academic, category: e.target.value })} required>
                      <option value="">Select Exam Category</option>
                      {categories.map((cat) => (
                        <option key={cat._id || cat.name} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button disabled={saving} className="btn-primary mt-6">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Save Academic Details
                </button>
              </form>
            )}

            {tab === 'skill' && (
              <form onSubmit={saveSkillDetails} className="card p-6 sm:p-8 max-w-2xl">
                <h2 className="font-display text-xl font-extrabold">Skill Details</h2>
                <p className="text-slate-500 text-sm mt-1">Choose the skill learning profile that best matches your account.</p>
                {user.profileType === 'skill' && (
                  <p className="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">Current learning profile</p>
                )}
                <div className="grid sm:grid-cols-2 gap-4 mt-6">
                  <div>
                    <label className="label">Class</label>
                    <select className="input" value={skillDetails.grade} onChange={(e) => setSkillDetails({ ...skillDetails, grade: e.target.value })} required>
                      <option value="">Select Class</option>
                      {['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Board</label>
                    <select className="input" value={skillDetails.board} onChange={(e) => setSkillDetails({ ...skillDetails, board: e.target.value })} required>
                      <option value="">Select Board</option>
                      {['CBSE', 'ICSE', 'IB', 'IGCSE', 'State Board'].map((board) => <option key={board} value={board}>{board}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Skill</label>
                    <select className="input" value={skillDetails.skill} onChange={(e) => setSkillDetails({ ...skillDetails, skill: e.target.value })} required>
                      <option value="">Select Skill</option>
                      <option value="Vedic Math">Vedic Math</option>
                      <option value="AI Classroom">AI Classroom</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Preferred Language</label>
                    <select className="input" value={skillDetails.language} onChange={(e) => setSkillDetails({ ...skillDetails, language: e.target.value })} required>
                      <option value="">Select Language</option>
                      <option value="English">English</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">State</label>
                    <input className="input" value={skillDetails.state} onChange={(e) => setSkillDetails({ ...skillDetails, state: e.target.value })} placeholder="Enter State" required />
                  </div>
                  <div>
                    <label className="label">City</label>
                    <input className="input" value={skillDetails.city} onChange={(e) => setSkillDetails({ ...skillDetails, city: e.target.value })} placeholder="Enter City" required />
                  </div>
                </div>
                <button disabled={saving} className="btn-primary mt-6">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Save Skill Details
                </button>
              </form>
            )}

            {tab === 'verification' && user.role === 'student' && (
              <StudentIdentityVerificationPanel onVerified={() => setUser((current) => ({ ...current, verifiedStudent: true }))} />
            )}

            {tab === 'password' && (
              <form onSubmit={savePassword} className="card p-6 sm:p-8 max-w-md">
                <h2 className="font-display text-xl font-extrabold">Change Password</h2>
                <p className="text-slate-500 text-sm mt-1">Use a strong password of at least 6 characters.</p>
                <div className="mt-6 space-y-4">
                  <div>
                    <label className="label">Current Password</label>
                    <input type="password" className="input" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">New Password</label>
                    <input type="password" className="input" required value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Confirm New Password</label>
                    <input type="password" className="input" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
                  </div>
                </div>
                <button disabled={saving} className="btn-primary mt-6">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                  Update Password
                </button>
              </form>
            )}

            {tab === 'security' && (
              <div className="space-y-6 max-w-2xl">
                {/* 2FA Card */}
                <div className="card p-6 sm:p-8">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${user.twoFactorEnabled ? 'bg-green-100' : 'bg-slate-100'}`}>
                      {user.twoFactorEnabled
                        ? <ShieldCheck size={24} className="text-green-600" />
                        : <ShieldOff size={24} className="text-slate-500" />}
                    </div>
                    <div className="flex-1">
                      <h2 className="font-display text-xl font-extrabold">Two-Factor Authentication</h2>
                      <p className="text-slate-500 text-sm mt-1">
                        {user.twoFactorEnabled
                          ? 'Your account is protected with email OTP verification on every login.'
                          : 'Add an extra layer of security. An OTP is sent to your email at login.'}
                      </p>
                      <div className="mt-1">
                        <span className={`chip text-xs ${user.twoFactorEnabled ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                          {user.twoFactorEnabled ? '✓ Enabled — Email OTP' : 'Disabled'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!otpStep ? (
                    <button
                      onClick={handle2FAToggle}
                      disabled={otpSaving}
                      className={`mt-5 btn ${user.twoFactorEnabled ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200' : 'btn-primary'}`}
                    >
                      {otpSaving && <Loader2 size={14} className="animate-spin" />}
                      {user.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA via Email'}
                    </button>
                  ) : (
                    <form onSubmit={confirm2FA} className="mt-5">
                      <p className="text-sm text-slate-600 mb-3">
                        Enter the 6-digit OTP sent to <b>{user.email}</b>
                      </p>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          className="input text-center text-xl tracking-[0.4em] font-bold w-full sm:w-44"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          autoFocus
                        />
                        <div className="flex gap-2">
                          <button disabled={otpSaving} className="btn-primary flex-1 sm:flex-none justify-center">
                            {otpSaving ? <Loader2 size={14} className="animate-spin" /> : 'Verify & Enable'}
                          </button>
                          <button type="button" onClick={() => { setOtpStep(false); setOtpCode(''); }} className="btn flex-1 sm:flex-none justify-center">
                            Cancel
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>

                {/* Active Sessions Card */}
                <div className="card p-6 sm:p-8">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-xl font-extrabold">Active Sessions</h2>
                      <p className="text-slate-500 text-sm mt-0.5">Devices currently logged into your account.</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={fetchSessions} className="btn text-xs" title="Refresh">
                        <RefreshCw size={14} className={sessionsLoading ? 'animate-spin' : ''} />
                      </button>
                      {sessions.length > 1 && (
                        <button onClick={revokeAll} className="btn text-xs text-red-600 hover:bg-red-50 border-red-200">
                          Revoke All Others
                        </button>
                      )}
                    </div>
                  </div>
                  {sessionsLoading ? (
                    <div className="flex items-center gap-2 text-slate-400 py-4">
                      <Loader2 size={16} className="animate-spin" /> Loading sessions…
                    </div>
                  ) : sessions.length === 0 ? (
                    <p className="text-slate-400 text-sm py-4">No active sessions found.</p>
                  ) : (
                    <div className="space-y-3">
                      {sessions.map((s, i) => (
                        <div key={s._id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="p-2 bg-white rounded-lg border border-slate-100 shadow-sm">
                            {/Mobile|Android|iOS|iPhone/i.test(s.deviceInfo)
                              ? <Smartphone size={18} className="text-slate-500" />
                              : <Monitor size={18} className="text-slate-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-slate-800 truncate">{s.deviceInfo}</span>
                              {i === 0 && <span className="chip bg-green-100 text-green-700 text-[10px] py-0.5">Current</span>}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              IP: {s.ip || '—'} · Last active: {new Date(s.lastActive).toLocaleString('en-IN')}
                            </div>
                          </div>
                          {i !== 0 && (
                            <button onClick={() => revokeSession(s._id)} className="btn text-xs text-red-600 hover:bg-red-50 border-red-200">
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Danger Zone - Account Deletion */}
                <div className="card p-6 sm:p-8 border border-red-200 bg-red-50/30">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-red-100">
                      <Trash2 size={24} className="text-red-600" />
                    </div>
                    <div className="flex-1">
                      <h2 className="font-display text-xl font-extrabold text-red-950">Danger Zone</h2>
                      <p className="text-red-700/80 text-sm mt-1">
                        Permanently delete your account. This action is irreversible. All of your course progress, test scores, coin balance, and login details will be permanently destroyed.
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex justify-end">
                    <button
                      onClick={async () => {
                        const firstConfirm = confirm('WARNING: Are you absolutely sure you want to permanently delete your account? This action cannot be undone and you will lose all access immediately.');
                        if (!firstConfirm) return;
                        
                        const secondConfirm = confirm('Are you completely sure? Your progress, credentials, and test attempts will be wiped from the server.');
                        if (!secondConfirm) return;
                        
                        const verification = prompt('Type "DELETE MY ACCOUNT" to confirm permanent deletion:');
                        if (verification !== 'DELETE MY ACCOUNT') {
                          toast.error('Confirmation text mismatch. Deletion cancelled.');
                          return;
                        }
                        
                        setSaving(true);
                        try {
                          await api.delete('/auth/delete-account');
                          toast.success('Your account has been deleted successfully');
                          logout();
                        } catch (err) {
                          toast.error(err.response?.data?.message || 'Failed to delete account');
                        } finally {
                          setSaving(false);
                        }
                      }}
                      disabled={saving}
                      className="btn bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md transition"
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete My Account
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'payments' && (
              <div className="space-y-6 max-w-3xl">
                <div className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-brand-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-extrabold text-slate-800">Billing overview</p>
                    <p className="mt-0.5 text-xs text-slate-500">Online purchases, VOD subscriptions and offline requests are refreshed together.</p>
                  </div>
                  <button type="button" onClick={fetchBilling} disabled={loadingTransfers} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-xs font-extrabold text-brand-700 transition hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60">
                    <RefreshCw size={14} className={loadingTransfers ? 'animate-spin' : ''} /> Refresh billing
                  </button>
                </div>

                {billingError && <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800"><AlertCircle size={16} className="mt-0.5 shrink-0" /><span>{billingError}</span></div>}

                <div className="card p-6 sm:p-8 bg-white border border-slate-100 shadow-soft">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div><h2 className="font-display text-xl font-extrabold text-slate-800">VOD Subscriptions</h2><p className="mt-1 text-sm text-slate-500">Current access, billing cycle and auto-debit status.</p></div>
                    <Link to="/student/my-subscription" className="inline-flex items-center justify-center rounded-xl border border-brand-200 px-3 py-2 text-xs font-extrabold text-brand-700 hover:bg-brand-50">Manage subscriptions</Link>
                  </div>
                  {loadingTransfers ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-slate-400"><Loader2 size={20} className="animate-spin text-brand-500" /> Loading subscriptions…</div>
                  ) : vodSubscriptions.length === 0 ? (
                    <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-100 py-9 text-center text-slate-400"><CreditCard className="mx-auto mb-2 text-slate-300" size={30} /><p className="text-sm font-semibold">No VOD subscription found</p></div>
                  ) : (
                    <div className="mt-6 space-y-3">{vodSubscriptions.map((subscription) => {
                      const accessUntil = subscription.access?.accessUntil || subscription.currentEnd || subscription.trialEndsAt;
                      const accessActive = subscription.access?.accessActive;
                      return <div key={subscription._id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0"><p className="truncate text-sm font-extrabold text-slate-800">{subscription.course?.title || 'VOD Batch'}</p><p className="mt-1 text-xs font-semibold capitalize text-slate-500">{subscription.billingCycle || 'Subscription'} · ₹{Number(subscription.amount || 0).toLocaleString('en-IN')}</p></div>
                          <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase ${accessActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : subscription.status === 'paused' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-600'}`}>{accessActive ? 'Access active' : subscription.status || 'Inactive'}</span>
                        </div>
                        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2"><p className="rounded-xl bg-white p-3 text-slate-500">Access through<br /><b className="mt-1 inline-block text-slate-800">{accessUntil ? new Date(accessUntil).toLocaleDateString('en-IN') : 'Not available'}</b></p><p className="rounded-xl bg-white p-3 text-slate-500">Auto-debit<br /><b className="mt-1 inline-block text-slate-800">{subscription.cancelAtCycleEnd ? 'Stopping at cycle end' : subscription.status === 'paused' ? 'Paused' : ['active', 'authenticated'].includes(subscription.status) ? 'Enabled' : 'Inactive'}</b></p></div>
                      </div>;
                    })}</div>
                  )}
                </div>

                <div className="card p-6 sm:p-8 bg-white border border-slate-100 shadow-soft">
                  <h2 className="font-display text-xl font-extrabold text-slate-800">Online Payments & Invoices</h2>
                  <p className="mt-1 text-sm text-slate-500">Successful Razorpay payments appear here immediately.</p>
                  {loadingTransfers ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-slate-400"><Loader2 size={20} className="animate-spin text-brand-500" /> Loading online payments…</div>
                  ) : onlinePayments.length === 0 ? (
                    <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-100 py-9 text-center text-slate-400"><FileText className="mx-auto mb-2 text-slate-300" size={30} /><p className="text-sm font-semibold">No successful online payments found</p></div>
                  ) : (
                    <div className="mt-6 space-y-3">{onlinePayments.map((payment) => {
                      const title = payment.course?.title || payment.testSeries?.title || payment.skillSectionTitle || payment.skillModuleTitle || 'Ace2Examz purchase';
                      const kind = payment.paymentKind === 'subscription_trial' ? 'VOD trial payment' : payment.paymentKind === 'subscription_charge' ? 'VOD subscription charge' : payment.itemType === 'test_series' ? 'Test Series' : payment.itemType?.startsWith('skill_') ? 'Skill course' : payment.course?.isPowerCourse ? 'Power Batch' : payment.course?.isVodCourse ? 'VOD Batch' : 'Course';
                      return <div key={payment._id} className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-600">{kind}</p><h3 className="mt-1 truncate text-sm font-extrabold text-slate-800">{title}</h3><p className="mt-1 text-xs text-slate-500">Paid <b>₹{Number(payment.amount || 0).toLocaleString('en-IN')}</b> · {new Date(payment.invoiceGeneratedAt || payment.updatedAt || payment.createdAt).toLocaleDateString('en-IN')}</p>{payment.invoiceNumber && <p className="mt-1 text-[10px] font-semibold text-slate-400">Invoice {payment.invoiceNumber}</p>}</div>
                        <button type="button" onClick={() => downloadInvoice(payment)} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-700 transition hover:border-brand-200 hover:text-brand-700"><Download size={14} /> Invoice</button>
                      </div>;
                    })}</div>
                  )}
                </div>

                <div className="card p-6 sm:p-8 bg-white border border-slate-100 shadow-soft">
                  <h2 className="font-display text-xl font-extrabold text-slate-800">Offline & Bank Payments</h2>
                  <p className="text-slate-500 text-sm mt-1">Track and manage your requested offline enrollments.</p>

                  {loadingTransfers ? (
                    <div className="flex items-center gap-2 text-slate-400 py-10 justify-center">
                      <Loader2 size={20} className="animate-spin text-brand-500" /> Loading transaction requests…
                    </div>
                  ) : bankTransfers.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 border-2 border-dashed border-slate-100 rounded-2xl mt-6">
                      <CreditCard className="mx-auto mb-2 text-slate-300" size={32} />
                      <p className="text-sm font-semibold">No payment requests found</p>
                      <p className="text-xs text-slate-400 mt-1">Submit bank transfer requests during course checkout.</p>
                    </div>
                  ) : (
                    <div className="space-y-4 mt-6">
                      {bankTransfers.map((req) => {
                        const item = req.itemType === 'course' ? req.course : req.testSeries;
                        return (
                          <div key={req._id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                              {item?.thumbnail ? (
                                <img src={item.thumbnail} alt={item.title} className="w-16 h-10 object-cover rounded-lg border shrink-0" />
                              ) : (
                                <div className="w-16 h-10 bg-slate-200 rounded-lg shrink-0 flex items-center justify-center">
                                  <CreditCard size={18} className="text-slate-400" />
                                </div>
                              )}
                              <div>
                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                  {req.itemType === 'course' ? 'Course Enrollment' : 'Test Series Access'}
                                </span>
                                <h4 className="font-bold text-slate-800 text-sm leading-snug">{item?.title || 'Deleted Item'}</h4>
                                <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                                  <span>Total: <b>₹{req.totalAmount}</b></span>
                                  <span>•</span>
                                  <span>Requested: {new Date(req.createdAt).toLocaleDateString('en-IN')}</span>
                                </div>
                                {req.adminNote && (
                                  <div className="mt-2 text-xs bg-rose-50 border border-rose-100 text-rose-700 p-2 rounded-lg flex items-start gap-1.5">
                                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                                    <span><strong>Admin Note:</strong> {req.adminNote}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                              {req.status === 'confirmed' && (
                                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1">
                                  <Check size={12} /> Confirmed
                                </span>
                              )}
                              {req.status === 'rejected' && (
                                <span className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                                  Rejected
                                </span>
                              )}
                              {req.status === 'pending' && (
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                                  <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold text-center">
                                    Pending Verification
                                  </span>
                                  <button
                                    onClick={() => setActiveTransferModal(req)}
                                    className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition text-center"
                                  >
                                    {req.screenshotUrl ? 'Update Screenshot' : 'Upload Screenshot'}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {activeTransferModal && (
                  <BankTransferModal
                    isOpen={!!activeTransferModal}
                    onClose={() => {
                      setActiveTransferModal(null);
                      fetchBilling();
                    }}
                    itemType={activeTransferModal.itemType}
                    itemId={activeTransferModal.itemType === 'course' ? activeTransferModal.course?._id : activeTransferModal.testSeries?._id}
                    itemName={activeTransferModal.itemType === 'course' ? activeTransferModal.course?.title : activeTransferModal.testSeries?.title}
                    baseAmount={activeTransferModal.baseAmount}
                    initialRequest={activeTransferModal}
                  />
                )}

              </div>
            )}
          </div>
        </div>
      </section>

      {/* Phone Verification Modal */}
      {showPhoneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="h-1.5 w-full bg-brand-500" />
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-800">Update Phone Number</h3>
                <button
                  onClick={() => setShowPhoneModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              {phoneStep === 1 ? (
                <form onSubmit={handleRequestPhoneChange} className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Enter your new mobile number. We will send a 6-digit verification code via WhatsApp.
                  </p>
                  <div>
                    <label className="label text-[10px] uppercase font-extrabold tracking-wider text-slate-460">New Phone Number</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">+91</span>
                      <input
                        type="tel"
                        required
                        value={newPhone.replace(/^\+91/, '')}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setNewPhone(val ? '+91' + val : '+91');
                        }}
                        placeholder="9876543210"
                        className="input !pl-12"
                      />
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <input type="checkbox" checked={phoneConsent} onChange={(e) => setPhoneConsent(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600" />
                    <span className="text-[11px] font-semibold leading-5 text-slate-600">I would like to receive communication via SMS, E-mail, OBD, Google RCS, and WhatsApp regarding my services, offers, and updates.</span>
                  </label>
                  <button
                    type="submit"
                    disabled={phoneBusy}
                    className="w-full btn-primary py-2.5 flex items-center justify-center gap-2"
                  >
                    {phoneBusy && <Loader2 className="animate-spin" size={14} />}
                    Send Verification OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneChange} className="space-y-4">
                  <p className="text-xs text-slate-500">
                    We sent a 6-digit OTP code to: <b>{newPhone}</b> via WhatsApp. Please enter the code below.
                  </p>
                  <div>
                    <label className="label text-[10px] uppercase font-extrabold tracking-wider text-slate-465">Enter 6-Digit OTP</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={phoneOtp}
                      onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="input text-center text-lg font-black tracking-widest"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPhoneStep(1)}
                      className="flex-1 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={phoneBusy}
                      className="flex-1 btn-primary py-2 flex items-center justify-center gap-2"
                    >
                      {phoneBusy && <Loader2 className="animate-spin" size={14} />}
                      Verify & Update
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

