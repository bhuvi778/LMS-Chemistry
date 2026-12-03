import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import LogoLoader from './LogoLoader.jsx';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '731893542358-lt0ardf07akolsj7k6v8ebr3idsg94sf.apps.googleusercontent.com';

export default function GoogleLoginButton({ referralCode = '', onSuccess, verification }) {
  const { loginWithGoogle } = useAuth();
  const divRef = useRef(null);
  const initializedRef = useRef(false);
  const signingInRef = useRef(false);
  const [signingIn, setSigningIn] = useState(false);
  const referralCodeRef = useRef(referralCode);
  const onSuccessRef = useRef(onSuccess);
  const verificationRef = useRef(verification);
  referralCodeRef.current = referralCode;
  onSuccessRef.current = onSuccess;
  verificationRef.current = verification;

  useEffect(() => {
    const initGoogle = () => {
      if (!window.google?.accounts?.id || !divRef.current || initializedRef.current) return;
      initializedRef.current = true;
      
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (signingInRef.current) return;
          if (verificationRef.current && !verificationRef.current.canSubmit) {
            toast.error('Please complete the security verification first.');
            return;
          }
          signingInRef.current = true;
          setSigningIn(true);
          try {
            if (!response?.credential) throw new Error('Google did not return a sign-in credential');
            const user = await loginWithGoogle(response.credential, referralCodeRef.current, null, verificationRef.current?.token);
            toast.success(`Welcome back, ${user.name}!`);
            onSuccessRef.current?.(user);
          } catch (err) {
            toast.error(err.message || 'Google authentication failed');
          } finally {
            verificationRef.current?.reset();
            signingInRef.current = false;
            setSigningIn(false);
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

  return <>
    <div ref={divRef} className={`w-full flex justify-center${verification && !verification.canSubmit ? ' pointer-events-none opacity-50' : ''}`} inert={verification && !verification.canSubmit ? '' : undefined} aria-disabled={verification && !verification.canSubmit} aria-busy={signingIn} />
    {signingIn && createPortal(<div className="google-signin-overlay"><LogoLoader size={84} text="" label="Signing in with Google" /></div>, document.body)}
  </>;
}
