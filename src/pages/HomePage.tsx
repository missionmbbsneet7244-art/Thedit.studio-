import React from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ContactSection } from '../components/ContactSection.tsx';
import { ProjectCard } from '../components/ProjectCard.tsx';
import { ProtectedMedia } from '../components/ProtectedMedia.tsx';
import { useStudio } from '../context/StudioContext.tsx';

export const HomePage: React.FC = () => {
  const { settings, featuredProjects, latestProjects, categories, allPublishedCount } = useStudio();

  const heroBannerUrl = settings?.heroBannerUrl;
  const heroBannerKind = settings?.heroBannerKind;
  const watermarkText = settings?.watermarkText || 'THEDIT.STUDIO';

  const disciplineList = categories.map((c) => c.name);
  const marqueeItems = disciplineList.length > 0 ? [...disciplineList, ...disciplineList] : [];

  return (
    <main className="min-h-screen bg-[#050505] text-[#F5F5F5]">
      {/* Hero Section */}
      <section className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden px-6 pb-16 pt-28 md:px-10 md:pb-24">
        {/* Background: admin-uploaded banner OR subtle architectural light motion */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#050505]">
          {heroBannerUrl && heroBannerKind === 'video' ? (
            <video
              src={heroBannerUrl}
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full object-cover opacity-35"
            />
          ) : heroBannerUrl ? (
            <img
              src={heroBannerUrl}
              alt=""
              className="h-full w-full object-cover opacity-35"
              draggable={false}
              referrerPolicy="no-referrer"
            />
          ) : (
            <>
              <div
                className="animate-studio-drift absolute -left-[15%] -top-[20%] h-[85vh] w-[85vw] rounded-full opacity-45"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.02) 38%, rgba(5,5,5,0) 70%)',
                }}
              />
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #27272A 1px, transparent 1px), linear-gradient(to bottom, #27272A 1px, transparent 1px)',
                  backgroundSize: '120px 120px',
                }}
              />
            </>
          )}
          <div className="studio-grain absolute inset-0 opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/45 to-[#050505]/70" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1440px]">
          <p className="animate-studio-fade-up text-xs tracking-[0.1em] text-zinc-400 md:text-sm">
            {settings?.tagline || 'Where Creativity Meets Digital Art.'}
          </p>

          <h1
            className="animate-studio-fade-up mt-4 font-display font-semibold tracking-[-0.03em] text-[#F5F5F5] text-balance"
            style={{
              fontSize: 'clamp(2.75rem, 8.2vw, 7.6rem)',
              lineHeight: 0.96,
              animationDelay: '80ms',
            }}
          >
            {settings?.heroTitle || 'THEDIT.STUDIO'}
          </h1>

          <div
            className="animate-studio-fade-up mt-10 flex flex-col items-start justify-between gap-8 border-t border-zinc-800/80 pt-8 md:flex-row md:items-end"
            style={{ animationDelay: '160ms' }}
          >
            <p className="max-w-xl text-sm leading-relaxed text-zinc-300 md:text-base">
              {settings?.heroLead ||
                'A creative digital studio crafting cinematic video edits, visual identities, motion graphics, websites, and digital artwork.'}
            </p>

            <div className="flex shrink-0 items-center gap-6">
              <Link
                to="/projects"
                className="group inline-flex shrink-0 items-center gap-3 whitespace-nowrap border border-white bg-white px-7 py-3.5 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200"
              >
                <span>{settings?.heroCtaText || 'Explore Projects'}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <a
                href="#contact"
                className="hidden shrink-0 whitespace-nowrap text-sm text-zinc-400 transition-colors hover:text-white sm:inline-flex"
              >
                Start a Project
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Discipline Marquee */}
      {marqueeItems.length > 0 && (
        <div className="overflow-hidden border-y border-zinc-900 bg-[#070708] py-4" aria-hidden="true">
          <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap text-xs tracking-[0.14em] text-zinc-500">
            {marqueeItems.map((name, idx) => (
              <span key={`${name}-${idx}`} className="flex items-center gap-10">
                <span>{name}</span>
                <span className="h-1 w-1 rounded-full bg-zinc-700" />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Featured Projects Section */}
      <section className="px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-zinc-900 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs tracking-[0.08em] text-zinc-500">Selected Work</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#F5F5F5] md:text-4xl">
                Featured Projects
              </h2>
            </div>
            <Link
              to="/projects"
              className="group inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-zinc-400 transition-colors hover:text-white"
            >
              <span>View All ({allPublishedCount})</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          {featuredProjects.length === 1 ? (
            <div className="mt-12 grid grid-cols-1 items-center gap-12 border border-zinc-900 bg-[#0A0A0C] p-6 md:grid-cols-12 md:p-10 lg:gap-16">
              <div className="mx-auto w-full max-w-[360px] md:col-span-5 lg:col-span-4">
                <div className="overflow-hidden border border-zinc-800 bg-[#050505]">
                  <ProtectedMedia
                    media={featuredProjects[0].thumbnail}
                    alt={featuredProjects[0].title}
                    watermarkEnabled={featuredProjects[0].watermarkEnabled}
                    watermarkText={watermarkText}
                    aspectClass="aspect-[9/16]"
                    mode="preview"
                    autoPlay
                    allowAudioToggle
                    objectFit="contain"
                    priority
                  />
                </div>
              </div>

              <div className="md:col-span-7 lg:col-span-8">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span>{featuredProjects[0].categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Featured Reel</span>
                  {featuredProjects[0].client && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-200">{featuredProjects[0].client}</span>
                    </>
                  )}
                </div>

                <h3 className="mt-4 max-w-2xl font-display text-3xl font-medium leading-tight tracking-tight text-[#F5F5F5] md:text-5xl text-balance">
                  {featuredProjects[0].title}
                </h3>

                <p className="mt-6 max-w-xl text-sm leading-relaxed text-zinc-400 md:text-base">
                  {featuredProjects[0].description}
                </p>

                {featuredProjects[0].deliverables && (
                  <p className="mt-6 text-xs tracking-[0.04em] text-zinc-500">
                    {featuredProjects[0].deliverables}
                  </p>
                )}

                <div className="mt-10 flex flex-wrap items-center gap-5">
                  <Link
                    to={`/projects/${featuredProjects[0].slug}`}
                    className="group inline-flex items-center gap-3 border border-white bg-white px-7 py-3.5 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200"
                  >
                    <span>Watch Full Reel</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <Link
                    to="/projects"
                    className="text-sm text-zinc-400 transition-colors hover:text-white"
                  >
                    Browse All Projects
                  </Link>
                </div>
              </div>
            </div>
          ) : featuredProjects.length > 1 ? (
            <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-14 md:grid-cols-2">
              {featuredProjects.map((project, idx) => (
                <div key={project.id} className={idx === 0 && featuredProjects.length > 2 ? 'md:col-span-2' : ''}>
                  <ProjectCard
                    project={project}
                    watermarkText={watermarkText}
                    aspectClass={
                      idx === 0 && featuredProjects.length > 2
                        ? 'aspect-[21/9]'
                        : featuredProjects.length === 2
                        ? 'aspect-[4/5]'
                        : 'aspect-[16/10]'
                    }
                    objectFit="contain"
                    large
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-12 border border-zinc-900 bg-[#0A0A0C] px-8 py-20 text-center">
              <p className="font-display text-xl text-zinc-200">Archive ready for curation</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-500">
                Original studio releases uploaded and featured by the admin will appear here automatically.
              </p>
              <Link
                to="/projects"
                className="mt-7 inline-flex items-center gap-2 border border-zinc-700 px-5 py-2.5 text-xs text-zinc-200 transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
              >
                <span>Open Gallery</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Latest Creations Section */}
      {latestProjects.length > 0 && (
        <section className="border-t border-zinc-900 px-6 py-24 md:px-10 md:py-32">
          <div className="mx-auto max-w-[1440px]">
            <div className="flex flex-col items-start justify-between gap-4 border-b border-zinc-900 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs tracking-[0.08em] text-zinc-500">Recent Releases</p>
                <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#F5F5F5] md:text-4xl">
                  Latest Creations
                </h2>
              </div>
              <Link
                to="/projects"
                className="group inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-zinc-400 transition-colors hover:text-white"
              >
                <span>Browse Archive</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {latestProjects.slice(0, 6).map((project) => (
                <ProjectCard key={project.id} project={project} watermarkText={watermarkText} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Creative Studio Introduction & About Section */}
      <section id="about" className="border-t border-zinc-900 bg-[#080809] px-6 py-24 md:px-10 md:py-36">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <p className="text-xs tracking-[0.08em] text-zinc-500">
              {settings?.aboutHeading || 'About the Studio'}
            </p>
            <h2 className="mt-4 font-display text-3xl font-medium leading-tight tracking-tight text-[#F5F5F5] md:text-4xl text-balance">
              {settings?.studioIntroTitle || 'Built for visual precision and quiet impact.'}
            </h2>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <p className="font-display text-xl leading-relaxed text-zinc-200 md:text-2xl">
              {settings?.aboutBody ||
                'THEDIT.STUDIO is a creative digital studio focused on transforming ideas into visually compelling experiences. From cinematic edits to modern digital designs, every project reflects creativity, precision and attention to detail.'}
            </p>
            <p className="mt-6 max-w-2xl text-sm leading-relaxed text-zinc-400 md:text-base">
              {settings?.studioIntroText ||
                'We partner with creators, brands, and founders to shape distinct digital experiences. Every frame, layout, and motion sequence is composed from first principles with no visual noise.'}
            </p>

            <div className="mt-12 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-zinc-800 pt-8 sm:grid-cols-4">
              {categories.slice(0, 8).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/projects?category=${encodeURIComponent(cat.slug)}`}
                  className="text-sm text-zinc-400 transition-colors hover:text-white"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <ContactSection />
    </main>
  );
};
