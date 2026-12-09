import sharp from 'sharp';

export type ProfileEdit = { readonly label: string; readonly bio: string };
export function validateProfile(value: unknown): ProfileEdit | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (Object.keys(body).length !== 2 || !('label' in body) || !('bio' in body)) return null;
  if (typeof body.label !== 'string' || !/^[\p{L}\p{N} _-]{2,32}$/u.test(body.label.trim())) return null;
  if (typeof body.bio !== 'string' || body.bio.length > 280 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body.bio)) return null;
  return { label: body.label.trim(), bio: body.bio.trim() };
}

// Decode untrusted images once at the HTTP boundary; persist only our WebP output.
export async function validateAvatar(value: unknown): Promise<Buffer | null> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (Object.keys(body).length !== 1 || typeof body.dataUrl !== 'string' || body.dataUrl.length > 350000) return null;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 256 * 1024 || bytes.toString('base64') !== match[2]) return null;
  const image = sharp(bytes, { limitInputPixels: 4000000, failOn: 'warning' });
  return image.metadata().then(async metadata => {
    if (metadata.format !== match[1] || (metadata.pages ?? 1) !== 1) return null;
    return image.rotate().resize(256, 256, { fit: 'cover' }).webp({ quality: 80 }).toBuffer();
  }).catch(() => null);
}
