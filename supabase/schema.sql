-- THEDIT.STUDIO — Supabase PostgreSQL Schema & Private Storage Setup
-- Run this script once in the Supabase Dashboard → SQL Editor.

-- 1. Studio Owner Credential (single row id = 'owner')
create table if not exists public.studio_admin (
  id text primary key,
  username text not null,
  password_salt text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- 2. Website Settings (single row id = 'default')
create table if not exists public.studio_settings (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Project Categories
create table if not exists public.studio_categories (
  id text primary key,
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Media Metadata (actual binaries live in private Storage bucket)
create table if not exists public.studio_media (
  id text primary key,
  original_filename text not null,
  mime_type text not null,
  kind text not null check (kind in ('image', 'video')),
  size_bytes bigint not null default 0,
  width integer,
  height integer,
  is_public_asset boolean not null default false,
  caption text,
  original_path text not null,
  preview_path text,
  watermarked_path text,
  watermark_text_used text,
  storage_backend text not null default 'supabase',
  created_at timestamptz not null default now()
);

-- 5. Portfolio Projects
create table if not exists public.studio_projects (
  id text primary key,
  title text not null,
  slug text not null unique,
  category_id text not null references public.studio_categories(id) on update cascade,
  category_name text not null,
  description text not null default '',
  client text,
  deliverables text,
  created_date text not null,
  thumbnail_media_id text,
  gallery_media_ids jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  status text not null default 'draft' check (status in ('published', 'draft')),
  visibility text not null default 'public' check (visibility in ('public', 'hidden')),
  watermark_enabled boolean not null default true,
  sort_order integer not null default 0,
  view_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Privacy-Friendly Analytics
create table if not exists public.studio_analytics (
  id text primary key,
  total_visits integer not null default 0,
  daily_visits jsonb not null default '{}'::jsonb,
  seen_visitors jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Performance indexes
create index if not exists idx_studio_projects_status_vis
  on public.studio_projects (status, visibility, sort_order);
create index if not exists idx_studio_projects_category
  on public.studio_projects (category_id);
create index if not exists idx_studio_categories_sort
  on public.studio_categories (sort_order);

-- Row Level Security: deny all direct anon/public access.
-- Only the server-side Netlify Function using SUPABASE_SERVICE_ROLE_KEY accesses these tables.
alter table public.studio_admin enable row level security;
alter table public.studio_settings enable row level security;
alter table public.studio_categories enable row level security;
alter table public.studio_media enable row level security;
alter table public.studio_projects enable row level security;
alter table public.studio_analytics enable row level security;

-- 7. Private Cloud Storage Bucket (public = false so originals are never exposed publicly)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thedit-private-media',
  'thedit-private-media',
  false,
  157286400, -- 150 MB max per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 157286400,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
