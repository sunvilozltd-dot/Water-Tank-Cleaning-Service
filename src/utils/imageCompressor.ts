/**
 * Client-side image compression and resizing utility.
 * Compresses uploaded raster images using HTML5 Canvas into lightweight WebP
 * (when supported by the browser, falling back cleanly to JPEG/PNG) while
 * preserving transparency for PNG/SVG/WebP logos.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'image/jpeg' | 'image/webp' | 'image/png';
  preserveTransparency?: boolean;
  maxTargetChars?: number;
}

let cachedWebpSupport: boolean | null = null;

export function supportsWebpEncoding(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') {
    cachedWebpSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const dataUrl = canvas.toDataURL('image/webp');
    cachedWebpSupport = dataUrl.startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Compresses an image file (PNG, JPG, WebP, AVIF, SVG) to an optimized Data URL.
 * Prefers WebP for raster photographs when supported to minimize payload size.
 */
export async function compressImageFile(
  file: File,
  options: CompressOptions = {}
): Promise<string> {
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
  const isWebp = file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');
  const shouldPreserveTransparency = options.preserveTransparency ?? (isPng || isSvg || isWebp);

  // SVG files are already vector code; preserve directly as data URL if small
  if (isSvg && file.size < 200 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = () => reject(new Error('Failed to read SVG file'));
      reader.readAsDataURL(file);
    });
  }

  const canEncodeWebp = supportsWebpEncoding();
  const defaultFormat: 'image/jpeg' | 'image/webp' | 'image/png' = shouldPreserveTransparency
    ? canEncodeWebp && !isPng
      ? 'image/webp'
      : 'image/png'
    : canEncodeWebp
    ? 'image/webp'
    : 'image/jpeg';

  const {
    maxWidth = 900,
    maxHeight = 700,
    quality = 0.8,
    format = defaultFormat,
    maxTargetChars = 220000
  } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error('Failed to read image file'));
    };

    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        resolve(event.target?.result as string);
      };

      img.onload = () => {
        try {
          let { width, height } = img;

          if (width > maxWidth || height > maxHeight) {
            const widthRatio = maxWidth / width;
            const heightRatio = maxHeight / height;
            const ratio = Math.min(widthRatio, heightRatio);

            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d', { alpha: shouldPreserveTransparency });
          if (!ctx) {
            resolve(event.target?.result as string);
            return;
          }

          if (!shouldPreserveTransparency && format === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
          } else {
            ctx.clearRect(0, 0, width, height);
          }

          ctx.drawImage(img, 0, 0, width, height);

          let resolvedFormat = format;
          let compressedDataUrl: string;
          try {
            compressedDataUrl = canvas.toDataURL(resolvedFormat, quality);
            if (resolvedFormat === 'image/webp' && !compressedDataUrl.startsWith('data:image/webp')) {
              resolvedFormat = shouldPreserveTransparency ? 'image/png' : 'image/jpeg';
              compressedDataUrl = canvas.toDataURL(resolvedFormat, quality);
            }
          } catch {
            resolvedFormat = shouldPreserveTransparency ? 'image/png' : 'image/jpeg';
            compressedDataUrl = canvas.toDataURL(resolvedFormat, quality);
          }

          // Second lighter pass for large raster photos
          if (compressedDataUrl.length > maxTargetChars && resolvedFormat !== 'image/png' && quality > 0.58) {
            try {
              const lowerQualityUrl = canvas.toDataURL(resolvedFormat, Math.max(0.62, quality - 0.14));
              if (lowerQualityUrl.length < compressedDataUrl.length) {
                resolve(lowerQualityUrl);
                return;
              }
            } catch {
              // Keep initial compressedDataUrl
            }
          }

          resolve(compressedDataUrl);
        } catch (err) {
          console.warn('Canvas compression failed, falling back to original data:', err);
          resolve(event.target?.result as string);
        }
      };

      img.src = event.target?.result as string;
    };

    reader.readAsDataURL(file);
  });
}
