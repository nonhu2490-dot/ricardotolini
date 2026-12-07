import type { WatermarkPosition, WatermarkSettings } from '../types/realestate';

export const DEFAULT_TRANSPARENT_LOGO_URL = '/assets/logo-imoveis-tolini.svg';

export interface LogoTransparencyResult {
  hasTransparency: boolean;
  transparentRatio: number;
  width: number;
  height: number;
}

export async function analyzeLogoTransparency(file: File): Promise<LogoTransparencyResult> {
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return { hasTransparency: true, transparentRatio: 0.75, width: 640, height: 360 };
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return { hasTransparency: false, transparentRatio: 0, width: bitmap.width, height: bitmap.height };
  }
  ctx.drawImage(bitmap, 0, 0);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let transparentPixels = 0;
  const totalPixels = canvas.width * canvas.height;
  for (let i = 3; i < imgData.length; i += 4) {
    if (imgData[i] < 245) {
      transparentPixels++;
    }
  }
  bitmap.close();
  const ratio = totalPixels > 0 ? transparentPixels / totalPixels : 0;
  return {
    hasTransparency: transparentPixels > 0 && ratio > 0.01,
    transparentRatio: ratio,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Converts a logo with solid light/white background (e.g. PNG/JPG card) into a true transparent PNG.
 */
export async function ensureTransparentLogoFile(file: File): Promise<File> {
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return file;
  }
  const analysis = await analyzeLogoTransparency(file);
  if (analysis.hasTransparency) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    // Key out clean near-white background pixels with soft edge feathering
    if (minC >= 232 && maxC - minC < 26) {
      data[i + 3] = 0;
    } else if (minC >= 210 && maxC - minC < 28) {
      const factor = (232 - minC) / 22;
      data[i + 3] = Math.round(data[i + 3] * Math.max(0, Math.min(1, factor)));
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return file;
  const cleanName = file.name.replace(/\.[^.]+$/, '') + '-transparente.png';
  return new File([blob], cleanName, { type: 'image/png' });
}

async function loadLogoElementClean(src: string): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  // Fetch as Blob first to eliminate CORS Canvas tainting for SVG and Vercel Blob assets
  try {
    const resp = await fetch(src, { mode: 'cors' });
    if (resp.ok) {
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao decodificar logo.'));
        el.src = objUrl;
      });
      return { img, revoke: () => URL.revokeObjectURL(objUrl) };
    }
  } catch {
    // Fallback to direct crossOrigin Image load
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível carregar a logo da marca d’água.'));
    el.src = src;
  });
  return { img };
}

/**
 * Renders the logo onto an offscreen transparent canvas, stripping any residual solid white matte.
 */
export async function renderTransparentLogoCanvas(logoUrl: string): Promise<HTMLCanvasElement> {
  const { img, revoke } = await loadLogoElementClean(logoUrl);
  try {
    const w = Math.max(320, img.naturalWidth || img.width || 640);
    const h = Math.max(120, img.naturalHeight || img.height || 360);
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = w;
    logoCanvas.height = h;
    const lctx = logoCanvas.getContext('2d');
    if (!lctx) return logoCanvas;

    lctx.clearRect(0, 0, w, h);
    lctx.drawImage(img, 0, 0, w, h);

    // Verify alpha transparency; if an opaque raster white logo was ever stored, strip white bg automatically
    const imgData = lctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    let transparentCount = 0;
    const step = 16; // sample pixels for fast alpha check
    let sampled = 0;
    for (let i = 3; i < pixels.length; i += 4 * step) {
      sampled++;
      if (pixels[i] < 245) transparentCount++;
    }

    if (sampled > 0 && transparentCount / sampled < 0.02) {
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC >= 232 && maxC - minC < 26) {
          pixels[i + 3] = 0;
        } else if (minC >= 210 && maxC - minC < 28) {
          const factor = (232 - minC) / 22;
          pixels[i + 3] = Math.round(pixels[i + 3] * Math.max(0, Math.min(1, factor)));
        }
      }
      lctx.putImageData(imgData, 0, 0);
    }

    return logoCanvas;
  } finally {
    revoke?.();
  }
}

