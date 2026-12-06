import type { GalleryAssetDerivative } from './types';

export type CropAspect = 'original' | '1:1' | '4:3' | '3:2' | '16:9';

const aspectValues: Record<Exclude<CropAspect, 'original'>, number> = {
  '1:1': 1,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
};

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取这张图片。请使用 JPEG、PNG 或 WebP。'));
    };
    image.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('当前浏览器无法生成 WebP 衍生图。')), 'image/webp', 0.86);
  });
}

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export async function prepareGalleryDerivatives(
  file: File,
  aspect: CropAspect,
  focusX: number,
  focusY: number,
): Promise<GalleryAssetDerivative[]> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('仅支持 JPEG、PNG 与 WebP 图片。');
  }
  if (file.size > 40 * 1024 * 1024) throw new Error('原图不能超过 40 MiB。');

  const image = await loadImage(file);
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error('图片尺寸无效。');

  let cropX = 0;
  let cropY = 0;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;
  if (aspect !== 'original') {
    const targetRatio = aspectValues[aspect];
    if (sourceWidth / sourceHeight > targetRatio) {
      cropWidth = sourceHeight * targetRatio;
      cropX = (sourceWidth - cropWidth) * Math.max(0, Math.min(1, focusX));
    } else {
      cropHeight = sourceWidth / targetRatio;
      cropY = (sourceHeight - cropHeight) * Math.max(0, Math.min(1, focusY));
    }
  }

  const maximumWidth = Math.max(1, Math.min(1920, Math.floor(cropWidth)));
  const widths = [...new Set([640, 1280, maximumWidth].filter((width) => width <= maximumWidth))].sort((left, right) => left - right);
  if (!widths.length) widths.push(maximumWidth);

  const derivatives: GalleryAssetDerivative[] = [];
  for (const width of widths) {
    const height = Math.max(1, Math.round(width * cropHeight / cropWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('浏览器无法建立图片处理画布。');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, width, height);
    const blob = await canvasBlob(canvas);
    derivatives.push({ width, height, mimeType: 'image/webp', data: await base64(blob) });
  }
  return derivatives;
}
