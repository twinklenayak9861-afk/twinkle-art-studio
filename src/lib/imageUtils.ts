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
