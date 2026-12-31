import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import type {
  Category,
  Inquiry,
  MediaAsset,
  MediaKind,
  Project,
  ProjectStatus,
  ProjectVisibility,
  SiteSettings,
} from './src/types.ts';

interface AdminCredential {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredMedia extends Omit<MediaAsset, 'previewUrl' | 'watermarkedUrl' | 'originalUrl'> {
  originalFilenameSafe: string;
  previewFilenameSafe: string | null;
  watermarkedFilenameSafe: string | null;
  watermarkTextUsed?: string;
}

interface StudioDatabase {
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

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'studio.json');
const PRIVATE_DIR = path.resolve(ROOT_DIR, 'private_storage');
const ORIGINALS_DIR = path.resolve(PRIVATE_DIR, 'originals');
const PREVIEWS_DIR = path.resolve(PRIVATE_DIR, 'previews');
const WATERMARKED_DIR = path.resolve(PRIVATE_DIR, 'watermarked');
const TMP_UPLOAD_DIR = path.resolve(PRIVATE_DIR, 'tmp');

for (const dir of [DATA_DIR, PRIVATE_DIR, ORIGINALS_DIR, PREVIEWS_DIR, WATERMARKED_DIR, TMP_UPLOAD_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const revokedTokenIds = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_CATEGORIES = [
  'Video Editing',
  'Graphic Designing',
  'Website Development',
  'Motion Graphics',
  'Branding',
  'AI Creations',
  'Digital Artwork',
  'Other Projects',
];

const DEFAULT_PROTECTION_NOTICE =
  'Protected Creative Content © THEDIT.STUDIO. Unauthorized screenshots, screen recording, downloading, copying or redistribution are strictly prohibited.';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function resolveSafePath(baseDir: string, filename: string): string | null {
  if (!filename || filename.includes('\0')) return null;
  const safeName = path.basename(filename);
  const resolved = path.resolve(baseDir, safeName);
  const baseWithSep = baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep;
  if (!resolved.startsWith(baseWithSep)) return null;
  return resolved;
}

function createInitialDb(): StudioDatabase {
  const now = new Date().toISOString();
  return {
    admin: null,
    settings: {
      brandName: 'THEDIT.STUDIO',
      tagline: 'Where Creativity Meets Digital Art.',
      subtitle: 'Creative Digital Studio.',
      logoMediaId: null,
      logoUrl: null,
      heroTitle: 'THEDIT.STUDIO',
      heroLead:
        'A creative digital studio crafting cinematic video edits, visual identities, motion graphics, websites, and digital artwork.',
      heroCtaText: 'Explore Projects',
      heroBannerMediaId: null,
      heroBannerUrl: null,
      heroBannerKind: null,
      studioIntroTitle: 'Built for visual precision and quiet impact.',
      studioIntroText:
        'We partner with creators, brands, and founders to shape distinct digital experiences. Every frame, layout, and motion sequence is composed from first principles with no visual noise.',
      aboutHeading: 'About the Studio',
      aboutBody:
        'THEDIT.STUDIO is a creative digital studio focused on transforming ideas into visually compelling experiences. From cinematic edits to modern digital designs, every project reflects creativity, precision and attention to detail.',
      aboutNote: 'Selected commissions, brand systems, and motion direction produced directly inside the studio.',
      contactHeading: 'Connect on Instagram',
      contactSubtitle: 'For collaborations, commissions, and creative enquiries, reach out directly on Instagram.',
      contactEmail: '',
      instagramUrl: 'https://www.instagram.com/thedit.studio.7/',
      secondaryInstagramUrl: 'https://www.instagram.com/lekh_7244/',
      youtubeUrl: '',
      footerTagline: 'Creative Digital Studio.',
      footerCopyright: '© 2026 THEDIT.STUDIO. All Rights Reserved.',
      protectionNotice: DEFAULT_PROTECTION_NOTICE,
      watermarkText: 'THEDIT.STUDIO',
    },
    categories: DEFAULT_CATEGORIES.map((name, idx) => ({
      id: `cat_${slugify(name)}`,
      name,
      slug: slugify(name),
      sortOrder: idx,
      createdAt: now,
    })),
    projects: [],
    media: [],
    inquiries: [],
    analytics: {
      totalVisits: 0,
      dailyVisits: {},
      seenVisitors: {},
    },
  };
}

function loadDatabase(): StudioDatabase {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StudioDatabase>;
      const fallback = createInitialDb();
      const mergedSettings: SiteSettings = { ...fallback.settings, ...(parsed.settings ?? {}) };
      if (mergedSettings.instagramUrl === 'https://instagram.com/' || !mergedSettings.instagramUrl) {
        mergedSettings.instagramUrl = 'https://www.instagram.com/thedit.studio.7/';
      }
      if (!mergedSettings.secondaryInstagramUrl) {
        mergedSettings.secondaryInstagramUrl = 'https://www.instagram.com/lekh_7244/';
      }
      if (mergedSettings.contactHeading === 'Start a Conversation') {
        mergedSettings.contactHeading = 'Connect on Instagram';
        mergedSettings.contactSubtitle =
          'For collaborations, commissions, and creative enquiries, reach out directly on Instagram.';
      }
      return {
        admin: parsed.admin ?? null,
        settings: mergedSettings,
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : fallback.categories,
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        media: Array.isArray(parsed.media) ? parsed.media : [],
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
        analytics: parsed.analytics ?? fallback.analytics,
        seededBenneBaeReel: parsed.seededBenneBaeReel ?? false,
        seededBenneBaeCarousel: parsed.seededBenneBaeCarousel ?? false,
      };
    }
  } catch (err) {
    console.error('Failed to read database file, initializing fresh store:', err);
  }
  const initial = createInitialDb();
  saveDatabase(initial);
  return initial;
}

let db: StudioDatabase = loadDatabase();

function ensureBenneBaeReelSeeded(): void {
  if (db.seededBenneBaeReel) return;
  const sourceRel = path.resolve(
    ROOT_DIR,
    'public',
    'assets',
    'aistudio',
    'VID_20261231_021832_707_bsl_86288e8a.mp4'
  );
  if (!fs.existsSync(sourceRel)) return;

  const mediaId = 'med_bennebae_reel';
  const originalFilenameSafe = `${mediaId}.mp4`;
  const destPath = resolveSafePath(ORIGINALS_DIR, originalFilenameSafe);
  if (!destPath) return;

  fs.copyFileSync(sourceRel, destPath);
  const stat = fs.statSync(destPath);
  const now = new Date().toISOString();

  if (!db.media.some((m) => m.id === mediaId)) {
    db.media.unshift({
      id: mediaId,
      originalFilename: 'BenneBae-Filter-Coffee-Reel.mp4',
      mimeType: 'video/mp4',
      kind: 'video',
      sizeBytes: stat.size,
      isPublicAsset: false,
      caption: 'Ready-to-upload vertical reel designed personally for BenneBae',
      createdAt: now,
      originalFilenameSafe,
      previewFilenameSafe: null,
      watermarkedFilenameSafe: null,
    });
  }

  const videoCategory = db.categories.find((c) => c.slug === 'video-editing') ?? db.categories[0];
  if (!db.projects.some((p) => p.slug === 'ready-to-upload-reel-bennebae')) {
    db.projects.unshift({
      id: 'prj_bennebae_reel',
      title: 'Ready-to-Upload Reel — Designed Personally for You, BenneBae',
      slug: 'ready-to-upload-reel-bennebae',
      categoryId: videoCategory?.id ?? 'cat_video-editing',
      categoryName: videoCategory?.name ?? 'Video Editing',
      description:
        'A custom-crafted vertical reel designed personally for BenneBae — pairing an illustrated South Indian filter coffee pour sequence with a seamless storefront reveal showcasing Dosa, Idli, and authentic Filter Coffee. Delivered ready to upload.',
      client: 'BenneBae',
      deliverables: 'Vertical Reel Edit, Motion Transition, Illustrated Sequence, Sound Sync',
      createdDate: now.slice(0, 10),
      thumbnailMediaId: mediaId,
      galleryMediaIds: [mediaId],
      featured: true,
      status: 'published',
      visibility: 'public',
      watermarkEnabled: true,
      sortOrder: 0,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    db.projects.forEach((p, idx) => {
      p.sortOrder = idx;
    });
  }

  db.seededBenneBaeReel = true;
  saveDatabase(db);
}

ensureBenneBaeReelSeeded();

async function ensureBenneBaeCarouselSeeded(): Promise<void> {
  if (db.seededBenneBaeCarousel) return;

  const slides = [
    {
      id: 'med_bennebae_slide_1',
      source: '1_20261231_025308_0000_ce1028df.png',
      label: '01-BenneBae-Welcome-Cover.png',
      caption: 'Slide 1 — Welcome to BenneBae (Cover)',
    },
    {
      id: 'med_bennebae_slide_2',
      source: '2_20261231_025308_0001_d7caa7b7.png',
      label: '02-BenneBae-Ghee-Podi-Idli.png',
      caption: 'Slide 2 — Ghee Podi Idli',
    },
    {
      id: 'med_bennebae_slide_3',
      source: '3_20261231_025308_0002_92d38d39.png',
      label: '03-BenneBae-Filter-Coffee.png',
      caption: 'Slide 3 — Filter Coffee',
    },
    {
      id: 'med_bennebae_slide_4',
      source: '4_20261231_025308_0003_14d2da04.png',
      label: '04-BenneBae-Medu-Vada.png',
      caption: 'Slide 4 — Medu Vada Date',
    },
    {
      id: 'med_bennebae_slide_5',
      source: '5_20261231_025308_0004_b4288e2f.png',
      label: '05-BenneBae-Benne-Dosa.png',
      caption: 'Slide 5 — Benne Dosa',
    },
  ];

  const baseDir = path.resolve(ROOT_DIR, 'public', 'assets', 'aistudio');
  const existingSources = slides.filter((s) => fs.existsSync(path.resolve(baseDir, s.source)));
  if (existingSources.length === 0) return;

  const now = new Date().toISOString();
  const addedIds: string[] = [];

  for (const slide of existingSources) {
    const srcPath = path.resolve(baseDir, slide.source);
    const originalFilenameSafe = `${slide.id}.png`;
    const previewFilenameSafe = `${slide.id}_prev.webp`;
    const watermarkedFilenameSafe = `${slide.id}_wm.webp`;
    const destPath = resolveSafePath(ORIGINALS_DIR, originalFilenameSafe);
    if (!destPath) continue;

    fs.copyFileSync(srcPath, destPath);
    const stat = fs.statSync(destPath);
    const watermarkTextUsed = db.settings.watermarkText || 'THEDIT.STUDIO';

    let width: number | undefined;
    let height: number | undefined;
    try {
      const dims = await generateImageDerivatives(
        destPath,
        previewFilenameSafe,
        watermarkedFilenameSafe,
        watermarkTextUsed
      );
      width = dims.width;
      height = dims.height;
    } catch (err) {
      console.error(`Failed to generate derivatives for ${slide.source}:`, err);
    }

    if (!db.media.some((m) => m.id === slide.id)) {
      db.media.unshift({
        id: slide.id,
        originalFilename: slide.label,
        mimeType: 'image/png',
        kind: 'image',
        sizeBytes: stat.size,
        width,
        height,
        isPublicAsset: false,
        caption: slide.caption,
        createdAt: now,
        originalFilenameSafe,
        previewFilenameSafe,
        watermarkedFilenameSafe,
        watermarkTextUsed,
      });
    }
    addedIds.push(slide.id);
  }

  if (addedIds.length > 0 && !db.projects.some((p) => p.slug === 'bennebae-instagram-carousel')) {
    const designCategory = db.categories.find((c) => c.slug === 'graphic-designing') ?? db.categories[0];
    db.projects.push({
      id: 'prj_bennebae_carousel',
      title: 'BenneBae — 5-Slide Instagram Carousel Folder',
      slug: 'bennebae-instagram-carousel',
      categoryId: designCategory?.id ?? 'cat_graphic-designing',
      categoryName: designCategory?.name ?? 'Graphic Designing',
      description:
        'A cohesive 5-slide Instagram carousel folder designed personally for BenneBae (Bharat Nagar Square, Nagpur) — organized in sequence from the Welcome cover to Ghee Podi Idli, Filter Coffee, Medu Vada, and Benne Dosa. Ready to swipe and post.',
      client: 'BenneBae',
      deliverables: '5-Slide Carousel Folder, Social Poster Design, Campaign Art Direction',
      createdDate: now.slice(0, 10),
      thumbnailMediaId: addedIds[0],
      galleryMediaIds: addedIds,
      featured: true,
      status: 'published',
      visibility: 'public',
      watermarkEnabled: true,
      sortOrder: 1,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    db.projects.sort((a, b) => a.sortOrder - b.sortOrder).forEach((p, idx) => {
      p.sortOrder = idx;
    });
  }

  db.seededBenneBaeCarousel = true;
  saveDatabase(db);
}

function saveDatabase(nextDb: StudioDatabase): void {
  const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextDb, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
  db = nextDb;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const finalSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, finalSalt, 64).toString('hex');
  return { salt: finalSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface SessionPayload {
  sub: string;
  jti: string;
  exp: number;
}

function signSessionToken(username: string): string {
  const payload: SessionPayload = {
    sub: username,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function signMediaViewToken(mediaId: string): string {
  const exp = Date.now() + 30 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ mid: mediaId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`media:${payload}`).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyMediaViewToken(token: unknown, mediaId: string): boolean {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(`media:${payload}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { mid?: string; exp?: number };
    return data.mid === mediaId && typeof data.exp === 'number' && Date.now() <= data.exp;
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function getEnvAdminConfig(): { configured: boolean; username: string; password: string } {
  const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  return { configured: envPass.length > 0, username: envUser, password: envPass };
}

function checkRateLimit(
  store: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxCount: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { adminSession?: SessionPayload }).adminSession = session;
  next();
}

function serializeMedia(item: StoredMedia, includeOriginal = false): MediaAsset {
  const adminTokenQuery = includeOriginal ? `?pt=${encodeURIComponent(signMediaViewToken(item.id))}` : '';
  return {
    id: item.id,
    originalFilename: item.originalFilename,
    mimeType: item.mimeType,
    kind: item.kind,
    sizeBytes: item.sizeBytes,
    width: item.width,
    height: item.height,
    isPublicAsset: item.isPublicAsset,
    caption: item.caption,
    createdAt: item.createdAt,
    previewUrl: `/api/media/${item.id}${adminTokenQuery}`,
    watermarkedUrl: `/api/media/${item.id}?variant=watermarked${includeOriginal ? `&pt=${encodeURIComponent(signMediaViewToken(item.id))}` : ''}`,
    ...(includeOriginal ? { originalUrl: `/api/admin/media/${item.id}/original` } : {}),
  };
}

function hydrateProject(project: Project, includeOriginal = false): Project {
  const mediaMap = new Map(db.media.map((m) => [m.id, m]));
  const cat = db.categories.find((c) => c.id === project.categoryId);
  const thumb = project.thumbnailMediaId ? mediaMap.get(project.thumbnailMediaId) : undefined;
  const gallery = project.galleryMediaIds
    .map((id) => mediaMap.get(id))
    .filter((m): m is StoredMedia => Boolean(m))
    .map((m) => serializeMedia(m, includeOriginal));
  return {
    ...project,
    categoryName: cat?.name ?? project.categoryName ?? 'Other Projects',
    thumbnail: thumb ? serializeMedia(thumb, includeOriginal) : gallery[0] ?? null,
    gallery,
  };
}

function hydrateSettings(): SiteSettings {
  const logoMedia = db.settings.logoMediaId ? db.media.find((m) => m.id === db.settings.logoMediaId) : undefined;
  const heroMedia = db.settings.heroBannerMediaId
    ? db.media.find((m) => m.id === db.settings.heroBannerMediaId)
    : undefined;
  return {
    ...db.settings,
    logoUrl: logoMedia ? `/api/media/${logoMedia.id}?public=1` : null,
    heroBannerUrl: heroMedia ? `/api/media/${heroMedia.id}?public=1` : null,
    heroBannerKind: heroMedia ? heroMedia.kind : null,
  };
}

function getPublishedProjects(): Project[] {
  return [...db.projects]
    .filter((p) => p.status === 'published' && p.visibility === 'public')
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
}

function isMediaAccessibleToPublic(mediaId: string): { allowed: boolean; requireWatermark: boolean } {
  if (db.settings.logoMediaId === mediaId) {
    return { allowed: true, requireWatermark: false };
  }
  if (db.settings.heroBannerMediaId === mediaId) {
    return { allowed: true, requireWatermark: false };
  }
  const mediaItem = db.media.find((m) => m.id === mediaId);
  if (!mediaItem) return { allowed: false, requireWatermark: true };
  if (mediaItem.isPublicAsset) return { allowed: true, requireWatermark: false };

  const publicProjectsUsing = db.projects.filter(
    (p) =>
      p.status === 'published' &&
      p.visibility === 'public' &&
      (p.thumbnailMediaId === mediaId || p.galleryMediaIds.includes(mediaId))
  );
  if (publicProjectsUsing.length === 0) {
    return { allowed: false, requireWatermark: true };
  }
  const requireWatermark = publicProjectsUsing.some((p) => p.watermarkEnabled !== false);
  return { allowed: true, requireWatermark };
}

function buildWatermarkSvg(width: number, height: number, text: string): Buffer {
  const safeText = escapeXml((text || 'THEDIT.STUDIO').slice(0, 40));
  const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.032));
  const tileW = Math.max(220, fontSize * safeText.length * 0.95);
  const tileH = Math.max(140, fontSize * 5.2);
  const cornerSize = Math.max(12, Math.round(Math.min(width, height) * 0.022));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <pattern id="wm" width="${tileW}" height="${tileH}" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
        <text x="${Math.round(tileW / 2)}" y="${Math.round(tileH / 2)}"
          font-family="Arial, Helvetica, sans-serif" font-weight="600"
          font-size="${fontSize}" letter-spacing="4"
          fill="rgba(255,255,255,0.16)" text-anchor="middle">${safeText}</text>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#wm)" />
    <text x="${width - Math.max(20, cornerSize * 1.4)}" y="${height - Math.max(18, cornerSize)}"
      font-family="Arial, Helvetica, sans-serif" font-weight="700"
      font-size="${cornerSize}" letter-spacing="3"
      fill="rgba(255,255,255,0.58)" text-anchor="end">${safeText}</text>
  </svg>`;
  return Buffer.from(svg);
}

async function generateImageDerivatives(
  originalFilePath: string,
  previewFilenameSafe: string,
  watermarkedFilenameSafe: string,
  watermarkText: string
): Promise<{ width: number; height: number }> {
  const previewPath = resolveSafePath(PREVIEWS_DIR, previewFilenameSafe);
  const watermarkedPath = resolveSafePath(WATERMARKED_DIR, watermarkedFilenameSafe);
  if (!previewPath || !watermarkedPath) {
    throw new Error('Invalid derivative path.');
  }

  const pipeline = sharp(originalFilePath, { failOn: 'none' }).rotate();
  const resizedBuffer = await pipeline
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const width = resizedBuffer.info.width || 1200;
  const height = resizedBuffer.info.height || 800;

  await fs.promises.writeFile(previewPath, resizedBuffer.data);

  const svgOverlay = buildWatermarkSvg(width, height, watermarkText);
  await sharp(resizedBuffer.data)
    .composite([{ input: svgOverlay, top: 0, left: 0 }])
    .webp({ quality: 82 })
    .toFile(watermarkedPath);

  return { width, height };
}

async function ensureFreshWatermark(item: StoredMedia): Promise<string | null> {
  if (item.kind !== 'image' || !item.previewFilenameSafe || !item.watermarkedFilenameSafe) return null;
  const currentText = db.settings.watermarkText || 'THEDIT.STUDIO';
  const watermarkedPath = resolveSafePath(WATERMARKED_DIR, item.watermarkedFilenameSafe);
  const previewPath = resolveSafePath(PREVIEWS_DIR, item.previewFilenameSafe);
  if (!watermarkedPath || !previewPath || !fs.existsSync(previewPath)) return null;

  if (item.watermarkTextUsed !== currentText || !fs.existsSync(watermarkedPath)) {
    const meta = await sharp(previewPath).metadata();
    const width = meta.width || item.width || 1200;
    const height = meta.height || item.height || 800;
    const svgOverlay = buildWatermarkSvg(width, height, currentText);
    await sharp(previewPath)
      .composite([{ input: svgOverlay, top: 0, left: 0 }])
      .webp({ quality: 82 })
      .toFile(watermarkedPath);
    item.watermarkTextUsed = currentText;
    saveDatabase(db);
  }
  return watermarkedPath;
}

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const ALLOWED_VIDEO_TYPES = new Map<string, string>([
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
  ['video/quicktime', '.mov'],
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, TMP_UPLOAD_DIR),
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.upload`),
  }),
  limits: {
    fileSize: 150 * 1024 * 1024,
    files: 12,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype) || ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Upload JPG, PNG, WebP, GIF, MP4, WebM, or MOV.'));
    }
  },
});

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '2mb' }));

// -------------------------
// Public API Routes
// -------------------------

app.get('/api/public/bootstrap', (_req, res) => {
  const published = getPublishedProjects();
  const featured = published.filter((p) => p.featured).slice(0, 6).map((p) => hydrateProject(p, false));
  const latest = published.slice(0, 8).map((p) => hydrateProject(p, false));
  const categories = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);

  res.json({
    settings: hydrateSettings(),
    categories,
    featuredProjects: featured,
    latestProjects: latest,
    allPublishedCount: published.length,
  });
});

app.get('/api/public/projects', (req, res) => {
  const q = sanitizeText(req.query.q, 120).toLowerCase();
  const category = sanitizeText(req.query.category, 80).toLowerCase();
  const featuredOnly = req.query.featured === '1' || req.query.featured === 'true';

  let list = getPublishedProjects();
  if (featuredOnly) list = list.filter((p) => p.featured);
  if (category && category !== 'all') {
    list = list.filter((p) => {
      const cat = db.categories.find((c) => c.id === p.categoryId);
      return (cat?.slug.toLowerCase() === category) || (p.categoryId.toLowerCase() === category);
    });
  }
  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.categoryName ?? '').toLowerCase().includes(q) ||
        (p.client ?? '').toLowerCase().includes(q)
    );
  }
  res.json({ projects: list.map((p) => hydrateProject(p, false)) });
});

app.get('/api/public/projects/:slug', (req, res) => {
  const slug = sanitizeText(req.params.slug, 140);
  const published = getPublishedProjects();
  const index = published.findIndex((p) => p.slug === slug);
  if (index === -1) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const projectRecord = published[index];
  projectRecord.viewCount = (projectRecord.viewCount || 0) + 1;
  saveDatabase(db);

  const related = published
    .filter((p) => p.id !== projectRecord.id && p.categoryId === projectRecord.categoryId)
    .slice(0, 3)
    .map((p) => hydrateProject(p, false));

  const previous = index > 0 ? published[index - 1] : null;
  const next = index < published.length - 1 ? published[index + 1] : null;

  res.json({
    project: hydrateProject(projectRecord, false),
    related,
    previous: previous
      ? { id: previous.id, title: previous.title, slug: previous.slug, categoryName: previous.categoryName }
      : null,
    next: next ? { id: next.id, title: next.title, slug: next.slug, categoryName: next.categoryName } : null,
  });
});

app.post('/api/public/track-visit', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const rawVisitor = `${req.ip || 'anon'}|${req.headers['user-agent'] || ''}|${today}`;
  const visitorHash = crypto.createHash('sha256').update(rawVisitor + SESSION_SECRET).digest('hex').slice(0, 16);

  if (!db.analytics.seenVisitors[today]) {
    // Retain only the last 30 days of visitor hashes to keep file compact
    const keys = Object.keys(db.analytics.seenVisitors).sort();
    while (keys.length > 30) {
      const oldest = keys.shift();
      if (oldest) delete db.analytics.seenVisitors[oldest];
    }
    db.analytics.seenVisitors[today] = [];
  }

  if (!db.analytics.seenVisitors[today].includes(visitorHash)) {
    db.analytics.seenVisitors[today].push(visitorHash);
    db.analytics.dailyVisits[today] = (db.analytics.dailyVisits[today] || 0) + 1;
    db.analytics.totalVisits = (db.analytics.totalVisits || 0) + 1;
    saveDatabase(db);
  }
  res.json({ ok: true });
});

// -------------------------
// Protected Media Delivery
// -------------------------

app.get('/api/media/:id', async (req, res) => {
  const mediaId = sanitizeText(req.params.id, 100);
  const item = db.media.find((m) => m.id === mediaId);
  if (!item) {
    res.status(404).end();
    return;
  }

  const adminSession = verifySessionToken(extractBearerToken(req));
  const hasScopedAdminPreview = verifyMediaViewToken(req.query.pt, mediaId);
  const access = isMediaAccessibleToPublic(mediaId);
  if (!access.allowed && !adminSession && !hasScopedAdminPreview) {
    res.status(403).json({ error: 'Forbidden media asset.' });
    return;
  }

  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (item.kind === 'image') {
    const isPublicLogoOrHero =
      db.settings.logoMediaId === item.id || db.settings.heroBannerMediaId === item.id || item.isPublicAsset;
    const isAdminAuthorized = Boolean(adminSession) || hasScopedAdminPreview;
    const mustWatermark =
      !isPublicLogoOrHero &&
      ((!isAdminAuthorized && access.requireWatermark) || req.query.variant === 'watermarked');

    if (item.mimeType === 'image/gif') {
      const gifPath = resolveSafePath(ORIGINALS_DIR, item.originalFilenameSafe);
      if (!gifPath || !fs.existsSync(gifPath)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', 'image/gif');
      fs.createReadStream(gifPath).pipe(res);
      return;
    }

    if (mustWatermark) {
      try {
        const wmPath = await ensureFreshWatermark(item);
        if (wmPath && fs.existsSync(wmPath)) {
          res.setHeader('Content-Type', 'image/webp');
          fs.createReadStream(wmPath).pipe(res);
          return;
        }
      } catch (err) {
        console.error('Watermark generation error:', err);
        res.status(500).end();
        return;
      }
    }

    if (item.previewFilenameSafe) {
      const previewPath = resolveSafePath(PREVIEWS_DIR, item.previewFilenameSafe);
      if (previewPath && fs.existsSync(previewPath)) {
        res.setHeader('Content-Type', 'image/webp');
        fs.createReadStream(previewPath).pipe(res);
        return;
      }
    }
    res.status(404).end();
    return;
  }

  // Video streaming with Range support (preserves original quality & audio track, never sent with attachment header)
  const videoPath = resolveSafePath(ORIGINALS_DIR, item.originalFilenameSafe);
  if (!videoPath || !fs.existsSync(videoPath)) {
    res.status(404).end();
    return;
  }
  const stat = fs.statSync(videoPath);
  const totalSize = stat.size;
  const range = req.headers.range;
  res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
  res.setHeader('Content-Type', item.mimeType || 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');

  if (range) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    if (!match) {
      res.status(416).end();
      return;
    }
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
    if (start >= totalSize || end < start) {
      res.status(416).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(videoPath, { start, end }).pipe(res);
    return;
  }

  res.setHeader('Content-Length', String(totalSize));
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(videoPath).pipe(res);
});

// -------------------------
// Admin Authentication API
// -------------------------

app.get('/api/admin/auth/status', (req, res) => {
  const envCfg = getEnvAdminConfig();
  const session = verifySessionToken(extractBearerToken(req));
  const setupRequired = !envCfg.configured && !db.admin;

  res.json({
    setupRequired,
    envConfigured: envCfg.configured,
    authenticated: Boolean(session),
    username: session?.sub,
  });
});

app.post('/api/admin/setup', (req, res) => {
  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    res.status(409).json({ error: 'Admin credentials are managed via server environment configuration.' });
    return;
  }
  if (db.admin) {
    res.status(409).json({ error: 'Studio owner account has already been configured.' });
    return;
  }

  const username = sanitizeText(req.body?.username, 80);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || username.length < 3) {
    res.status(400).json({ error: 'Username or email must be at least 3 characters.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  db.admin = {
    username,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  saveDatabase(db);

  const token = signSessionToken(username);
  res.status(201).json({ token, username });
});

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(loginAttempts, ip, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many login attempts. Please try again in 15 minutes.' });
    return;
  }

  const username = sanitizeText(req.body?.username, 120);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: 'Please enter both username/email and password.' });
    return;
  }

  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    const userOk = timingSafeCompareStrings(username.toLowerCase(), envCfg.username.toLowerCase());
    const passOk = timingSafeCompareStrings(password, envCfg.password);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Invalid studio credentials.' });
      return;
    }
    const token = signSessionToken(envCfg.username);
    res.json({ token, username: envCfg.username });
    return;
  }

  if (!db.admin) {
    res.status(409).json({ error: 'Studio owner account has not been set up yet.' });
    return;
  }

  const userOk = timingSafeCompareStrings(username.toLowerCase(), db.admin.username.toLowerCase());
  const passOk = verifyPassword(password, db.admin.passwordSalt, db.admin.passwordHash);
  if (!userOk || !passOk) {
    res.status(401).json({ error: 'Invalid studio credentials.' });
    return;
  }

  const token = signSessionToken(db.admin.username);
  res.json({ token, username: db.admin.username });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const session = (req as Request & { adminSession?: SessionPayload }).adminSession;
  if (session?.jti) revokedTokenIds.add(session.jti);
  res.json({ ok: true });
});

// -------------------------
// Admin Dashboard & CRUD
// -------------------------

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalProjects = db.projects.length;
  const publishedProjects = db.projects.filter((p) => p.status === 'published').length;
  const draftProjects = db.projects.filter((p) => p.status === 'draft').length;
  const totalImages = db.media.filter((m) => m.kind === 'image' && !m.isPublicAsset).length;
  const totalVideos = db.media.filter((m) => m.kind === 'video' && !m.isPublicAsset).length;
  const totalProjectViews = db.projects.reduce((sum, p) => sum + (p.viewCount || 0), 0);
  const unreadInquiries = db.inquiries.filter((i) => !i.read).length;

  const dailyVisits: Array<{ date: string; visits: number }> = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyVisits.push({ date: key, visits: db.analytics.dailyVisits[key] || 0 });
  }

  const recentProjects = [...db.projects]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)
    .map((p) => hydrateProject(p, true));

  res.json({
    totalProjects,
    publishedProjects,
    draftProjects,
    totalImages,
    totalVideos,
    totalVisits: db.analytics.totalVisits || 0,
    totalProjectViews,
    unreadInquiries,
    dailyVisits,
    recentProjects,
  });
});

app.get('/api/admin/projects', requireAdmin, (_req, res) => {
  const ordered = [...db.projects]
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt))
    .map((p) => hydrateProject(p, true));
  res.json({ projects: ordered });
});

app.post('/api/admin/projects', requireAdmin, (req, res) => {
  const title = sanitizeText(req.body?.title, 160);
  if (!title) {
    res.status(400).json({ error: 'Project title is required.' });
    return;
  }

  const categoryId = sanitizeText(req.body?.categoryId, 80);
  const cat = db.categories.find((c) => c.id === categoryId) ?? db.categories[0];
  const baseSlug = slugify(req.body?.slug || title);
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (db.projects.some((p) => p.slug === uniqueSlug)) {
    uniqueSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const galleryMediaIds = Array.isArray(req.body?.galleryMediaIds)
    ? req.body.galleryMediaIds.filter((id: unknown): id is string => typeof id === 'string' && db.media.some((m) => m.id === id))
    : [];
  const requestedThumb = typeof req.body?.thumbnailMediaId === 'string' ? req.body.thumbnailMediaId : null;
  const thumbnailMediaId = requestedThumb && db.media.some((m) => m.id === requestedThumb)
    ? requestedThumb
    : galleryMediaIds[0] ?? null;

  const status: ProjectStatus = req.body?.status === 'published' ? 'published' : 'draft';
  const visibility: ProjectVisibility = req.body?.visibility === 'hidden' ? 'hidden' : 'public';
  const now = new Date().toISOString();

  const project: Project = {
    id: `prj_${crypto.randomUUID()}`,
    title,
    slug: uniqueSlug,
    categoryId: cat?.id ?? 'cat_other-projects',
    categoryName: cat?.name ?? 'Other Projects',
    description: sanitizeText(req.body?.description, 6000),
    client: sanitizeText(req.body?.client, 120),
    deliverables: sanitizeText(req.body?.deliverables, 240),
    createdDate: sanitizeText(req.body?.createdDate, 20) || now.slice(0, 10),
    thumbnailMediaId,
    galleryMediaIds,
    featured: Boolean(req.body?.featured),
    status,
    visibility,
    watermarkEnabled: req.body?.watermarkEnabled !== false,
    sortOrder: db.projects.length,
    viewCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  db.projects.push(project);
  saveDatabase(db);
  res.status(201).json({ project: hydrateProject(project, true) });
});

app.put('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 100);
  const project = db.projects.find((p) => p.id === id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  if (typeof req.body?.title === 'string') {
    const title = sanitizeText(req.body.title, 160);
    if (!title) {
      res.status(400).json({ error: 'Project title cannot be empty.' });
      return;
    }
    project.title = title;
  }
  if (typeof req.body?.slug === 'string' && req.body.slug.trim()) {
    const candidate = slugify(req.body.slug);
    if (!db.projects.some((p) => p.id !== project.id && p.slug === candidate)) {
      project.slug = candidate;
    }
  }
  if (typeof req.body?.categoryId === 'string') {
    const cat = db.categories.find((c) => c.id === req.body.categoryId);
    if (cat) {
      project.categoryId = cat.id;
      project.categoryName = cat.name;
    }
  }
  if (typeof req.body?.description === 'string') project.description = sanitizeText(req.body.description, 6000);
  if (typeof req.body?.client === 'string') project.client = sanitizeText(req.body.client, 120);
  if (typeof req.body?.deliverables === 'string') project.deliverables = sanitizeText(req.body.deliverables, 240);
  if (typeof req.body?.createdDate === 'string') project.createdDate = sanitizeText(req.body.createdDate, 20);
  if (Array.isArray(req.body?.galleryMediaIds)) {
    project.galleryMediaIds = req.body.galleryMediaIds.filter(
      (mid: unknown): mid is string => typeof mid === 'string' && db.media.some((m) => m.id === mid)
    );
  }
  if (req.body?.thumbnailMediaId === null) {
    project.thumbnailMediaId = null;
  } else if (typeof req.body?.thumbnailMediaId === 'string' && db.media.some((m) => m.id === req.body.thumbnailMediaId)) {
    project.thumbnailMediaId = req.body.thumbnailMediaId;
  }
  if (typeof req.body?.featured === 'boolean') project.featured = req.body.featured;
  if (req.body?.status === 'published' || req.body?.status === 'draft') project.status = req.body.status;
  if (req.body?.visibility === 'public' || req.body?.visibility === 'hidden') project.visibility = req.body.visibility;
  if (typeof req.body?.watermarkEnabled === 'boolean') project.watermarkEnabled = req.body.watermarkEnabled;

  project.updatedAt = new Date().toISOString();
  saveDatabase(db);
  res.json({ project: hydrateProject(project, true) });
});

app.post('/api/admin/projects/reorder', requireAdmin, (req, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
  orderedIds.forEach((id: unknown, index: number) => {
    if (typeof id === 'string') {
      const target = db.projects.find((p) => p.id === id);
      if (target) target.sortOrder = index;
    }
  });
  saveDatabase(db);
  res.json({ ok: true });
});

app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 100);
  const idx = db.projects.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  db.projects.splice(idx, 1);
  db.projects.sort((a, b) => a.sortOrder - b.sortOrder).forEach((p, i) => {
    p.sortOrder = i;
  });
  saveDatabase(db);
  res.json({ ok: true });
});

// Categories
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  res.json({ categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder) });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = sanitizeText(req.body?.name, 60);
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = slugify(name);
  if (db.categories.some((c) => c.slug === slug)) {
    res.status(409).json({ error: 'Category already exists.' });
    return;
  }
  const category: Category = {
    id: `cat_${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug,
    sortOrder: db.categories.length,
    createdAt: new Date().toISOString(),
  };
  db.categories.push(category);
  saveDatabase(db);
  res.status(201).json({ category });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 80);
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const name = sanitizeText(req.body?.name, 60);
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  cat.name = name;
  cat.slug = slugify(name);
  db.projects.forEach((p) => {
    if (p.categoryId === cat.id) p.categoryName = cat.name;
  });
  saveDatabase(db);
  res.json({ category: cat });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 80);
  if (db.categories.length <= 1) {
    res.status(400).json({ error: 'At least one category must remain.' });
    return;
  }
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const removed = db.categories[idx];
  db.categories.splice(idx, 1);
  const fallbackCat = db.categories[0];
  db.projects.forEach((p) => {
    if (p.categoryId === removed.id) {
      p.categoryId = fallbackCat.id;
      p.categoryName = fallbackCat.name;
    }
  });
  saveDatabase(db);
  res.json({ ok: true });
});

// Media Upload & Private Storage
app.get('/api/admin/media', requireAdmin, (_req, res) => {
  const list = [...db.media]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((m) => serializeMedia(m, true));
  res.json({ media: list });
});

app.post(
  '/api/admin/media/upload',
  requireAdmin,
  (req, res, next) => {
    upload.array('files', 12)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No files provided.' });
      return;
    }
    const isPublicAsset = req.body?.isPublicAsset === 'true' || req.body?.isPublicAsset === true;
    const created: MediaAsset[] = [];

    for (const file of files) {
      try {
        const isImage = ALLOWED_IMAGE_TYPES.has(file.mimetype);
        const isVideo = ALLOWED_VIDEO_TYPES.has(file.mimetype);
        if (!isImage && !isVideo) {
          fs.rmSync(file.path, { force: true });
          continue;
        }
        if (isImage && file.size > 25 * 1024 * 1024) {
          fs.rmSync(file.path, { force: true });
          res.status(400).json({ error: `Image "${file.originalname}" exceeds the 25MB limit.` });
          return;
        }

        const ext = (ALLOWED_IMAGE_TYPES.get(file.mimetype) || ALLOWED_VIDEO_TYPES.get(file.mimetype) || '.bin');
        const id = `med_${crypto.randomUUID()}`;
        const originalFilenameSafe = `${id}${ext}`;
        const destOriginal = resolveSafePath(ORIGINALS_DIR, originalFilenameSafe);
        if (!destOriginal) {
          fs.rmSync(file.path, { force: true });
          continue;
        }

        fs.renameSync(file.path, destOriginal);

        let previewFilenameSafe: string | null = null;
        let watermarkedFilenameSafe: string | null = null;
        let width: number | undefined;
        let height: number | undefined;
        let watermarkTextUsed: string | undefined;

        if (isImage && file.mimetype !== 'image/gif') {
          previewFilenameSafe = `${id}_prev.webp`;
          watermarkedFilenameSafe = `${id}_wm.webp`;
          watermarkTextUsed = db.settings.watermarkText || 'THEDIT.STUDIO';
          const dims = await generateImageDerivatives(
            destOriginal,
            previewFilenameSafe,
            watermarkedFilenameSafe,
            watermarkTextUsed
          );
          width = dims.width;
          height = dims.height;
        }

        const stored: StoredMedia = {
          id,
          originalFilename: sanitizeText(path.basename(file.originalname), 160) || originalFilenameSafe,
          mimeType: file.mimetype,
          kind: (isImage ? 'image' : 'video') as MediaKind,
          sizeBytes: file.size,
          width,
          height,
          isPublicAsset,
          createdAt: new Date().toISOString(),
          originalFilenameSafe,
          previewFilenameSafe,
          watermarkedFilenameSafe,
          watermarkTextUsed,
        };
        db.media.unshift(stored);
        created.push(serializeMedia(stored, true));
      } catch (err) {
        fs.rmSync(file.path, { force: true });
        console.error('Media processing error:', err);
        res.status(500).json({ error: 'Failed to process uploaded media file.' });
        return;
      }
    }

    saveDatabase(db);
    res.status(201).json({ media: created });
  }
);

app.put(
  '/api/admin/media/:id/replace',
  requireAdmin,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    const mediaId = sanitizeText(req.params.id, 100);
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No replacement file provided.' });
      return;
    }
    const item = db.media.find((m) => m.id === mediaId);
    if (!item) {
      fs.rmSync(file.path, { force: true });
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }

    const isImage = ALLOWED_IMAGE_TYPES.has(file.mimetype);
    const isVideo = ALLOWED_VIDEO_TYPES.has(file.mimetype);
    if (!isImage && !isVideo) {
      fs.rmSync(file.path, { force: true });
      res.status(400).json({ error: 'Unsupported file format.' });
      return;
    }
    if (item.kind === 'video' && !isVideo) {
      fs.rmSync(file.path, { force: true });
      res.status(400).json({ error: 'Replacement file must be a video (MP4, WebM, or MOV).' });
      return;
    }
    if (item.kind === 'image' && !isImage) {
      fs.rmSync(file.path, { force: true });
      res.status(400).json({ error: 'Replacement file must be an image.' });
      return;
    }

    try {
      const ext = ALLOWED_IMAGE_TYPES.get(file.mimetype) || ALLOWED_VIDEO_TYPES.get(file.mimetype) || '.bin';
      const newOriginalSafe = `${item.id}_${Date.now()}${ext}`;
      const newDest = resolveSafePath(ORIGINALS_DIR, newOriginalSafe);
      if (!newDest) {
        fs.rmSync(file.path, { force: true });
        res.status(400).json({ error: 'Invalid destination path.' });
        return;
      }

      // Preserve the original uploaded file untouched (no audio stripping or re-encoding)
      fs.renameSync(file.path, newDest);

      const oldOriginal = resolveSafePath(ORIGINALS_DIR, item.originalFilenameSafe);
      if (oldOriginal && oldOriginal !== newDest && fs.existsSync(oldOriginal)) {
        fs.rmSync(oldOriginal, { force: true });
      }

      item.originalFilenameSafe = newOriginalSafe;
      item.originalFilename = sanitizeText(path.basename(file.originalname), 160) || newOriginalSafe;
      item.mimeType = file.mimetype;
      item.sizeBytes = file.size;

      if (isImage && file.mimetype !== 'image/gif') {
        item.previewFilenameSafe = `${item.id}_prev.webp`;
        item.watermarkedFilenameSafe = `${item.id}_wm.webp`;
        item.watermarkTextUsed = db.settings.watermarkText || 'THEDIT.STUDIO';
        const dims = await generateImageDerivatives(
          newDest,
          item.previewFilenameSafe,
          item.watermarkedFilenameSafe,
          item.watermarkTextUsed
        );
        item.width = dims.width;
        item.height = dims.height;
      }

      saveDatabase(db);
      res.json({ media: serializeMedia(item, true) });
    } catch (err) {
      fs.rmSync(file.path, { force: true });
      console.error('Media replace error:', err);
      res.status(500).json({ error: 'Failed to replace media file.' });
    }
  }
);

app.get('/api/admin/media/:id/original', requireAdmin, (req, res) => {
  const mediaId = sanitizeText(req.params.id, 100);
  const item = db.media.find((m) => m.id === mediaId);
  if (!item) {
    res.status(404).json({ error: 'Media not found.' });
    return;
  }
  const origPath = resolveSafePath(ORIGINALS_DIR, item.originalFilenameSafe);
  if (!origPath || !fs.existsSync(origPath)) {
    res.status(404).json({ error: 'Original file missing.' });
    return;
  }
  res.setHeader('Content-Type', item.mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  fs.createReadStream(origPath).pipe(res);
});

app.delete('/api/admin/media/:id', requireAdmin, (req, res) => {
  const mediaId = sanitizeText(req.params.id, 100);
  const idx = db.media.findIndex((m) => m.id === mediaId);
  if (idx === -1) {
    res.status(404).json({ error: 'Media not found.' });
    return;
  }
  const [removed] = db.media.splice(idx, 1);
  const filesToDelete: Array<string | null> = [
    resolveSafePath(ORIGINALS_DIR, removed.originalFilenameSafe),
    removed.previewFilenameSafe ? resolveSafePath(PREVIEWS_DIR, removed.previewFilenameSafe) : null,
    removed.watermarkedFilenameSafe ? resolveSafePath(WATERMARKED_DIR, removed.watermarkedFilenameSafe) : null,
  ];
  filesToDelete.forEach((fp) => {
    if (fp && fs.existsSync(fp)) fs.rmSync(fp, { force: true });
  });

  if (db.settings.logoMediaId === mediaId) db.settings.logoMediaId = null;
  if (db.settings.heroBannerMediaId === mediaId) db.settings.heroBannerMediaId = null;
  db.projects.forEach((p) => {
    p.galleryMediaIds = p.galleryMediaIds.filter((id) => id !== mediaId);
    if (p.thumbnailMediaId === mediaId) p.thumbnailMediaId = p.galleryMediaIds[0] ?? null;
  });

  saveDatabase(db);
  res.json({ ok: true });
});

// Settings
app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: hydrateSettings() });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const body = req.body ?? {};
  const next: SiteSettings = { ...db.settings };
  const textFields: Array<[keyof SiteSettings, number]> = [
    ['brandName', 60],
    ['tagline', 140],
    ['subtitle', 120],
    ['heroTitle', 120],
    ['heroLead', 420],
    ['heroCtaText', 40],
    ['studioIntroTitle', 160],
    ['studioIntroText', 1000],
    ['aboutHeading', 100],
    ['aboutBody', 3000],
    ['aboutNote', 400],
    ['contactHeading', 100],
    ['contactSubtitle', 280],
    ['contactEmail', 160],
    ['footerTagline', 120],
    ['footerCopyright', 160],
    ['protectionNotice', 320],
    ['watermarkText', 40],
  ];

  for (const [key, maxLen] of textFields) {
    if (typeof body[key] === 'string') {
      (next as unknown as Record<string, unknown>)[key] = sanitizeText(body[key], maxLen);
    }
  }
  if (typeof body.instagramUrl === 'string') next.instagramUrl = sanitizeUrl(body.instagramUrl);
  if (typeof body.secondaryInstagramUrl === 'string') next.secondaryInstagramUrl = sanitizeUrl(body.secondaryInstagramUrl);
  if (typeof body.youtubeUrl === 'string') next.youtubeUrl = sanitizeUrl(body.youtubeUrl);

  if (body.logoMediaId === null) {
    next.logoMediaId = null;
  } else if (typeof body.logoMediaId === 'string' && db.media.some((m) => m.id === body.logoMediaId)) {
    next.logoMediaId = body.logoMediaId;
    const item = db.media.find((m) => m.id === body.logoMediaId);
    if (item) item.isPublicAsset = true;
  }

  if (body.heroBannerMediaId === null) {
    next.heroBannerMediaId = null;
  } else if (typeof body.heroBannerMediaId === 'string' && db.media.some((m) => m.id === body.heroBannerMediaId)) {
    next.heroBannerMediaId = body.heroBannerMediaId;
    const item = db.media.find((m) => m.id === body.heroBannerMediaId);
    if (item) item.isPublicAsset = true;
  }

  db.settings = next;
  saveDatabase(db);
  res.json({ settings: hydrateSettings() });
});

// Inquiries
app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
  res.json({ inquiries: db.inquiries });
});

app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 100);
  const target = db.inquiries.find((i) => i.id === id);
  if (!target) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (typeof req.body?.read === 'boolean') target.read = req.body.read;
  saveDatabase(db);
  res.json({ inquiry: target });
});

app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
  const id = sanitizeText(req.params.id, 100);
  const idx = db.inquiries.findIndex((i) => i.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  db.inquiries.splice(idx, 1);
  saveDatabase(db);
  res.json({ ok: true });
});

// Fallback for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// -------------------------
// Vite Dev / Production Serve
// -------------------------

async function startServer(): Promise<void> {
  await ensureBenneBaeCarouselSeeded();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THEDIT.STUDIO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
