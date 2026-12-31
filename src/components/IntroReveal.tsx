import React, { useEffect, useState } from 'react';
import { useStudio } from '../context/StudioContext.tsx';

export const IntroReveal: React.FC = () => {
  const { settings } = useStudio();
  const [phase, setPhase] = useState<'show' | 'exit' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'done';
    return 'show';
  });

  useEffect(() => {
    if (phase === 'done') return;
    const t1 = window.setTimeout(() => setPhase('exit'), 950);
    const t2 = window.setTimeout(() => setPhase('done'), 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#050505] transition-opacity duration-500 ${
        phase === 'exit' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      onClick={() => setPhase('done')}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-3 px-6 text-center">
        <span className="animate-intro-letter font-display text-2xl font-semibold tracking-[0.16em] text-[#F5F5F5] sm:text-4xl">
          {settings?.brandName || 'THEDIT.STUDIO'}
        </span>
        <span className="h-px w-16 bg-zinc-700" />
        <span className="text-xs tracking-[0.06em] text-zinc-400">
          {settings?.tagline || 'Where Creativity Meets Digital Art.'}
        </span>
      </div>
    </div>
  );
};
