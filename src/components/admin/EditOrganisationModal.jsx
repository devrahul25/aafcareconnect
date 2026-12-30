import React, { useState, useEffect } from 'react';
import { X, Save, Building2, Mail, Phone } from 'lucide-react';
import { apiClient } from "@/api/apiClient";
import { useQueryClient } from '@tanstack/react-query';
import { refreshCourseData, useCourseAccess } from "@/lib/courseAccess";
import { errorText } from "@/lib/errorText";

export default function EditOrganisationModal({ isOpen, onClose, org, onSave }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    admin_user_id: '',
    admin_email: '',
    phone: '',
    status: 'ACTIVE'
  });
  // The courses ticked by hand, or null while they are as the server has them
  const [courseIds, setCourseIds] = useState(null);
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const { data: courses = [], isLoading: isLoadingCourses, isError: coursesFailed } = useCourseAccess(org?.id, isOpen);
  const checkedIds = courseIds ?? courses.filter(c => c.assigned).map(c => c.id);

  useEffect(() => {
    if (org) {
      setCourseIds(null);
      setError(null);
      setFormData({
        name: org.name || '',
        email: org.email || '',
        admin_user_id: org.users?.[0]?.id || '',
        admin_email: org.users?.[0]?.email || '',
        phone: org.phone || '',
        status: org.status || 'ACTIVE'
      });
    }
  }, [org, isOpen]);

  if (!isOpen || !org) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data } = await apiClient.put(`/organizations/${org.id}`, {
        ...formData,
        // Left out unless changed, so saving a phone number never touches the courses
        ...(courseIds ? { assigned_template_ids: courseIds } : {})
      });
      if (data.success) {
        onSave(data.data);
        if (courseIds) refreshCourseData(queryClient);
        onClose();
      } else {
        setError(data.error || 'Failed to update organisation');
      }
    } catch (err) {
      setError(errorText(err, 'An error occurred while updating.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg my-auto max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0 bg-white">
          <div className="flex items-center gap-2 text-slate-800">
            <Building2 size={20} className="text-blue-600" />
            <h2 className="text-lg font-bold">Edit Organisation</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">
              {error}
            </div>
          )}
          
          <form id="edit-org-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Organisation Name</label>
              <div className="relative">
                <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contact Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="email" 
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all text-sm"
                />
              </div>
            </div>

            {formData.admin_user_id && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Administrator Login Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="email" 
                  name="admin_email"
                  value={formData.admin_email}
                  onChange={handleChange}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all text-sm"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">Changing this changes the email address they sign in with.</p>
            </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
              <div className="relative">
                <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="tel" 
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all text-sm bg-white"
              >
                <option value="ACTIVE">Active</option>
                <option value="TRIAL">Trial</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">Course Access</label>
              <p className="text-xs text-slate-500 mb-3">Tick the courses this organisation can use. Unticking one takes it away from its people, but keeps their progress in case you add it again.</p>
              
              {isLoadingCourses ? (
                <div className="text-sm text-slate-500 py-2">Loading courses...</div>
              ) : (
                <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto pr-2 border border-slate-100 rounded-lg p-2 bg-slate-50/50">
                  {courses.map(course => (
                    <label key={course.id} className="flex items-start gap-3 p-2 rounded-md hover:bg-white bg-white/60 border border-slate-100 cursor-pointer transition-colors">
                      <input 
                        type="checkbox" 
                        className="mt-1 w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                        checked={checkedIds.includes(course.id)}
                        onChange={(e) => {
                          setCourseIds(e.target.checked ? [...checkedIds, course.id] : checkedIds.filter(id => id !== course.id));
                        }}
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-700">{course.title}</p>
                      </div>
                    </label>
                  ))}
                  {courses.length === 0 && (
                    <p className="text-sm text-slate-500 p-2">{coursesFailed ? 'Courses could not be loaded.' : 'No published courses yet.'}</p>
                  )}
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 flex-shrink-0">
          <button 
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 bg-slate-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button 
            type="submit"
            form="edit-org-form"
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-2"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <Save size={16} />
            )}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
