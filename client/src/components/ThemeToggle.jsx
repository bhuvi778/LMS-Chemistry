import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function ThemeToggle({ compact = false, onDark = false, className = '' }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  const Icon = isDark ? Sun : Moon;
  const palette = onDark
    ? 'border-slate-600 bg-slate-800 text-slate-100 hover:border-slate-400 hover:bg-slate-700 hover:text-white'
    : 'border-slate-200 bg-white text-[#475569] hover:border-brand-200 hover:bg-slate-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white';

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`theme-toggle grid h-9 w-9 shrink-0 place-items-center rounded-xl border shadow-sm transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 ${palette} ${className}`}
        title={label}
        aria-label={label}
        aria-pressed={isDark}
      >
        <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle group relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border shadow-sm transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 ${palette} ${className}`}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
    >
      <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-0.5 right-1 h-1.5 w-1.5 rounded-full bg-brand-500 opacity-0 transition group-hover:opacity-100 dark:bg-amber-300" />
    </button>
  );
}
