import React, { useEffect, useState } from 'react';
import { Columns3, LayoutGrid, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ProjectCard } from '../components/ProjectCard.tsx';
import { useStudio } from '../context/StudioContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { Project } from '../types.ts';

export const ProjectsPage: React.FC = () => {
  const { categories, settings } = useStudio();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [layout, setLayout] = useState<'grid' | 'masonry'>('grid');
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `Projects — ${settings?.brandName || 'THEDIT.STUDIO'}`;
  }, [settings?.brandName]);

  useEffect(() => {
    const paramCat = searchParams.get('category') || 'all';
    if (paramCat !== selectedCategory) setSelectedCategory(paramCat);
  }, [searchParams, selectedCategory]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());

    const timer = window.setTimeout(() => {
      apiRequest<{ projects: Project[] }>(`/api/public/projects?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setProjects(res.projects);
          setError(null);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Unable to load projects.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 160);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [selectedCategory, searchQuery]);

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  return (
    <main className="min-h-screen bg-[#050505] px-6 pb-24 pt-28 text-[#F5F5F5] md:px-10 md:pb-32 md:pt-36">
      <div className="mx-auto max-w-[1440px]">
        <div className="border-b border-zinc-900 pb-10">
          <p className="text-xs tracking-[0.08em] text-zinc-500">Portfolio Archive</p>
          <div className="mt-3 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h1 className="font-display text-4xl font-medium tracking-tight md:text-6xl">
              Selected Projects
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-zinc-400">
              Explore original video edits, graphic designs, motion systems, web builds, and digital artwork. Protected previews only.
            </p>
          </div>
        </div>

        {/* Search, Categories & Layout Toolbar */}
        <div className="mt-8 space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects..."
                aria-label="Search projects"
                className="w-full border border-zinc-800 bg-[#0B0B0D] py-2.5 pl-10 pr-9 text-sm text-[#F5F5F5] placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 self-start border border-zinc-800 bg-[#0B0B0D] p-1 md:self-auto">
              <button
                type="button"
                onClick={() => setLayout('grid')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs transition-colors ${
                  layout === 'grid' ? 'bg-white text-[#050505]' : 'text-zinc-400 hover:text-white'
                }`}
                aria-pressed={layout === 'grid'}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setLayout('masonry')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs transition-colors ${
                  layout === 'masonry' ? 'bg-white text-[#050505]' : 'text-zinc-400 hover:text-white'
                }`}
                aria-pressed={layout === 'masonry'}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>Masonry</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Project categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => handleCategoryChange('all')}
              className={`whitespace-nowrap border px-3.5 py-2 text-xs transition-colors ${
                selectedCategory === 'all'
                  ? 'border-white bg-white text-[#050505]'
                  : 'border-zinc-800 bg-transparent text-zinc-400 hover:border-zinc-600 hover:text-white'
              }`}
            >
              All Projects
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.slug}
                onClick={() => handleCategoryChange(cat.slug)}
                className={`whitespace-nowrap border px-3.5 py-2 text-xs transition-colors ${
                  selectedCategory === cat.slug
                    ? 'border-white bg-white text-[#050505]'
                    : 'border-zinc-800 bg-transparent text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Results */}
        <div className="mt-12">
          {error && (
            <div className="border border-zinc-800 bg-[#0B0B0D] px-6 py-8 text-sm text-zinc-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div key={n} className="animate-pulse">
                  <div className="aspect-[16/10] bg-zinc-900" />
                  <div className="mt-4 h-3 w-24 bg-zinc-900" />
                  <div className="mt-2 h-5 w-48 bg-zinc-900" />
                </div>
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="border border-zinc-900 bg-[#0A0A0C] px-8 py-24 text-center">
              <p className="font-display text-2xl text-zinc-200">
                {searchQuery || selectedCategory !== 'all'
                  ? 'No matching projects found'
                  : 'No published projects yet'}
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm text-zinc-500">
                {searchQuery || selectedCategory !== 'all'
                  ? 'Try adjusting your search query or switching to another category.'
                  : 'Original studio projects published from the admin dashboard will appear here automatically.'}
              </p>
              {(searchQuery || selectedCategory !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    handleCategoryChange('all');
                  }}
                  className="mt-7 border border-zinc-700 px-5 py-2.5 text-xs text-zinc-200 transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : layout === 'grid' ? (
            <div className="grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  watermarkText={settings?.watermarkText || 'THEDIT.STUDIO'}
                />
              ))}
            </div>
          ) : (
            <div className="columns-1 gap-7 space-y-12 sm:columns-2 lg:columns-3">
              {projects.map((project, index) => (
                <div key={project.id} className="break-inside-avoid">
                  <ProjectCard
                    project={project}
                    watermarkText={settings?.watermarkText || 'THEDIT.STUDIO'}
                    aspectClass={
                      index % 3 === 0 ? 'aspect-[4/5]' : index % 3 === 1 ? 'aspect-[16/10]' : 'aspect-square'
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
