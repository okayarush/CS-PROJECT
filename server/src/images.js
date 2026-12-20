const fs = require('fs/promises');
const path = require('path');
const config = require('./config');
const { badRequest, HttpError } = require('./errors');

const MAX_BYTES = 5 * 1024 * 1024;
const EXT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const GARMENT_DIR = path.join(config.paths.uploads, 'garments');

/*
 * The frontend sends the photo as a base64 data URL inside JSON.
 * Deployed on Vercel: upload it to Vercel Blob and store the public https URL.
 * Running locally: save it to uploads/garments/ and store the relative path.
 * The built-in sample photos (assets/images/...) are kept as they are.
 */
async function storeGarmentImage(imageUrl, clothId) {
  const value = String(imageUrl || '');

  if (/^assets\/images\/[\w-]+\.(jpg|jpeg|png|webp)$/i.test(value)) return value;

  const match = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw badRequest('Please upload a JPG, PNG, or WebP garment photograph.');

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) throw badRequest('The uploaded photo is empty.');
  if (buffer.length > MAX_BYTES) throw badRequest('That photo is too large. Please use an image under 5 MB.');

  const fileName = `${clothId}-${Date.now()}.${EXT_BY_MIME[match[1]]}`;

  if (config.blobToken) {
    const { put } = require('@vercel/blob');
    const blob = await put(`garments/${fileName}`, buffer, {
      access: 'public',
      contentType: match[1],
      token: config.blobToken
    });
    return blob.url;
  }
  if (config.isVercel) {
    throw new HttpError(503, 'Photo storage is not set up yet. Connect a Vercel Blob store to this project.');
  }

  await fs.mkdir(GARMENT_DIR, { recursive: true });
  await fs.writeFile(path.join(GARMENT_DIR, fileName), buffer);
  return `uploads/garments/${fileName}`;
}

async function removeStoredImage(imageUrl) {
  const url = String(imageUrl);
  if (config.blobToken && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(url)) {
    const { del } = require('@vercel/blob');
    await del(url, { token: config.blobToken }).catch(() => {});
    return;
  }
  if (!url.startsWith('uploads/garments/')) return;
  await fs.rm(path.join(config.paths.serverRoot, url), { force: true });
}

module.exports = { storeGarmentImage, removeStoredImage };
