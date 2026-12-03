import { useTheme } from '../context/ThemeContext.jsx';

export default function BrandLogo({ dark, alt = 'Ace2Examz Logo', ...props }) {
  const { theme } = useTheme();
  const useWhiteLogo = dark ?? (theme === 'dark');

  return (
    <img
      {...props}
      src={useWhiteLogo ? '/Ace2Examz_Transparent_white.png' : '/Ace2Examz Chemistry Success Logo.png'}
      alt={alt}
    />
  );
}
