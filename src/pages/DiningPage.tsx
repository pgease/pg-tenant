import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  RefreshCw,
  Coffee,
  Sun,
  Moon,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { tenantService } from '../services/tenantService';
import { useAuth } from '../context/AuthContext';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { InlineError } from '../components/ui/InlineError';
import { MascotEmptyState } from '../components/common/MascotEmptyState';

export interface DayOption {
  dayOfWeek: number; // 0=Sunday, 1=Monday, ..., 6=Saturday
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

type MealFilter = 'all' | 'breakfast' | 'lunch' | 'dinner';

interface MealSlotInfo {
  menuText: string;
  items: string[];
  startTime: string | null;
  endTime: string | null;
  timeRange: string;
}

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
 * Normalizes raw meal data from API into structured MealSlotInfo without invented default times.
 */
function parseMealSlot(mealRaw: any): MealSlotInfo {
  if (!mealRaw) {
    return {
      menuText: '',
      items: [],
      startTime: null,
      endTime: null,
      timeRange: '',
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

  const items = menuText
    ? menuText
        .split(/[\r\n,;•]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const timeRange =
    startTime && endTime ? `${formatTime12h(startTime)} – ${formatTime12h(endTime)}` : '';

  return {
    menuText,
    items,
    startTime,
    endTime,
    timeRange,
  };
}

function checkIsServingNow(slot: MealSlotInfo): boolean {
  if (!slot.startTime || !slot.endTime) return false;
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

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const start = parseTime(slot.startTime);
  const end = parseTime(slot.endTime);
  if (start === null || end === null) return false;
  return end < start ? nowMins >= start || nowMins <= end : nowMins >= start && nowMins <= end;
}

function resolveDayEntry(scheduleData: any, day: DayOption): any {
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
    return rawList.find(
      (item: any) =>
        Number(item.dayOfWeek) === day.dayOfWeek ||
        String(item.dayName || '').toLowerCase() === day.dayName.toLowerCase(),
    );
  }

  if (scheduleData?.schedule && typeof scheduleData.schedule === 'object') {
    return (
      scheduleData.schedule[day.dayName] ||
      scheduleData.schedule[day.dayName.toLowerCase()] ||
      scheduleData.schedule[day.dayOfWeek]
    );
  }

  return null;
}

export const DiningPage: React.FC = () => {
  const { propertyDetails } = useAuth();

  const [scheduleData, setScheduleData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [mealFilter, setMealFilter] = useState<MealFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const todayDayOfWeek = useMemo(() => new Date().getDay(), []);
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(todayDayOfWeek);

  const loadDining = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    setError(null);
    try {
      const res = await tenantService.getDiningSchedule();
      setScheduleData(res);
    } catch {
      setError('Could not load the food menu right now.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadDining();
  }, []);

  const currentDayOption = useMemo(
    () => DAYS_MAP.find((d) => d.dayOfWeek === selectedDayOfWeek) || DAYS_MAP[0],
    [selectedDayOfWeek],
  );

  const hasAnyMenuInWeek = useMemo(() => {
    if (!scheduleData) return false;
    return DAYS_MAP.some((day) => {
      const entry = resolveDayEntry(scheduleData, day);
      if (!entry) return false;
      const b = parseMealSlot(entry.breakfast);
      const l = parseMealSlot(entry.lunch);
      const d = parseMealSlot(entry.dinner);
      return Boolean(b.items.length || l.items.length || d.items.length || b.menuText || l.menuText || d.menuText);
    });
  }, [scheduleData]);

  const currentDayMenu = useMemo(() => {
    const found = resolveDayEntry(scheduleData, currentDayOption);
    return {
      breakfast: parseMealSlot(found?.breakfast),
      lunch: parseMealSlot(found?.lunch),
      dinner: parseMealSlot(found?.dinner),
    };
  }, [scheduleData, currentDayOption]);

  const mealSlots = useMemo(
    () => [
      {
        id: 'breakfast' as const,
        type: 'Breakfast',
        icon: Coffee,
        slot: currentDayMenu.breakfast,
        badgeTone:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
      },
      {
        id: 'lunch' as const,
        type: 'Lunch',
        icon: Sun,
        slot: currentDayMenu.lunch,
        badgeTone:
          'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800/70',
      },
      {
        id: 'dinner' as const,
        type: 'Dinner',
        icon: Moon,
        slot: currentDayMenu.dinner,
        badgeTone:
          'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
      },
    ],
    [currentDayMenu],
  );

  const selectedDayHasDishes = useMemo(
    () => mealSlots.some((m) => m.slot.items.length > 0 || Boolean(m.slot.menuText)),
    [mealSlots],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleMeals = useMemo(() => {
    return mealSlots
      .filter((m) => mealFilter === 'all' || m.id === mealFilter)
      .map((m) => {
        const dishes = m.slot.items.length > 0 ? m.slot.items : m.slot.menuText ? [m.slot.menuText] : [];
        const filteredDishes = normalizedQuery
          ? dishes.filter((dish) => dish.toLowerCase().includes(normalizedQuery))
          : dishes;
        return {
          ...m,
          dishes: filteredDishes,
          isServingNow: selectedDayOfWeek === todayDayOfWeek && checkIsServingNow(m.slot),
        };
      })
      .filter((m) => m.dishes.length > 0 || (mealFilter !== 'all' && m.id === mealFilter));
  }, [mealSlots, mealFilter, normalizedQuery, selectedDayOfWeek, todayDayOfWeek]);

  return (
    <div className="space-y-4 pt-1 pb-8 animate-fade-in">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight truncate">
            Food Menu
          </h1>
          {propertyDetails?.property?.name && (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
              {propertyDetails.property.name}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadDining(true)}
          disabled={isLoading || isRefreshing}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8] hover:text-[#008080] transition-colors shrink-0"
          aria-label="Refresh food menu"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <PullToRefresh onRefresh={() => loadDining(true)} className="space-y-3.5">
        {error && <InlineError message={error} onRetry={() => loadDining(false)} />}

        {isLoading ? (
          <div className="space-y-3">
            <div className="flex gap-2 overflow-hidden">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-9 w-20 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse shrink-0"
                />
              ))}
            </div>
            <div className="h-11 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          </div>
        ) : !error && !hasAnyMenuInWeek ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-2">
            <MascotEmptyState
              title="Food menu unavailable"
              message="Your owner has not published a food menu yet"
            />
          </div>
        ) : !error ? (
          <>
            {/* Weekday Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {DAYS_MAP.map((day) => {
                const isSelected = selectedDayOfWeek === day.dayOfWeek;
                const isToday = todayDayOfWeek === day.dayOfWeek;
                return (
                  <button
                    key={day.dayOfWeek}
                    type="button"
                    onClick={() => {
                      setSelectedDayOfWeek(day.dayOfWeek);
                      setSearchQuery('');
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all shrink-0 ${
                      isSelected
                        ? 'bg-[#008080] text-white shadow-xs'
                        : 'bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#273244] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[#1F2937]'
                    }`}
                  >
                    <span>{day.shortName}</span>
                    {isToday && (
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-white/25 text-white'
                            : 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                        }`}
                      >
                        Today
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {!selectedDayHasDishes ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-2">
                <MascotEmptyState
                  title={`No menu added for ${currentDayOption.dayName}`}
                  message={`No meals have been published for ${currentDayOption.dayName} yet.`}
                />
              </div>
            ) : (
              <>
                {/* Search Field (only shown when the day has dishes) */}
                <div className="relative">
                  <Search className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${currentDayOption.dayName}'s dishes...`}
                    className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#008080]/25"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Meal Filter Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setMealFilter('all')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border whitespace-nowrap transition-colors shrink-0 ${
                      mealFilter === 'all'
                        ? 'bg-[#008080] text-white border-[#008080]'
                        : 'bg-white dark:bg-[#111827] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-[#273244]'
                    }`}
                  >
                    All Meals
                  </button>

                  {mealSlots.map((slot) => {
                    const Icon = slot.icon;
                    const active = mealFilter === slot.id;
                    const servingNow =
                      selectedDayOfWeek === todayDayOfWeek && checkIsServingNow(slot.slot);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setMealFilter(slot.id)}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border whitespace-nowrap transition-colors shrink-0 ${
                          active
                            ? 'bg-[#008080] text-white border-[#008080]'
                            : slot.badgeTone
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{slot.type}</span>
                        {slot.slot.timeRange && (
                          <span className={`text-[10px] ${active ? 'text-white/85' : 'opacity-80'}`}>
                            · {slot.slot.timeRange}
                          </span>
                        )}
                        {servingNow && (
                          <span className="ml-0.5 h-2 w-2 rounded-full bg-emerald-400 shrink-0" title="Serving now" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Clean Dish Sections */}
                {visibleMeals.length === 0 ? (
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-6 text-center space-y-1.5">
                    <UtensilsCrossed className="h-6 w-6 mx-auto text-[#94A3B8]" />
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      No dishes match &ldquo;{searchQuery}&rdquo;
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleMeals.map((slot) => {
                      const Icon = slot.icon;
                      return (
                        <section
                          key={slot.id}
                          className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                            slot.isServingNow
                              ? 'border-[#008080] dark:border-[#2DD4BF] bg-[#F0FDFA]/70 dark:bg-[#0F766E]/15'
                              : 'border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${slot.badgeTone}`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{slot.type}</span>
                              </span>
                              {slot.isServingNow && (
                                <span className="rounded-full bg-[#008080] dark:bg-[#2DD4BF] px-2 py-0.5 text-[10px] font-bold text-white dark:text-[#0B1220]">
                                  Serving now
                                </span>
                              )}
                            </div>

                            {slot.slot.timeRange && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] shrink-0">
                                <Clock className="h-3 w-3" />
                                <span>{slot.slot.timeRange}</span>
                              </span>
                            )}
                          </div>

                          {slot.dishes.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {slot.dishes.map((dish, idx) => (
                                <span
                                  key={`${slot.id}-${idx}`}
                                  className="rounded-xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                                >
                                  {dish}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                              No {slot.type.toLowerCase()} items added for {currentDayOption.dayName}.
                            </p>
                          )}
                        </section>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        ) : null}
      </PullToRefresh>
    </div>
  );
};
