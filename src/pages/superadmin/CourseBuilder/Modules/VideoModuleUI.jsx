import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, Link as LinkIcon, FileVideo, Loader2, AlertTriangle } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { toast } from '@/components/ui/use-toast';

const CHUNK_SIZE = 512 * 1024; // 512KB per chunk (safe under Nginx 1MB default & Express limits)

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function readVideoDuration(file) {
  return new Promise((resolve) => {
    try {
      const objectUrl = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        const secs = isFinite(vid.duration) && vid.duration > 0 ? Math.round(vid.duration) : undefined;
        URL.revokeObjectURL(objectUrl);
        resolve(secs);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      };
      vid.src = objectUrl;
    } catch {
      resolve(undefined);
    }
  });
}

export default function VideoModuleUI({ section, courseId }) {
  const queryClient = useQueryClient();
  const video = section.videos?.[0];
  const [url, setUrl] = useState(video?.s3_key || '');
  const [mode, setMode] = useState('upload'); // 'upload' or 'link'
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const isLegacyPlaceholder = Boolean(video?.s3_key && video.s3_key.startsWith('https://s3.amazonaws.com/aafcareconnect/'));

  const saveMutation = useMutation({
    mutationFn: ({ videoUrl, durationSecs }) => {
      const payloadUrl = (videoUrl || url || '').trim();
      const body = {
        title: section.title,
        s3_key: payloadUrl,
      };
      if (durationSecs && durationSecs > 0) {
        body.duration_secs = durationSecs;
      }
      if (video) {
        return apiClient.put(`/templates/${courseId}/sections/${section.id}/videos/${video.id}`, body);
      }
      return apiClient.post(`/templates/${courseId}/sections/${section.id}/videos`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['template', courseId]);
      toast({ title: "Saved", description: "Video updated successfully." });
    },
    onError: (err) => {
      const msg = err.response?.data?.error?.message || err.response?.data?.error || err.message || "Failed to save video";
      toast({ title: "Save Failed", description: msg, variant: "destructive" });
    }
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const durationSecs = await readVideoDuration(file);
      const initRes = await apiClient.post('/storage/local/init', {
        filename: file.name,
        contentType: file.type || 'video/mp4',
        folder: 'videos',
      });
      const { uploadId } = initRes.data.data;

      const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const buf = await file.slice(start, end).arrayBuffer();
        const base64 = arrayBufferToBase64(buf);

        await apiClient.post('/storage/local/chunk', {
          uploadId,
          chunkIndex: i,
          data: base64,
        });
        setUploadProgress(Math.round(((i + 1) / totalChunks) * 100));
      }

      const completeRes = await apiClient.post('/storage/local/complete', {
        uploadId,
        totalChunks,
        filename: file.name,
        folder: 'videos',
      });

      const mediaUrl = completeRes.data.data.url;
      setUrl(mediaUrl);
      await saveMutation.mutateAsync({ videoUrl: mediaUrl, durationSecs });
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.response?.data?.error || err.message || 'Video upload failed';
      toast({ title: "Upload Failed", description: msg, variant: "destructive" });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="p-6 bg-slate-50 border-t border-slate-100">
      <div className="max-w-xl mx-auto space-y-4 text-center">
        {!video?.s3_key ? (
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 bg-white transition-colors hover:border-blue-400 relative">
            <div className="flex items-center justify-center gap-2 mb-6 bg-slate-100 p-1 rounded-lg w-max mx-auto">
              <button
                onClick={() => setMode('link')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${mode === 'link' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <div className="flex items-center gap-1.5"><LinkIcon size={14} /> URL Link</div>
              </button>
              <button
                onClick={() => setMode('upload')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${mode === 'upload' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <div className="flex items-center gap-1.5"><FileVideo size={14} /> Upload File</div>
              </button>
            </div>

            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
              {mode === 'upload' ? <FileVideo size={24} /> : <UploadCloud size={24} />}
            </div>
            <h4 className="font-semibold text-slate-900 mb-1">
              {mode === 'upload' ? 'Upload Video File' : 'Link Video'}
            </h4>
            <p className="text-sm text-slate-500 mb-6">
              {mode === 'upload' ? 'Select an MP4, WebM, or MOV video file from your device' : 'Provide a link to the video (MP4, YouTube, Vimeo, or media URL)'}
            </p>

            {mode === 'link' ? (
              <div className="flex gap-2 max-w-sm mx-auto">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100"
                />
                <button
                  onClick={() => saveMutation.mutate({ videoUrl: url })}
                  disabled={!url || saveMutation.isPending}
                  className="h-9 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  Save
                </button>
              </div>
            ) : (
              <div className="max-w-sm mx-auto space-y-2">
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="w-full h-10 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {isUploading ? (
                    <><Loader2 size={16} className="animate-spin" /> Uploading ({uploadProgress}%)...</>
                  ) : (
                    'Select Video File'
                  )}
                </button>
                {isUploading && (
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="card p-6 bg-white border border-emerald-100 shadow-sm flex flex-col items-center">
            {isLegacyPlaceholder ? (
              <AlertTriangle className="text-amber-500 w-10 h-10 mb-2" />
            ) : (
              <CheckCircle2 className="text-emerald-500 w-10 h-10 mb-2" />
            )}
            <h4 className="font-bold text-slate-900">
              {isLegacyPlaceholder ? 'Legacy Placeholder URL Detected' : 'Video Configured'}
            </h4>
            <p className="text-xs text-slate-500 mt-1 mb-3 truncate w-full max-w-md">{video.s3_key}</p>
            {isLegacyPlaceholder && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                This video used an old simulated S3 link. Please re-upload the video file or enter a valid video URL below.
              </p>
            )}

            {!isLegacyPlaceholder && (video.s3_key.startsWith('/api/v1/storage/media/') || /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(video.s3_key)) && (
              <video
                src={video.s3_key}
                controls
                preload="metadata"
                className="w-full max-h-52 rounded-lg bg-black mb-4"
              />
            )}

            <div className="flex gap-2 max-w-md mx-auto w-full mb-3">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                onClick={() => saveMutation.mutate({ videoUrl: url })}
                disabled={!url || saveMutation.isPending}
                className="h-9 px-4 text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors"
              >
                Update
              </button>
            </div>

            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1.5"
            >
              {isUploading ? (
                <><Loader2 size={14} className="animate-spin" /> Uploading new video ({uploadProgress}%)...</>
              ) : (
                <><FileVideo size={14} /> Replace with Uploaded Video File</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
