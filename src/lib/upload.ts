import { upload } from '@vercel/blob/client';
import { getAuthToken } from './api';

export interface UploadResult {
  url: string;
  pathname: string;
}

export async function uploadFileDirect(
  file: File | Blob,
  fileName: string,
  kind: 'image' | 'video' | 'logo' | 'document' | 'model',
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Sessão administrativa expirada. Faça login novamente.');
  }

  const cleanName = fileName.replace(/[^a-zA-Z0-9._\-]/g, '_');
  const fileObj = file instanceof File ? file : new File([file], cleanName, { type: file.type || 'application/octet-stream' });

  // Try direct browser-to-Vercel-Blob upload first (supports multipart up to 500MB, bypassing 4.5MB limit)
  try {
    const blob = await upload(`media/${kind}/${Date.now()}-${cleanName}`, fileObj, {
      access: 'public',
      handleUploadUrl: '/api/blob/upload',
      multipart: fileObj.size > 4 * 1024 * 1024,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      clientPayload: JSON.stringify({
        kind,
        size: fileObj.size,
      }),
      onUploadProgress: (event) => {
        if (onProgress && event.percentage !== undefined) {
          onProgress(Math.round(event.percentage));
        }
      },
    });
    if (onProgress) onProgress(100);
    return { url: blob.url, pathname: blob.pathname };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // In local AI Studio preview when BLOB_READ_WRITE_TOKEN is not set, use local server upload
    if (
      msg.includes('BLOB_READ_WRITE_TOKEN') ||
      msg.includes('503') ||
      msg.includes('Failed to retrieve the client token')
    ) {
      return uploadLocalDev(fileObj, cleanName, token, onProgress);
    }
    throw err;
  }
}

function uploadLocalDev(
  file: File,
  fileName: string,
  token: string,
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload/local', true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(fileName));
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          if (onProgress) onProgress(100);
          resolve({ url: data.url, pathname: data.pathname || fileName });
        } else {
          reject(new Error(data.error || `Erro no upload (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Erro no upload (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Falha de rede durante o upload.'));
    xhr.send(file);
  });
}

export function extractVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    video.src = url;
  });
}
