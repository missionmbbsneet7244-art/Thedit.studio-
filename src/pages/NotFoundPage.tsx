import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export const NotFoundPage: React.FC = () => {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 text-center text-[#F5F5F5]">
      <p className="font-mono-tabular text-xs tracking-[0.2em] text-zinc-500">404</p>
      <h1 className="mt-4 font-display text-4xl font-medium tracking-tight md:text-6xl">
        Page not found.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
        The frame or route you requested does not exist in the THEDIT.STUDIO archive.
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 border border-white bg-white px-6 py-3 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return Home</span>
        </Link>
        <Link
          to="/projects"
          className="border border-zinc-800 px-6 py-3 text-sm text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
        >
          Explore Projects
        </Link>
      </div>
    </main>
  );
};
