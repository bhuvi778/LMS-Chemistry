import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '731893542358-lt0ardf07akolsj7k6v8ebr3idsg94sf.apps.googleusercontent.com';

export default function GoogleLoginButton({ referralCode = '', onSuccess }) {
  const { loginWithGoogle } = useAuth();
  const divRef = useRef(null);
  const initializedRef = useRef(false);
  const referralCodeRef = useRef(referralCode);
  const onSuccessRef = useRef(onSuccess);
  referralCodeRef.current = referralCode;
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    const initGoogle = () => {
      if (!window.google?.accounts?.id || !divRef.current || initializedRef.current) return;
      initializedRef.current = true;
      
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          try {
            if (!response?.credential) throw new Error('Google did not return a sign-in credential');
            const user = await loginWithGoogle(response.credential, referralCodeRef.current);
            toast.success(`Welcome back, ${user.name}!`);
            onSuccessRef.current?.(user);
          } catch (err) {
            toast.error(err.message || 'Google authentication failed');
          }
        }
      });

      window.google.accounts.id.renderButton(
        divRef.current,
        { theme: 'outline', size: 'large', width: Math.min(400, divRef.current.offsetWidth || 400), shape: 'rectangular' }
      );
    };

    const interval = setInterval(() => {
      if (window.google?.accounts?.id) {
        initGoogle();
        clearInterval(interval);
      }
    }, 100);

    const timeout = setTimeout(() => {
      if (!initializedRef.current) toast.error('Google sign-in could not load. Please check your connection and try again.');
    }, 10000);

    return () => { clearInterval(interval); clearTimeout(timeout); initializedRef.current = false; };
  }, [loginWithGoogle]);

  return <div ref={divRef} className="w-full flex justify-center" />;
}
