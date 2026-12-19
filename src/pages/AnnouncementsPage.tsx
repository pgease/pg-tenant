import React, { useState, useEffect } from 'react';
import {
  BellRing,
  Calendar,
  AlertTriangle,
  Info,
  Megaphone,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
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

function formatNoticeDisplayTitle(title?: string | null, message?: string | null): string {
  const rawTitle = String(title || '').trim();
  const hexMatch = rawTitle.match(/^Complaint\s+#[a-f0-9]{6,}\s*(.*)$/i);
  if (hexMatch) {
    const statusPart = hexMatch[1]?.trim() || 'Update';
    const subjMatch = String(message || '').match(/Your complaint regarding\s+"([^"]+)"/i);
    if (subjMatch?.[1]) {
      return `Complaint ${statusPart}: ${subjMatch[1]}`;
    }
    return `Complaint ${statusPart}`;
  }
  return rawTitle || 'Notice';
}

function getPriorityChipClass(priority?: string | null): string {
  const p = String(priority || 'normal').toLowerCase();
  if (p === 'urgent') {
    return 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-[rgba(239,68,68,0.18)] dark:text-[#F87171]';
  }
  if (p === 'high') {
    return 'bg-[#FEF3C7] text-[#92400E] dark:bg-[rgba(245,158,11,0.18)] dark:text-[#FBBF24]';
  }
  return 'bg-[#E6F3F3] text-[#008080] dark:bg-[rgba(20,163,163,0.18)] dark:text-[#2DD4D4]';
}

function getNoticeCategoryChipClass(category?: string | null): string {
  const c = String(category || '').toLowerCase();
  if (c.includes('event')) {
    return 'bg-[#E0F2FE] text-[#0369A1] dark:bg-[rgba(14,165,233,0.18)] dark:text-[#38BDF8]';
  }
  if (c.includes('complaint')) {
    return 'bg-[#FFE4E6] text-[#BE123C] dark:bg-[rgba(244,63,94,0.18)] dark:text-[#FB7185]';
  }
  return 'bg-[#E6F3F3] text-[#008080] dark:bg-[rgba(20,163,163,0.18)] dark:text-[#2DD4D4]';
}

export const AnnouncementsPage: React.FC = () => {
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
    <div className="space-y-4 pt-1 pb-tabbar animate-fade-in">
      <PullToRefresh
        onRefresh={async () => {
          if (!isAuthenticated) return;
          const data = await tenantService.getNotices();
          setNotices(Array.isArray(data) ? data : []);
          setLoadError(false);
        }}
        className="space-y-4"
      >

      {/* Compact PG Ease Teal Intro Card */}
      <div className="rounded-2xl border border-[#008080]/20 bg-gradient-to-br from-[#008080] to-[#005F5F] p-4 text-white shadow-sm space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4.5 w-4.5 text-white/90" />
            <h2 className="text-sm font-bold tracking-tight">Notice Board</h2>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
            {notices.length} {notices.length === 1 ? 'notice' : 'notices'}
          </span>
        </div>
        <p className="text-xs text-white/85 leading-relaxed">
          Official updates, maintenance schedules, and alerts from{' '}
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
                  <div className="flex items-start gap-2 min-w-0">
                    {isUrgent ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="h-4 w-4 text-[#008080] dark:text-teal-300 shrink-0 mt-0.5" />
                    )}
                    <h4 className="text-sm font-bold text-[var(--text)] leading-snug">
                      {formatNoticeDisplayTitle(item.title, item.message || item.description)}
                    </h4>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${getPriorityChipClass(item.priority)}`}
                  >
                    {item.priority || 'Normal'}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-2)] leading-relaxed whitespace-pre-line">
                  {item.message || item.description || ''}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-2)]">
                    <Calendar className="h-3 w-3 text-[#008080]" /> {formattedDate}
                  </span>
                  {item.category && (
                    <span className={`text-[10.5px] font-semibold capitalize px-2.5 py-0.5 rounded-full ${getNoticeCategoryChipClass(item.category)}`}>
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
