import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Project } from '../types.ts';
import { ProtectedMedia } from './ProtectedMedia.tsx';

interface ProjectCardProps {
  project: Project;
  watermarkText?: string;
  aspectClass?: string;
  large?: boolean;
  objectFit?: 'cover' | 'contain';
}

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  watermarkText = 'THEDIT.STUDIO',
  aspectClass = 'aspect-[16/10]',
  large = false,
  objectFit,
}) => {
  const year = project.createdDate?.slice(0, 4) || new Date(project.createdAt).getFullYear();
  const resolvedFit = objectFit ?? (project.thumbnail?.kind === 'video' ? 'contain' : 'cover');

  return (
    <Link
      to={`/projects/${project.slug}`}
      className="group block focus-visible:outline-offset-4"
    >
      <div className="relative overflow-hidden border border-zinc-900 bg-[#0E0E10] transition-colors duration-300 group-hover:border-zinc-700">
        <ProtectedMedia
          media={project.thumbnail}
          alt={project.title}
          watermarkEnabled={project.watermarkEnabled}
          watermarkText={watermarkText}
          aspectClass={aspectClass}
          objectFit={resolvedFit}
          className="transition-transform duration-700 ease-out group-hover:scale-[1.035]"
          hoverPlay
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-80" />
        <div className="pointer-events-none absolute right-4 top-4 flex h-9 w-9 items-center justify-center bg-[#050505]/70 text-white opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:opacity-100">
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>{project.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{year}</span>
            {project.galleryMediaIds.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{project.galleryMediaIds.length} slides</span>
              </>
            )}
            {project.featured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-200">Featured</span>
              </>
            )}
          </div>
          <h3
            className={`mt-1.5 truncate font-display font-medium tracking-tight text-[#F5F5F5] transition-colors group-hover:text-white ${
              large ? 'text-2xl md:text-3xl' : 'text-lg md:text-xl'
            }`}
          >
            {project.title}
          </h3>
        </div>
      </div>
    </Link>
  );
};
