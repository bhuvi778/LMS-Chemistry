import { useEffect, useState } from 'react';
import { Loader2, MessageCircle, Pencil, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';

const normalizeIndianPhone = (value) => {
  const raw = String(value || '').replace(/\D/g, '');
  const digits = (raw.length > 10 && raw.startsWith('91') ? raw.slice(2) : raw).slice(0, 10);
  return digits ? `+91${digits}` : '';
};

export default function WhatsappVerificationModal({ user, onVerified }) {
  const [phone, setPhone] = useState(() => normalizeIndianPhone(user?.phone));
  const [code, setCode] = useState('');
  const [step, setStep] = useState('phone');
  const [busy, setBusy] = useState(false);
  const [communicationConsent, setCommunicationConsent] = useState(false);

  useEffect(() => {
    setPhone(normalizeIndianPhone(user?.phone));
  }, [user?.phone]);

  const keepFocusInDialog = (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...event.currentTarget.querySelectorAll('input:not(:disabled), button:not(:disabled)')];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const sendOtp = async (event) => {
    event?.preventDefault();
    if (!/^\+91\d{10}$/.test(phone)) return toast.error('Please enter a valid 10-digit WhatsApp number');
    if (!communicationConsent) return toast.error('Please accept the communication consent');
    setBusy(true);
    try {
      await api.post('/auth/request-phone-verification', { phone, communicationConsent: true });
      setCode('');
      setStep('otp');
      toast.success('OTP sent to your WhatsApp number');
    } catch (error) {
      toast.error(error.message || 'Could not send WhatsApp OTP');
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (code.length !== 6) return toast.error('Enter the 6-digit OTP');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/verify-phone-verification', { phone, code, communicationConsent: true });
      toast.success('WhatsApp number verified');
      onVerified(data);
    } catch (error) {
      toast.error(error.message || 'WhatsApp verification failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div role="dialog" aria-modal="true" aria-labelledby="whatsapp-verification-title" aria-describedby="whatsapp-verification-description" onKeyDown={keepFocusInDialog} className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-white/30 bg-white shadow-2xl">
        <div className="h-2 bg-gradient-to-r from-emerald-400 via-cyan-500 to-brand-600" />
        <div className="p-7 sm:p-8">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><MessageCircle size={27} /></div>
          <p className="mt-5 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600">Account security</p>
          <h2 id="whatsapp-verification-title" className="mt-1 font-display text-2xl font-black text-slate-900">Verify your WhatsApp</h2>
          <p id="whatsapp-verification-description" className="mt-2 text-xs leading-5 text-slate-500">WhatsApp verification is required to continue setting up your account. Enter your number below to receive an OTP. You can correct the number before verifying.</p>

          {step === 'phone' ? (
            <form onSubmit={sendOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="onboarding-whatsapp-number" className="label">WhatsApp number</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">+91</span>
                  <input id="onboarding-whatsapp-number" className="input !pl-12" type="tel" autoComplete="tel-national" inputMode="numeric" autoFocus value={phone.replace(/^\+91/, '')} onChange={(event) => setPhone(normalizeIndianPhone(event.target.value))} placeholder="98765 43210" />
                </div>
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <input type="checkbox" checked={communicationConsent} onChange={(event) => setCommunicationConsent(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600" />
                <span className="text-[11px] font-semibold leading-5 text-slate-600">I would like to receive communication via SMS, E-mail, OBD, Google RCS, and WhatsApp regarding my services, offers, and updates.</span>
              </label>
              <button disabled={busy} className="btn-primary w-full justify-center py-3">{busy && <Loader2 size={15} className="animate-spin" />} Send WhatsApp OTP</button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="mt-6 space-y-4">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-800">
                <ShieldCheck size={16} className="mr-2 inline" /> Code sent to <strong>{phone}</strong>
              </div>
              <div><label htmlFor="onboarding-whatsapp-otp" className="label">6-digit OTP</label><input id="onboarding-whatsapp-otp" className="input text-center text-xl font-black tracking-[0.45em]" autoComplete="one-time-code" inputMode="numeric" maxLength={6} autoFocus value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" /></div>
              <button disabled={busy} className="btn-primary w-full justify-center py-3">{busy && <Loader2 size={15} className="animate-spin" />} Verify number</button>
              <div className="flex items-center justify-between">
                <button type="button" disabled={busy} onClick={() => { setStep('phone'); setCode(''); }} className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"><Pencil size={13} /> Edit number</button>
                <button type="button" disabled={busy} onClick={sendOtp} className="text-xs font-bold text-brand-600 hover:text-brand-800">Resend OTP</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
