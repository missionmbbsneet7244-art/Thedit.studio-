import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  IS_SUPABASE_MODE,
  ORIGINALS_DIR,
  PREVIEWS_DIR,
  WATERMARKED_DIR,
  ensureSupabaseBucket,
  originalObjectKey,
  previewObjectKey,
  readLocalDatabaseSnapshot,
  saveCategoryToSupabase,
  saveMediaToSupabase,
  saveProjectToSupabase,
  saveSettingsToSupabase,
  uploadBufferToCloud,
  watermarkedObjectKey,
} from '../server/storage.ts';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWatermarkSvg(width: number, height: number, text: string): Buffer {
  const safeText = escapeXml((text || 'THEDIT.STUDIO').slice(0, 40));
  const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.032));
  const tileW = Math.max(220, fontSize * safeText.length * 0.95);
  const tileH = Math.max(140, fontSize * 5.2);
  const cornerSize = Math.max(12, Math.round(Math.min(width, height) * 0.022));

  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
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
  </svg>`);
}

async function run(): Promise<void> {
  if (!IS_SUPABASE_MODE) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment before running migration.');
    process.exit(1);
  }

  const localDb = readLocalDatabaseSnapshot();
  if (!localDb) {
    console.error('No local data/studio.json found to migrate.');
    process.exit(1);
  }

  await ensureSupabaseBucket();

  console.log('Migrating settings and categories...');
  await saveSettingsToSupabase(localDb.settings);
  for (const cat of localDb.categories) {
    await saveCategoryToSupabase(cat);
  }

  let migrated = 0;
  let missing = 0;

  for (const m of localDb.media) {
    const localOrig = path.resolve(ORIGINALS_DIR, path.basename(m.originalFilenameSafe));
    if (!fs.existsSync(localOrig)) {
      console.warn(`MISSING local file: ${m.originalFilename} (${localOrig})`);
      missing += 1;
      continue;
    }

    const origBuffer = fs.readFileSync(localOrig);
    const origKey = originalObjectKey(m.originalFilenameSafe);
    console.log(`Uploading original ${m.originalFilename} (${(origBuffer.length / 1024 / 1024).toFixed(2)} MB)...`);
    await uploadBufferToCloud(origKey, origBuffer, m.mimeType);

    let prevKey: string | null = null;
    let wmKey: string | null = null;
    let width = m.width;
    let height = m.height;
    let wmText = localDb.settings.watermarkText || 'THEDIT.STUDIO';

    if (m.kind === 'image' && m.mimeType !== 'image/gif') {
      const localPrev = m.previewFilenameSafe ? path.resolve(PREVIEWS_DIR, path.basename(m.previewFilenameSafe)) : null;
      const localWm = m.watermarkedFilenameSafe ? path.resolve(WATERMARKED_DIR, path.basename(m.watermarkedFilenameSafe)) : null;

      prevKey = previewObjectKey(`${m.id}_prev.webp`);
      wmKey = watermarkedObjectKey(`${m.id}_wm.webp`);

      if (localPrev && fs.existsSync(localPrev) && localWm && fs.existsSync(localWm)) {
        await uploadBufferToCloud(prevKey, fs.readFileSync(localPrev), 'image/webp');
        await uploadBufferToCloud(wmKey, fs.readFileSync(localWm), 'image/webp');
      } else {
        const resized = await sharp(origBuffer, { failOn: 'none' })
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer({ resolveWithObject: true });
        width = resized.info.width;
        height = resized.info.height;
        await uploadBufferToCloud(prevKey, resized.data, 'image/webp');
        const wmBuf = await sharp(resized.data)
          .composite([{ input: buildWatermarkSvg(width, height, wmText), top: 0, left: 0 }])
          .webp({ quality: 82 })
          .toBuffer();
        await uploadBufferToCloud(wmKey, wmBuf, 'image/webp');
      }
    }

    await saveMediaToSupabase({
      ...m,
      originalFilenameSafe: origKey,
      previewFilenameSafe: prevKey,
      watermarkedFilenameSafe: wmKey,
      width,
      height,
      watermarkTextUsed: m.kind === 'image' && m.mimeType !== 'image/gif' ? wmText : undefined,
      storageBackend: 'supabase',
    });
    migrated += 1;
  }

  console.log('Migrating projects...');
  for (const p of localDb.projects) {
    await saveProjectToSupabase(p);
  }

  console.log(`Migration complete! Migrated: ${migrated}, Missing local files: ${missing}, Projects: ${localDb.projects.length}`);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
