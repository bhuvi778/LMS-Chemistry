import BrandLogo from './BrandLogo.jsx';

export const MSME_LOGO_URL = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/MSME_Logo_India.svg/250px-MSME_Logo_India.svg.png';

const COMPANY_NAME = 'Keystone Academy Connect (OPC) Private Limited';

export default function CertificateBrandFooter({ dark = false, compact = false, className = '' }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-1 z-40 flex items-center justify-center ${compact ? 'gap-1.5' : 'gap-2.5'} ${dark ? 'text-slate-200' : 'text-slate-700'} ${className}`}>
      <BrandLogo
        dark={dark}
        alt="Ace2Examz school logo"
        className={`${compact ? 'h-2.5 w-8' : 'h-3.5 w-12'} object-contain`}
      />
      <img
        src={MSME_LOGO_URL}
        alt="MSME logo"
        referrerPolicy="no-referrer"
        className={`${compact ? 'h-3 w-3' : 'h-4 w-4'} rounded-sm bg-white object-contain p-px`}
      />
      <span className={`${compact ? 'text-[2.5px]' : 'text-[4px]'} font-black tracking-[.02em]`}>{COMPANY_NAME}</span>
    </div>
  );
}
