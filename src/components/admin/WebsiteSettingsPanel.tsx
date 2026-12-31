import React, { useEffect, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../../lib/api.ts';
import type { MediaAsset, SiteSettings } from '../../types.ts';

interface WebsiteSettingsPanelProps {
  token: string;
  initialSettings: SiteSettings;
  onSaved: () => Promise<void>;
}

export const WebsiteSettingsPanel: React.FC<WebsiteSettingsPanelProps> = ({
  token,
  initialSettings,
  onSaved,
}) => {
  const [form, setForm] = useState<SiteSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<'logo' | 'hero' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(initialSettings);
  }, [initialSettings]);

  const handleAssetUpload = async (file: File | undefined, slot: 'logo' | 'hero') => {
    if (!file) return;
    setUploadingKey(slot);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('files', file);
      fd.append('isPublicAsset', 'true');
      const uploaded = await apiRequest<{ media: MediaAsset[] }>(
        '/api/admin/media/upload',
        { method: 'POST', body: fd },
        token
      );
      const asset = uploaded.media[0];
      if (!asset) throw new Error('Upload returned no media file.');
      if (slot === 'logo') {
        setForm((prev) => ({ ...prev, logoMediaId: asset.id, logoUrl: asset.previewUrl }));
      } else {
        setForm((prev) => ({
          ...prev,
          heroBannerMediaId: asset.id,
          heroBannerUrl: asset.previewUrl,
          heroBannerKind: asset.kind,
        }));
      }
      setMessage('Asset uploaded. Click Save Website Settings to publish live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload asset.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      }, token);
      await onSaved();
      setMessage('Website settings saved and published live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, key: keyof SiteSettings, multiline = false) => (
    <div>
      <label className="block text-xs text-zinc-400">{label}</label>
      {multiline ? (
        <textarea
          rows={3}
          value={String(form[key] ?? '')}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className="mt-2 w-full resize-y border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
        />
      ) : (
        <input
          type="text"
          value={String(form[key] ?? '')}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className="mt-2 w-full border border-zinc-800 bg-[#050505] px-3.5 py-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
        />
      )}
    </div>
  );

  return (
    <form onSubmit={handleSave} className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#F5F5F5]">Website Management</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Update branding, hero banner, studio copy, social links, watermark text, and footer details live.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="border border-white bg-white px-6 py-2.5 text-xs font-medium text-[#050505] hover:bg-zinc-200 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Website Settings'}
        </button>
      </div>

      {message && (
        <div className="border border-zinc-800 bg-[#0D0D10] px-4 py-3 text-xs text-zinc-200">{message}</div>
      )}
      {error && (
        <div className="border border-zinc-700 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-200" role="alert">
          {error}
        </div>
      )}

      {/* Brand Media */}
      <div className="grid grid-cols-1 gap-6 border border-zinc-900 bg-[#0A0A0C] p-6 md:grid-cols-2">
        <div>
          <p className="text-xs text-zinc-300">Studio Logo (Optional)</p>
          <p className="mt-1 text-[11px] text-zinc-500">Replaces the text wordmark in the navigation bar.</p>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={(e) => void handleAssetUpload(e.target.files?.[0], 'logo')}
          />
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-14 w-36 items-center justify-center border border-zinc-800 bg-[#050505] px-2">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="Studio logo" className="max-h-10 max-w-full object-contain" />
              ) : (
                <span className="text-[11px] text-zinc-600">Text wordmark</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={uploadingKey === 'logo'}
              className="inline-flex items-center gap-1.5 border border-zinc-700 px-3 py-2 text-xs text-white hover:border-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingKey === 'logo' ? 'Uploading...' : 'Upload'}</span>
            </button>
            {form.logoUrl && (
              <button
                type="button"
                onClick={() => setForm({ ...form, logoMediaId: null, logoUrl: null })}
                className="p-2 text-zinc-500 hover:text-white"
                aria-label="Remove logo"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs text-zinc-300">Hero Banner (Image or Video)</p>
          <p className="mt-1 text-[11px] text-zinc-500">Shown subtly behind the homepage studio typography.</p>
          <input
            ref={heroInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => void handleAssetUpload(e.target.files?.[0], 'hero')}
          />
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-14 w-36 items-center justify-center overflow-hidden border border-zinc-800 bg-[#050505]">
              {form.heroBannerUrl ? (
                form.heroBannerKind === 'video' ? (
                  <video src={form.heroBannerUrl} muted className="h-full w-full object-cover" />
                ) : (
                  <img src={form.heroBannerUrl} alt="Hero banner" className="h-full w-full object-cover" />
                )
              ) : (
                <span className="text-[11px] text-zinc-600">Ambient grid</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => heroInputRef.current?.click()}
              disabled={uploadingKey === 'hero'}
              className="inline-flex items-center gap-1.5 border border-zinc-700 px-3 py-2 text-xs text-white hover:border-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingKey === 'hero' ? 'Uploading...' : 'Upload'}</span>
            </button>
            {form.heroBannerUrl && (
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, heroBannerMediaId: null, heroBannerUrl: null, heroBannerKind: null })
                }
                className="p-2 text-zinc-500 hover:text-white"
                aria-label="Remove hero banner"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Identity & Hero Text */}
      <div className="space-y-5 border border-zinc-900 bg-[#0A0A0C] p-6">
        <h3 className="font-display text-lg text-[#F5F5F5]">Branding & Hero</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {field('Brand Name', 'brandName')}
          {field('Tagline', 'tagline')}
          {field('Hero Headline', 'heroTitle')}
          {field('Hero Button Label', 'heroCtaText')}
        </div>
        {field('Hero Lead Copy', 'heroLead', true)}
        {field('Watermark Text (Applied to Protected Previews)', 'watermarkText')}
      </div>

      {/* About Section */}
      <div className="space-y-5 border border-zinc-900 bg-[#0A0A0C] p-6">
        <h3 className="font-display text-lg text-[#F5F5F5]">About Section</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {field('About Heading', 'aboutHeading')}
          {field('Studio Intro Headline', 'studioIntroTitle')}
        </div>
        {field('Main Studio Introduction', 'aboutBody', true)}
        {field('Supporting Studio Description', 'studioIntroText', true)}
        {field('About Closing Note', 'aboutNote')}
      </div>

      {/* Contact, Social & Footer */}
      <div className="space-y-5 border border-zinc-900 bg-[#0A0A0C] p-6">
        <h3 className="font-display text-lg text-[#F5F5F5]">Contact, Instagram & Footer</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {field('Contact Heading', 'contactHeading')}
          {field('Contact Subtitle', 'contactSubtitle')}
          {field('Primary Instagram URL (@thedit.studio.7)', 'instagramUrl')}
          {field('Secondary Instagram URL (@lekh_7244)', 'secondaryInstagramUrl')}
          {field('Footer Tagline', 'footerTagline')}
          {field('Footer Copyright', 'footerCopyright')}
        </div>
        {field('Content Protection Notice', 'protectionNotice', true)}
      </div>
    </form>
  );
};
