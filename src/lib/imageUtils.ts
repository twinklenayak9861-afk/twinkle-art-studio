import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, OperationType } from './firebase';

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1080,
  targetQuality = 0.82,
): Promise<{ dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const maxSteps = Array.from(new Set([maxDimension, 840, 640, 480].filter((d) => d <= maxDimension || d < 1080)));
    let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let dataUrl = '';

    for (const dim of maxSteps) {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > dim || height > dim) {
        if (width >= height) {
          height = Math.round((height * dim) / width);
          width = dim;
        } else {
          width = Math.round((width * dim) / height);
          height = dim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Image processing is not available in this browser.');
      }
      ctx.drawImage(img, 0, 0, width, height);

      mimeType = 'image/webp';
      dataUrl = canvas.toDataURL('image/webp', targetQuality);
      if (!dataUrl.startsWith('data:image/webp')) {
        mimeType = 'image/jpeg';
        dataUrl = canvas.toDataURL('image/jpeg', targetQuality);
      }

      let q = targetQuality;
      while (dataUrl.length > 350000 && q > 0.42) {
        q -= 0.1;
        dataUrl = canvas.toDataURL(mimeType, q);
      }

      if (dataUrl.length <= 385000) {
        break;
      }
    }

    if (dataUrl.length > 395000) {
      throw new Error('Image is still too large after optimization. Please select a smaller photo.');
    }

    return { dataUrl, mimeType };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadStudioImage(
  file: File,
  scope: 'product' | 'branding' | 'custom_order',
): Promise<{ mediaId: string; url: string; dataUrl: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to upload an image.');
  }

  const { dataUrl, mimeType } = await compressImageToDataUrl(file);
  const mediaId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140) || 'artwork.webp';

  try {
    await setDoc(doc(db, 'mediaAssets', mediaId), {
      id: mediaId,
      dataUrl,
      mimeType,
      fileName: safeName,
      uploadedBy: user.uid,
      scope,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error(`Media upload failed (${OperationType.CREATE} mediaAssets/${mediaId}):`, error);
    const msg = error instanceof Error ? error.message : 'Unable to save image to database.';
    throw new Error(msg);
  }

  return {
    mediaId,
    url: `/api/media/${mediaId}`,
    dataUrl,
  };
}

function arrayBufferToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function uploadStudioVideo(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ videoId: string; url: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to upload a video.');
  }

  const allowedTypes = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
  const mimeType = allowedTypes.has(file.type) ? file.type : 'video/mp4';
  if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov)$/i.test(file.name)) {
    throw new Error('Please choose a valid MP4, WebM, or MOV video file.');
  }

  const MAX_VIDEO_BYTES = 15 * 1024 * 1024; // 15 MB limit
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video must be under 15 MB. Please trim or compress the video slightly.');
  }
  if (file.size < 100) {
    throw new Error('Selected video file appears empty.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const CHUNK_BYTE_SIZE = 200 * 1024; // 200 KB binary -> ~267 KB base64 (well under Firestore 1 MB doc limit)
  const totalChunks = Math.ceil(bytes.length / CHUNK_BYTE_SIZE);
  const videoId = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140) || 'artwork.mp4';

  try {
    await setDoc(doc(db, 'videoAssets', videoId), {
      id: videoId,
      mimeType,
      fileName: safeName,
      totalChunks,
      totalBytes: bytes.length,
      uploadedBy: user.uid,
      scope: 'product',
      createdAt: serverTimestamp(),
    });

    for (let i = 0; i < totalChunks; i += 1) {
      const start = i * CHUNK_BYTE_SIZE;
      const end = Math.min(bytes.length, start + CHUNK_BYTE_SIZE);
      const base64 = arrayBufferToBase64(bytes.subarray(start, end));
      await setDoc(doc(db, 'videoAssets', videoId, 'chunks', `chunk_${i}`), {
        index: i,
        data: base64,
        uploadedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      if (onProgress) {
        onProgress(Math.round(((i + 1) / totalChunks) * 100));
      }
    }
  } catch (error) {
    console.error(`Video upload failed (videoAssets/${videoId}):`, error);
    const msg = error instanceof Error ? error.message : 'Unable to upload video.';
    throw new Error(msg);
  }

  return {
    videoId,
    url: `/api/video/${videoId}`,
  };
}

export function parseYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.slice('/shorts/'.length).split('/')[0];
        return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return rawUrl.trim();
      }
      const id = parsed.searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    return null;
  } catch {
    return null;
  }
}
