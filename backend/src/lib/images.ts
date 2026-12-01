import sharp from 'sharp';
import { badRequest } from './errors.js';

const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);
/** Rejects "decompression bombs": small files that expand to enormous images. */
const MAX_INPUT_PIXELS = 50_000_000;

export interface ProcessedPhoto {
  full: { data: Buffer; width: number; height: number };
  thumb: { data: Buffer };
}

/**
 * Validates and re-encodes an uploaded photo.
 * - The real format is read from the file contents (the browser's MIME type is not trusted).
 * - Re-encoding to WebP drops all metadata, including EXIF GPS location from phone cameras.
 * - Orientation from EXIF is applied first so photos aren't sideways.
 */
export async function processListingPhoto(input: Buffer): Promise<ProcessedPhoto> {
  let format: string | undefined;
  try {
    ({ format } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata());
  } catch {
    throw badRequest('This file is not a readable image.', 'invalid_image');
  }
  if (!format || !ACCEPTED_FORMATS.has(format)) {
    throw badRequest('Upload a JPEG, PNG or WebP photo.', 'unsupported_image_type');
  }

  const base = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' }).rotate();
  try {
    const full = await base()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await base()
      .resize({ width: 640, height: 480, fit: 'cover', position: 'attention' })
      .webp({ quality: 75 })
      .toBuffer();
    return {
      full: { data: full.data, width: full.info.width, height: full.info.height },
      thumb: { data: thumb },
    };
  } catch {
    throw badRequest('This image could not be processed. Try a different photo.', 'invalid_image');
  }
}
