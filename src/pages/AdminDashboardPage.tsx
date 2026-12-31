import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ProjectManager } from '../components/admin/ProjectManager.tsx';
import { WebsiteSettingsPanel } from '../components/admin/WebsiteSettingsPanel.tsx';
import { useStudio } from '../context/StudioContext.tsx';
import { apiRequest, formatDate } from '../lib/api.ts';
import type { AdminOverviewStats, Category, MigrationReport, Project, SiteSettings } from '../types.ts';

type AdminTab = 'overview' | 'projects' | 'categories' | 'website';

export const AdminDashboardPage: React.FC = () => {
  const { adminToken, adminUsername, logoutAdmin, refreshPublic, checkAdminAuthStatus } = useStudio();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrationReport, setMigrationReport] = useState<MigrationReport | null>(null);

  const loadAll = useCallback(async (token: string) => {
    const [ov, prj, cat, setRes] = await Promise.all([
      apiRequest<AdminOverviewStats>('/api/admin/overview', {}, token),
      apiRequest<{ projects: Project[] }>('/api/admin/projects', {}, token),
      apiRequest<{ categories: Category[] }>('/api/admin/categories', {}, token),
      apiRequest<{ settings: SiteSettings }>('/api/admin/settings', {}, token),
    ]);
    setOverview(ov);
    setProjects(prj.projects);
    setCategories(cat.categories);
    setSiteSettings(setRes.settings);
  }, []);

  useEffect(() => {
    document.title = 'Admin Dashboard — THEDIT.STUDIO';
    if (!adminToken) {
      navigate('/admin/login', { replace: true });
      return;
    }
    let active = true;
    checkAdminAuthStatus(adminToken)
      .then((status) => {
        if (!active) return;
        if (!status.authenticated) {
          navigate('/admin/login', { replace: true });
          return;
        }
        return loadAll(adminToken);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, checkAdminAuthStatus, loadAll, navigate]);

  const handleRefresh = useCallback(async () => {
    if (!adminToken) return;
    await Promise.all([loadAll(adminToken), refreshPublic()]);
  }, [adminToken, loadAll, refreshPublic]);

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/', { replace: true });
  };

  const handleMigrateLocal = async () => {
    if (!adminToken || migrating) return;
    setMigrating(true);
    setError(null);
    setMigrationReport(null);
    try {
      const report = await apiRequest<MigrationReport>(
        '/api/admin/media/migrate-local',
        { method: 'POST' },
        adminToken
      );
      setMigrationReport(report);
      await handleRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to migrate local files.');
    } finally {
      setMigrating(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !newCategoryName.trim()) return;
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim() }),
      }, adminToken);
      setNewCategoryName('');
      await handleRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    }
  };

  const handleRenameCategory = async (id: string) => {
    if (!adminToken || !editingCatName.trim()) return;
    try {
      await apiRequest(`/api/admin/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editingCatName.trim() }),
      }, adminToken);
      setEditingCatId(null);
      setEditingCatName('');
      await handleRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rename category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!adminToken) return;
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' }, adminToken);
      await handleRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  if (!adminToken) return null;

  const maxDailyVisit = Math.max(1, ...(overview?.dailyVisits.map((d) => d.visits) ?? [1]));

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'categories', label: 'Categories', icon: <Tag className="h-4 w-4" /> },
    { id: 'website', label: 'Website', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#050505] text-[#F5F5F5] lg:flex-row">
      {/* Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-zinc-900 bg-[#08080A] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between border-b border-zinc-900 px-6">
          <Link to="/" className="font-display text-sm font-semibold tracking-[0.16em] text-white">
            THEDIT.STUDIO
          </Link>
        </div>

        <nav className="flex overflow-x-auto px-3 py-3 lg:flex-1 lg:flex-col lg:space-y-1 lg:px-4 lg:py-6">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex shrink-0 items-center gap-3 whitespace-nowrap px-3.5 py-2.5 text-left text-xs transition-colors ${
                tab === item.id
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-100'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="hidden space-y-2 border-t border-zinc-900 p-4 lg:block">
          <p className="truncate px-2 text-[11px] text-zinc-500">Signed in as {adminUsername || 'Admin'}</p>
          <Link
            to="/"
            className="flex w-full items-center gap-2.5 px-2 py-2 text-xs text-zinc-400 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Live Site</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-2.5 px-2 py-2 text-xs text-zinc-400 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-zinc-900 px-6 md:px-10">
          <div className="text-xs text-zinc-400">
            <span>Admin Dashboard</span>
            <span className="mx-2 text-zinc-700">/</span>
            <span className="capitalize text-zinc-100">{tab}</span>
          </div>
          <div className="flex items-center gap-4 lg:hidden">
            <Link to="/" className="text-xs text-zinc-400 hover:text-white">
              Live Site
            </Link>
            <button type="button" onClick={() => void handleLogout()} className="text-xs text-zinc-400 hover:text-white">
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 py-8 md:px-10 md:py-10">
          {error && (
            <div className="mb-6 border border-zinc-700 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 animate-pulse bg-zinc-900" />
              ))}
            </div>
          ) : tab === 'overview' && overview ? (
            <div className="space-y-10">
              <div>
                <h1 className="font-display text-2xl font-medium text-[#F5F5F5]">Studio Overview</h1>
                <p className="mt-1 text-xs text-zinc-500">
                  Real-time summary of studio projects, private media storage, and visitor analytics.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-px border border-zinc-900 bg-zinc-900 md:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Total Projects', value: overview.totalProjects },
                  { label: 'Published', value: overview.publishedProjects },
                  { label: 'Drafts', value: overview.draftProjects },
                  { label: 'Images', value: overview.totalImages },
                  { label: 'Videos', value: overview.totalVideos },
                  { label: 'Site Visits', value: overview.totalVisits },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#0A0A0C] p-5">
                    <p className="text-[11px] text-zinc-500">{kpi.label}</p>
                    <p className="mt-2 font-mono-tabular text-2xl font-medium text-white">{kpi.value}</p>
                  </div>
                ))}
              </div>

              {/* Storage Status & Migration Panel (Admin-only) */}
              <div className="border border-zinc-900 bg-[#0A0A0C] p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                    <div>
                      <h2 className="font-display text-base text-white">
                        {overview.storageMode === 'supabase'
                          ? `Permanent Cloud Storage — Supabase (${overview.storageBucket || 'thedit-private-media'})`
                          : 'Local Preview Storage'}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-500">
                        {overview.storageMode === 'supabase'
                          ? 'Uploaded media and project records persist permanently in Supabase and stream across all devices.'
                          : 'Running in local preview mode. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify for permanent cross-device storage.'}
                      </p>
                    </div>
                  </div>
                  {overview.storageMode === 'supabase' && (overview.localFilesPendingMigration ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMigrateLocal()}
                      disabled={migrating}
                      className="inline-flex shrink-0 items-center gap-2 border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs text-zinc-100 transition-colors hover:border-white hover:bg-white hover:text-[#050505] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${migrating ? 'animate-spin' : ''}`} />
                      <span>
                        {migrating
                          ? 'Migrating…'
                          : `Migrate Local Files (${overview.localFilesPendingMigration})`}
                      </span>
                    </button>
                  )}
                </div>

                {(overview.missingMediaCount ?? 0) > 0 && (
                  <div className="mt-4 flex items-start gap-2.5 border border-zinc-800 bg-[#050505] px-4 py-3 text-xs text-zinc-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                    <span>
                      {overview.missingMediaCount} media {overview.missingMediaCount === 1 ? 'file is' : 'files are'} unavailable in storage. Open the Projects tab to re-upload the original {overview.missingMediaCount === 1 ? 'file' : 'files'}.
                    </span>
                  </div>
                )}

                {migrationReport && (
                  <div className="mt-4 space-y-2 border-t border-zinc-900 pt-4 text-xs text-zinc-300">
                    <div className="flex flex-wrap gap-6 font-mono-tabular">
                      <span>Migrated: <strong className="text-white">{migrationReport.migrated}</strong></span>
                      <span>Skipped: <strong className="text-white">{migrationReport.skipped}</strong></span>
                      <span>Missing: <strong className="text-white">{migrationReport.missing.length}</strong></span>
                      <span>Errors: <strong className="text-white">{migrationReport.errors.length}</strong></span>
                    </div>
                    {migrationReport.missing.length > 0 && (
                      <ul className="space-y-1 text-[11px] text-zinc-500">
                        {migrationReport.missing.map((item) => (
                          <li key={item.id}>Missing — {item.filename}: {item.reason}</li>
                        ))}
                      </ul>
                    )}
                    {migrationReport.errors.length > 0 && (
                      <ul className="space-y-1 text-[11px] text-zinc-400">
                        {migrationReport.errors.map((item) => (
                          <li key={item.id}>Error — {item.filename}: {item.error}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* 14-day Visitor Chart */}
              <div className="border border-zinc-900 bg-[#0A0A0C] p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-base text-white">Visitor Activity (Last 14 Days)</h2>
                  <span className="font-mono-tabular text-xs text-zinc-500">
                    {overview.totalProjectViews} project views
                  </span>
                </div>
                <div className="mt-8 flex h-40 items-end gap-2">
                  {overview.dailyVisits.map((point) => {
                    const heightPct = Math.round((point.visits / maxDailyVisit) * 100);
                    return (
                      <div key={point.date} className="group flex flex-1 flex-col items-center gap-2">
                        <div className="relative flex h-32 w-full items-end">
                          <div
                            className="w-full bg-zinc-700 transition-colors group-hover:bg-white"
                            style={{ height: `${Math.max(point.visits > 0 ? 8 : 2, heightPct)}%` }}
                            title={`${point.date}: ${point.visits} visits`}
                          />
                        </div>
                        <span className="font-mono-tabular text-[10px] text-zinc-600">
                          {point.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recently Uploaded Projects */}
              <div className="border border-zinc-900 bg-[#0A0A0C] p-6">
                <div className="flex items-center justify-between pb-4">
                  <h2 className="font-display text-base text-white">Recently Uploaded Projects</h2>
                  <button
                    type="button"
                    onClick={() => setTab('projects')}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Manage All
                  </button>
                </div>
                {overview.recentProjects.length === 0 ? (
                  <p className="border-t border-zinc-900 pt-6 text-xs text-zinc-500">
                    No projects uploaded yet. Use the Projects tab to upload your first creation.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-900 border-t border-zinc-900">
                    {overview.recentProjects.map((prj) => (
                      <li key={prj.id} className="flex items-center justify-between gap-4 py-3.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate text-zinc-100">{prj.title}</p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {prj.categoryName} · {formatDate(prj.createdDate)}
                          </p>
                        </div>
                        <span className="shrink-0 text-zinc-400">
                          {prj.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === 'projects' ? (
            <ProjectManager
              token={adminToken}
              projects={projects}
              categories={categories}
              onRefresh={handleRefresh}
            />
          ) : tab === 'categories' ? (
            <div className="max-w-2xl space-y-8">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#F5F5F5]">Categories</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Changes sync directly with gallery filters on the public website.
                </p>
              </div>

              <form onSubmit={handleCreateCategory} className="flex gap-3">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name"
                  className="flex-1 border border-zinc-800 bg-[#0A0A0C] px-4 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-2 border border-white bg-white px-5 py-2.5 text-xs font-medium text-[#050505] hover:bg-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <ul className="divide-y divide-zinc-900 border border-zinc-900 bg-[#0A0A0C]">
                {categories.map((cat) => (
                  <li key={cat.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                    {editingCatId === cat.id ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameCategory(cat.id);
                            if (e.key === 'Escape') setEditingCatId(null);
                          }}
                          autoFocus
                          className="flex-1 border border-zinc-700 bg-[#050505] px-3 py-1.5 text-sm text-white focus:border-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRenameCategory(cat.id)}
                          className="p-1.5 text-white hover:text-zinc-300"
                          aria-label="Save category name"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="p-1.5 text-zinc-500 hover:text-white"
                          aria-label="Cancel rename"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-zinc-100">{cat.name}</p>
                          <p className="font-mono-tabular text-[11px] text-zinc-600">{cat.slug}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            className="p-1.5 text-zinc-500 hover:text-white"
                            aria-label={`Rename ${cat.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCategory(cat.id)}
                            disabled={categories.length <= 1}
                            className="p-1.5 text-zinc-500 hover:text-white disabled:opacity-25"
                            aria-label={`Delete ${cat.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : tab === 'website' && siteSettings ? (
            <WebsiteSettingsPanel
              token={adminToken}
              initialSettings={siteSettings}
              onSaved={handleRefresh}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
};
