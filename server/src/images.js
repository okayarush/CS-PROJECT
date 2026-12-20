const fs = require('fs/promises');
const path = require('path');
const config = require('./config');
const { badRequest } = require('./errors');

const MAX_BYTES = 5 * 1024 * 1024;
const EXT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const GARMENT_DIR = path.join(config.paths.uploads, 'garments');

/*
 * The frontend sends the photo as a base64 data URL inside JSON.
 * Decode it and save it to uploads/garments/, then store only the path in MySQL.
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

  await fs.mkdir(GARMENT_DIR, { recursive: true });
  const fileName = `${clothId}-${Date.now()}.${EXT_BY_MIME[match[1]]}`;
  await fs.writeFile(path.join(GARMENT_DIR, fileName), buffer);
  return `uploads/garments/${fileName}`;
}

async function removeStoredImage(imageUrl) {
  if (!String(imageUrl).startsWith('uploads/garments/')) return;
  await fs.rm(path.join(config.paths.serverRoot, imageUrl), { force: true });
}

module.exports = { storeGarmentImage, removeStoredImage };
