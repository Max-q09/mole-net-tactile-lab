import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      className="inline-flex items-center justify-center rounded-sm border border-border bg-surface-2 text-text hover:bg-surface min-w-[40px] min-h-[40px]"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      )}
    </button>
  );
}
