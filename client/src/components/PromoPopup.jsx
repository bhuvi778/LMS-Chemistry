import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import './PromoPopup.css';

export const POPUP_TYPES = [
  { value: 'modal', label: 'Normal (Center Popup)', description: 'A centered popup with a shaded background.' },
  { value: 'bottom_sheet', label: 'Bottom Sheet', description: 'An image-led offer that slides up from the bottom, with a shaded background and the complete poster visible.' },
  { value: 'floating', label: 'Floating Card (MyJio Style)', description: 'A small card at the bottom left. Students can keep using the page.' },
];

const normalizeType = (value) => POPUP_TYPES.some((type) => type.value === value) ? value : 'modal';

// Shared by signed-in students and the admin live preview.
export function PromoPopupView({ popup, onClose, student = false }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const [videoError, setVideoError] = useState(false);
  const type = normalizeType(popup.type);
  const floating = type === 'floating';

  useEffect(() => {
    if (floating) return;
    const element = dialog.current;
    element.showModal();
    document.documentElement.classList.add('promo-popup-open');
    closeButton.current?.focus({ preventScroll: true });
    return () => { element.close(); document.documentElement.classList.remove('promo-popup-open'); };
  }, [floating]);

  const trapFocus = (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('button:not(:disabled), a[href], video[controls]')];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  const content = <>
    <div className="promo-popup-toolbar"><button ref={closeButton} type="button" className="promo-popup-close" aria-label="Close promotional popup" onClick={onClose}><X size={20} /></button></div>
    {type === 'bottom_sheet' && <div className="promo-popup-handle" aria-hidden="true" />}
    {popup.video ? <div className="promo-popup-video-wrap" style={{ aspectRatio: popup.videoRatio === '9:16' ? '9 / 16' : '16 / 9' }}><video key={popup.video} className="promo-popup-video" src={popup.video} poster={popup.image || undefined} controls autoPlay muted playsInline preload="metadata" aria-label={`${popup.title} video`} onError={() => setVideoError(true)} />{videoError && <p role="alert" className="promo-popup-video-error">Video could not play. Please try again later.</p>}</div> : popup.image && <img className="promo-popup-image" src={popup.image} alt={popup.title} />}
    <div className="promo-popup-copy">
      <h2 id="promo-popup-title">{popup.title}</h2>
      {popup.description && <p>{popup.description}</p>}
      {popup.link && /^(\/(?!\/|\\)|https?:\/\/)/i.test(popup.link)
        ? <a className="btn-primary promo-popup-action" href={popup.link} onClick={onClose}>{popup.buttonText || 'View Offer'}</a>
        : <button type="button" className="btn-primary promo-popup-action" onClick={onClose}>{popup.buttonText || 'Dismiss'}</button>}
    </div>
  </>;

  return createPortal(floating
    ? <aside role="region" aria-label="Promotional offer" className={`promo-popup promo-popup-floating ${student ? 'promo-popup-student' : ''}`} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>{content}</aside>
    : <dialog ref={dialog} className={`promo-popup promo-popup-${type}`} aria-labelledby="promo-popup-title" onKeyDown={trapFocus} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>{content}</dialog>, document.body);
}

export default function PromoPopup() {
  const { user, bootstrapping, loginSessionId } = useAuth();
  const { pathname } = useLocation();
  const userId = user?._id;
  const eligible = !bootstrapping && !!loginSessionId && !!userId && user.role !== 'admin'
    && !/^\/(admin|login|register|forgot-password|reset-password|impersonate|take-test|test-result|live)(\/|$)/.test(pathname);
  const [offer, setOffer] = useState(null);
  const dismissed = useRef(null);
  // Hide immediately when the account/session changes, before effects clean up.
  const popup = eligible && offer?.sessionId === loginSessionId && offer?.userId === userId ? offer.campaign : null;
  const close = useCallback(() => {
    if (popup) {
      dismissed.current = JSON.stringify([loginSessionId, userId, popup._id, popup.updatedAt || 'true']);
      try { sessionStorage.setItem('promo_popup_seen', dismissed.current); } catch { /* Dismiss still works without storage. */ }
    }
    setOffer(null);
  }, [popup, loginSessionId, userId]);

  useEffect(() => {
    setOffer(null);
    if (!eligible) return;
    const controller = new AbortController();
    let timer;
    let active = true;
    api.get('/popups/active', { signal: controller.signal }).then(({ data }) => {
      if (!active || !data?._id) return;
      const dismissalKey = JSON.stringify([loginSessionId, userId, data._id, data.updatedAt || 'true']);
      let seen;
      try { seen = sessionStorage.getItem('promo_popup_seen'); } catch { /* Fall back to the in-memory dismissal. */ }
      if (seen === dismissalKey || dismissed.current === dismissalKey) return;
      const showWhenReady = () => {
        if (!active) return;
        if (document.querySelector('dialog[open], [aria-modal="true"]')) {
          timer = window.setTimeout(showWhenReady, 1000);
          return;
        }
        setOffer({ campaign: data, sessionId: loginSessionId, userId });
      };
      timer = window.setTimeout(showWhenReady, 1200);
    }).catch(() => {});
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [eligible, loginSessionId, userId]);

  return popup ? <PromoPopupView popup={popup} onClose={close} student={pathname.startsWith('/student')} /> : null;
}
