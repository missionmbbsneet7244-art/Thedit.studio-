import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Category, Inquiry, MediaKind, Project, SiteSettings } from '../src/types.ts';

export interface AdminCredential {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredMedia {
  id: string;
  originalFilename: string;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number;
  width?: number;
  height?: number;
  isPublicAsset: boolean;
  caption?: string;
  createdAt: string;
  originalFilenameSafe: string;
  previewFilenameSafe: string | null;
  watermarkedFilenameSafe: string | null;
  watermarkTextUsed?: string;
  storageBackend?: 'supabase' | 'local';
}

export interface StudioDatabase {
  admin: AdminCredential | null;
  settings: SiteSettings;
  categories: Category[];
  projects: Project[];
  media: StoredMedia[];
  inquiries: Inquiry[];
  analytics: {
    totalVisits: number;
    dailyVisits: Record<string, number>;
    seenVisitors: Record<string, string[]>;
  };
  seededBenneBaeReel?: boolean;
  seededBenneBaeCarousel?: boolean;
}

export const SUPABASE_URL = process.env.SUPABASE_URL?.trim() || '';
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
export const SUPABASE_STORAGE_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'thedit-private-media';

export const IS_SUPABASE_MODE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const DB_PATH = path.resolve(DATA_DIR, 'studio.json');
export const PRIVATE_DIR = path.resolve(ROOT_DIR, 'private_storage');
export const ORIGINALS_DIR = path.resolve(PRIVATE_DIR, 'originals');
export const PREVIEWS_DIR = path.resolve(PRIVATE_DIR, 'previews');
export const WATERMARKED_DIR = path.resolve(PRIVATE_DIR, 'watermarked');
export const TMP_UPLOAD_DIR = path.resolve('/tmp', 'thedit-studio-uploads');

export function ensureLocalDirs(): void {
  const dirs = IS_SUPABASE_MODE
    ? [TMP_UPLOAD_DIR]
    : [DATA_DIR, PRIVATE_DIR, ORIGINALS_DIR, PREVIEWS_DIR, WATERMARKED_DIR, TMP_UPLOAD_DIR];
  for (const dir of dirs) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      // Ignore read-only filesystem errors in serverless environments
    }
  }
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!IS_SUPABASE_MODE) {
    throw new Error('Supabase environment variables (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured.');
  }
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

let bucketChecked = false;

export async function ensureSupabaseBucket(): Promise<void> {
  if (!IS_SUPABASE_MODE || bucketChecked) return;
  const supabase = getSupabaseClient();
  const { data: existing } = await supabase.storage.getBucket(SUPABASE_STORAGE_BUCKET);
  if (!existing) {
    await supabase.storage.createBucket(SUPABASE_STORAGE_BUCKET, {
      public: false,
      fileSizeLimit: 157286400,
      allowedMimeTypes: [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'video/mp4',
        'video/webm',
        'video/quicktime',
      ],
    });
  }
  bucketChecked = true;
}

export function originalObjectKey(filenameSafe: string): string {
  return `originals/${path.basename(filenameSafe)}`;
}

export function previewObjectKey(filenameSafe: string): string {
  return `previews/${path.basename(filenameSafe)}`;
}

export function watermarkedObjectKey(filenameSafe: string): string {
  return `watermarked/${path.basename(filenameSafe)}`;
}

export async function createSignedUploadTarget(objectPath: string): Promise<{
  signedUrl: string;
  token: string;
  path: string;
}> {
  await ensureSupabaseBucket();
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .createSignedUploadUrl(objectPath, { upsert: true });
  if (error || !data) {
    throw new Error(error?.message || 'Unable to create signed cloud upload URL.');
  }
  return {
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
  };
}

export async function uploadBufferToCloud(
  objectPath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  await ensureSupabaseBucket();
  const supabase = getSupabaseClient();
  const { error } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(objectPath, buffer, { contentType, upsert: true });
  if (error) {
    throw new Error(`Cloud storage upload failed: ${error.message}`);
  }
}

