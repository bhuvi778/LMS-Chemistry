import { useEffect, useState } from 'react';
import { BrainCircuit, GraduationCap, Loader2, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';

const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const emptyAcademic = { grade: '', stream: '', board: '', exams: '', language: '', state: '', city: '', category: '' };
const emptySkill = { grade: '', board: '', skill: '', language: '', state: '', city: '' };
const inputClass = 'input !py-2.5 text-xs';

export const isLearningProfileComplete = (user) => {
  if (!user || user.role !== 'student') return true;
  if (user.profileType === 'skill') {
    return Object.values({ ...emptySkill, ...(user.skillDetails || {}) }).every((value) => String(value || '').trim());
  }
  if (user.profileType === 'academic') {
    return Object.keys(emptyAcademic).every((key) => String(user[key] || '').trim());
  }
  return false;
};

export default function ProfileOnboardingModal({ user, onSaved, onLogout }) {
  const [profileType, setProfileType] = useState(user?.profileType || '');
  const [academic, setAcademic] = useState(() => Object.fromEntries(
    Object.keys(emptyAcademic).map((key) => [key, user?.[key] || ''])
  ));
  const [skill, setSkill] = useState(() => ({ ...emptySkill, ...(user?.skillDetails || {}) }));
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/categories')
      .then(({ data }) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    if (!profileType) return;
    const details = profileType === 'skill' ? skill : academic;
    if (Object.values(details).some((value) => !String(value || '').trim())) {
      toast.error(`Please complete all ${profileType === 'skill' ? 'Skill' : 'Academic'} details`);
      return;
    }
    setSaving(true);
    try {
      const payload = profileType === 'skill'
        ? { profileType, skillDetails: skill }
        : { profileType, ...academic };
      const { data } = await api.put('/auth/me', payload);
      onSaved(data);
      toast.success('Learning profile saved. Welcome to Ace2Examz!');
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not save learning details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-md">
      <div role="dialog" aria-modal="true" aria-label="Complete your learning profile" className="my-8 w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-2xl">
        <div className="h-2 bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />
        <div className="relative p-6 sm:p-8">
          <div className="text-center">
            <span className="rounded-full bg-brand-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-700">Complete your profile</span>
            <h2 className="mt-3 font-display text-2xl font-black text-slate-900">Personalize your learning</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              First choose Academic or Skill. We will only ask for details related to that selection.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setProfileType('academic')} className={`rounded-2xl border p-4 text-left transition ${profileType === 'academic' ? 'border-brand-500 bg-brand-50 text-brand-800 shadow-sm ring-2 ring-brand-100' : 'border-slate-200 text-slate-600 hover:border-brand-200 hover:bg-slate-50'}`}>
              <GraduationCap size={22} />
              <span className="mt-3 block text-sm font-black">Academic</span>
              <span className="mt-1 block text-[10px] leading-4 opacity-70">Class, board, stream and exam target</span>
            </button>
            <button type="button" onClick={() => setProfileType('skill')} className={`rounded-2xl border p-4 text-left transition ${profileType === 'skill' ? 'border-violet-500 bg-violet-50 text-violet-800 shadow-sm ring-2 ring-violet-100' : 'border-slate-200 text-slate-600 hover:border-violet-200 hover:bg-slate-50'}`}>
              <BrainCircuit size={22} />
              <span className="mt-3 block text-sm font-black">Skill</span>
              <span className="mt-1 block text-[10px] leading-4 opacity-70">Vedic Math or AI Classroom pathway</span>
            </button>
          </div>

          {profileType && (
            <form onSubmit={save} className="mt-6 border-t border-slate-100 pt-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-800">{profileType === 'academic' ? 'Academic details' : 'Skill details'}</h3>
                  <p className="mt-0.5 text-[10px] text-slate-400">All fields below are required.</p>
                </div>
                <button type="button" onClick={() => setProfileType('')} className="text-[10px] font-bold text-brand-600 hover:text-brand-800">Change path</button>
              </div>

              {profileType === 'academic' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className="label">Class</label><select className={inputClass} value={academic.grade} onChange={(e) => setAcademic({ ...academic, grade: e.target.value })} required><option value="">Select Class</option><option>Class 11</option><option>Class 12</option><option>Class 12+</option></select></div>
                  <div><label className="label">Stream</label><select className={inputClass} value={academic.stream} onChange={(e) => setAcademic({ ...academic, stream: e.target.value })} required><option value="">Select Stream</option><option>Medical</option><option>Non-Medical</option></select></div>
                  <div><label className="label">Board</label><select className={inputClass} value={academic.board} onChange={(e) => setAcademic({ ...academic, board: e.target.value })} required><option value="">Select Board</option>{['CBSE', 'ICSE', 'IB', 'IGCSE', 'State Board'].map((value) => <option key={value}>{value}</option>)}</select></div>
                  <div><label className="label">Target</label><select className={inputClass} value={academic.exams} onChange={(e) => setAcademic({ ...academic, exams: e.target.value })} required><option value="">Select Target</option><option>JEE</option><option>NEET</option></select></div>
                  <div><label className="label">Preferred Language</label><select className={inputClass} value={academic.language} onChange={(e) => setAcademic({ ...academic, language: e.target.value })} required><option value="">Select Language</option><option>English</option><option>Hinglish</option></select></div>
                  <div><label className="label">Exam Category</label><select className={inputClass} value={academic.category} onChange={(e) => setAcademic({ ...academic, category: e.target.value })} required><option value="">Select Category</option>{categories.map((category) => <option key={category._id || category.name} value={category.name}>{category.name}</option>)}</select></div>
                  <div><label className="label">State</label><select className={inputClass} value={academic.state} onChange={(e) => setAcademic({ ...academic, state: e.target.value })} required><option value="">Select State</option>{STATES.map((value) => <option key={value}>{value}</option>)}</select></div>
                  <div><label className="label">City</label><input className={inputClass} value={academic.city} onChange={(e) => setAcademic({ ...academic, city: e.target.value })} placeholder="Enter City" required /></div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className="label">Class</label><select className={inputClass} value={skill.grade} onChange={(e) => setSkill({ ...skill, grade: e.target.value })} required><option value="">Select Class</option>{['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((value) => <option key={value}>{value}</option>)}</select></div>
                  <div><label className="label">Board</label><select className={inputClass} value={skill.board} onChange={(e) => setSkill({ ...skill, board: e.target.value })} required><option value="">Select Board</option>{['CBSE', 'ICSE', 'IB', 'IGCSE', 'State Board'].map((value) => <option key={value}>{value}</option>)}</select></div>
                  <div><label className="label">Skill</label><select className={inputClass} value={skill.skill} onChange={(e) => setSkill({ ...skill, skill: e.target.value })} required><option value="">Select Skill</option><option>Vedic Math</option><option>AI Classroom</option></select></div>
                  <div><label className="label">Preferred Language</label><select className={inputClass} value={skill.language} onChange={(e) => setSkill({ ...skill, language: e.target.value })} required><option value="">Select Language</option><option>English</option><option>Hinglish</option></select></div>
                  <div><label className="label">State</label><select className={inputClass} value={skill.state} onChange={(e) => setSkill({ ...skill, state: e.target.value })} required><option value="">Select State</option>{STATES.map((value) => <option key={value}>{value}</option>)}</select></div>
                  <div><label className="label">City</label><input className={inputClass} value={skill.city} onChange={(e) => setSkill({ ...skill, city: e.target.value })} placeholder="Enter City" required /></div>
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button type="button" onClick={onLogout} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-3 text-xs font-bold text-slate-500 hover:bg-slate-50"><LogOut size={13} /> Logout</button>
                <button type="submit" disabled={saving} className="btn-primary flex-[2] justify-center py-3 disabled:opacity-60">{saving && <Loader2 size={14} className="animate-spin" />} Save & Continue</button>
              </div>
            </form>
          )}

          {!profileType && (
            <button type="button" onClick={onLogout} className="mx-auto mt-6 flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-600"><LogOut size={13} /> Logout</button>
          )}
        </div>
      </div>
    </div>
  );
}
