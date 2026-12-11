import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  ArrowLeft,
  AlertCircle,
  Loader2,
  RefreshCw,
  Coffee,
  Sun,
  Moon,
  UtensilsCrossed,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tenantService } from '../services/tenantService';
import { useAuth } from '../context/AuthContext';
import { PullToRefresh } from '../components/common/PullToRefresh';

export interface DayOption {
  dayOfWeek: number; // 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday
  dayName: string;
  shortName: string;
}

export const DAYS_MAP: DayOption[] = [
  { dayOfWeek: 1, dayName: 'Monday', shortName: 'Mon' },
  { dayOfWeek: 2, dayName: 'Tuesday', shortName: 'Tue' },
  { dayOfWeek: 3, dayName: 'Wednesday', shortName: 'Wed' },
  { dayOfWeek: 4, dayName: 'Thursday', shortName: 'Thu' },
  { dayOfWeek: 5, dayName: 'Friday', shortName: 'Fri' },
  { dayOfWeek: 6, dayName: 'Saturday', shortName: 'Sat' },
  { dayOfWeek: 0, dayName: 'Sunday', shortName: 'Sun' },
];

interface MealSlotInfo {
  menuText: string;
  items: string[];
  startTime: string | null;
  endTime: string | null;
  timeRange: string;
}

interface DayMenuInfo {
  dayName: string;
  dayOfWeek: number;
  breakfast: MealSlotInfo;
  lunch: MealSlotInfo;
  dinner: MealSlotInfo;
}

/**
 * Converts 24-hour time "08:00" to readable 12-hour "8:00 AM"
 */
