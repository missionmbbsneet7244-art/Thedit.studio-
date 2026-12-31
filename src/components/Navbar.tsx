import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useStudio } from '../context/StudioContext.tsx';

export const Navbar: React.FC = () => {
  const { settings } = useStudio();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Projects', to: '/projects' },
    { label: 'About', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || mobileOpen
          ? 'border-b border-zinc-900 bg-[#050505]/90 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6 md:h-20 md:px-10">
        {/* Zone 1: Single brand wordmark or admin logo */}
        <Link
          to="/"
          className="flex shrink-0 items-center whitespace-nowrap font-display text-sm font-semibold tracking-[0.18em] text-[#F5F5F5] transition-opacity hover:opacity-80 md:text-base"
        >
          {settings?.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={settings.brandName || 'THEDIT.STUDIO'}
              className="h-7 w-auto max-w-[180px] object-contain"
              draggable={false}
              referrerPolicy="no-referrer"
            />
          ) : (
            settings?.brandName || 'THEDIT.STUDIO'
          )}
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`group relative shrink-0 whitespace-nowrap py-1 text-sm transition-colors ${
                isActive(item.to) ? 'text-[#F5F5F5]' : 'text-zinc-400 hover:text-[#F5F5F5]'
              }`}
            >
              {item.label}
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F5F5F5] transition-transform duration-200 origin-left ${
                  isActive(item.to) ? 'w-full scale-x-100' : 'w-full scale-x-0 group-hover:scale-x-100'
                }`}
              />
            </Link>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center gap-4">
          <Link
            to="/projects"
            className="hidden shrink-0 whitespace-nowrap border border-zinc-700 bg-transparent px-4 py-2 text-xs font-medium tracking-[0.04em] text-[#F5F5F5] transition-colors hover:border-white hover:bg-white hover:text-[#050505] md:inline-flex"
          >
            Explore Projects
          </Link>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center text-[#F5F5F5] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-zinc-900 bg-[#050505] px-6 py-6 md:hidden">
          <nav className="flex flex-col gap-5" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-lg font-display tracking-tight transition-colors ${
                  isActive(item.to) ? 'text-[#F5F5F5]' : 'text-zinc-400 hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2">
              <Link
                to="/projects"
                className="inline-flex w-full items-center justify-center border border-white bg-white px-5 py-3 text-sm font-medium text-[#050505]"
              >
                Explore Projects
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
