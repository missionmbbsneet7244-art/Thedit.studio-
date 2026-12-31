import React from 'react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext.tsx';
import { safeExternalHref } from '../lib/api.ts';

export const Footer: React.FC = () => {
  const { settings } = useStudio();
  const primaryInstagram =
    safeExternalHref(settings?.instagramUrl) || 'https://www.instagram.com/thedit.studio.7/';
  const secondaryInstagram =
    safeExternalHref(settings?.secondaryInstagramUrl) || 'https://www.instagram.com/lekh_7244/';

  return (
    <footer className="border-t border-zinc-900 bg-[#050505] px-6 pb-10 pt-16 md:px-10 md:pt-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid grid-cols-1 gap-12 pb-14 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-5">
            <Link
              to="/"
              className="inline-block font-display text-lg font-semibold tracking-[0.16em] text-[#F5F5F5]"
            >
              {settings?.brandName || 'THEDIT.STUDIO'}
            </Link>
            <p className="mt-3 text-sm text-zinc-400">
              {settings?.footerTagline || 'Creative Digital Studio.'}
            </p>
            <p className="mt-6 max-w-md text-xs leading-relaxed text-zinc-500">
              {settings?.protectionNotice ||
                'Protected Creative Content © THEDIT.STUDIO. Unauthorized screenshots, screen recording, downloading, copying or redistribution are strictly prohibited.'}
            </p>
          </div>

          <div className="md:col-span-3 md:col-start-7">
            <h3 className="text-xs font-medium tracking-[0.06em] text-zinc-500">Navigation</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-300">
              <li>
                <Link to="/" className="transition-colors hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/projects" className="transition-colors hover:text-white">
                  Projects
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition-colors hover:text-white">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-white">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-medium tracking-[0.06em] text-zinc-500">Instagram</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-300">
              <li>
                <a
                  href={primaryInstagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  @thedit.studio.7
                </a>
              </li>
              <li>
                <a
                  href={secondaryInstagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  @lekh_7244
                </a>
              </li>
              <li>
                <Link to="/admin/login" className="text-zinc-500 transition-colors hover:text-zinc-200">
                  Admin Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-zinc-900 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>{settings?.footerCopyright || '© 2026 THEDIT.STUDIO. All Rights Reserved.'}</p>
          <p>{settings?.tagline || 'Where Creativity Meets Digital Art.'}</p>
        </div>
      </div>
    </footer>
  );
};
