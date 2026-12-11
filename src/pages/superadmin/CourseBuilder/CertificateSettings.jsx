import React, { useState, useCallback, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import debounce from "lodash/debounce";

const resolveValidityMonths = (value) => {
  if (value === null || value === undefined || value === "") return 12;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 12;
};

export default function CertificateSettings({ course, setSaveStatus }) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    certificate_enabled: course.certificate_enabled ?? true,
    certificate_title: course.certificate_title || "",
    expiry_months: resolveValidityMonths(course.expiry_months),
    auto_issue: course.auto_issue ?? true,
  });
  const syncedDefaultCourseIdRef = useRef(null);

  const updateMutation = useMutation({
    mutationFn: (data) => apiClient.patch(`/templates/${course.id}`, data),
    onMutate: () => setSaveStatus("saving"),
    onSuccess: (res) => {
      setSaveStatus("saved");
      queryClient.setQueryData(['template', course.id], (old) => {
        if (!old) return res.data;
        return {
          ...old,
          data: {
            ...old.data,
            ...res.data.data
          }
        };
      });
    },
    onError: () => setSaveStatus("error")
  });

  const buildPayload = (data) => {
    const payload = {
      certificate_enabled: Boolean(data.certificate_enabled),
      certificate_title: data.certificate_title ?? "",
      auto_issue: Boolean(data.auto_issue),
    };
    if (data.expiry_months !== "" && data.expiry_months !== null && data.expiry_months !== undefined) {
      const parsed = Math.trunc(Number(data.expiry_months));
      if (Number.isFinite(parsed) && parsed >= 1) {
        payload.expiry_months = parsed;
      }
    }
    return payload;
  };

  const debouncedSave = useCallback(
    debounce((data) => {
      updateMutation.mutate(buildPayload(data));
    }, 600),
    [course.id]
  );

  // Sync local state when switching to a different course template
  useEffect(() => {
    setFormData({
      certificate_enabled: course.certificate_enabled ?? true,
      certificate_title: course.certificate_title || "",
      expiry_months: resolveValidityMonths(course.expiry_months),
      auto_issue: course.auto_issue ?? true,
    });
  }, [course.id]);

  // Persist the UI default (12 months) if legacy template has null/undefined in DB
  useEffect(() => {
    if (
      course?.id &&
      (course.expiry_months === null || course.expiry_months === undefined) &&
      syncedDefaultCourseIdRef.current !== course.id
    ) {
      syncedDefaultCourseIdRef.current = course.id;
      updateMutation.mutate({ expiry_months: 12 });
    }
  }, [course?.id, course?.expiry_months]);

  // Flush any pending save if the user switches tabs or clicks Publish immediately
  useEffect(() => {
    return () => {
      debouncedSave.flush();
    };
  }, [debouncedSave]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let newValue = type === 'checkbox' ? checked : value;

    if (name === 'expiry_months') {
      newValue = value === "" ? "" : Math.max(0, Math.trunc(Number(value)));
    }

    const newFormData = { ...formData, [name]: newValue };
    setFormData(newFormData);

    // Defer backend save while the numeric input is temporarily cleared mid-typing
    if (name === 'expiry_months' && (newValue === "" || Number(newValue) < 1)) {
      return;
    }

    setSaveStatus("saving");
    debouncedSave(newFormData);
  };

  const handleExpiryBlur = () => {
    const current = formData.expiry_months;
    if (current === "" || !Number.isFinite(Number(current)) || Number(current) < 1) {
      const normalized = resolveValidityMonths(course.expiry_months);
      const nextData = { ...formData, expiry_months: normalized };
      setFormData(nextData);
      setSaveStatus("saving");
      debouncedSave(nextData);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Certificate Settings</h2>
        <p className="text-sm text-slate-500 mt-1">Configure the certificate issued upon course completion.</p>
      </div>

      <div className="card p-6 space-y-6 shadow-sm border border-slate-200">

        {/* Enable Certificate Toggle */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <label className="block text-sm font-semibold text-slate-900">Enable Certificate</label>
            <p className="text-xs text-slate-500 mt-0.5">Learners will receive a certificate when they pass this course.</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              name="certificate_enabled"
              checked={formData.certificate_enabled}
              onChange={handleChange}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
          </label>
        </div>

        {formData.certificate_enabled && (
          <div className="space-y-6 pt-2 animate-fade-in">
            {/* Certificate Title */}
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700">Certificate Title (Optional)</label>
              <p className="text-xs text-slate-500 mb-2">If left blank, the course title will be used on the certificate.</p>
              <input
                type="text"
                name="certificate_title"
                value={formData.certificate_title}
                onChange={handleChange}
                placeholder="e.g. Certificate of Achievement in First Aid"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all"
              />
            </div>

            {/* Expiry Period */}
            <div className="space-y-1.5 max-w-sm">
              <label className="block text-sm font-semibold text-slate-700">Valid For (Months)</label>
              <p className="text-xs text-slate-500 mb-2">Number of months the issued certificate remains valid after completion.</p>
              <div className="relative">
                <input
                  type="number"
                  name="expiry_months"
                  value={formData.expiry_months}
                  onChange={handleChange}
                  onBlur={handleExpiryBlur}
                  min="1"
                  step="1"
                  className="w-full pl-3 pr-20 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                  Months
                </div>
              </div>
            </div>

            {/* Auto-issue Toggle */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <div>
                <label className="block text-sm font-semibold text-slate-900">Auto-issue Certificate</label>
                <p className="text-xs text-slate-500 mt-0.5">Automatically generate and email the certificate upon course completion.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="auto_issue"
                  checked={formData.auto_issue}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