function computeWatermarkRect(
  photoW: number,
  photoH: number,
  logoW: number,
  logoH: number,
  settings: WatermarkSettings
): { x: number; y: number; w: number; h: number } {
  const relSize = Math.min(32, Math.max(10, settings.tamanhoRelativo || 18));
  const targetW = Math.max(96, (photoW * relSize) / 100);
  const aspect = logoH / Math.max(1, logoW);
  const targetH = targetW * aspect;
  const margin = (Math.min(photoW, photoH) * (settings.margemProporcional || 3.5)) / 100;

  let x = photoW - targetW - margin;
  let y = photoH - targetH - margin;

  const pos: WatermarkPosition = settings.posicao;
  if (pos === 'inferior-esquerdo') {
    x = margin;
    y = photoH - targetH - margin;
  } else if (pos === 'superior-direito') {
    x = photoW - targetW - margin;
    y = margin;
  } else if (pos === 'superior-esquerdo') {
    x = margin;
    y = margin;
  } else if (pos === 'centro') {
    x = (photoW - targetW) / 2;
    y = (photoH - targetH) / 2;
  }

  return { x, y, w: targetW, h: targetH };
}

async function canvasToWebpOrJpeg(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: string; mime: string }> {
  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', 0.88)
  );
  if (webpBlob && webpBlob.type === 'image/webp') {
    return { blob: webpBlob, ext: 'webp', mime: 'image/webp' };
  }
  const jpgBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
  );
  if (!jpgBlob) throw new Error('Falha ao codificar imagem processada.');
  return { blob: jpgBlob, ext: 'jpg', mime: 'image/jpeg' };
}

export interface ProcessedWatermarkImage {
  publicaBlob: Blob;
  publicaFileName: string;
  publicaMime: string;
  width: number;
  height: number;
  marcaAplicada: boolean;
  previewOriginalDataUrl: string;
  previewPublicaDataUrl: string;
}

export async function processImageForPublication(
  source: File | string,
  baseName: string,
  logoUrl: string | undefined,
  _logoTemTransparencia: boolean,
  settings: WatermarkSettings,
  applyWatermark: boolean
): Promise<ProcessedWatermarkImage> {
  let bitmap: ImageBitmap;
  let originalPreviewUrl = '';

  if (typeof source === 'string') {
    const resp = await fetch(source);
    if (!resp.ok) throw new Error('Falha ao carregar imagem original.');
    const blob = await resp.blob();
    originalPreviewUrl = URL.createObjectURL(blob);
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } else {
    originalPreviewUrl = URL.createObjectURL(source);
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  }

  // Cap max dimension at 2400px without ever upscaling smaller images
  const maxDim = 2400;
  let outW = bitmap.width;
  let outH = bitmap.height;
  if (outW > maxDim || outH > maxDim) {
    const scale = maxDim / Math.max(outW, outH);
    outW = Math.round(outW * scale);
    outH = Math.round(outH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Contexto Canvas indisponível.');
  }

  // Drawing onto fresh Canvas automatically strips EXIF/GPS metadata
  ctx.drawImage(bitmap, 0, 0, outW, outH);
  bitmap.close();

  const resolvedLogoUrl = logoUrl && logoUrl.trim().length > 0 ? logoUrl : DEFAULT_TRANSPARENT_LOGO_URL;

  let marcaAplicada = false;
  if (applyWatermark && resolvedLogoUrl) {
    try {
      const logoCanvas = await renderTransparentLogoCanvas(resolvedLogoUrl);
      const rect = computeWatermarkRect(outW, outH, logoCanvas.width, logoCanvas.height, settings);
      ctx.save();
      const alpha = Math.min(0.85, Math.max(0.15, (settings.opacidade || 38) / 100));
      ctx.globalAlpha = alpha;

      if (settings.sombraDiscreta) {
        // Subtle sunlit ivory halo ensures dark & gold emblem stays legible over dark shadows too
        ctx.shadowColor = 'rgba(255, 253, 249, 0.72)';
        ctx.shadowBlur = Math.max(6, outW * 0.0055);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }

      ctx.drawImage(logoCanvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      marcaAplicada = true;
    } catch {
      marcaAplicada = false;
    }
  }

  const encoded = await canvasToWebpOrJpeg(canvas);
  const cleanBase = baseName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const publicaPreviewUrl = URL.createObjectURL(encoded.blob);

  return {
    publicaBlob: encoded.blob,
    publicaFileName: `publica-${cleanBase}.${encoded.ext}`,
    publicaMime: encoded.mime,
    width: outW,
    height: outH,
    marcaAplicada,
    previewOriginalDataUrl: originalPreviewUrl,
    previewPublicaDataUrl: publicaPreviewUrl,
  };
}
