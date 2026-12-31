import React from 'react';
import { ArrowUpRight, Instagram } from 'lucide-react';
import { useStudio } from '../context/StudioContext.tsx';
import { safeExternalHref } from '../lib/api.ts';

function extractHandle(url: string | null, fallback: string): string {
  if (!url) return fallback;
  try {
    const parsed = new URL(url);
    const cleaned = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    return cleaned ? `@${cleaned}` : fallback;
  } catch {
    return fallback;
  }
}

export const ContactSection: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { settings } = useStudio();

  const primaryHref =
    safeExternalHref(settings?.instagramUrl) || 'https://www.instagram.com/thedit.studio.7/';
  const secondaryHref =
    safeExternalHref(settings?.secondaryInstagramUrl) || 'https://www.instagram.com/lekh_7244/';

  const primaryHandle = extractHandle(primaryHref, '@thedit.studio.7');
  const secondaryHandle = extractHandle(secondaryHref, '@lekh_7244');

  const accounts = [
    {
      label: 'Studio Instagram',
      handle: primaryHandle,
      href: primaryHref,
    },
    {
      label: 'Instagram',
      handle: secondaryHandle,
      href: secondaryHref,
    },
  ];

  return (
    <section
      id="contact"
      className={`border-t border-zinc-900 bg-[#050505] px-6 md:px-10 ${
        standalone ? 'pb-28 pt-32 md:pb-36 md:pt-40' : 'py-24 md:py-32'
      }`}
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end lg:gap-12">
        <div className="lg:col-span-5">
          <p className="text-xs tracking-[0.08em] text-zinc-500">Contact</p>
          <h2 className="mt-4 font-display text-3xl font-medium tracking-tight text-[#F5F5F5] md:text-5xl text-balance">
            {settings?.contactHeading || 'Connect on Instagram'}
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-zinc-400 md:text-base">
            {settings?.contactSubtitle ||
              'For collaborations, commissions, and creative enquiries, reach out directly on Instagram.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6 lg:col-start-7">
          {accounts.map((account) => (
            <a
              key={account.handle}
              href={account.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between border border-zinc-800 bg-[#0A0A0C] p-6 transition-colors duration-200 hover:border-white md:p-8"
            >
              <div className="flex items-center justify-between text-zinc-500">
                <Instagram className="h-5 w-5 transition-colors group-hover:text-white" strokeWidth={1.5} />
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </div>
              <div className="mt-10">
                <p className="text-xs text-zinc-500">{account.label}</p>
                <p className="mt-1.5 font-display text-xl font-medium tracking-tight text-[#F5F5F5] transition-colors group-hover:text-white md:text-2xl">
                  {account.handle}
                </p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
