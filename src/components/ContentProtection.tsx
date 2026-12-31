import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useStudio } from '../context/StudioContext.tsx';

export const ContentProtection: React.FC = () => {
  const { settings } = useStudio();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [overlayMessage, setOverlayMessage] = useState<string | null>(null);
  const [blurVeilActive, setBlurVeilActive] = useState(false);
  const timerRef = useRef<number | null>(null);

  const notice =
    settings?.protectionNotice ||
    'Protected Creative Content © THEDIT.STUDIO. Unauthorized screenshots, screen recording, downloading, copying or redistribution are strictly prohibited.';

  const showProtectionAlert = useCallback(() => {
    if (isAdminRoute) return;
    setOverlayMessage(notice);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setOverlayMessage(null);
    }, 3800);
  }, [isAdminRoute, notice]);

  useEffect(() => {
    if (isAdminRoute) {
      setBlurVeilActive(false);
      setOverlayMessage(null);
      return;
    }

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.protected-media') || target.tagName === 'IMG' || target.tagName === 'VIDEO') {
        e.preventDefault();
        showProtectionAlert();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.protected-media') || target.tagName === 'IMG' || target.tagName === 'VIDEO') {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'PrintScreen') {
        e.preventDefault();
        setBlurVeilActive(true);
        showProtectionAlert();
        window.setTimeout(() => setBlurVeilActive(false), 1800);
        return;
      }

      if (mod && (key === 's' || key === 'p' || key === 'u')) {
        e.preventDefault();
        showProtectionAlert();
        return;
      }

      if (mod && e.shiftKey && (key === 'i' || key === 's' || key === 'c' || key === 'j')) {
        e.preventDefault();
        showProtectionAlert();
        return;
      }

      if (e.key === 'F12') {
        e.preventDefault();
        showProtectionAlert();
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        setBlurVeilActive(true);
      } else {
        window.setTimeout(() => setBlurVeilActive(false), 180);
      }
    };

    const handleWindowBlur = () => {
      setBlurVeilActive(true);
    };

    const handleWindowFocus = () => {
      window.setTimeout(() => setBlurVeilActive(false), 160);
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [isAdminRoute, showProtectionAlert]);

  if (isAdminRoute) return null;

  return (
    <>
      {blurVeilActive && (
        <div
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#050505]/92 px-6 text-center backdrop-blur-2xl"
          onClick={() => setBlurVeilActive(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Content protection active"
        >
          <ShieldAlert className="mb-4 h-7 w-7 text-zinc-200" strokeWidth={1.5} />
          <p className="max-w-lg text-sm leading-relaxed text-zinc-200">{notice}</p>
        </div>
      )}

      {overlayMessage && (
        <div
          className="fixed bottom-6 left-1/2 z-[95] flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-start justify-between gap-4 border border-zinc-800 bg-[#0B0B0D]/95 px-5 py-4 text-left shadow-2xl backdrop-blur-md"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300" strokeWidth={1.6} />
            <p className="text-xs leading-relaxed text-zinc-200">{overlayMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setOverlayMessage(null)}
            className="shrink-0 p-1 text-zinc-500 transition-colors hover:text-white"
            aria-label="Dismiss protection notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
};
