import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { Logo } from './Logo';
import { ApiStatusBadge } from './ApiStatusBadge';
import { ThemeToggle } from './ThemeToggle';
import { OfflineState } from './States';
import { useHealth } from '../hooks/useApi';
import { useReducedMotion } from '../hooks/useReducedMotion';

const NAV_LINKS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/nose', label: 'Sensor Layouts' },
  { to: '/lab', label: 'Touch Lab' },
  { to: '/pruning', label: 'Pruning' },
  { to: '/results', label: 'Results' },
  { to: '/method', label: 'Method' },
  { to: '/bio-inspiration', label: 'Bio-Inspiration' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isError, refetch } = useHealth();
  const reduced = useReducedMotion();
  const location = useLocation();
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      } else if (e.key === 'Tab' && sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll<HTMLElement>('a, button');
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="flex flex-col bg-bg text-text overflow-x-hidden">
      <a
        href="#content"
        className="sr-only-focusable fixed top-2 left-2 z-50 rounded-sm bg-accent text-accent-contrast px-3 py-2 text-sm font-medium"
      >
        Skip to content
      </a>

      <header className="border-b border-border bg-surface sticky top-0 z-40">
        <div className="mx-auto max-w-page px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="min-h-[40px] inline-flex items-center">
            <Logo />
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'px-3 min-h-[40px] inline-flex items-center rounded-sm text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-surface-2 text-accent'
                      : 'text-text-muted hover:text-text hover:bg-surface-2',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ApiStatusBadge />
            <ThemeToggle />
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="md:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-sm border border-border bg-surface-2 text-text"
            >
              {menuOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            ref={sheetRef}
            role="dialog"
            aria-label="Mobile navigation"
            className="md:hidden border-t border-border bg-surface px-4 py-3 flex flex-col gap-1"
          >
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'px-3 min-h-[44px] inline-flex items-center rounded-sm text-base font-medium',
                    isActive ? 'bg-surface-2 text-accent' : 'text-text-muted hover:text-text',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {isError && <OfflineState onRetry={() => refetch()} />}

      <main id="content" className="flex-1 min-w-0 mx-auto w-full max-w-page px-4 md:px-6 py-6 md:py-8 overflow-x-hidden">
        <motion.div
          key={location.pathname}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.2, ease: [0.2, 0, 0, 1] }}
        >
          {children}
        </motion.div>
      </main>

      <footer className="border-t border-border bg-surface mt-auto">
        <div className="mx-auto max-w-page px-4 md:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-text-muted">
          <span>Simulation-based prototype. Results come from a rigid-body simulator.</span>
          <Link to="/method" className="text-accent hover:underline min-h-[40px] inline-flex items-center">
            Method and limits
          </Link>
        </div>
      </footer>
    </div>
  );
}
