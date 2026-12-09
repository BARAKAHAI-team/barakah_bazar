export interface UploadedImageResult {
  secure_url: string;
  public_id: string | null;
}

/**
 * Reads selected files into memory before clearing `<input type="file">`,
 * preventing browser file-handle invalidation during async uploads.
 */
export async function bufferSelectedFiles(fileList: FileList | null): Promise<File[]> {
  if (!fileList || fileList.length === 0) return [];
  const raw = Array.from(fileList);
  return Promise.all(
    raw.map(async (f) => {
      const buf = await f.arrayBuffer();
      return new File([buf], f.name || 'image.jpg', {
        type: f.type || 'image/jpeg',
        lastModified: f.lastModified,
      });
    })
  );
}

async function uploadViaServer(file: File, folder: string): Promise<UploadedImageResult> {
  const form = new FormData();
  form.append('file', file, file.name || 'image.jpg');
  form.append('folder', folder);

  const res = await fetch('/api/admin/uploads', { method: 'POST', body: form });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || `Server upload failed (${res.status})`);
  }
  return {
    secure_url: data.secure_url,
    public_id: data.public_id || null,
  };
}

async function uploadViaDirectCloudinary(file: File, folder: string): Promise<UploadedImageResult> {
  const sigRes = await fetch('/api/admin/uploads/signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder }),
  });
  const sigData = await sigRes.json();
  if (!sigRes.ok || sigData?.ok === false) {
    throw new Error(sigData?.error?.message || 'Failed to get upload signature');
  }

  if (sigData.isMock) {
    return {
      secure_url: URL.createObjectURL(file),
      public_id: `dev_${file.name}`,
    };
  }

  const formData = new FormData();
  formData.append('file', file, file.name || 'image.jpg');
  if (sigData.signature && sigData.apiKey && sigData.timestamp) {
    formData.append('api_key', sigData.apiKey);
    formData.append('timestamp', String(sigData.timestamp));
    formData.append('signature', sigData.signature);
    formData.append('folder', sigData.folder || folder);
  } else if (sigData.uploadPreset) {
    formData.append('upload_preset', sigData.uploadPreset);
  }

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });
  const uploaded = await res.json();
  if (!res.ok || uploaded?.error || !uploaded?.secure_url) {
    throw new Error(uploaded?.error?.message || `Cloudinary HTTP ${res.status}`);
  }

  return {
    secure_url: uploaded.secure_url,
    public_id: uploaded.public_id || null,
  };
}

/**
 * Uploads an image via same-origin server endpoint first (for files <= 4 MB),
 * with automatic fallback to direct signed Cloudinary upload (and vice versa).
 */
export async function uploadAdminImageFile(
  file: File,
  folder = 'barakah_categories'
): Promise<UploadedImageResult> {
  if (file.size <= 4 * 1024 * 1024) {
    try {
      return await uploadViaServer(file, folder);
    } catch {
      return await uploadViaDirectCloudinary(file, folder);
    }
  }
  try {
    return await uploadViaDirectCloudinary(file, folder);
  } catch {
    return await uploadViaServer(file, folder);
  }
}
