import React, { useState, useEffect } from 'react';
import { Utensils, Clock, Coffee, Sun, Sunset, Moon, Loader2 } from 'lucide-react';
import { BottomSheet } from '../shared/UiKit';
import { tenantService } from '../../services/tenantService';

interface DiningModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEFAULT_MENU: Record<string, { breakfast: string; lunch: string; snacks: string; dinner: string }> = {
  Monday: {
    breakfast: 'Poha, Boiled Eggs / Banana, Tea / Coffee',
    lunch: 'Dal Tadka, Seasonal Veg, Steamed Rice, Roti, Salad',
    snacks: 'Samosa / Biscuits, Ginger Chai',
    dinner: 'Paneer Butter Masala, Jeera Rice, Chapati, Kheer',
  },
  Tuesday: {
    breakfast: 'Idli, Sambar, Coconut Chutney, Tea / Coffee',
    lunch: 'Rajma Masala, Aloo Gobi, Basmati Rice, Phulka',
    snacks: 'Bread Pakora, Hot Tea',
    dinner: 'Egg Curry / Mix Veg, Rice, Roti, Gulab Jamun',
  },
  Wednesday: {
    breakfast: 'Aloo Paratha with Curd & Pickle, Tea',
    lunch: 'Chole Masala, Bhature / Rice, Boondi Raita',
    snacks: 'Veg Cutlet, Tea / Coffee',
    dinner: 'Chicken Curry / Shahi Paneer, Pulao, Paratha',
  },
  Thursday: {
    breakfast: 'Upma, Medu Vada, Sambar, Filter Coffee',
    lunch: 'Kadhi Pakora, Jeera Aloo, Steamed Rice, Roti',
    snacks: 'Pappad / Mixture, Chai',
    dinner: 'Dal Makhani, Veg Biryani, Butter Roti, Ice Cream',
  },
  Friday: {
    breakfast: 'Masala Dosa, Sambhar, Chutney, Tea',
    lunch: 'Veg Biryani / Pulav, Cucumber Raita, Salan',
    snacks: 'Poha / French Fries, Masala Chai',
    dinner: 'Matar Paneer, Tawa Roti, Rice, Fruit Custard',
  },
  Saturday: {
    breakfast: 'Poori Bhaji, Halwa, Tea / Coffee',
    lunch: 'Dal Fry, Bhindi Masala, Steamed Rice, Phulka',
    snacks: 'Onion Pakoda, Hot Tea',
    dinner: 'Special Biryani (Veg/Chicken), Mirchi Ka Salan, Raita',
  },
  Sunday: {
    breakfast: 'Chole Kulche, Sweet Lassi / Tea',
    lunch: 'Special Sunday Thali, Paneer, Dal, Sweet',
    snacks: 'Maggi / Sweet Corn, Tea',
    dinner: 'Light Khichdi, Kadhi, Papad, Pickle, Sweet',
  },
};

export const DiningModal: React.FC<DiningModalProps> = ({ isOpen, onClose }) => {
  const [selectedDay, setSelectedDay] = useState<string>('Monday');
  const [menuData, setMenuData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      const todayIndex = new Date().getDay(); // 0 is Sunday
      const dayName = todayIndex === 0 ? 'Sunday' : DAYS[todayIndex - 1];
      setSelectedDay(dayName);

      setLoading(true);
      tenantService
        .getDiningSchedule()
        .then((res) => {
          if (res && res.schedule) setMenuData(res.schedule);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const dayIndexInWeek = DAYS.indexOf(selectedDay);
  const targetDayOfWeek = selectedDay === 'Sunday' ? 0 : dayIndexInWeek + 1;

  const dayRecord = Array.isArray(menuData)
    ? menuData.find(
        (d: any) =>
          String(d.dayName || '').toLowerCase() === selectedDay.toLowerCase() ||
          Number(d.dayOfWeek) === targetDayOfWeek,
      )
    : menuData?.[selectedDay];

  const fallback = DEFAULT_MENU[selectedDay] || DEFAULT_MENU.Monday;

  const formatMealTime = (meal: any, defaultRange: string) => {
    if (!meal || !meal.startTime || !meal.endTime) return defaultRange;
    const format12h = (t: string) => {
      const match = t.trim().match(/^(\d{1,2}):(\d{2})/);
      if (!match) return t;
      let h = parseInt(match[1], 10);
      const m = match[2];
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h}:${m} ${ampm}`;
    };
    return `${format12h(meal.startTime)} – ${format12h(meal.endTime)}`;
  };

  const getMenuText = (meal: any, fallbackText: string) => {
    if (!meal) return fallbackText;
    if (typeof meal === 'string') return meal.trim() || fallbackText;
    if (typeof meal === 'object') {
      return (meal.menu || meal.name || '').trim() || fallbackText;
    }
    return fallbackText;
  };

  const breakfastText = getMenuText(dayRecord?.breakfast, fallback.breakfast);
  const breakfastTime = formatMealTime(dayRecord?.breakfast, '7:30 AM – 10:00 AM');

  const lunchText = getMenuText(dayRecord?.lunch, fallback.lunch);
  const lunchTime = formatMealTime(dayRecord?.lunch, '12:30 PM – 2:30 PM');

  const snacksText = getMenuText(dayRecord?.snacks, fallback.snacks);
  const snacksTime = formatMealTime(dayRecord?.snacks, '5:00 PM – 6:30 PM');

  const dinnerText = getMenuText(dayRecord?.dinner, fallback.dinner);
  const dinnerTime = formatMealTime(dayRecord?.dinner, '8:00 PM – 10:30 PM');

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="Dining & Food Menu"
      subtitle="Weekly Schedule & Serving Timings"
      icon={
        <div className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-700 font-bold shrink-0">
          <Utensils className="h-4 w-4" />
        </div>
      }
    >
        {/* Days Selector Carousel */}
        <div className="flex overflow-x-auto gap-2 py-2 border-b border-[var(--border)] bg-[var(--surface-2)] rounded-xl px-2 no-scrollbar">
          {DAYS.map((day) => {
            const isSelected = selectedDay === day;
            return (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`flex-shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all tap-target ${
                  isSelected
                    ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                    : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] hover:text-brandText'
                }`}
              >
                {day.slice(0, 3)}
              </button>
            );
          })}
        </div>

        {/* Meals List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {/* Breakfast */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-600 font-bold text-xs">
                    <Coffee className="h-4 w-4" />
                    <span>Breakfast</span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                    <Clock className="h-3 w-3" />
                    {breakfastTime}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text)] pl-6 pt-1">
                  {breakfastText}
                </p>
              </div>

              {/* Lunch */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-primary font-bold text-xs">
                    <Sun className="h-4 w-4" />
                    <span>Lunch</span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                    <Clock className="h-3 w-3" />
                    {lunchTime}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text)] pl-6 pt-1">
                  {lunchText}
                </p>
              </div>

              {/* Evening Snacks */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-700 font-bold text-xs">
                    <Sunset className="h-4 w-4" />
                    <span>Evening Snacks & Chai</span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                    <Clock className="h-3 w-3" />
                    {snacksTime}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text)] pl-6 pt-1">
                  {snacksText}
                </p>
              </div>

              {/* Dinner */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs">
                    <Moon className="h-4 w-4" />
                    <span>Dinner</span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                    <Clock className="h-3 w-3" />
                    {dinnerTime}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text)] pl-6 pt-1">
                  {dinnerText}
                </p>
              </div>
            </>
          )}
        </div>
    </BottomSheet>
  );
};
