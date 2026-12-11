import React, { useState, useEffect } from 'react';
import {
  BellRing,
  ArrowLeft,
  Calendar,
  AlertTriangle,
  Info,
  Megaphone,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { SwipeTabs } from '../components/common/SwipeTabs';
import { tenantService } from '../services/tenantService';
import { ListSkeleton } from '../components/ui/ListSkeleton';
import { InlineError } from '../components/ui/InlineError';
import { useAuth } from '../context/AuthContext';
import { PullToRefresh } from '../components/common/PullToRefresh';

export interface NoticeItem {
  id: string;
  title: string;
  message?: string;
  description?: string;
  category?: string;
  priority?: 'normal' | 'high' | 'urgent';
  createdAt?: string;
  targetType?: string;
}

export const AnnouncementsPage: React.FC = () => {
  const navigate = useNavigate();
  const { noticeId } = useParams<{ noticeId?: string }>();
  const { isAuthenticated, propertyDetails } = useAuth();

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [filter, setFilter] = useState<'all' | 'urgent' | 'general'>('all');

  useEffect(() => {
    if (isAuthenticated) {
      setLoading(true);
      setLoadError(false);
      tenantService
        .getNotices()
        .then((data) => {
          setNotices(Array.isArray(data) ? data : []);
        })
        .catch(() => {
          setNotices([]);
          setLoadError(true);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, retryKey]);

  useEffect(() => {
    if (!loading && noticeId) {
      const el = document.getElementById(`notice-${noticeId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [loading, noticeId]);

  const filtered = notices.filter((n) => {
    if (filter === 'urgent') return n.priority === 'urgent' || n.priority === 'high';
    if (filter === 'general') return n.priority === 'normal' || !n.priority;
    return true;
  });

  return (
    <div className="space-y-4 pt-1 pb-6 animate-fade-in">
      {/* Header */}
      <div className="page-toolbar flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="page-back flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <span className="rounded-full bg-[#E6F3F3] dark:bg-teal-950/60 px-3 py-1 text-xs font-bold text-[#005F5F]">
          PG Notice Board
        </span>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          if (!isAuthenticated) return;
          const data = await tenantService.getNotices();
          setNotices(Array.isArray(data) ? data : []);
          setLoadError(false);
        }}
        className="space-y-4"
      >

      {/* Main Title Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-purple-700 via-indigo-800 to-indigo-950 p-5 text-white shadow-lg space-y-1.5">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-purple-300" />
          <h2 className="text-base font-bold tracking-tight">Property Announcements</h2>
        </div>
        <p className="text-xs text-white/85 leading-relaxed">
          Official announcements, maintenance schedules, and security alerts from{' '}
          {propertyDetails?.property?.name || 'your PG management'}.
        </p>
      </div>

      {/* R5: SwipeTabs */}
      <SwipeTabs
        tabs={[
          { id: 'all', label: 'All', badge: notices.length },
          { id: 'urgent', label: 'Urgent', badge: notices.filter((n) => n.priority === 'urgent' || n.priority === 'high').length },
          { id: 'general', label: 'General', badge: notices.filter((n) => n.priority === 'normal' || !n.priority).length },
        ]}
        value={filter}
        onChange={setFilter}
      >

      {/* Notices List */}
      <div className="space-y-3">
        {loading ? (
          <div className="space-y-2">
            <ListSkeleton rows={3} />
            <p className="text-center text-xs font-medium text-[var(--muted)]">Loading notices...</p>
          </div>
        ) : loadError ? (
          <InlineError message="Could not load notices." onRetry={() => setRetryKey((key) => key + 1)} />
        ) : noticeId && !notices.some((n) => n.id === noticeId) ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-10 text-center space-y-2.5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600">
              <BellRing className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-[var(--text)]">Notice not available</h3>
            <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
              This notice may have been deleted or belongs to a different PG.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-10 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F3F3] dark:bg-teal-950/60 text-[#005F5F]">
              <BellRing className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-[var(--text)]">No Announcements</h3>
            <p className="text-xs text-[var(--muted)]">
              There are no active notices published by your PG owner at this time.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isUrgent = item.priority === 'urgent' || item.priority === 'high';
            const formattedDate = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Recent';

            const isHighlighted = Boolean(noticeId && item.id === noticeId);
            return (
              <div
                key={item.id}
                id={`notice-${item.id}`}
                className={`rounded-2xl border p-4.5 transition-all space-y-2 shadow-xs ${
                  isHighlighted
                    ? 'border-[#008080] ring-2 ring-[#008080]/30 bg-[#E6F7F7] dark:bg-teal-950/60 text-[var(--text)]'
                    : isUrgent
                    ? 'border-[#008080]/30 bg-[#E6F3F3] dark:bg-teal-950/60 text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isUrgent ? (
                      <AlertTriangle className="h-4 w-4 text-[#005F5F] shrink-0" />
                    ) : (
                      <Info className="h-4 w-4 text-[#005F5F] shrink-0" />
                    )}
                    <h4 className="text-sm font-bold text-[var(--text)] leading-snug">{item.title}</h4>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      item.priority === 'urgent'
                        ? 'bg-red-100 dark:bg-red-950/60 text-red-700'
                        : item.priority === 'high'
                        ? 'bg-[#CCE6E6] text-[#005F5F]'
                        : 'bg-[#CCE6E6] text-[#005F5F]'
                    }`}
                  >
                    {item.priority || 'Normal'}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-2)] leading-relaxed whitespace-pre-line">
                  {item.message || item.description || ''}
                </p>

                <div className="flex items-center justify-between pt-1 border-t border-[var(--border)] text-[10px] text-[var(--muted)]">
                  <span className="flex items-center gap-1 font-medium">
                    <Calendar className="h-3 w-3" /> {formattedDate}
                  </span>
                  {item.category && (
                    <span className="font-semibold capitalize text-[#005F5F] bg-[#E6F3F3] dark:bg-teal-950/60 px-2 py-0.5 rounded-md">
                      {item.category}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      </SwipeTabs>
      </PullToRefresh>
    </div>
  );
};
