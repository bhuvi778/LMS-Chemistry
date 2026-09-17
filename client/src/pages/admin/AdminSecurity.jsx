import { useState, useEffect, useMemo } from 'react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  Shield,
  Clock,
  Smartphone,
  Laptop,
  Globe,
  Search,
  Users,
  Key,
  LogOut,
  AlertCircle,
  Check,
  BarChart2,
  Activity,
  Calendar,
  History,
  Youtube,
  Lock,
  Mail,
  UserRound,
} from 'lucide-react';

export default function AdminSecurity() {
  const { user, setUser } = useAuth();
  const [activeTab, setActiveTab] = useState('account'); // 'account' | 'settings' | 'manager' | 'analytics'
  
  // Tab 0: Admin account states
  const [adminForm, setAdminForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingAdminAccount, setSavingAdminAccount] = useState(false);

  // Tab 1: Settings & Timeline States
  const [globalSettings, setGlobalSettings] = useState({ maxSessions: 5, studentSessionTimeout: 10, youtubeChannelUrl: '' });
  const [loginLogs, setLoginLogs] = useState([]);
  const [stats, setStats] = useState({ appDownloads: 0 });
  const [savingSettings, setSavingSettings] = useState(false);
  const [timelineLoading, setTimelineLoading] = useState(false);

  // Tab 2: Session Manager States
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentDetails, setStudentDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [revokingSession, setRevokingSession] = useState(false);

  // Fetch settings & timeline on mount
  useEffect(() => {
    if (activeTab === 'settings' || activeTab === 'analytics') {
      loadSettingsAndTimeline();
    } else if (activeTab === 'manager') {
      loadStudents();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'analytics') return undefined;
    const timer = window.setInterval(loadSettingsAndTimeline, 15000);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  useEffect(() => {
    setAdminForm((prev) => ({
      ...prev,
      name: user?.name || '',
      email: user?.email || '',
    }));
  }, [user?.name, user?.email]);

  const loadSettingsAndTimeline = async () => {
    try {
      setTimelineLoading(true);
      const [settingsRes, analyticsRes, statsRes] = await Promise.all([
        api.get('/admin/settings'),
        api.get('/admin/login-analytics'),
        api.get('/admin/stats')
      ]);
      setGlobalSettings(settingsRes.data);
      setLoginLogs(analyticsRes.data.loginLogs || []);
      setStats(statsRes.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load security analytics');
    } finally {
      setTimelineLoading(false);
    }
  };

  const loadStudents = async () => {
    try {
      const res = await api.get('/admin/students');
      setStudents(res.data || []);
    } catch (err) {
      toast.error('Failed to load student directory');
    }
  };

  const fetchStudentSessions = async (studentId) => {
    try {
      setDetailsLoading(true);
      const res = await api.get(`/admin/students/${studentId}`);
      setStudentDetails(res.data);
    } catch (err) {
      toast.error('Failed to load student session details');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleSelectStudent = (student) => {
    setSelectedStudent(student);
    fetchStudentSessions(student._id);
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await Promise.all([
        api.put('/admin/settings', { key: 'maxSessions', value: Number(globalSettings.maxSessions) || 5 }),
        api.put('/admin/settings', { key: 'studentSessionTimeout', value: Number(globalSettings.studentSessionTimeout) || 10 }),
        api.put('/admin/settings', { key: 'youtubeChannelUrl', value: String(globalSettings.youtubeChannelUrl || '').trim() })
      ]);
      toast.success('Security settings updated successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAdminAccount = async (e) => {
    e.preventDefault();

    const name = adminForm.name.trim();
    const email = adminForm.email.trim().toLowerCase();
    const newPassword = adminForm.newPassword.trim();
    const confirmPassword = adminForm.confirmPassword.trim();

    if (!name || !email) {
      toast.error('Admin name and login ID are required');
      return;
    }
    if (!adminForm.currentPassword) {
      toast.error('Current password is required');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirm password do not match');
      return;
    }

    setSavingAdminAccount(true);
    try {
      const { data } = await api.put('/admin/account', {
        name,
        email,
        currentPassword: adminForm.currentPassword,
        newPassword: newPassword || undefined,
      });

      if (data.user) {
        setUser((prev) => ({ ...(prev || {}), ...data.user }));
      }

      setAdminForm((prev) => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      }));
      toast.success(data.message || 'Admin login details updated');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update admin login');
    } finally {
      setSavingAdminAccount(false);
    }
  };

  const handleRevokeSingleSession = async (sessionId) => {
    if (!window.confirm('Are you sure you want to revoke this login session? The student will be immediately logged out on that device.')) return;
    setRevokingSession(true);
    try {
      await api.delete(`/admin/students/${selectedStudent._id}/sessions/${sessionId}`);
      toast.success('Session revoked successfully');
      fetchStudentSessions(selectedStudent._id);
    } catch (err) {
      toast.error('Failed to revoke session');
    } finally {
      setRevokingSession(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!window.confirm(`Are you sure you want to revoke ALL active sessions for ${selectedStudent.name}? They will be forced to log in again on all devices.`)) return;
    setRevokingSession(true);
    try {
      await api.delete(`/admin/students/${selectedStudent._id}/sessions`);
      toast.success('All sessions revoked successfully');
      fetchStudentSessions(selectedStudent._id);
    } catch (err) {
      toast.error('Failed to revoke sessions');
    } finally {
      setRevokingSession(false);
    }
  };

  // Filter students based on search query
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return students.filter(s => 
      s.name?.toLowerCase().includes(q) || 
      s.email?.toLowerCase().includes(q) || 
      s.studentId?.toLowerCase().includes(q) ||
      s.phone?.includes(q)
    ).slice(0, 8); // limit to 8 results for clean layout
  }, [students, searchQuery]);

  const todayLogins = useMemo(() => {
    const todayStr = new Date().toDateString();
    return loginLogs.filter(log => new Date(log.loginTime).toDateString() === todayStr);
  }, [loginLogs]);

  const last7DaysStats = useMemo(() => {
    const statsMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      statsMap[dateStr] = 0;
    }
    loginLogs.forEach(log => {
      const dateStr = new Date(log.loginTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      if (statsMap[dateStr] !== undefined) {
        statsMap[dateStr] += 1;
      }
    });
    return Object.entries(statsMap).map(([date, count]) => ({ date, count })).reverse();
  }, [loginLogs]);

  const maxDailyCount = useMemo(() => {
    return Math.max(...last7DaysStats.map(s => s.count), 1);
  }, [last7DaysStats]);

  const total7DaysLogins = useMemo(() => {
    return last7DaysStats.reduce((sum, s) => sum + s.count, 0);
  }, [last7DaysStats]);

  return (
    <div className="space-y-6 w-full max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">Admin Security</h1>
        <p className="text-slate-500 text-sm mt-1">Update admin login details, configure device constraints, audit login logs, and manage active sessions.</p>
      </div>

      {/* Tab Selectors */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('account')}
          className={`px-5 py-3 rounded-t-xl text-xs font-bold transition-all border-b-2 ${
            activeTab === 'account'
              ? 'border-indigo-600 text-indigo-600 font-black bg-indigo-50/30'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Admin Login
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-5 py-3 rounded-t-xl text-xs font-bold transition-all border-b-2 ${
            activeTab === 'settings'
              ? 'border-indigo-600 text-indigo-600 font-black bg-indigo-50/30'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Session Limits & Timeline
        </button>
        <button
          onClick={() => setActiveTab('manager')}
          className={`px-5 py-3 rounded-t-xl text-xs font-bold transition-all border-b-2 ${
            activeTab === 'manager'
              ? 'border-indigo-600 text-indigo-600 font-black bg-indigo-50/30'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Student Session Manager
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-5 py-3 rounded-t-xl text-xs font-bold transition-all border-b-2 ${
            activeTab === 'analytics'
              ? 'border-indigo-600 text-indigo-600 font-black bg-indigo-50/30'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Login & Logout Analytics
        </button>
      </div>

      {activeTab === 'account' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveAdminAccount} className="card p-6 lg:col-span-2 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 grid place-items-center text-indigo-600 shrink-0">
                <Key size={18} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Admin Login Details</h3>
                <p className="text-xs text-slate-400">Change admin login ID and password from here.</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <label className="space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <UserRound size={13} /> Admin Name
                </span>
                <input
                  type="text"
                  value={adminForm.name}
                  onChange={(e) => setAdminForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full h-10 px-3 text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Admin name"
                />
              </label>

              <label className="space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <Mail size={13} /> Admin Login ID
                </span>
                <input
                  type="email"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full h-10 px-3 text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="admin@example.com"
                />
              </label>
            </div>

            <div className="grid md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <label className="space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <Lock size={13} /> Current Password
                </span>
                <input
                  type="password"
                  value={adminForm.currentPassword}
                  onChange={(e) => setAdminForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  className="w-full h-10 px-3 text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Current password"
                  autoComplete="current-password"
                />
              </label>

              <label className="space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <Key size={13} /> New Password
                </span>
                <input
                  type="password"
                  value={adminForm.newPassword}
                  onChange={(e) => setAdminForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  className="w-full h-10 px-3 text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Leave blank to keep same"
                  autoComplete="new-password"
                />
              </label>

              <label className="space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <Check size={13} /> Confirm Password
                </span>
                <input
                  type="password"
                  value={adminForm.confirmPassword}
                  onChange={(e) => setAdminForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  className="w-full h-10 px-3 text-sm font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Password change keeps this browser logged in and logs out other active admin sessions.
              </p>
              <button
                type="submit"
                disabled={savingAdminAccount}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition disabled:opacity-50"
              >
                <Check size={15} />
                {savingAdminAccount ? 'Saving...' : 'Update Admin Login'}
              </button>
            </div>
          </form>

          <div className="card p-6 h-fit space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center">
              <Shield size={20} />
            </div>
            <h3 className="font-bold text-slate-900">Current Admin</h3>
            <div className="space-y-2 text-xs">
              <div>
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Name</p>
                <p className="text-slate-800 font-semibold break-words">{user?.name || 'Admin'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Login ID</p>
                <p className="text-slate-800 font-semibold break-words">{user?.email || 'No email'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="grid lg:grid-cols-3 gap-5">
          {/* Settings Card */}
          <div className="card p-6 flex flex-col justify-between h-fit space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 grid place-items-center text-indigo-600 shrink-0">
                  <Shield size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Session Controls</h3>
                  <p className="text-xs text-slate-400">Device limit constraints</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Max Concurrent Devices
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setGlobalSettings(prev => ({ ...prev, maxSessions: Math.max(1, (Number(prev.maxSessions) || 1) - 1) }))}
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-600 transition cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={globalSettings.maxSessions || ''}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(20, parseInt(e.target.value) || 1));
                        setGlobalSettings(prev => ({ ...prev, maxSessions: val }));
                      }}
                      className="w-16 h-9 text-center font-bold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <button
                      type="button"
                      onClick={() => setGlobalSettings(prev => ({ ...prev, maxSessions: Math.min(20, (Number(prev.maxSessions) || 1) + 1) }))}
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-600 transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                    Restricts a student from logging in on more than this number of devices or browsers simultaneously. Logging in on a new device automatically terminates the oldest session.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Student Inactivity Timeout (Mins)
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setGlobalSettings(prev => ({ ...prev, studentSessionTimeout: Math.max(1, (Number(prev.studentSessionTimeout) || 10) - 1) }))}
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-600 transition cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      value={globalSettings.studentSessionTimeout || ''}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(1440, parseInt(e.target.value) || 1));
                        setGlobalSettings(prev => ({ ...prev, studentSessionTimeout: val }));
                      }}
                      className="w-16 h-9 text-center font-bold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setGlobalSettings(prev => ({ ...prev, studentSessionTimeout: Math.min(1440, (Number(prev.studentSessionTimeout) || 10) + 1) }))}
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-600 transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                    Automatically logs out students if they remain inactive in the student panel for this duration. Set to 10 minutes by default.
                  </p>
                </div>
                
                <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
                  <span className="text-slate-400 font-semibold">Total App Downloads:</span>
                  <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                    {stats.appDownloads || 0}
                  </span>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    <Youtube size={13} className="text-red-500" /> YouTube Channel Link
                  </label>
                  <input
                    type="url"
                    value={globalSettings.youtubeChannelUrl || ''}
                    onChange={(e) => setGlobalSettings((prev) => ({ ...prev, youtubeChannelUrl: e.target.value }))}
                    placeholder="https://www.youtube.com/@yourchannel"
                    className="w-full h-9 px-3 text-xs font-semibold text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                    This link will appear as “YT Channel” in the student panel.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="w-full text-center text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition rounded-xl py-2.5 shadow-sm cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          {/* Timeline Table */}
          <div className="lg:col-span-2 card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="text-indigo-600" size={18} />
              <div>
                <h3 className="font-bold text-slate-900">Today's Logins</h3>
                <p className="text-xs text-slate-400">Real-time audit log of student logins today</p>
              </div>
            </div>

            {timelineLoading ? (
              <div className="text-center py-12 text-slate-400 text-xs">Loading login analytics...</div>
            ) : (
              <div className="overflow-x-auto">
                <div className="max-h-[400px] overflow-y-auto pr-1">
                  <table className="w-full text-left border-collapse">
                    <thead className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider sticky top-0 bg-white z-10">
                      <tr>
                        <th className="pb-2">Student</th>
                        <th className="pb-2">Device / IP</th>
                        <th className="pb-2 text-right">Login Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50/50">
                      {todayLogins.map((log) => {
                        const isMobile = /mobile|android|ios/i.test(log.deviceInfo || '');
                        return (
                          <tr key={log._id} className="text-xs hover:bg-slate-50/50 transition">
                            <td className="py-2.5 pr-2">
                              <div className="font-bold text-slate-800">{log.studentName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{log.studentId} • {log.studentEmail}</div>
                            </td>
                            <td className="py-2.5 pr-2">
                              <div className="flex items-center gap-1 text-slate-600">
                                {isMobile ? <Smartphone size={12} className="text-slate-400" /> : <Laptop size={12} className="text-slate-400" />}
                                <span className="font-semibold">{log.deviceInfo || 'Unknown'}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <Globe size={10} /> {log.ip || 'N/A'}
                              </div>
                            </td>
                            <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">
                              {new Date(log.loginTime).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit'
                              })}
                            </td>
                          </tr>
                        );
                      })}
                      {todayLogins.length === 0 && (
                        <tr>
                          <td colSpan="3" className="py-8 text-center text-slate-400 text-sm">
                            No student logins today yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'manager' && (
        <div className="grid md:grid-cols-3 gap-5">
          {/* Search student list */}
          <div className="card p-5 space-y-4 h-fit md:col-span-1">
            <div className="flex items-center gap-2">
              <Users className="text-indigo-600" size={18} />
              <h3 className="font-bold text-slate-900">Student Directory</h3>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search by name, email, ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
              />
            </div>

            <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
              {filteredStudents.map((s) => (
                <button
                  key={s._id}
                  onClick={() => handleSelectStudent(s)}
                  className={`w-full text-left p-2.5 rounded-xl text-xs transition border ${
                    selectedStudent?._id === s._id 
                      ? 'bg-indigo-50 text-indigo-700 font-bold border-indigo-200' 
                      : 'border-transparent hover:bg-slate-50 text-slate-600 font-semibold'
                  }`}
                >
                  <div className="truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-400 font-normal truncate mt-0.5">{s.studentId} • {s.email}</div>
                </button>
              ))}
              {searchQuery.trim() && filteredStudents.length === 0 && (
                <div className="text-center py-4 text-[11px] text-slate-400">No students match search query</div>
              )}
              {!searchQuery.trim() && (
                <div className="text-center py-8 text-[11px] text-slate-400 italic">Type to search students in directory</div>
              )}
            </div>
          </div>

          {/* Student Session Details */}
          <div className="card p-6 md:col-span-2 min-h-[300px] flex flex-col">
            {selectedStudent ? (
              <div className="flex-1 flex flex-col justify-between">
                <div className="space-y-5">
                  {/* Header info */}
                  <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{selectedStudent.name}</h3>
                      <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{selectedStudent.studentId} • {selectedStudent.email} • {selectedStudent.phone || 'No Phone'}</p>
                    </div>
                    {studentDetails?.sessions?.length > 0 && (
                      <button
                        onClick={handleRevokeAllSessions}
                        disabled={revokingSession}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-[10px] font-bold border border-rose-100 flex items-center gap-1 cursor-pointer disabled:opacity-50 transition"
                      >
                        <LogOut size={10} /> Revoke All Sessions
                      </button>
                    )}
                  </div>

                  {/* Sessions List */}
                  {detailsLoading ? (
                    <div className="text-center py-12 text-xs text-slate-400">Loading active sessions...</div>
                  ) : (
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Device Sessions ({studentDetails?.sessions?.length || 0})</h4>
                      
                      <div className="grid gap-3">
                        {studentDetails?.sessions?.map((session) => {
                          const isMobile = /mobile|android|ios/i.test(session.deviceInfo || '');
                          return (
                            <div key={session._id} className="p-3.5 rounded-xl border border-slate-200/60 bg-slate-50/40 flex items-center justify-between text-xs hover:shadow-xs transition">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                  {isMobile ? <Smartphone size={16} /> : <Laptop size={16} />}
                                </div>
                                <div className="space-y-0.5">
                                  <div className="font-bold text-slate-700">{session.deviceInfo || 'Unknown Device'}</div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-2">
                                    <span className="flex items-center gap-0.5"><Globe size={8} /> IP: {session.ip || 'N/A'}</span>
                                    <span>•</span>
                                    <span>Logged in: {new Date(session.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                                  </div>
                                </div>
                              </div>

                              <button
                                onClick={() => handleRevokeSingleSession(session._id)}
                                disabled={revokingSession}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-lg font-bold text-[10px] cursor-pointer disabled:opacity-50 transition border border-transparent hover:border-rose-150/50"
                              >
                                Log Out
                              </button>
                            </div>
                          );
                        })}
                        {(!studentDetails?.sessions || studentDetails.sessions.length === 0) && (
                          <div className="flex flex-col items-center justify-center py-10 text-center text-slate-400 bg-slate-50/30 rounded-2xl border border-dashed border-slate-200">
                            <AlertCircle size={24} className="text-slate-300 mb-1" />
                            <p className="text-[11px] font-bold text-slate-500">No Active Sessions</p>
                            <p className="text-[9px] text-slate-400 mt-0.5">This student is not currently logged in on any device.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-center">
                <Shield size={36} className="text-slate-300 mb-2" />
                <h4 className="text-xs font-bold text-slate-600">Select a Student</h4>
                <p className="text-[10px] text-slate-400 mt-0.5 max-w-xs leading-normal">Search and select a student from the directory to audit their active login sessions and force logout specific devices.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6 animate-fade-in">
          {/* Analytics Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="card p-5 flex items-center gap-4 bg-indigo-50/20 border-indigo-100">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-sm">
                <Activity size={22} />
              </div>
              <div>
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Logins (Last 7 Days)</h4>
                <p className="text-2xl font-black text-slate-800 mt-0.5">{total7DaysLogins}</p>
              </div>
            </div>
            <div className="card p-5 flex items-center gap-4 bg-emerald-50/20 border-emerald-100">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-sm">
                <Shield size={22} />
              </div>
              <div>
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Sessions Now</h4>
                <p className="text-2xl font-black text-slate-800 mt-0.5">
                  {loginLogs.filter(log => log.isActive).length}
                </p>
              </div>
            </div>
            <div className="card p-5 flex items-center gap-4 bg-rose-50/20 border-rose-100">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 shadow-sm">
                <LogOut size={22} />
              </div>
              <div>
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Completed Logouts</h4>
                <p className="text-2xl font-black text-slate-800 mt-0.5">
                  {loginLogs.filter(log => !log.isActive).length}
                </p>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Daywise Login Chart */}
            <div className="card p-6 lg:col-span-1 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Calendar size={18} className="text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Daily Logins (Last 7 Days)</h3>
              </div>
              <div className="space-y-4">
                {last7DaysStats.map((day) => {
                  const percent = Math.max(8, (day.count / maxDailyCount) * 100);
                  return (
                    <div key={day.date} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-600">
                        <span>{day.date}</span>
                        <span className="font-black text-indigo-600">{day.count} logins</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-indigo-500 to-violet-600 h-full rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Login & Logout History Table */}
            <div className="card p-6 lg:col-span-2 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <History size={18} className="text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Session Activity Log (Last 7 Days)</h3>
              </div>
              
              <div className="overflow-x-auto">
                <div className="max-h-[400px] overflow-y-auto pr-1">
                  <table className="w-full text-left border-collapse">
                    <thead className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider sticky top-0 bg-white z-10">
                      <tr>
                        <th className="pb-2">Student</th>
                        <th className="pb-2">Device / IP</th>
                        <th className="pb-2">Login Time</th>
                        <th className="pb-2 text-right">Status / Logout</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50/50">
                      {loginLogs.map((log) => {
                        const isMobile = /mobile|android|ios/i.test(log.deviceInfo || '');
                        return (
                          <tr key={log._id} className="text-xs hover:bg-slate-50/50 transition">
                            <td className="py-2.5 pr-2">
                              <div className="font-bold text-slate-800">{log.studentName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{log.studentId} • {log.studentEmail}</div>
                            </td>
                            <td className="py-2.5 pr-2">
                              <div className="flex items-center gap-1 text-slate-600">
                                {isMobile ? <Smartphone size={12} className="text-slate-400" /> : <Laptop size={12} className="text-slate-400" />}
                                <span className="font-semibold">{log.deviceInfo || 'Unknown'}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <Globe size={10} /> {log.ip || 'N/A'}
                              </div>
                            </td>
                            <td className="py-2.5 text-slate-500 whitespace-nowrap">
                              {new Date(log.loginTime).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap">
                              {log.isActive ? (
                                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-100 shadow-3xs">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Active Now
                                </span>
                              ) : log.logoutTime ? (
                                <div className="text-[11px] font-semibold text-slate-600">
                                  {new Date(log.logoutTime).toLocaleString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </div>
                              ) : (
                                <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-bold border border-slate-200/60">
                                  Logged Out / Revoked
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {loginLogs.length === 0 && (
                        <tr>
                          <td colSpan="4" className="py-8 text-center text-slate-400 text-sm">
                            No login analytics logs available for the last 7 days.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