export async function downloadBufferFromCloud(objectPath: string): Promise<Buffer> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).download(objectPath);
  if (error || !data) {
    throw new Error(error?.message || `Unable to download object ${objectPath}`);
  }
  const ab = await data.arrayBuffer();
  return Buffer.from(ab);
}

export async function cloudObjectInfo(objectPath: string): Promise<{ exists: boolean; sizeBytes?: number }> {
  const supabase = getSupabaseClient();
  const dir = path.posix.dirname(objectPath);
  const name = path.posix.basename(objectPath);
  const { data, error } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).list(dir === '.' ? '' : dir, {
    search: name,
    limit: 20,
  });
  if (error || !data) return { exists: false };
  const match = data.find((f) => f.name === name);
  if (!match) return { exists: false };
  const size =
    typeof (match.metadata as { size?: number } | null)?.size === 'number'
      ? (match.metadata as { size: number }).size
      : undefined;
  return { exists: true, sizeBytes: size };
}

export async function createSignedReadUrl(
  objectPath: string,
  expiresSeconds = 300
): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .createSignedUrl(objectPath, expiresSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate protected media URL.');
  }
  return data.signedUrl;
}

export async function deleteCloudObjects(objectPaths: string[]): Promise<void> {
  const filtered = objectPaths.filter(Boolean);
  if (!IS_SUPABASE_MODE || filtered.length === 0) return;
  const supabase = getSupabaseClient();
  await supabase.storage.from(SUPABASE_STORAGE_BUCKET).remove(filtered);
}

// -------------------------
// Database Persistence (Supabase PostgreSQL OR Local JSON)
// -------------------------

export async function loadDatabaseFromSupabase(fallback: StudioDatabase): Promise<StudioDatabase> {
  const supabase = getSupabaseClient();

  const [adminRes, settingsRes, catsRes, mediaRes, projectsRes, analyticsRes] = await Promise.all([
    supabase.from('studio_admin').select('*').eq('id', 'owner').maybeSingle(),
    supabase.from('studio_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('studio_categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('studio_media').select('*').order('created_at', { ascending: false }),
    supabase.from('studio_projects').select('*').order('sort_order', { ascending: true }),
    supabase.from('studio_analytics').select('*').eq('id', 'global').maybeSingle(),
  ]);

  if (settingsRes.error) {
    throw new Error(`Supabase database error (ensure supabase/schema.sql has been run): ${settingsRes.error.message}`);
  }

  let categories: Category[] =
    catsRes.data && catsRes.data.length > 0
      ? catsRes.data.map((row) => ({
          id: row.id,
          name: row.name,
          slug: row.slug,
          sortOrder: row.sort_order ?? 0,
          createdAt: row.created_at,
        }))
      : fallback.categories;

  // Bootstrap default categories & settings on first run against a fresh Supabase DB
  if (!catsRes.data || catsRes.data.length === 0) {
    await supabase.from('studio_categories').upsert(
      categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        sort_order: c.sortOrder,
        created_at: c.createdAt,
      }))
    );
  }

  const settings: SiteSettings = settingsRes.data?.data
    ? { ...fallback.settings, ...(settingsRes.data.data as Partial<SiteSettings>) }
    : fallback.settings;

  if (!settingsRes.data) {
    await supabase.from('studio_settings').upsert({
      id: 'default',
      data: settings,
      updated_at: new Date().toISOString(),
    });
  }

  const admin: AdminCredential | null = adminRes.data
    ? {
        username: adminRes.data.username,
        passwordSalt: adminRes.data.password_salt,
        passwordHash: adminRes.data.password_hash,
        createdAt: adminRes.data.created_at,
      }
    : null;

  const media: StoredMedia[] = (mediaRes.data ?? []).map((row) => ({
    id: row.id,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    kind: row.kind as MediaKind,
    sizeBytes: Number(row.size_bytes || 0),
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    isPublicAsset: Boolean(row.is_public_asset),
    caption: row.caption ?? undefined,
    createdAt: row.created_at,
    originalFilenameSafe: row.original_path,
    previewFilenameSafe: row.preview_path ?? null,
    watermarkedFilenameSafe: row.watermarked_path ?? null,
    watermarkTextUsed: row.watermark_text_used ?? undefined,
    storageBackend: (row.storage_backend as 'supabase' | 'local') || 'supabase',
  }));

  const projects: Project[] = (projectsRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    categoryId: row.category_id,
    categoryName: row.category_name,
    description: row.description || '',
    client: row.client ?? undefined,
    deliverables: row.deliverables ?? undefined,
    createdDate: row.created_date,
    thumbnailMediaId: row.thumbnail_media_id ?? null,
    galleryMediaIds: Array.isArray(row.gallery_media_ids) ? row.gallery_media_ids : [],
    featured: Boolean(row.featured),
    status: row.status,
    visibility: row.visibility,
    watermarkEnabled: row.watermark_enabled !== false,
    sortOrder: Number(row.sort_order ?? 0),
    viewCount: Number(row.view_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const analytics = analyticsRes.data
    ? {
        totalVisits: Number(analyticsRes.data.total_visits || 0),
        dailyVisits: (analyticsRes.data.daily_visits as Record<string, number>) || {},
        seenVisitors: (analyticsRes.data.seen_visitors as Record<string, string[]>) || {},
      }
    : fallback.analytics;

  return {
    admin,
    settings,
    categories,
    projects,
    media,
    inquiries: [],
    analytics,
    seededBenneBaeReel: true,
    seededBenneBaeCarousel: true,
  };
}

export async function saveAdminToSupabase(admin: AdminCredential): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_admin').upsert({
    id: 'owner',
    username: admin.username,
    password_salt: admin.passwordSalt,
    password_hash: admin.passwordHash,
    created_at: admin.createdAt,
  });
  if (error) throw new Error(error.message);
}

