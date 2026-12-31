import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, formatBytes, formatDate } from '../../lib/api.ts';
import { replaceMediaFile, uploadMediaFile } from '../../lib/upload.ts';
import type { Category, MediaAsset, Project, ProjectStatus, ProjectVisibility } from '../../types.ts';

interface ProjectManagerProps {
  token: string;
  projects: Project[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface DraftFormState {
  id?: string;
  title: string;
  categoryId: string;
  description: string;
  client: string;
  deliverables: string;
  createdDate: string;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  featured: boolean;
  watermarkEnabled: boolean;
  thumbnailMediaId: string | null;
  galleryMediaIds: string[];
  galleryAssets: MediaAsset[];
}

interface UploadQueueItem {
  key: string;
  file: File;
  progress: number;
  status: 'uploading' | 'error';
  error?: string;
}

const emptyForm = (defaultCatId: string): DraftFormState => ({
  title: '',
  categoryId: defaultCatId,
  description: '',
  client: '',
  deliverables: '',
  createdDate: new Date().toISOString().slice(0, 10),
  status: 'draft',
  visibility: 'public',
  featured: false,
  watermarkEnabled: true,
  thumbnailMediaId: null,
  galleryMediaIds: [],
  galleryAssets: [],
});

export const ProjectManager: React.FC<ProjectManagerProps> = ({
  token,
  projects,
  categories,
  onRefresh,
}) => {
  const [editing, setEditing] = useState<DraftFormState | null>(null);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [replaceProgress, setReplaceProgress] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  const isUploading = uploadQueue.some((item) => item.status === 'uploading') || Boolean(replacingId);

  const openNew = () => {
    setError(null);
    setStatusMessage(null);
    setUploadQueue([]);
    setEditing(emptyForm(categories[0]?.id || ''));
  };

  const openEdit = (project: Project) => {
    setError(null);
    setStatusMessage(null);
    setUploadQueue([]);
    setEditing({
      id: project.id,
      title: project.title,
      categoryId: project.categoryId,
      description: project.description,
      client: project.client || '',
      deliverables: project.deliverables || '',
      createdDate: project.createdDate || project.createdAt.slice(0, 10),
      status: project.status,
      visibility: project.visibility,
      featured: project.featured,
      watermarkEnabled: project.watermarkEnabled,
      thumbnailMediaId: project.thumbnailMediaId,
      galleryMediaIds: project.galleryMediaIds,
      galleryAssets: project.gallery || [],
    });
  };

  const runSingleUpload = async (key: string, file: File) => {
    setUploadQueue((prev) =>
      prev.map((q) => (q.key === key ? { ...q, progress: 0, status: 'uploading', error: undefined } : q))
    );
    try {
      const asset = await uploadMediaFile(file, token, {
        onProgress: (pct) => {
          setUploadQueue((prev) => prev.map((q) => (q.key === key ? { ...q, progress: pct } : q)));
        },
      });
      setEditing((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          galleryAssets: [...prev.galleryAssets, asset],
          galleryMediaIds: [...prev.galleryMediaIds, asset.id],
          thumbnailMediaId: prev.thumbnailMediaId || asset.id,
        };
      });
      setUploadQueue((prev) => prev.filter((q) => q.key !== key));
      setStatusMessage(`"${file.name}" uploaded and permanently stored.`);
    } catch (err) {
      setUploadQueue((prev) =>
        prev.map((q) =>
          q.key === key
            ? {
                ...q,
                status: 'error',
                error: err instanceof Error ? err.message : 'Upload failed. Please retry.',
              }
            : q
        )
      );
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !editing) return;
    setError(null);
    setStatusMessage(null);
    const files = Array.from(fileList);
    if (fileInputRef.current) fileInputRef.current.value = '';

    const entries: UploadQueueItem[] = files.map((file) => ({
      key: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      progress: 0,
      status: 'uploading',
    }));
    setUploadQueue((prev) => [...prev, ...entries]);

    for (const entry of entries) {
      await runSingleUpload(entry.key, entry.file);
    }
  };

  const handleReplaceFile = async (file: File | undefined) => {
    const targetId = replaceTargetIdRef.current;
    if (!file || !targetId) return;
    setReplacingId(targetId);
    setReplaceProgress(0);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await replaceMediaFile(targetId, file, token, (pct) => setReplaceProgress(pct));
      setEditing((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          galleryAssets: prev.galleryAssets.map((m) => (m.id === targetId ? updated : m)),
        };
      });
      await onRefresh();
      setStatusMessage(`"${file.name}" permanently replaced with original quality and audio preserved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to replace media file.');
    } finally {
      setReplacingId(null);
      setReplaceProgress(0);
      replaceTargetIdRef.current = null;
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: editing.title,
        categoryId: editing.categoryId,
        description: editing.description,
        client: editing.client,
        deliverables: editing.deliverables,
        createdDate: editing.createdDate,
        status: editing.status,
        visibility: editing.visibility,
        featured: editing.featured,
        watermarkEnabled: editing.watermarkEnabled,
        thumbnailMediaId: editing.thumbnailMediaId,
        galleryMediaIds: editing.galleryMediaIds,
      };
      if (editing.id) {
        await apiRequest(
          `/api/admin/projects/${editing.id}`,
          { method: 'PUT', body: JSON.stringify(payload) },
          token
        );
        setStatusMessage('Project updated.');
      } else {
        await apiRequest(
          '/api/admin/projects',
          { method: 'POST', body: JSON.stringify(payload) },
          token
        );
        setStatusMessage('Project created.');
      }
      setEditing(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (project: Project, patch: Partial<Project>) => {
    try {
      await apiRequest(
        `/api/admin/projects/${project.id}`,
        { method: 'PUT', body: JSON.stringify(patch) },
        token
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update project.');
    }
  };

  const handleDelete = async (project: Project) => {
    try {
      await apiRequest(`/api/admin/projects/${project.id}`, { method: 'DELETE' }, token);
      await onRefresh();
      setStatusMessage(`Deleted "${project.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= projects.length) return;
    const reordered = [...projects];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    try {
      await apiRequest(
        '/api/admin/projects/reorder',
        { method: 'POST', body: JSON.stringify({ orderedIds: reordered.map((p) => p.id) }) },
        token
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reorder projects.');
    }
  };

  const removeMediaFromDraft = (mediaId: string) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const nextIds = prev.galleryMediaIds.filter((id) => id !== mediaId);
      const nextAssets = prev.galleryAssets.filter((m) => m.id !== mediaId);
      return {
        ...prev,
        galleryMediaIds: nextIds,
        galleryAssets: nextAssets,
        thumbnailMediaId: prev.thumbnailMediaId === mediaId ? nextIds[0] || null : prev.thumbnailMediaId,
      };
    });
  };

  const moveMediaInDraft = (index: number, delta: -1 | 1) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const target = index + delta;
      if (target < 0 || target >= prev.galleryMediaIds.length) return prev;
      const ids = [...prev.galleryMediaIds];
      const assets = [...prev.galleryAssets];
      [ids[index], ids[target]] = [ids[target], ids[index]];
      [assets[index], assets[target]] = [assets[target], assets[index]];
      return { ...prev, galleryMediaIds: ids, galleryAssets: assets };
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#F5F5F5]">Projects</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Upload originals to private storage, control watermarks, reorder sequence, and publish live.
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex shrink-0 items-center gap-2 border border-white bg-white px-4 py-2.5 text-xs font-medium text-[#050505] transition-colors hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Project</span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between border border-zinc-800 bg-[#0D0D10] px-4 py-3 text-xs text-zinc-200">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-zinc-500 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 border border-zinc-700 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-200" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0 text-zinc-300" />
          <span>{error}</span>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSaveProject} className="space-y-6 border border-zinc-800 bg-[#0A0A0C] p-6 md:p-8">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
            <h3 className="font-display text-xl text-[#F5F5F5]">
              {editing.id ? 'Edit Project' : 'Create New Project'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
              <span>Cancel</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <label className="block text-xs text-zinc-400">Project Title</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g., Monochrome Brand Film"
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400">Category</label>
              <select
                value={editing.categoryId}
                onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400">Client (Optional)</label>
              <input
                type="text"
                value={editing.client}
                onChange={(e) => setEditing({ ...editing, client: e.target.value })}
                placeholder="Client or studio commission"
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400">Creation Date</label>
              <input
                type="date"
                value={editing.createdDate}
                onChange={(e) => setEditing({ ...editing, createdDate: e.target.value })}
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400">Scope / Deliverables (Optional)</label>
            <input
              type="text"
              value={editing.deliverables}
              onChange={(e) => setEditing({ ...editing, deliverables: e.target.value })}
              placeholder="e.g., Direction, Editing, Color Grading"
              className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400">Description</label>
            <textarea
              rows={4}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="Describe the concept, creative direction, and execution."
              className="mt-2 w-full resize-y border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-4 border-y border-zinc-900 py-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs text-zinc-400">Publication Status</label>
              <select
                value={editing.status}
                onChange={(e) => setEditing({ ...editing, status: e.target.value as ProjectStatus })}
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3 py-2 text-xs text-white"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400">Visibility</label>
              <select
                value={editing.visibility}
                onChange={(e) => setEditing({ ...editing, visibility: e.target.value as ProjectVisibility })}
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3 py-2 text-xs text-white"
              >
                <option value="public">Public</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 pt-5 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="h-4 w-4 accent-white"
              />
              <span>Mark as Featured</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 pt-5 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={editing.watermarkEnabled}
                onChange={(e) => setEditing({ ...editing, watermarkEnabled: e.target.checked })}
                className="h-4 w-4 accent-white"
              />
              <span>Enable Watermark</span>
            </label>
          </div>

          {/* Media Uploader */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-300">Project Images & Videos</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Original files stay private with audio intact. Supports JPG, PNG, WebP, GIF, MP4, WebM, MOV.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleUploadFiles(e.target.files)}
                className="hidden"
              />
              <input
                ref={replaceInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleReplaceFile(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 border border-zinc-700 px-4 py-2 text-xs text-white transition-colors hover:border-white disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{isUploading ? 'Uploading...' : 'Upload Media'}</span>
              </button>
            </div>

            {/* Live Upload Progress & Retry Queue */}
            {uploadQueue.length > 0 && (
              <div className="mt-4 space-y-2">
                {uploadQueue.map((item) => (
                  <div
                    key={item.key}
                    className="border border-zinc-800 bg-[#050505] px-4 py-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-zinc-200">{item.file.name}</span>
                      {item.status === 'uploading' ? (
                        <span className="shrink-0 font-mono-tabular text-zinc-400">
                          {item.progress >= 99 ? 'Confirming storage...' : `${item.progress}%`}
                        </span>
                      ) : (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void runSingleUpload(item.key, item.file)}
                            className="inline-flex items-center gap-1 border border-zinc-700 px-2.5 py-1 text-[11px] text-white hover:border-white"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Retry</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setUploadQueue((prev) => prev.filter((q) => q.key !== item.key))}
                            className="text-zinc-500 hover:text-white"
                            aria-label="Dismiss failed upload"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    {item.status === 'uploading' ? (
                      <div className="mt-2 h-1 w-full bg-zinc-900">
                        <div
                          className="h-full bg-white transition-all duration-150"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-zinc-400">{item.error}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {editing.galleryAssets.length > 0 && (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {editing.galleryAssets.map((media, idx) => {
                  const isThumb = editing.thumbnailMediaId === media.id;
                  const unavailable = media.storageAvailable === false;
                  return (
                    <div key={media.id} className="border border-zinc-800 bg-[#050505] p-3">
                      <div className="flex items-center justify-between gap-2 pb-2">
                        <span className="inline-flex items-center gap-1.5 truncate text-[11px] text-zinc-400">
                          {media.kind === 'video' ? (
                            <Film className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{media.originalFilename}</span>
                        </span>
                        <span className="shrink-0 font-mono-tabular text-[10px] text-zinc-600">
                          {formatBytes(media.sizeBytes)}
                        </span>
                      </div>

                      <div className="relative aspect-[16/10] overflow-hidden bg-zinc-950">
                        {unavailable ? (
                          <div className="flex h-full flex-col items-center justify-center px-3 text-center text-[11px] text-zinc-400">
                            <AlertCircle className="mb-1.5 h-5 w-5 text-zinc-500" />
                            <span>File unavailable in storage</span>
                            <span className="mt-0.5 text-[10px] text-zinc-600">Use Re-upload below</span>
                          </div>
                        ) : media.kind === 'video' ? (
                          <video
                            src={media.previewUrl}
                            playsInline
                            controls
                            preload="metadata"
                            controlsList="nodownload"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <img
                            src={media.previewUrl}
                            alt={media.originalFilename}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>

                      {replacingId === media.id && (
                        <div className="mt-2 h-1 w-full bg-zinc-900">
                          <div
                            className="h-full bg-white transition-all duration-150"
                            style={{ width: `${replaceProgress}%` }}
                          />
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditing({ ...editing, thumbnailMediaId: media.id })}
                            className={`border px-2.5 py-1 text-[11px] transition-colors ${
                              isThumb
                                ? 'border-white bg-white text-[#050505]'
                                : 'border-zinc-800 text-zinc-400 hover:border-zinc-500 hover:text-white'
                            }`}
                          >
                            {isThumb ? 'Thumbnail' : 'Set Thumbnail'}
                          </button>
                          <button
                            type="button"
                            disabled={replacingId === media.id}
                            onClick={() => {
                              replaceTargetIdRef.current = media.id;
                              replaceInputRef.current?.click();
                            }}
                            className="border border-zinc-800 px-2.5 py-1 text-[11px] text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-50"
                          >
                            {replacingId === media.id ? `${replaceProgress}%` : 'Re-upload'}
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveMediaInDraft(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"
                            aria-label="Move media earlier"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMediaInDraft(idx, 1)}
                            disabled={idx === editing.galleryAssets.length - 1}
                            className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"
                            aria-label="Move media later"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeMediaFromDraft(media.id)}
                            className="p-1 text-zinc-500 hover:text-white"
                            aria-label="Remove media from project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-900 pt-5">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="border border-zinc-800 px-5 py-2.5 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || isUploading}
              className="border border-white bg-white px-6 py-2.5 text-xs font-medium text-[#050505] hover:bg-zinc-200 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing.id ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      ) : projects.length === 0 ? (
        <div className="border border-zinc-900 bg-[#0A0A0C] px-6 py-16 text-center">
          <p className="font-display text-lg text-zinc-200">No projects uploaded yet</p>
          <p className="mt-2 text-xs text-zinc-500">
            Create your first project to upload original images and videos into protected studio storage.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-6 inline-flex items-center gap-2 border border-white bg-white px-5 py-2.5 text-xs font-medium text-[#050505]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add First Project</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto border border-zinc-900 bg-[#0A0A0C]">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-zinc-900 text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Views</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {projects.map((project, idx) => (
                <tr key={project.id} className="transition-colors hover:bg-zinc-900/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleMove(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-zinc-500 hover:text-white disabled:opacity-25"
                        aria-label="Move project up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleMove(idx, 1)}
                        disabled={idx === projects.length - 1}
                        className="p-1 text-zinc-500 hover:text-white disabled:opacity-25"
                        aria-label="Move project down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-16 shrink-0 overflow-hidden bg-zinc-950">
                        {project.thumbnail && project.thumbnail.storageAvailable !== false ? (
                          project.thumbnail.kind === 'video' ? (
                            <video src={project.thumbnail.previewUrl} muted className="h-full w-full object-cover" />
                          ) : (
                            <img src={project.thumbnail.previewUrl} alt="" className="h-full w-full object-cover" />
                          )
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-100">{project.title}</p>
                        <p className="mt-0.5 tabular-nums text-[11px] text-zinc-500">
                          {formatDate(project.createdDate)} · {project.galleryMediaIds.length} files
                          {project.watermarkEnabled ? ' · Watermarked' : ' · Unwatermarked'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{project.categoryName}</td>
                  <td className="px-4 py-3 text-zinc-300">
                    {project.status === 'published' ? 'Published' : 'Draft'}
                    {project.visibility === 'hidden' ? ' · Hidden' : ''}
                    {project.featured ? ' · Featured' : ''}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-zinc-400">{project.viewCount}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleQuickPatch(project, { featured: !project.featured })}
                        className={`p-1.5 transition-colors ${
                          project.featured ? 'text-white' : 'text-zinc-600 hover:text-zinc-200'
                        }`}
                        title={project.featured ? 'Remove from featured' : 'Mark as featured'}
                        aria-label="Toggle featured"
                      >
                        <Star className="h-3.5 w-3.5" fill={project.featured ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickPatch(project, {
                            status: project.status === 'published' ? 'draft' : 'published',
                          })
                        }
                        className="p-1.5 text-zinc-400 transition-colors hover:text-white"
                        title={project.status === 'published' ? 'Move to draft' : 'Publish live'}
                        aria-label="Toggle publish status"
                      >
                        {project.status === 'published' ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        className="p-1.5 text-zinc-400 transition-colors hover:text-white"
                        title="Edit project"
                        aria-label="Edit project"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(project)}
                        className="p-1.5 text-zinc-500 transition-colors hover:text-white"
                        title="Delete project"
                        aria-label="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
