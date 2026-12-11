import React, { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  UploadCloud,
  Link as LinkIcon,
  Trash2,
  Eye,
  Download,
  Loader2,
  Plus,
} from "lucide-react";
import { apiClient } from "@/api/apiClient";
import { toast } from "@/components/ui/use-toast";
import { uploadFileInChunks, resolveMediaUrl } from "@/lib/chunkedUpload";
import HandbookReaderModal from "@/components/course/HandbookReaderModal";

function formatBytes(bytes) {
  if (!bytes || typeof bytes !== "number") return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function getFileTypeLabel(filenameOrUrl) {
  const clean = String(filenameOrUrl || "").split("?")[0].toLowerCase();
  if (clean.endsWith(".pdf")) return "PDF";
  if (clean.endsWith(".docx")) return "DOCX";
  if (clean.endsWith(".doc")) return "DOC";
  if (clean.endsWith(".txt")) return "TXT";
  return "LINK";
}

function createResourceId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `res_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function ResourcesTab({ course, setSaveStatus }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [handbookTitle, setHandbookTitle] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewResource, setPreviewResource] = useState(null);

  const resources = Array.isArray(course?.resources) ? course.resources : [];

  const updateMutation = useMutation({
    mutationFn: (nextResources) =>
      apiClient.patch(`/templates/${course.id}`, { resources: nextResources }),
    onMutate: () => {
      setSaveStatus("saving");
    },
    onSuccess: (res) => {
      setSaveStatus("saved");
      queryClient.setQueryData(["template", course.id], (old) => {
        if (!old) return res.data;
        return {
          ...old,
          data: {
            ...old.data,
            ...res.data.data,
          },
        };
      });
      queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
    onError: (err) => {
      setSaveStatus("error");
      toast({
        title: "Save failed",
        description: err?.response?.data?.message || "Could not update course handbooks.",
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);
    setSaveStatus("saving");

    try {
      const uploaded = await uploadFileInChunks(file, "documents", (pct) => {
        setUploadProgress(pct);
      });

      const fallbackTitle = file.name.replace(/\.[^/.]+$/, "");
      const newResource = {
        id: createResourceId(),
        title: handbookTitle.trim() || fallbackTitle || file.name,
        url: uploaded.url,
        file_type: getFileTypeLabel(file.name),
        file_size: file.size || 0,
        created_at: new Date().toISOString(),
      };

      const nextResources = [...resources, newResource];
      await updateMutation.mutateAsync(nextResources);
      setHandbookTitle("");
      toast({ title: "Handbook added", description: `"${newResource.title}" is now mapped to this course.` });
    } catch (err) {
      setSaveStatus("error");
      toast({
        title: "Upload failed",
        description: err?.response?.data?.message || err?.message || "Could not upload handbook file.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddLink = async (e) => {
    e.preventDefault();
    const trimmedTitle = linkTitle.trim();
    const trimmedUrl = linkUrl.trim();
    if (!trimmedTitle || !trimmedUrl) {
      toast({
        title: "Missing details",
        description: "Please provide both a handbook title and a valid URL.",
        variant: "destructive",
      });
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl) || trimmedUrl.startsWith("/")
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    const newResource = {
      id: createResourceId(),
      title: trimmedTitle,
      url: normalizedUrl,
      file_type: getFileTypeLabel(normalizedUrl),
      created_at: new Date().toISOString(),
    };

    try {
      await updateMutation.mutateAsync([...resources, newResource]);
      setLinkTitle("");
      setLinkUrl("");
      toast({ title: "Handbook link added", description: `"${newResource.title}" mapped to this course.` });
    } catch {
      // handled in mutation onError
    }
  };

  const handleRemove = async (resourceId) => {
    const nextResources = resources.filter((r) => r.id !== resourceId);
    try {
      await updateMutation.mutateAsync(nextResources);
      toast({ title: "Handbook removed" });
    } catch {
      // handled in mutation onError
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Course Resources &amp; Handbooks</h2>
        <p className="text-sm text-slate-500 mt-1">
          Upload handbooks (PDF recommended) or external policy documents mapped to this course. Learners can open and read them from the Resources panel during the course.
        </p>
      </div>

      {/* Upload Handbook File Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Upload Handbook File</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved directly to local server storage for reliable learner reading. Supports PDF, DOC, DOCX, and TXT.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Handbook Title (Optional)
            </label>
            <input
              type="text"
              value={handbookTitle}
              onChange={(e) => setHandbookTitle(e.target.value)}
              placeholder="e.g. Foster Carer Safeguarding Handbook (defaults to file name)"
              className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={uploading || updateMutation.isPending}
            />
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || updateMutation.isPending}
              className="w-full h-10 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
            >
              {uploading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Uploading {uploadProgress}%
                </>
              ) : (
                <>
                  <UploadCloud size={16} /> Choose &amp; Upload File
                </>
              )}
            </button>
          </div>
        </div>

        {uploading && (
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-blue-600 h-full transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}
      </div>

      {/* Add External Link Card */}
      <form
        onSubmit={handleAddLink}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900">Add External Handbook Link</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Optional: link an external guidance page or hosted PDF document.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Title</label>
            <input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="e.g. National Minimum Standards PDF"
              className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={updateMutation.isPending}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Document URL</label>
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.org/handbook.pdf"
              className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={updateMutation.isPending}
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={updateMutation.isPending || !linkTitle.trim() || !linkUrl.trim()}
              className="w-full h-10 px-4 text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-50 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={15} /> Add Link
            </button>
          </div>
        </div>
      </form>

      {/* Mapped Handbooks List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Mapped Handbooks ({resources.length})
            </h3>
          </div>
        </div>

        {resources.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <FileText size={20} />
            </div>
            <p className="text-sm font-semibold text-slate-700">No handbooks added yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload a handbook PDF above so learners can read it in the course Resources panel.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {resources.map((resItem) => {
              const typeLabel = (resItem.file_type || getFileTypeLabel(resItem.url)).toUpperCase();
              const resolvedUrl = resolveMediaUrl(resItem.url);
              const sizeStr = formatBytes(resItem.file_size);

              return (
                <li
                  key={resItem.id}
                  className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      {typeLabel === "LINK" ? <LinkIcon size={18} /> : <FileText size={18} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{resItem.title}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                        <span className="font-bold text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {typeLabel}
                        </span>
                        {sizeStr && <span>{sizeStr}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewResource(resItem)}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Eye size={14} /> Preview
                    </button>
                    {resolvedUrl && (
                      <a
                        href={resolvedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={typeLabel !== "LINK" ? resItem.title || true : undefined}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
                        title="Download / Open"
                      >
                        <Download size={14} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemove(resItem.id)}
                      disabled={updateMutation.isPending}
                      className="h-8 px-2.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-50 inline-flex items-center justify-center transition-colors"
                      title="Remove handbook"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <HandbookReaderModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
      />
    </div>
  );
}