export async function saveSettingsToSupabase(settings: SiteSettings): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_settings').upsert({
    id: 'default',
    data: settings,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function saveCategoryToSupabase(cat: Category): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_categories').upsert({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    sort_order: cat.sortOrder,
    created_at: cat.createdAt,
  });
  if (error) throw new Error(error.message);
}

export async function deleteCategoryFromSupabase(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveMediaToSupabase(m: StoredMedia): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_media').upsert({
    id: m.id,
    original_filename: m.originalFilename,
    mime_type: m.mimeType,
    kind: m.kind,
    size_bytes: m.sizeBytes,
    width: m.width ?? null,
    height: m.height ?? null,
    is_public_asset: m.isPublicAsset,
    caption: m.caption ?? null,
    original_path: m.originalFilenameSafe,
    preview_path: m.previewFilenameSafe,
    watermarked_path: m.watermarkedFilenameSafe,
    watermark_text_used: m.watermarkTextUsed ?? null,
    storage_backend: 'supabase',
    created_at: m.createdAt,
  });
  if (error) throw new Error(error.message);
}

export async function deleteMediaFromSupabase(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_media').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveProjectToSupabase(p: Project): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_projects').upsert({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category_id: p.categoryId,
    category_name: p.categoryName,
    description: p.description,
    client: p.client ?? null,
    deliverables: p.deliverables ?? null,
    created_date: p.createdDate,
    thumbnail_media_id: p.thumbnailMediaId,
    gallery_media_ids: p.galleryMediaIds,
    featured: p.featured,
    status: p.status,
    visibility: p.visibility,
    watermark_enabled: p.watermarkEnabled,
    sort_order: p.sortOrder,
    view_count: p.viewCount,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  });
  if (error) throw new Error(error.message);
}

export async function deleteProjectFromSupabase(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_projects').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveAnalyticsToSupabase(analytics: StudioDatabase['analytics']): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('studio_analytics').upsert({
    id: 'global',
    total_visits: analytics.totalVisits,
    daily_visits: analytics.dailyVisits,
    seen_visitors: analytics.seenVisitors,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export function saveLocalDatabaseFile(nextDb: StudioDatabase): void {
  ensureLocalDirs();
  const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextDb, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

export function readLocalDatabaseSnapshot(): StudioDatabase | null {
  try {
    if (!fs.existsSync(DB_PATH)) return null;
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as StudioDatabase;
  } catch {
    return null;
  }
}
