import { Video } from 'lucide-react';
import SecureYTPlayer from './SecureYTPlayer.jsx';
import SecureBunnyPlayer from './SecureBunnyPlayer.jsx';
import SecureNativeVideo from './SecureNativeVideo.jsx';

const youtubeId = (url = '') => String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|watch\?(?:[^#]*&)?v=))([A-Za-z0-9_-]{11})/i)?.[1] || '';
const isBunnyUrl = (url = '') => /^https?:\/\/[^/]*(?:mediadelivery\.net|bunny\.net)\//i.test(String(url));

const watermarkIdentity = (user) => {
  const name = String(user?.name || 'Ace Student').trim();
  const account = String(user?.studentId || user?.email || user?._id || user?.id || 'AUTHENTICATED').trim();
  return `ACE2EXAMZ · ${name} · ${account}`;
};

export default function SecureAceVideo({ url, title, user, dark = true, onPlayStateChange, onCompleted }) {
  const videoId = youtubeId(url);
  const bunny = isBunnyUrl(url);
  const watermarkText = watermarkIdentity(user);

  if (videoId) return <SecureYTPlayer url={url} title={title} watermarkText={watermarkText} onPlayStateChange={onPlayStateChange} onCompleted={onCompleted} />;
  if (bunny) return <SecureBunnyPlayer url={url} title={title} watermarkText={watermarkText} onPlayStateChange={onPlayStateChange} onCompleted={onCompleted} />;
  if (url) return <SecureNativeVideo url={url} title={title} watermarkText={watermarkText} onPlayStateChange={onPlayStateChange} onCompleted={onCompleted} />;

  return (
    <div className={`grid h-full w-full place-items-center text-center text-slate-400 ${dark ? 'bg-[#020617]' : 'bg-slate-950'}`}><div><Video className="mx-auto" size={36} /><p className="mt-3 text-xs font-bold">Secure video is not available.</p></div></div>
  );
}
