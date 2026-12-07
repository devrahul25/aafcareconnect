import React, { useState, useRef } from 'react';
import { FileText, CheckCircle2, Link as LinkIcon, FileUp, Loader2, AlertTriangle } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { toast } from '@/components/ui/use-toast';
import { uploadFileInChunks, isLegacyPlaceholderUrl } from '@/lib/chunkedUpload';
import PdfBlock from '@/components/course/blocks/PdfBlock';

export default function DocumentModuleUI({ section, courseId }) {
  const queryClient = useQueryClient();
  const document = section.documents?.[0]; // Get the first document if exists
  const [url, setUrl] = useState(document?.s3_key || '');
  const [mode, setMode] = useState('upload'); // 'upload' or 'link'
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const isLegacyPlaceholder = isLegacyPlaceholderUrl(document?.s3_key);

  const saveMutation = useMutation({
    mutationFn: ({ docUrl, fileSize }) => {
      const payloadUrl = (docUrl || url || '').trim();
      const body = {
        title: section.title,
        s3_key: payloadUrl,
        file_type: 'PDF',
      };
      if (fileSize && fileSize > 0) {
        body.file_size = fileSize;
      }
      if (document) {
        return apiClient.put(`/templates/${courseId}/sections/${section.id}/documents/${document.id}`, body);
      }
      return apiClient.post(`/templates/${courseId}/sections/${section.id}/documents`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['template', courseId]);
      toast({ title: "Saved", description: "Document updated successfully." });
    },
    onError: (err) => {
      const msg = err.response?.data?.error?.message || err.response?.data?.error || err.message || "Failed to save document";
      toast({ title: "Save Failed", description: msg, variant: "destructive" });
    }
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const { url: mediaUrl } = await uploadFileInChunks(file, 'documents', setUploadProgress);
      setUrl(mediaUrl);
      await saveMutation.mutateAsync({ docUrl: mediaUrl, fileSize: file.size });
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.response?.data?.error || err.message || 'Document upload failed';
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
        {!document?.s3_key ? (
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 bg-white transition-colors hover:border-indigo-400 relative">
            <div className="flex items-center justify-center gap-2 mb-6 bg-slate-100 p-1 rounded-lg w-max mx-auto">
              <button
                onClick={() => setMode('link')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${mode === 'link' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <div className="flex items-center gap-1.5"><LinkIcon size={14} /> URL Link</div>
              </button>
              <button
                onClick={() => setMode('upload')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${mode === 'upload' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <div className="flex items-center gap-1.5"><FileUp size={14} /> Upload File</div>
              </button>
            </div>

            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
              {mode === 'upload' ? <FileUp size={24} /> : <FileText size={24} />}
            </div>
            <h4 className="font-semibold text-slate-900 mb-1">
              {mode === 'upload' ? 'Upload Document File' : 'Link Document'}
            </h4>
            <p className="text-sm text-slate-500 mb-6">
              {mode === 'upload' ? 'Select a PDF document from your device' : 'Provide a direct link to the PDF document'}
            </p>

            {mode === 'link' ? (
              <div className="flex gap-2 max-w-sm mx-auto">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  onClick={() => saveMutation.mutate({ docUrl: url })}
                  disabled={!url || saveMutation.isPending}
                  className="h-9 px-4 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  Save
                </button>
              </div>
            ) : (
              <div className="max-w-sm mx-auto space-y-2">
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="w-full h-10 px-4 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {isUploading ? (
                    <><Loader2 size={16} className="animate-spin" /> Uploading ({uploadProgress}%)...</>
                  ) : (
                    'Select PDF File'
                  )}
                </button>
                {isUploading && (
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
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
              {isLegacyPlaceholder ? 'Legacy Placeholder URL Detected' : 'Document Configured'}
            </h4>
            <p className="text-xs text-slate-500 mt-1 mb-3 truncate w-full max-w-md">{document.s3_key}</p>
            {isLegacyPlaceholder && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                This document used an old simulated S3 link (NoSuchBucket). Please re-upload the PDF file or enter a valid PDF URL below.
              </p>
            )}

            {!isLegacyPlaceholder && document.s3_key && (
              <div className="w-full mb-4 text-left">
                <PdfBlock
                  key={document.s3_key}
                  url={document.s3_key}
                  title={document.title || 'PDF Preview'}
                  requireFullScroll={false}
                  heightClass="h-64"
                />
              </div>
            )}

            <div className="flex gap-2 max-w-md mx-auto w-full mb-3">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <button
                onClick={() => saveMutation.mutate({ docUrl: url })}
                disabled={!url || saveMutation.isPending}
                className="h-9 px-4 text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors"
              >
                Update
              </button>
            </div>

            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1.5"
            >
              {isUploading ? (
                <><Loader2 size={14} className="animate-spin" /> Uploading new PDF ({uploadProgress}%)...</>
              ) : (
                <><FileUp size={14} /> Replace with Uploaded PDF File</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