function formatTime12h(timeStr?: string | null): string {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return timeStr;
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm}`;
}

/**
 * Normalizes raw meal data from API into structured MealSlotInfo
 */
function parseMealSlot(mealRaw: any, defaultRange: string): MealSlotInfo {
  if (!mealRaw) {
    return {
      menuText: '',
      items: [],
      startTime: null,
      endTime: null,
      timeRange: defaultRange,
    };
  }

  let menuText = '';
  let startTime: string | null = null;
  let endTime: string | null = null;

  if (typeof mealRaw === 'string') {
    menuText = mealRaw.trim();
  } else if (Array.isArray(mealRaw)) {
    menuText = mealRaw.join(', ').trim();
  } else if (typeof mealRaw === 'object') {
    menuText = String(mealRaw.menu || mealRaw.items || mealRaw.name || '').trim();
    startTime = mealRaw.startTime ? String(mealRaw.startTime).trim() : null;
    endTime = mealRaw.endTime ? String(mealRaw.endTime).trim() : null;
  }

  // Split menu into discrete items by comma, newline, bullet points, or semicolons
  const items = menuText
    ? menuText
        .split(/[\r\n,;•]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const timeRange =
    startTime && endTime
      ? `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`
      : defaultRange;

  return {
    menuText,
    items,
    startTime,
    endTime,
    timeRange,
  };
}

export const DiningPage: React.FC = () => {
  const navigate = useNavigate();
  const { propertyDetails } = useAuth();

  const [scheduleData, setScheduleData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Active day selection: default to current day (0=Sunday, 1=Monday, ... 4=Thursday, etc.)
  const todayDayOfWeek = new Date().getDay();
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(todayDayOfWeek);

  const loadDining = async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const res = await tenantService.getDiningSchedule();
      setScheduleData(res);
    } catch (err) {
      console.warn('Failed to load dining schedule:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadDining();
  }, []);

  const currentDayOption = useMemo(() => {
    return DAYS_MAP.find((d) => d.dayOfWeek === selectedDayOfWeek) || DAYS_MAP[0];
  }, [selectedDayOfWeek]);

  /**
   * Resolves the menu for the selected day from the API data
   */
  const currentDayMenu = useMemo<DayMenuInfo>(() => {
    const defaultSchedule: DayMenuInfo = {
      dayName: currentDayOption.dayName,
      dayOfWeek: currentDayOption.dayOfWeek,
      breakfast: parseMealSlot(null, '08:30 AM – 09:30 AM'),
      lunch: parseMealSlot(null, '01:00 PM – 02:30 PM'),
      dinner: parseMealSlot(null, '08:00 PM – 10:00 PM'),
    };

    if (!scheduleData) return defaultSchedule;

    // Normalize schedule list from various backend envelope shapes
    const rawList = Array.isArray(scheduleData)
      ? scheduleData
      : Array.isArray(scheduleData?.schedule)
      ? scheduleData.schedule
      : Array.isArray(scheduleData?.data?.schedule)
      ? scheduleData.data.schedule
      : Array.isArray(scheduleData?.data)
      ? scheduleData.data
      : null;

    if (rawList && rawList.length > 0) {
      // Find item where dayOfWeek matches (0=Sun, 1=Mon, ..., 4=Thu, 5=Fri, 6=Sat) or dayName matches
      const found = rawList.find(
        (item: any) =>
          Number(item.dayOfWeek) === currentDayOption.dayOfWeek ||
          String(item.dayName || '').toLowerCase() === currentDayOption.dayName.toLowerCase(),
      );

      if (found) {
        return {
          dayName: currentDayOption.dayName,
          dayOfWeek: found.dayOfWeek ?? currentDayOption.dayOfWeek,
          breakfast: parseMealSlot(found.breakfast, '08:30 AM – 09:30 AM'),
          lunch: parseMealSlot(found.lunch, '01:00 PM – 02:30 PM'),
          dinner: parseMealSlot(found.dinner, '08:00 PM – 10:00 PM'),
        };
      }
    } else if (scheduleData?.schedule && typeof scheduleData.schedule === 'object') {
      const found =
        scheduleData.schedule[currentDayOption.dayName] ||
        scheduleData.schedule[currentDayOption.dayName.toLowerCase()] ||
        scheduleData.schedule[currentDayOption.dayOfWeek];

      if (found) {
        return {
          dayName: currentDayOption.dayName,
          dayOfWeek: currentDayOption.dayOfWeek,
          breakfast: parseMealSlot(found.breakfast, '08:30 AM – 09:30 AM'),
          lunch: parseMealSlot(found.lunch, '01:00 PM – 02:30 PM'),
          dinner: parseMealSlot(found.dinner, '08:00 PM – 10:00 PM'),
        };
      }
    }

    return defaultSchedule;
  }, [scheduleData, currentDayOption]);

  const mealSlots = [
    {
      type: 'Breakfast',
      icon: Coffee,
      slot: currentDayMenu.breakfast,
      color: 'border-amber-200 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
      badgeBg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-200',
    },
    {
      type: 'Lunch',
      icon: Sun,
      slot: currentDayMenu.lunch,
      color: 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200',
      badgeBg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-200',
    },
    {
      type: 'Dinner',
      icon: Moon,
      slot: currentDayMenu.dinner,
      color: 'border-indigo-200 bg-indigo-50 text-indigo-800',
      badgeBg: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    },
  ];

  return (
    <div className="space-y-4 pt-1 pb-6 animate-fade-in">
      {/* Header bar */}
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
            type="button"
            onClick={() => loadDining(true)}
            disabled={isRefreshing}
            className="p-1.5 rounded-full text-[var(--muted)] hover:text-brandText hover:bg-gray-100 transition-colors"
            title="Refresh Menu"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-primary' : ''}`} />
          </button>
          <span className="max-w-[48vw] truncate rounded-full bg-teal-50 dark:bg-teal-950/50 px-3 py-1 text-xs font-bold text-primary">
            {propertyDetails?.property?.name || 'Mess Dining'}
          </span>
        </div>
      </div>

      <PullToRefresh onRefresh={() => loadDining(true)} className="space-y-4">

      {/* Days of Week Selector Carousel */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {DAYS_MAP.map((day) => {
          const isSelected = selectedDayOfWeek === day.dayOfWeek;
          const isToday = day.dayOfWeek === todayDayOfWeek;
          return (
            <button
              key={day.dayOfWeek}
              type="button"
              onClick={() => setSelectedDayOfWeek(day.dayOfWeek)}
              className={`flex-shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all tap-target flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-primary text-white shadow-sm'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:bg-gray-50'
              }`}
            >
              <span>{day.dayName}</span>
              {isToday && (
                <span
                  className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                  }`}
                >
                  Today
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Meal Slots Feed */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] space-y-2">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-xs text-[var(--muted)] font-medium">Loading food menu from PG manager...</p>
        </div>
      ) : (
        <div className="space-y-3">
          {mealSlots.map((slot) => {
            const hasItems = slot.slot.items.length > 0;
            const Icon = slot.icon;
            const isServingNow = (() => {
              const now = new Date();
              const nowMins = now.getHours() * 60 + now.getMinutes();
              const parseTime = (t: string): number | null => {
                const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
                if (!m) return null;
                let h = parseInt(m[1], 10);
                const min = parseInt(m[2] || '0', 10);
                const mer = (m[3] || '').toUpperCase();
                if (mer === 'PM' && h < 12) h += 12;
                if (mer === 'AM' && h === 12) h = 0;
                return h * 60 + min;
              };
              const parts = String(slot.slot.timeRange || '').split(/\s*[-–to]+\s*/i);
              if (parts.length === 2) {
                const start = parseTime(parts[0]);
                const end = parseTime(parts[1]);
                if (start !== null && end !== null) {
                  return end < start
                    ? nowMins >= start || nowMins <= end
                    : nowMins >= start && nowMins <= end;
                }
              }
              if (slot.type === 'Breakfast') return nowMins >= 7 * 60 && nowMins < 10 * 60 + 30;
              if (slot.type === 'Lunch') return nowMins >= 12 * 60 && nowMins < 15 * 60;
              return nowMins >= 19 * 60 && nowMins <= 22 * 60;
            })();

            return (
              <div
                key={slot.type}
                className={`rounded-2xl border p-4 shadow-xs space-y-2.5 transition-all ${
                  isServingNow
                    ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA]/60 dark:bg-[#0F766E]/15 ring-1 ring-[#0F766E]/20 dark:ring-[#2DD4BF]/25'
                    : 'border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-xl px-2.5 py-1 text-xs font-bold flex items-center gap-1.5 border ${slot.color}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {slot.type}
                    </span>
                    {isServingNow && (
                      <span className="rounded-full bg-[#0F766E] dark:bg-[#2DD4BF] px-2 py-0.5 text-[10px] font-bold text-white dark:text-[#0B1220]">
                        Serving now
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-[var(--muted)] font-medium">
                    <Clock className="h-3 w-3 text-[var(--muted)]" />
                    {slot.slot.timeRange}
                  </span>
                </div>

                {hasItems ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {slot.slot.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text)] border border-[var(--border)] hover:border-gray-200 transition-colors"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                ) : slot.slot.menuText ? (
                  <p className="text-xs font-medium text-[var(--text)] pt-1 pl-0.5">
                    {slot.slot.menuText}
                  </p>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#273244] bg-[#F8FAFC] dark:bg-[#1F2937]/60 px-3 py-2.5">
                    <UtensilsCrossed className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      Menu not added yet
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mess Guidelines */}
      <div className="rounded-2xl bg-[var(--surface-2)] p-4 border border-[var(--border)] space-y-2 text-xs text-[var(--text-2)]">
        <h4 className="font-bold text-[var(--text)] flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4 text-primary" />
          Mess Rules & Timings
        </h4>
        <ul className="list-disc list-inside space-y-1 text-[11px] text-[var(--muted)]">
          <li>Please inform the mess manager 2 hours before meal time if skipping.</li>
          <li>Outside food is permitted only in designated dining areas.</li>
          <li>Utensils must be placed on the return rack after dining.</li>
        </ul>
      </div>
      </PullToRefresh>
    </div>
  );
};
