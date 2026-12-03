import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client.js';

const AuthContext = createContext(null);
const LOGIN_SESSION_KEY = 'auth:login-session';

// A fresh ID for every completed sign-in; restoring a tab keeps its current ID.
function loginSession(userId, restore = false) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(LOGIN_SESSION_KEY) || 'null');
    if (restore && saved?.userId === userId && saved.id) return saved.id;
  } catch { /* Session storage is optional. */ }
  const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  try { sessionStorage.setItem(LOGIN_SESSION_KEY, JSON.stringify({ userId, id })); } catch { /* Keep the ID in memory. */ }
  return id;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [loginSessionId, setLoginSessionId] = useState(null);
  // 2FA pending state: { tempToken, email }
  const [pending2FA, setPending2FA] = useState(null);
  // Email verification pending state: { tempToken, email }
  const [pendingVerification, setPendingVerification] = useState(null);
  // OTP-Only Login pending state: { tempToken, email }
  const [pendingOtpLogin, setPendingOtpLogin] = useState(null);

  const completeSignIn = useCallback((data) => {
    localStorage.setItem('token', data.token);
    setLoginSessionId(loginSession(data._id));
    setUser(data);
    return data;
  }, []);

  // Persist user
  useEffect(() => {
    if (user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
  }, [user]);

  // Listen for forced logout from api interceptor (401)
  useEffect(() => {
    const onLogout = () => { setLoginSessionId(null); setUser(null); setPending2FA(null); setPendingVerification(null); setPendingOtpLogin(null); };
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  // On mount: verify token
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setUser(null); setBootstrapping(false); return; }
    api
      .get('/auth/me')
      .then(({ data }) => {
        setLoginSessionId(loginSession(data._id, true));
        setUser((prev) => ({ ...(prev || {}), ...data }));
      })
      .catch(() => {})
      .finally(() => setBootstrapping(false));
  }, []);

  /** Step 1 of login. Returns the user data OR sets pending2FA/pendingVerification state. */
  const login = async (email, password, turnstileToken) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password, turnstileToken });
      if (data.requiresVerification) {
        setPendingVerification({ tempToken: data.tempToken, email: data.email, phone: data.phone });
        return { requiresVerification: true };
      }
      if (data.requires2FA) {
        // Store temp token; do NOT set user yet
        setPending2FA({ tempToken: data.tempToken, email: data.email });
        return { requires2FA: true };
      }
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  /** Step 2: verify OTP using the tempToken */
  const verifyOtp = async (code) => {
    if (!pending2FA) throw new Error('No pending 2FA session');
    setLoading(true);
    try {
      // Temporarily set the Authorization header to the tempToken
      const { data } = await api.post(
        '/auth/verify-otp',
        { code },
        { headers: { Authorization: `Bearer ${pending2FA.tempToken}` } }
      );
      setPending2FA(null);
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  /** Cancel OTP step */
  const cancelOtp = () => setPending2FA(null);

  const loginWithGoogle = useCallback(async (credential, referralCode, profileDetails = null, turnstileToken) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/google', { credential, referralCode, ...(profileDetails || {}), turnstileToken });
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  }, [completeSignIn]);

  const register = async (payload) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', payload);
      if (data.requiresVerification) {
        setPendingVerification({ tempToken: data.tempToken, email: data.email, phone: data.phone });
        return { requiresVerification: true };
      }
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  const verifyEmail = async (emailCode) => {
    if (!pendingVerification) throw new Error('No pending verification session');
    setLoading(true);
    try {
      const { data } = await api.post(
        '/auth/verify-email',
        { emailCode },
        { headers: { Authorization: `Bearer ${pendingVerification.tempToken}` } }
      );
      setPendingVerification(null);
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  const cancelVerification = () => setPendingVerification(null);

  const forgotPassword = async (email, turnstileToken) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email, turnstileToken });
      return data;
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email, code, newPassword) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { email, code, newPassword });
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (payload) => {
    const { data } = await api.put('/auth/me', payload);
    setUser((prev) => ({ ...(prev || {}), ...data }));
    return data;
  };

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('token');
    setLoginSessionId(null);
    setUser(null);
    setPending2FA(null);
    setPendingVerification(null);
    setPendingOtpLogin(null);
  };

  const requestOtpLogin = async (identifier, channel = 'whatsapp', turnstileToken) => {
    setLoading(true);
    try {
      const payload = { turnstileToken };
      if (/^\+?\d{9,15}$/.test(identifier.trim())) {
        payload.phone = identifier.trim();
        payload.channel = channel;
      } else {
        payload.email = identifier.trim();
      }
      const { data } = await api.post('/auth/login-otp-request', payload);
      setPendingOtpLogin({ tempToken: data.tempToken, email: data.email, phone: data.phone, method: data.method });
      return data;
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpLogin = async (code) => {
    if (!pendingOtpLogin) throw new Error('No pending OTP login session');
    setLoading(true);
    try {
      const { data } = await api.post(
        '/auth/login-otp-verify',
        { code },
        { headers: { Authorization: `Bearer ${pendingOtpLogin.tempToken}` } }
      );
      setPendingOtpLogin(null);
      return completeSignIn(data);
    } finally {
      setLoading(false);
    }
  };

  const cancelOtpLogin = () => setPendingOtpLogin(null);

  return (
    <AuthContext.Provider
      value={{
        user, loading, bootstrapping, loginSessionId,
        pending2FA, pendingVerification, pendingOtpLogin,
        login, verifyOtp, cancelOtp, loginWithGoogle,
        register, verifyEmail, cancelVerification,
        forgotPassword, resetPassword,
        requestOtpLogin, verifyOtpLogin, cancelOtpLogin,
        logout, setUser, updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

