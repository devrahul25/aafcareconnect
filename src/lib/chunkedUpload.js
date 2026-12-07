import { apiClient } from "@/api/apiClient";

const CHUNK_SIZE = 512 * 1024; // 512KB per chunk

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Uploads any file in 512KB chunks to `/api/v1/storage/local/*`.
 * @param {File} file
 * @param {'videos'|'documents'|'certificates'|'logos'|'compliance'} folder
 * @param {(pct: number) => void} [onProgress]
 * @returns {Promise<{ url: string, key: string, filename: string }>}
 */
export async function uploadFileInChunks(file, folder, onProgress) {
  const initRes = await apiClient.post("/storage/local/init", {
    filename: file.name,
    contentType: file.type || "application/octet-stream",
    folder,
  });
  const { uploadId } = initRes.data.data;

  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const buf = await file.slice(start, end).arrayBuffer();
    const base64 = arrayBufferToBase64(buf);

    await apiClient.post("/storage/local/chunk", {
      uploadId,
      chunkIndex: i,
      data: base64,
    });
    if (typeof onProgress === "function") {
      onProgress(Math.round(((i + 1) / totalChunks) * 100));
    }
  }

  const completeRes = await apiClient.post("/storage/local/complete", {
    uploadId,
    totalChunks,
    filename: file.name,
    folder,
  });

  return completeRes.data.data;
}
