import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext.tsx';

export const AboutPage: React.FC = () => {
  const { settings, categories } = useStudio();

  useEffect(() => {
    document.title = `About — ${settings?.brandName || 'THEDIT.STUDIO'}`;
  }, [settings?.brandName]);

  return (
    <main className="min-h-screen bg-[#050505] px-6 pb-24 pt-32 text-[#F5F5F5] md:px-10 md:pb-32 md:pt-40">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-xs tracking-[0.08em] text-zinc-500">
          {settings?.aboutHeading || 'About the Studio'}
        </p>
        <h1 className="mt-4 max-w-4xl font-display text-4xl font-medium tracking-tight md:text-6xl text-balance">
          {settings?.studioIntroTitle || 'Built for visual precision and quiet impact.'}
        </h1>

        <div className="mt-14 grid grid-cols-1 gap-14 border-t border-zinc-900 pt-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="font-display text-xl leading-relaxed text-zinc-200 md:text-2xl">
              {settings?.aboutBody ||
                'THEDIT.STUDIO is a creative digital studio focused on transforming ideas into visually compelling experiences. From cinematic edits to modern digital designs, every project reflects creativity, precision and attention to detail.'}
            </p>
            <p className="mt-8 max-w-2xl text-base leading-relaxed text-zinc-400">
              {settings?.studioIntroText ||
                'We partner with creators, brands, and founders to shape distinct digital experiences. Every frame, layout, and motion sequence is composed from first principles with no visual noise.'}
            </p>
            {settings?.aboutNote && (
              <p className="mt-6 max-w-2xl text-sm leading-relaxed text-zinc-500">
                {settings.aboutNote}
              </p>
            )}

            <div className="mt-12 flex flex-wrap items-center gap-6">
              <Link
                to="/projects"
                className="group inline-flex items-center gap-3 border border-white bg-white px-7 py-3.5 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200"
              >
                <span>Explore Projects</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact"
                className="text-sm text-zinc-400 transition-colors hover:text-white"
              >
                Start a Collaboration
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <h2 className="text-xs tracking-[0.08em] text-zinc-500">Disciplines</h2>
            <ul className="mt-5 divide-y divide-zinc-900 border-y border-zinc-900">
              {categories.map((cat, idx) => (
                <li key={cat.id}>
                  <Link
                    to={`/projects?category=${encodeURIComponent(cat.slug)}`}
                    className="flex items-baseline justify-between py-4 text-sm text-zinc-300 transition-colors hover:text-white"
                  >
                    <span>
                      <span className="mr-3 font-mono-tabular text-xs text-zinc-600">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {cat.name}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
};
