import { auth, storage } from '../firebase';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

export interface UploadedFileMetadata {
  downloadUrl: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  fileSize: number;
}

async function uploadFromBrowser(file: File, storagePath: string): Promise<UploadedFileMetadata> {
  if (!storage || !auth?.currentUser) throw new Error('Firebase Storage is unavailable or the user is not signed in');
  const fileRef = ref(storage, storagePath);
  await uploadBytes(fileRef, file, { contentType: file.type || 'application/octet-stream' });
  return {
    downloadUrl: await getDownloadURL(fileRef),
    storagePath,
    fileName: file.name,
    contentType: file.type,
    fileSize: file.size,
  };
}

export async function uploadFileToStorage(file: File, storagePath: string): Promise<UploadedFileMetadata> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('storagePath', storagePath);

  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) return uploadFromBrowser(file, storagePath);

  return payload.file as UploadedFileMetadata;
}

export async function uploadProductImage(file: File, productId: string): Promise<UploadedFileMetadata> {
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const response = await fetch(`/api/products/${productId}/image`, {
    method: 'PUT',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: (() => {
      const formData = new FormData();
      formData.append('image', file);
      return formData;
    })(),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) return uploadFromBrowser(file, `products/${productId}/main.jpg`);
  return {
    downloadUrl: payload.product.imageUrl,
    storagePath: payload.product.storagePath,
    fileName: file.name,
    contentType: file.type,
    fileSize: file.size,
  };
}
