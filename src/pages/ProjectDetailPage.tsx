import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ProjectCard } from '../components/ProjectCard.tsx';
import { ProtectedMedia } from '../components/ProtectedMedia.tsx';
import { useStudio } from '../context/StudioContext.tsx';
import { apiRequest, formatDate } from '../lib/api.ts';
import type { MediaAsset, ProjectDetailResponse } from '../types.ts';

export const ProjectDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { settings } = useStudio();
  const [data, setData] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setActiveSlideIndex(0);
    setLightboxIndex(null);

    apiRequest<ProjectDetailResponse>(`/api/public/projects/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setData(null);
        setError(err instanceof Error ? err.message : 'Project not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  // Dynamic SEO metadata and JSON-LD for individual project page
  useEffect(() => {
    if (!data?.project) return;
    const { project } = data;
    const brand = settings?.brandName || 'THEDIT.STUDIO';
    document.title = `${project.title} — ${brand}`;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      (project.description || `${project.title} by ${brand}`).slice(0, 158)
    );

    const scriptId = 'project-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: project.title,
      genre: project.categoryName,
      dateCreated: project.createdDate,
      description: project.description,
      creator: {
        '@type': 'Organization',
        name: brand,
      },
    });

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [data, settings?.brandName]);

  const galleryItems: MediaAsset[] = (() => {
    if (!data?.project) return [];
    const list = data.project.gallery && data.project.gallery.length > 0 ? data.project.gallery : [];
    if (list.length > 0) return list;
    return data.project.thumbnail ? [data.project.thumbnail] : [];
  })();

  const handleCloseLightbox = useCallback(() => setLightboxIndex(null), []);
  const handlePrevLightbox = useCallback(() => {
    if (lightboxIndex === null || galleryItems.length === 0) return;
    setLightboxIndex((lightboxIndex - 1 + galleryItems.length) % galleryItems.length);
  }, [lightboxIndex, galleryItems.length]);
  const handleNextLightbox = useCallback(() => {
    if (lightboxIndex === null || galleryItems.length === 0) return;
    setLightboxIndex((lightboxIndex + 1) % galleryItems.length);
  }, [lightboxIndex, galleryItems.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseLightbox();
      if (e.key === 'ArrowLeft') handlePrevLightbox();
      if (e.key === 'ArrowRight') handleNextLightbox();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxIndex, handleCloseLightbox, handlePrevLightbox, handleNextLightbox]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#050505] px-6 pb-24 pt-32 md:px-10">
        <div className="mx-auto max-w-[1440px] animate-pulse space-y-8">
          <div className="h-4 w-32 bg-zinc-900" />
          <div className="h-14 w-2/3 bg-zinc-900" />
          <div className="aspect-[16/9] w-full bg-zinc-900" />
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 text-center">
        <p className="text-xs tracking-[0.08em] text-zinc-500">Project Unavailable</p>
        <h1 className="mt-3 font-display text-3xl font-medium text-[#F5F5F5]">
          {error || 'This project could not be found.'}
        </h1>
        <Link
          to="/projects"
          className="mt-8 inline-flex items-center gap-2 border border-white bg-white px-6 py-3 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </Link>
      </main>
    );
  }

  const { project, related, previous, next } = data;
  const watermarkText = settings?.watermarkText || 'THEDIT.STUDIO';

  return (
    <main className="min-h-screen bg-[#050505] pb-24 pt-28 text-[#F5F5F5] md:pb-32 md:pt-36">
      <div className="mx-auto max-w-[1440px] px-6 md:px-10">
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-xs tracking-[0.04em] text-zinc-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Projects</span>
        </Link>

        <header className="mt-10 border-b border-zinc-900 pb-12">
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span>{project.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDate(project.createdDate)}</span>
            {project.featured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-200">Featured Work</span>
              </>
            )}
          </div>

          <h1 className="mt-4 max-w-4xl font-display text-4xl font-medium tracking-tight text-[#F5F5F5] md:text-6xl text-balance">
            {project.title}
          </h1>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-8">
              <p className="max-w-3xl whitespace-pre-line text-base leading-relaxed text-zinc-300">
                {project.description}
              </p>
            </div>
            {(project.client || project.deliverables) && (
              <div className="space-y-4 border-t border-zinc-900 pt-5 md:col-span-4 md:border-t-0 md:pt-0">
                {project.client && (
                  <div>
                    <p className="text-xs text-zinc-500">Client</p>
                    <p className="mt-1 text-sm text-zinc-200">{project.client}</p>
                  </div>
                )}
                {project.deliverables && (
                  <div>
                    <p className="text-xs text-zinc-500">Scope</p>
                    <p className="mt-1 text-sm text-zinc-200">{project.deliverables}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Image & Video Gallery */}
        <section className="mt-12 space-y-10" aria-label="Project media gallery">
          {galleryItems.length > 1 ? (
            <div className="space-y-6">
              {/* Interactive Carousel Folder Stage */}
              <div className="relative border border-zinc-900 bg-[#0B0B0D]">
                <ProtectedMedia
                  media={galleryItems[activeSlideIndex]}
                  alt={`${project.title} — slide ${activeSlideIndex + 1}`}
                  watermarkEnabled={project.watermarkEnabled}
                  watermarkText={watermarkText}
                  mode={galleryItems[activeSlideIndex].kind === 'video' ? 'interactive-video' : 'preview'}
                  hoverPlay={false}
                  aspectClass="aspect-[4/5] max-h-[78vh] mx-auto"
                  objectFit="contain"
                  priority
                />

                <button
                  type="button"
                  onClick={() =>
                    setActiveSlideIndex((prev) => (prev - 1 + galleryItems.length) % galleryItems.length)
                  }
                  className="absolute left-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-zinc-700 bg-[#050505]/80 text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlideIndex((prev) => (prev + 1) % galleryItems.length)}
                  className="absolute right-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-zinc-700 bg-[#050505]/80 text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
                  aria-label="Next slide"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                {galleryItems[activeSlideIndex].kind === 'image' && (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(activeSlideIndex)}
                    className="absolute right-4 top-4 z-20 inline-flex items-center gap-2 border border-zinc-700 bg-[#050505]/80 px-3 py-2 text-xs text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
                    aria-label="Open fullscreen viewer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                )}

                <div className="flex items-center justify-between border-t border-zinc-900 px-4 py-3 text-xs text-zinc-400">
                  <span className="truncate">
                    {galleryItems[activeSlideIndex].caption ||
                      `Slide ${activeSlideIndex + 1} of ${galleryItems.length}`}
                  </span>
                  <span className="shrink-0 font-mono-tabular text-zinc-500">
                    {String(activeSlideIndex + 1).padStart(2, '0')} / {String(galleryItems.length).padStart(2, '0')}
                  </span>
                </div>
              </div>

              {/* Ordered Folder Thumbnail Strip */}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {galleryItems.map((media, idx) => {
                  const isActive = idx === activeSlideIndex;
                  return (
                    <button
                      key={media.id}
                      type="button"
                      onClick={() => setActiveSlideIndex(idx)}
                      className={`group relative overflow-hidden border bg-[#0B0B0D] text-left transition-colors ${
                        isActive ? 'border-white' : 'border-zinc-900 opacity-70 hover:border-zinc-600 hover:opacity-100'
                      }`}
                      aria-label={`View slide ${idx + 1}`}
                      aria-pressed={isActive}
                    >
                      <ProtectedMedia
                        media={media}
                        alt={`${project.title} — thumbnail ${idx + 1}`}
                        watermarkEnabled={project.watermarkEnabled}
                        watermarkText={watermarkText}
                        aspectClass="aspect-[4/5]"
                        objectFit="cover"
                        hoverPlay={false}
                      />
                      <span className="absolute left-2 top-2 bg-[#050505]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : galleryItems.length === 1 ? (
            <div className="group relative border border-zinc-900 bg-[#0B0B0D]">
              <ProtectedMedia
                media={galleryItems[0]}
                alt={`${project.title} — frame 1`}
                watermarkEnabled={project.watermarkEnabled}
                watermarkText={watermarkText}
                mode={galleryItems[0].kind === 'video' ? 'interactive-video' : 'preview'}
                hoverPlay={false}
                aspectClass="aspect-[16/9]"
                objectFit="contain"
                priority
              />
              {galleryItems[0].kind === 'image' && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="absolute right-4 top-4 z-20 inline-flex items-center gap-2 border border-zinc-700 bg-[#050505]/80 px-3 py-2 text-xs text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
                  aria-label="Open fullscreen viewer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </button>
              )}
            </div>
          ) : (
            <div className="border border-zinc-900 bg-[#0A0A0C] py-20 text-center text-sm text-zinc-500">
              No gallery media attached to this project yet.
            </div>
          )}

          <p className="pt-2 text-center text-xs text-zinc-500">
            {settings?.protectionNotice ||
              'Protected Creative Content © THEDIT.STUDIO. Unauthorized screenshots, screen recording, downloading, copying or redistribution are strictly prohibited.'}
          </p>
        </section>

        {/* Previous / Next Navigation */}
        {(previous || next) && (
          <nav
            className="mt-20 grid grid-cols-1 gap-6 border-y border-zinc-900 py-10 sm:grid-cols-2"
            aria-label="Project sequence navigation"
          >
            <div>
              {previous && (
                <Link to={`/projects/${previous.slug}`} className="group block">
                  <span className="inline-flex items-center gap-2 text-xs text-zinc-500 transition-colors group-hover:text-zinc-300">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Previous Project</span>
                  </span>
                  <p className="mt-2 font-display text-xl text-zinc-200 transition-colors group-hover:text-white md:text-2xl">
                    {previous.title}
                  </p>
                </Link>
              )}
            </div>
            <div className="sm:text-right">
              {next && (
                <Link to={`/projects/${next.slug}`} className="group inline-block">
                  <span className="inline-flex items-center gap-2 text-xs text-zinc-500 transition-colors group-hover:text-zinc-300">
                    <span>Next Project</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  <p className="mt-2 font-display text-xl text-zinc-200 transition-colors group-hover:text-white md:text-2xl">
                    {next.title}
                  </p>
                </Link>
              )}
            </div>
          </nav>
        )}

        {/* Related Projects */}
        {related.length > 0 && (
          <section className="mt-20">
            <div className="border-b border-zinc-900 pb-5">
              <p className="text-xs tracking-[0.08em] text-zinc-500">More in {project.categoryName}</p>
              <h2 className="mt-2 font-display text-2xl font-medium md:text-3xl">Related Projects</h2>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ProjectCard key={item.id} project={item} watermarkText={watermarkText} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Protected Fullscreen Lightbox */}
      {lightboxIndex !== null && galleryItems[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[110] flex flex-col bg-[#050505]/98 p-4 backdrop-blur-md md:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen project media viewer"
        >
          <div className="flex items-center justify-between gap-4 pb-4">
            <div className="min-w-0">
              <p className="truncate font-display text-sm text-white">{project.title}</p>
              <p className="text-xs tabular-nums text-zinc-500">
                {lightboxIndex + 1} / {galleryItems.length}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCloseLightbox}
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-zinc-800 text-zinc-200 transition-colors hover:border-white hover:text-white"
              aria-label="Close fullscreen view"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={handlePrevLightbox}
                className="absolute left-2 z-20 flex h-11 w-11 items-center justify-center border border-zinc-800 bg-[#050505]/80 text-white transition-colors hover:border-white"
                aria-label="Previous media"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div className="w-full max-w-6xl">
              <ProtectedMedia
                media={galleryItems[lightboxIndex]}
                alt={`${project.title} — fullscreen frame ${lightboxIndex + 1}`}
                watermarkEnabled={project.watermarkEnabled}
                watermarkText={watermarkText}
                mode={galleryItems[lightboxIndex].kind === 'video' ? 'interactive-video' : 'preview'}
                hoverPlay={false}
                aspectClass="max-h-[80vh] aspect-[16/10]"
                objectFit="contain"
                priority
              />
            </div>

            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={handleNextLightbox}
                className="absolute right-2 z-20 flex h-11 w-11 items-center justify-center border border-zinc-800 bg-[#050505]/80 text-white transition-colors hover:border-white"
                aria-label="Next media"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
