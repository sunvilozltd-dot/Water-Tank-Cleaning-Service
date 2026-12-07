import React, { useState } from 'react';
import { ProjectItem } from '../../types';
import { Plus, Edit2, Trash2, Layers, AlertTriangle, ExternalLink, ShieldCheck, ShieldAlert } from 'lucide-react';
import { ProjectModal } from './ProjectModal';
import { isPublicPublishedCaseStudy } from '../../utils/portfolioStore';

interface PortfolioTabProps {
  projects: ProjectItem[];
  onSaveProject: (project: ProjectItem) => Promise<{ success: boolean; error?: string } | void> | void;
  onDeleteProject: (id: string) => Promise<{ success: boolean; error?: string } | void> | void;
}

export const PortfolioTab: React.FC<PortfolioTabProps> = ({
  projects,
  onSaveProject,
  onDeleteProject
}) => {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<ProjectItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleEdit = (proj: ProjectItem) => {
    setSelectedProject(proj);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setSelectedProject(null);
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await onDeleteProject(projectToDelete.id);
    setDeleting(false);
    if (res && res.success === false) {
      setDeleteError(res.error || 'কেস স্টাডি মুছে ফেলা যায়নি।');
      return;
    }
    setProjectToDelete(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-400" />
            <span>Real Case Studies &amp; Before/After Proofs</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800/60 font-semibold">
              {projects.length}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            সম্পন্ন কাজের প্রকৃত বিফোর/আফটার ছবি ও কেস স্টাডি ম্যানেজ করুন। কেবল Published এবং Customer Consent প্রাপ্ত কাজই পাবলিক সাইটে দৃশ্যমান হবে।
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow transition-colors cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Add Case Study</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-slate-900 border border-dashed border-slate-700 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-white">এখনো কোনো বাস্তব কেস স্টাডি যোগ করা হয়নি</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            ভুয়া বা স্টক ছবি ছাড়া কেবল প্রকৃত সম্পন্ন কাজের আগে-পরের ছবি, এলাকা, সমস্যা ও ফলাফল দিয়ে নতুন কেস স্টাডি যোগ করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => {
            const isLive = isPublicPublishedCaseStudy(proj);
            const beforeSrc = proj.beforeImage || proj.beforeImg || '';
            const afterSrc = proj.afterImage || proj.afterImg || '';
            return (
              <div key={proj.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between shadow-sm hover:border-slate-700 transition-colors">
                <div className="grid grid-cols-2 h-36 bg-slate-950 border-b border-slate-800 relative">
                  <div className="relative overflow-hidden">
                    {beforeSrc ? (
                      <img src={beforeSrc} alt="Before" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-500">No Before</div>
                    )}
                    <span className="absolute top-2 left-2 text-[10px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded">Before</span>
                  </div>
                  <div className="relative overflow-hidden border-l border-slate-800">
                    {afterSrc ? (
                      <img src={afterSrc} alt="After" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-500">No After</div>
                    )}
                    <span className="absolute top-2 left-2 text-[10px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded">After</span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        isLive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-700/50'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-700/50'
                      }`}>
                        {proj.status === 'draft' ? 'DRAFT' : isLive ? 'LIVE' : 'HIDDEN (NO CONSENT)'}
                      </span>
                      <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                        {proj.customerConsentGranted ? (
                          <ShieldCheck className="w-3 h-3 text-cyan-400" />
                        ) : (
                          <ShieldAlert className="w-3 h-3 text-rose-400" />
                        )}
                        <span>{proj.customerConsentGranted ? 'Consent OK' : 'No Consent'}</span>
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-400 block mb-1">
                      {proj.category} • {proj.location || proj.area}
                    </span>
                    <h3 className="font-bold text-white text-sm line-clamp-1">{proj.titleBn || proj.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{proj.workDoneBn || proj.descriptionBn || proj.description}</p>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 font-mono truncate max-w-[140px]">
                      {proj.serviceDate || proj.tankType}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isLive && proj.slug && (
                        <a
                          href={`/portfolio/${proj.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded border border-slate-700 transition-colors"
                          title="View live case study"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEdit(proj)}
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setProjectToDelete(proj)}
                        className="p-1.5 text-rose-400 hover:bg-rose-950/60 rounded border border-rose-900/40 hover:border-rose-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {projectToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-950/80 border border-rose-800 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white">Delete Case Study?</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Are you sure you want to delete <span className="text-white font-semibold">&quot;{projectToDelete.title}&quot;</span>?
                </p>
              </div>
            </div>

            {deleteError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-700 text-rose-200 text-xs">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteError(null);
                  setProjectToDelete(null);
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? 'Deleting...' : 'Yes, Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ProjectModal
          project={selectedProject}
          onClose={() => setIsModalOpen(false)}
          onSave={async (saved) => {
            const res = await onSaveProject(saved);
            if (res && res.success === false) {
              return res;
            }
            setIsModalOpen(false);
            return { success: true };
          }}
        />
      )}
    </div>
  );
};

export default PortfolioTab;
