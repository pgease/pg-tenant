import React, { useState, useEffect } from 'react';
import {
  MessageSquareWarning,
  Plus,
  ArrowLeft,
  Clock,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { tenantService, type Complaint } from '../services/tenantService';
import { ListSkeleton } from '../components/ui/ListSkeleton';
import { InlineError } from '../components/ui/InlineError';
import { useAuth } from '../context/AuthContext';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { toast, toastError } from '../components/ui/use-toast';
import { BottomSheet, Chip, ChipGroup } from '../components/shared/UiKit';

const CATEGORIES = [
  'All',
  'Plumbing',
  'Electrical',
  'Housekeeping',
  'WiFi / Network',
  'Food & Mess',
  'Air Conditioning',
  'Security & Gate',
  'Other',
];

function normalizeComplaintStatus(status?: string | null): string {
  const s = String(status ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'in_progress' || s === 'inprogress' || s === 'started') return 'in_progress';
  if (s === 'resolved' || s === 'closed' || s === 'done') return 'resolved';
  return 'open';
}

export const ComplaintsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLinkedTenant } = useAuth();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showRaiseForm, setShowRaiseForm] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Form state
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Plumbing');
  const [priority, setPriority] = useState('medium');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [loadError, setLoadError] = useState(false);

  const loadComplaints = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      if (isAuthenticated) {
        const list = await tenantService.getComplaints();
        setComplaints(list);
      }
    } catch (err) {
      console.error('Failed to load complaints:', err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
  }, [isAuthenticated]);

  useEffect(() => {
    const cid = searchParams.get('complaintId');
    if (!cid) return;
    const match = complaints.find((c) => c.id === cid);
    if (match) {
      setSelectedComplaint(match);
      setTimeout(() => {
        document.getElementById(`complaint-card-${cid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    } else if (isAuthenticated && !loading) {
      import('../services/apiClient').then(({ apiClient }) =>
        apiClient
          .get<Complaint>(`/tenants/complaints/${cid}`)
          .then((res) => {
            if (res.data?.id) {
              setComplaints((prev) => (prev.some((p) => p.id === res.data.id) ? prev : [res.data, ...prev]));
              setSelectedComplaint(res.data);
            }
          })
          .catch(() => {}),
      );
    }
  }, [searchParams, complaints, isAuthenticated, loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast({
        title: 'Missing Information',
        description: 'Please enter both subject and description.',
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl: string | undefined = undefined;
      if (selectedFile) {
        setUploadingPhoto(true);
        photoUrl = await tenantService.uploadPhoto(selectedFile);
        setUploadingPhoto(false);
      }

      const normalizedPriority = String(priority || 'medium').toLowerCase();
      const validPriority = ['low', 'medium', 'high'].includes(normalizedPriority)
        ? normalizedPriority
        : 'medium';

      const created = await tenantService.raiseComplaint({
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority: validPriority,
        photoUrl,
      });

      if (created && (created.id || created.subject)) {
        setComplaints((prev) => [
          {
            ...created,
            id: created.id || `temp-${Date.now()}`,
            subject: created.subject || subject.trim(),
            description: created.description || description.trim(),
            category: created.category || category,
            priority: created.priority || priority,
            status: created.status || 'pending',
            createdAt: created.createdAt || new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setSuccessMsg('Complaint registered successfully! The property manager has been notified.');
      setSubject('');
      setDescription('');
      setSelectedFile(null);
      setShowRaiseForm(false);
      await loadComplaints();
      toast({
        title: 'Complaint Registered',
        description: 'The property manager has been notified.',
        variant: 'success',
      });
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err: any) {
      const apiMsg = Array.isArray(err?.response?.data?.message)
        ? err.response.data.message.join(', ')
        : err?.response?.data?.message || err?.message;
      toastError(err, apiMsg || 'Failed to submit complaint. Please try again.');
    } finally {
      setSubmitting(false);
      setUploadingPhoto(false);
    }
  };

  const filtered = complaints.filter((c) => {
    if (selectedCategory === 'All') return true;
    return c.category?.toLowerCase() === selectedCategory.toLowerCase();
  });

  return (
    <div className="space-y-4 pt-1 pb-6 animate-fade-in">
      {/* Top Navigation Bar */}
      <div className="page-toolbar flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="page-back flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={loadComplaints}
            className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-2)] hover:bg-gray-50 active:scale-95 transition-all"
            title="Refresh Complaints"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowRaiseForm(!showRaiseForm)}
            className="flex items-center gap-1 rounded-xl bg-primary px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-primary-dark active:scale-95 transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showRaiseForm ? 'View Complaints' : 'New Complaint'}</span>
          </button>
        </div>
      </div>

      <PullToRefresh onRefresh={loadComplaints} className="space-y-4">
      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Raise Complaint Form */}
      {showRaiseForm ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3.5">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
            <MessageSquareWarning className="h-5 w-5 text-primary" />
            <h3 className="text-sm font-bold text-[var(--text)]">Raise a Maintenance Issue</h3>
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--text-2)] block mb-2">Issue Category</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c !== 'All').map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#008080] text-white border-[#008080]'
                        : 'bg-[var(--surface-2)] text-[var(--text-2)] border-[var(--border)] hover:border-[#008080]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-bold text-[var(--text-2)]">Subject</label>
              <span className={`text-[10px] tabular-nums font-mono ${subject.length >= 100 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                {subject.length}/100
              </span>
            </div>
            <input
              type="text"
              maxLength={100}
              placeholder="e.g. Bathroom tap leaking, WiFi router blinking red"
              value={subject}
              onChange={(e) => setSubject(e.target.value.slice(0, 100))}
              className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text)] placeholder:text-gray-400 focus:border-primary focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-2)] block mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs font-medium text-[var(--text)] focus:border-primary focus:bg-white focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--text-2)] block mb-1">Upload Photo (Optional)</label>
              <label className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 bg-[var(--surface-2)] px-3 py-2 text-xs font-medium text-[var(--text-2)] cursor-pointer hover:bg-gray-100">
                <Upload className="h-3.5 w-3.5 text-[var(--muted)]" />
                <span className="truncate">{selectedFile ? selectedFile.name : 'Choose Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-bold text-[var(--text-2)]">Description</label>
              <span className={`text-[10px] tabular-nums font-mono ${description.length >= 254 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                {description.length}/254
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={254}
              placeholder="Provide specific details such as room area, how long the issue has persisted, etc."
              value={description}
              onFocus={(e) => setTimeout(() => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 200)}
              onChange={(e) => setDescription(e.target.value.slice(0, 254))}
              className="w-full rounded-xl border border-[var(--border)] p-3 text-xs font-medium text-[var(--text)] placeholder:text-gray-400 focus:border-primary focus:outline-none"
              required
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowRaiseForm(false)}
              className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-xs font-bold text-[var(--text-2)] hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingPhoto}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-bold text-white shadow-sm hover:bg-primary-dark disabled:opacity-50"
            >
              {(submitting || uploadingPhoto) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{uploadingPhoto ? 'Uploading photo...' : submitting ? 'Submitting...' : 'Submit Complaint'}</span>
            </button>
          </div>
        </form>
      ) : (
        /* Complaints Feed */
        <div className="space-y-3">
          {/* Category Filter Chips */}
          <ChipGroup
            items={CATEGORIES.map((cat) => ({ id: cat, label: cat }))}
            value={selectedCategory}
            onChange={(cat) => setSelectedCategory(cat)}
          />

          {loading ? (
            <div className="space-y-2">
              <ListSkeleton rows={3} />
              <p className="text-center text-xs font-medium text-[var(--muted)]">Loading complaints...</p>
            </div>
          ) : loadError ? (
            <InlineError message="Could not load complaints." onRetry={loadComplaints} />
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-10 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-primary">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text)]">No Complaints Filed</h3>
              <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
                {isLinkedTenant
                  ? 'Your room has no active complaints. If anything requires fixing, tap New Complaint above.'
                  : 'Sign in to an active PG stay to file and track maintenance complaints.'}
              </p>
              <button
                onClick={() => setShowRaiseForm(true)}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary-dark"
              >
                Raise a Complaint
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((item) => {
                const normStatus = normalizeComplaintStatus(item.status);
                const borderAccent =
                  normStatus === 'resolved'
                    ? 'border-l-4 border-l-emerald-500'
                    : normStatus === 'in_progress'
                    ? 'border-l-4 border-l-sky-500'
                    : 'border-l-4 border-l-amber-500';
                const isHighlighted = searchParams.get('complaintId') === item.id;
                return (
                <div
                  id={`complaint-card-${item.id}`}
                  key={item.id}
                  onClick={() => setSelectedComplaint(item)}
                  className={`rounded-2xl border border-gray-100 dark:border-[#273244] ${borderAccent} ${
                    isHighlighted ? 'ring-2 ring-[#008080]' : ''
                  } bg-white dark:bg-[#111827] p-4 shadow-sm space-y-2.5 cursor-pointer active:scale-[0.99] transition-transform`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-gray-100 dark:bg-[#1E293B] px-2 py-0.5 text-[10px] font-bold text-gray-600 dark:text-[#CBD5E1]">
                          {item.category || 'General'}
                        </span>
                        {item.ticketNumber && (
                          <span className="text-[10px] font-semibold text-gray-400 dark:text-[#94A3B8]">
                            #{item.ticketNumber}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-brandText dark:text-[#F1F5F9] mt-1">{item.subject}</h4>
                    </div>

                    <Chip
                      label={
                        normStatus === 'resolved'
                          ? 'Resolved'
                          : normStatus === 'in_progress'
                          ? 'In Progress'
                          : 'Pending'
                      }
                      tone={
                        normStatus === 'resolved'
                          ? 'success'
                          : normStatus === 'in_progress'
                          ? 'info'
                          : 'warning'
                      }
                    />
                  </div>

                  <p className="text-xs text-gray-600 dark:text-[#CBD5E1] leading-relaxed">{item.description}</p>

                  {/* Status Timeline (Raised -> In Progress -> Resolved) with timestamps */}
                  {(() => {
                    const hist: any[] = Array.isArray((item as any).statusHistory) ? (item as any).statusHistory : [];
                    const findTs = (targets: string[]) => {
                      const entry = hist.find((h) => targets.includes(normalizeComplaintStatus(h.toStatus || h.status)));
                      return entry?.createdAt
                        ? new Date(entry.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })
                        : null;
                    };
                    const raisedTs = item.createdAt
                      ? new Date(item.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })
                      : null;
                    const progTs = findTs(['in_progress']);
                    const resTs = findTs(['resolved']);
                    return (
                      <div className="grid grid-cols-3 gap-1 pt-1 text-[10px] text-gray-500 dark:text-[#94A3B8]">
                        <div>
                          <span className="font-semibold text-teal-700 dark:text-teal-300 block">Raised</span>
                          {raisedTs && <span className="text-[9px] opacity-80">{raisedTs}</span>}
                        </div>
                        <div className="text-center">
                          <span className={normStatus === 'in_progress' || normStatus === 'resolved' ? 'font-semibold text-sky-700 dark:text-sky-300 block' : 'opacity-50 block'}>
                            In Progress
                          </span>
                          {progTs && <span className="text-[9px] opacity-80">{progTs}</span>}
                        </div>
                        <div className="text-right">
                          <span className={normStatus === 'resolved' ? 'font-semibold text-emerald-700 dark:text-emerald-300 block' : 'opacity-50 block'}>
                            Resolved
                          </span>
                          {resTs && <span className="text-[9px] opacity-80">{resTs}</span>}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Owner Remarks */}
                  {(item as any).remarks && (
                    <div className="rounded-xl border border-teal-200/70 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-950/50/70 dark:bg-teal-950/40 px-3 py-2 text-xs text-teal-950 dark:text-teal-200">
                      <span className="font-bold">Owner: </span>
                      <span>{(item as any).remarks}</span>
                    </div>
                  )}

                  {item.photoUrl && (
                    <a
                      href={item.photoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      <ImageIcon className="h-3 w-3" />
                      <span>View Attached Photo</span>
                    </a>
                  )}

                  <div className="flex items-center justify-between border-t border-gray-50 pt-2 text-[10px] text-[var(--muted)]">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(item.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="uppercase font-bold tracking-wider">
                      {String(item.priority || 'medium').toLowerCase() === 'urgent' ? 'HIGH' : item.priority} Priority
                    </span>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Complaint Detail + Full Status History Sheet */}
      <BottomSheet
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        title={selectedComplaint?.subject || 'Complaint Details'}
        subtitle={
          selectedComplaint
            ? `${selectedComplaint.category || 'General'}${selectedComplaint.ticketNumber ? ` · #${selectedComplaint.ticketNumber}` : ''}`
            : undefined
        }
      >
        {selectedComplaint && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Chip
                label={
                  selectedComplaint.status === 'resolved' || selectedComplaint.status === 'closed'
                    ? 'Resolved'
                    : selectedComplaint.status === 'in_progress'
                    ? 'In Progress'
                    : 'Pending'
                }
                tone={
                  selectedComplaint.status === 'resolved' || selectedComplaint.status === 'closed'
                    ? 'success'
                    : selectedComplaint.status === 'in_progress'
                    ? 'info'
                    : 'warning'
                }
              />
              <span className="text-[11px] font-bold uppercase text-gray-400 dark:text-[#94A3B8]">
                {String(selectedComplaint.priority || 'medium').toLowerCase() === 'urgent'
                  ? 'HIGH'
                  : selectedComplaint.priority}{' '}
                Priority
              </span>
            </div>

            <p className="text-xs text-gray-700 dark:text-[#CBD5E1] leading-relaxed">
              {selectedComplaint.description}
            </p>

            {(selectedComplaint as any).remarks && (
              <div className="rounded-xl border border-teal-200/70 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-950/50/70 dark:bg-teal-950/40 px-3 py-2.5 text-xs text-teal-950 dark:text-teal-200">
                <span className="font-bold">Owner Remark: </span>
                <span>{(selectedComplaint as any).remarks}</span>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-[#94A3B8]">
                Status History
              </h4>
              {Array.isArray((selectedComplaint as any).statusHistory) &&
              (selectedComplaint as any).statusHistory.length > 0 ? (
                <div className="relative pl-4 space-y-3 border-l-2 border-[#008080]/30 dark:border-teal-700/50 ml-1.5">
                  {(selectedComplaint as any).statusHistory.map((h: any, idx: number) => {
                    const st = String(h.toStatus || h.status || 'open').replace(/_/g, ' ');
                    return (
                      <div key={idx} className="relative text-xs">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#008080] ring-2 ring-white dark:ring-[#111827]" />
                        <div className="rounded-xl border border-gray-100 dark:border-[#273244] bg-gray-50 dark:bg-[#1E293B] px-3 py-2 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold capitalize text-gray-900 dark:text-[#F1F5F9]">
                              {st}
                            </span>
                            <span className="text-[10px] text-gray-400 dark:text-[#94A3B8]">
                              {h.createdAt ? new Date(h.createdAt).toLocaleString('en-IN') : ''}
                            </span>
                          </div>
                          {h.changedBy && (
                            <p className="text-[10px] text-gray-500 dark:text-[#94A3B8]">
                              Updated by {h.changedBy}
                            </p>
                          )}
                          {h.remark && (
                            <p className="text-[11px] text-gray-700 dark:text-[#CBD5E1] bg-white dark:bg-[#111827] rounded-lg px-2.5 py-1.5 border border-gray-100 dark:border-[#273244]">
                              {h.remark}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-gray-100 dark:border-[#273244] bg-gray-50 dark:bg-[#1E293B] px-3 py-2.5 text-xs text-gray-500 dark:text-[#94A3B8]">
                  Raised on {new Date(selectedComplaint.createdAt).toLocaleString('en-IN')}
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
      </PullToRefresh>
    </div>
  );
};
