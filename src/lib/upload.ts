import { apiRequest } from './api.ts';
import type { MediaAsset, SignedUploadInit } from '../types.ts';

function xhrPutFile(
  url: string,
  file: File,
  contentType: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Cloud upload rejected (HTTP ${xhr.status}). Please retry.`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading to cloud storage. Please retry.'));
    xhr.onabort = () => reject(new Error('Upload was cancelled.'));
    xhr.send(file);
  });
}

function xhrFormData<T>(
  url: string,
  method: 'POST' | 'PUT',
  formData: FormData,
  token: string,
  onProgress?: (pct: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
        } else {
          reject(new Error((parsed && parsed.error) || `Upload failed (HTTP ${xhr.status}).`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload. Please retry.'));
    xhr.send(formData);
  });
}

export async function uploadMediaFile(
  file: File,
  token: string,
  options: { isPublicAsset?: boolean; onProgress?: (pct: number) => void } = {}
): Promise<MediaAsset> {
  const { isPublicAsset = false, onProgress } = options;
  onProgress?.(2);

  const init = await apiRequest<SignedUploadInit>(
    '/api/admin/media/init-upload',
    {
      method: 'POST',
      body: JSON.stringify({
        mimeType: file.type,
        sizeBytes: file.size,
        isPublicAsset,
      }),
    },
    token
  );

  if (init.mode === 'supabase' && init.signedUrl && init.objectPath && init.mediaId) {
    // Upload original file directly to private Supabase Storage (preserves quality & audio, bypasses serverless body limits)
    await xhrPutFile(init.signedUrl, file, file.type, onProgress);
    onProgress?.(99);
    const confirmed = await apiRequest<{ media: MediaAsset }>(
      '/api/admin/media/confirm-upload',
      {
        method: 'POST',
        body: JSON.stringify({
          mediaId: init.mediaId,
          objectPath: init.objectPath,
          originalFilename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          isPublicAsset,
        }),
      },
      token
    );
    onProgress?.(100);
    return confirmed.media;
  }

  // Local preview mode fallback
  const fd = new FormData();
  fd.append('files', file);
  if (isPublicAsset) fd.append('isPublicAsset', 'true');
  const res = await xhrFormData<{ media: MediaAsset[] }>(
    '/api/admin/media/upload',
    'POST',
    fd,
    token,
    onProgress
  );
  const asset = res.media?.[0];
  if (!asset) throw new Error('Server did not confirm uploaded media file.');
  onProgress?.(100);
  return asset;
}

export async function replaceMediaFile(
  mediaId: string,
  file: File,
  token: string,
  onProgress?: (pct: number) => void
): Promise<MediaAsset> {
  onProgress?.(2);

  const init = await apiRequest<SignedUploadInit>(
    `/api/admin/media/${encodeURIComponent(mediaId)}/init-replace`,
    {
      method: 'POST',
      body: JSON.stringify({
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    },
    token
  );

  if (init.mode === 'supabase' && init.signedUrl && init.objectPath) {
    await xhrPutFile(init.signedUrl, file, file.type, onProgress);
    onProgress?.(99);
    const confirmed = await apiRequest<{ media: MediaAsset }>(
      `/api/admin/media/${encodeURIComponent(mediaId)}/confirm-replace`,
      {
        method: 'POST',
        body: JSON.stringify({
          objectPath: init.objectPath,
          originalFilename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      },
      token
    );
    onProgress?.(100);
    return confirmed.media;
  }

  const fd = new FormData();
  fd.append('file', file);
  const res = await xhrFormData<{ media: MediaAsset }>(
    `/api/admin/media/${encodeURIComponent(mediaId)}/replace`,
    'PUT',
    fd,
    token,
    onProgress
  );
  onProgress?.(100);
  return res.media;
}
