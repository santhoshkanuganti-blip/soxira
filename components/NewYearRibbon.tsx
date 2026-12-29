'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * New Year 2027 greeting above the promo bar. It switches itself on and off
 * by date, so nothing needs to be removed after the season.
 *
 * Every time carries +05:30, so each phase starts and ends at the same moment
 * for every visitor, in India time, whatever their own time zone.
 * Closing the ribbon hides that phase only, so the next one still shows.
 */
type Phase = {
  id: string;
  from: string;
  /** First moment it is NOT shown. */
  to: string;
  icon: string;
  title: string;
  sub: string;
  countdownTo?: string;
};

const PHASES: Phase[] = [
  {
    id: 'ny2027-advance', from: '2026-12-29T00:00:00+05:30', to: '2026-12-31T00:00:00+05:30',
    icon: '✨', title: 'Advance New Year wishes from Soxira', sub: 'Thank you for being part of our 2026',
  },
  {
    id: 'ny2027-eve', from: '2026-12-31T00:00:00+05:30', to: '2027-01-01T00:00:00+05:30',
    icon: '🎆', title: 'Thank you for a great 2026', sub: '2027 begins in',
    countdownTo: '2027-01-01T00:00:00+05:30',
  },
  {
    id: 'ny2027-new', from: '2027-01-01T00:00:00+05:30', to: '2027-01-08T00:00:00+05:30',
    icon: '🎉', title: 'Happy New Year 2027', sub: 'Wishing you a safe, healthy and prosperous year — Team Soxira',
  },
];

const STORE_KEY = 'soxira-festive-closed';

function activePhase(now: number): Phase | undefined {
  return PHASES.find((p) => now >= Date.parse(p.from) && now < Date.parse(p.to));
}

function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
}

export default function NewYearRibbon() {
  const pathname = usePathname();
  // null until mounted: the page may be cached, so decide in the browser.
  const [now, setNow] = useState<number | null>(null);
  const [closed, setClosed] = useState<string[]>([]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      try { setClosed(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch { /* ignore */ }
      setNow(Date.now());
    }, 0);
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  if (now === null || pathname?.startsWith('/admin')) return null;
  const phase = activePhase(now);
  if (!phase || closed.includes(phase.id)) return null;

  const close = () => {
    const next = [...closed, phase.id];
    setClosed(next);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  return (
    <div
      role="note"
      aria-label={phase.title}
      className="relative bg-gradient-to-r from-indigo-950 via-fuchsia-900 to-indigo-950 text-white"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-2 px-10 py-2 text-center text-sm">
        <span aria-hidden="true" className="text-base">{phase.icon}</span>
        <span className="font-semibold">{phase.title}</span>
        <span className="hidden text-white/50 sm:inline">·</span>
        <span className="hidden text-white/85 sm:inline">
          {phase.sub}
          {phase.countdownTo && (
            <span className="ml-1.5 font-mono font-semibold tabular-nums text-amber-200">
              {countdown(Date.parse(phase.countdownTo) - now)}
            </span>
          )}
        </span>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Close greeting"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-white/70 transition hover:bg-white/10 hover:text-white"
      >
        ✕
      </button>
    </div>
  );
}
