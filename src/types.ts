export type MediaKind = 'image' | 'video';

export interface MediaAsset {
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
  previewUrl: string;
  watermarkedUrl: string;
  originalUrl?: string;
  storageBackend?: 'supabase' | 'local';
  storageAvailable?: boolean;
}

export interface SignedUploadInit {
  mode: 'supabase' | 'local';
  mediaId?: string;
  objectPath?: string;
  signedUrl?: string;
  token?: string;
  mimeType?: string;
  isPublicAsset?: boolean;
}

export interface MigrationReport {
  storageMode: 'supabase' | 'local';
  migrated: number;
  skipped: number;
  missing: Array<{ id: string; filename: string; reason: string }>;
  errors: Array<{ id: string; filename: string; error: string }>;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  createdAt: string;
}

export type ProjectStatus = 'published' | 'draft';
export type ProjectVisibility = 'public' | 'hidden';

export interface Project {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  description: string;
  client?: string;
  deliverables?: string;
  createdDate: string;
  thumbnailMediaId: string | null;
  galleryMediaIds: string[];
  featured: boolean;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  watermarkEnabled: boolean;
  sortOrder: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  thumbnail?: MediaAsset | null;
  gallery?: MediaAsset[];
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  subtitle: string;
  logoMediaId: string | null;
  logoUrl: string | null;
  heroTitle: string;
  heroLead: string;
  heroCtaText: string;
  heroBannerMediaId: string | null;
  heroBannerUrl: string | null;
  heroBannerKind: MediaKind | null;
  studioIntroTitle: string;
  studioIntroText: string;
  aboutHeading: string;
  aboutBody: string;
  aboutNote: string;
  contactHeading: string;
  contactSubtitle: string;
  contactEmail: string;
  instagramUrl: string;
  secondaryInstagramUrl?: string;
  youtubeUrl: string;
  footerTagline: string;
  footerCopyright: string;
  protectionNotice: string;
  watermarkText: string;
}

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface DailyVisitPoint {
  date: string;
  visits: number;
}

export interface AdminOverviewStats {
  totalProjects: number;
  publishedProjects: number;
  draftProjects: number;
  totalImages: number;
  totalVideos: number;
  totalVisits: number;
  totalProjectViews: number;
  unreadInquiries: number;
  dailyVisits: DailyVisitPoint[];
  recentProjects: Project[];
  storageMode: 'supabase' | 'local';
  storageBucket?: string;
  localFilesPendingMigration?: number;
  missingMediaCount?: number;
}

export interface AdminAuthStatus {
  setupRequired: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  username?: string;
  storageMode?: 'supabase' | 'local';
}

export interface ProjectDetailResponse {
  project: Project;
  related: Project[];
  previous: Pick<Project, 'id' | 'title' | 'slug' | 'categoryName'> | null;
  next: Pick<Project, 'id' | 'title' | 'slug' | 'categoryName'> | null;
}

export interface PublicSiteBootstrap {
  settings: SiteSettings;
  categories: Category[];
  featuredProjects: Project[];
  latestProjects: Project[];
  allPublishedCount: number;
}
