import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export type ChipTone = "teal" | "success" | "warning" | "error" | "info" | "neutral";

const TONE_MAP: Record<ChipTone, string> = {
  teal: "bg-[#E6F7F7] dark:bg-teal-950/60 text-[#005F5F] border-[#99D5D5] dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800/70",
  success: "bg-emerald-50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800/70",
  warning: "bg-amber-50 text-amber-800 dark:text-amber-200 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/70",
  error: "bg-rose-50 text-rose-800 dark:text-rose-200 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800/70",
  info: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800/70",
  neutral: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
};

export function Chip({
  label,
  tone = "neutral",
  icon,
  onClick,
  active,
  className = "",
}: {
  label: string;
  tone?: ChipTone;
  icon?: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}) {
  const activeStyle = active
    ? "bg-[#008080] text-white border-[#008080] shadow-xs"
    : TONE_MAP[tone];
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 h-9 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${activeStyle} ${
        onClick ? "cursor-pointer active:scale-95" : ""
      } ${className}`}
    >
      {icon}
      <span>{label}</span>
    </Comp>
  );
}

export function ChipGroup<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: {
  items: Array<{ id: T; label: string; badge?: number }>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pr-6 pb-1 ${className}`}>
      {items.map((item) => {
        const isActive = item.id === value;
        return (
          <Chip
            key={item.id}
            active={isActive}
            label={item.badge !== undefined ? `${item.label} (${item.badge})` : item.label}
            onClick={() => onChange(item.id)}
          />
        );
      })}
    </div>
  );
}

export const FilterChip = Chip;
export const SegmentedChips = ChipGroup;

const SOFT_TONE_CLASSES: Record<string, string> = {
  teal: "bg-teal-50 dark:bg-teal-950/60 text-[#008080] dark:text-teal-300",
  green: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  indigo: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300",
  amber: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
};

export function SoftBlock({
  icon,
  title,
  subtitle,
  tone = "teal",
  right,
  onClick,
  className = "",
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  tone?: "teal" | "green" | "indigo" | "amber";
  right?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left flex flex-col gap-3 shadow-xs w-full transition-transform ${
        onClick ? "cursor-pointer active:scale-[0.98]" : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between w-full gap-2">
        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${SOFT_TONE_CLASSES[tone] || SOFT_TONE_CLASSES.teal}`}>
          {icon}
        </div>
        {right}
      </div>
      <div className="min-w-0 w-full">
        <div className="text-[14px] font-semibold text-[var(--text)] whitespace-normal leading-snug">
          {title}
        </div>
        {subtitle && (
          <div className="text-[12px] text-[var(--muted)] whitespace-normal leading-snug mt-0.5">
            {subtitle}
          </div>
        )}
      </div>
    </Comp>
  );
}

export function StatTile({
  icon,
  value,
  label,
  sub,
  tone = "teal",
  onClick,
  className = "",
}: {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
  sub?: React.ReactNode;
  tone?: "teal" | "green" | "indigo" | "amber";
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left flex flex-col items-start gap-2 shadow-xs w-full ${
        onClick ? "cursor-pointer active:scale-[0.98]" : ""
      } ${className}`}
    >
      <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${SOFT_TONE_CLASSES[tone] || SOFT_TONE_CLASSES.teal}`}>
        {icon}
      </div>
      <div className="min-w-0 w-full">
        <div className="text-[20px] font-bold text-[var(--text)] tabular-nums leading-tight">{value}</div>
        <div className="text-[12px] font-medium text-[var(--muted)] whitespace-normal leading-snug mt-0.5">
          {label}
        </div>
        {sub && <div className="text-[11px] text-[var(--muted)] whitespace-normal leading-snug mt-0.5">{sub}</div>}
      </div>
    </Comp>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className = "",
}: {
  tabs: Array<{ id: T; label: string; badge?: number }>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`grid grid-flow-col auto-cols-fr gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
              active
                ? "bg-[#008080] text-white shadow-xs"
                : "text-[var(--text-2)] hover:text-[var(--text)]"
            }`}
          >
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  active ? "bg-white/20 text-white" : "bg-[#E6F7F7] dark:bg-teal-950/60 text-[#005F5F]"
                }`}
              >
                {tab.badge > 99 ? "99+" : tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Keyboard-aware FilterSheet using visualViewport so results & controls stay visible above keyboard.
 */
export function FilterSheet({
  open,
  onClose,
  title = "Filters",
  subtitle,
  icon,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [maxH, setMaxH] = useState<string>("85dvh");
  const [keyboardInset, setKeyboardInset] = useState<number>(0);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sheet-open");

    const update = () => {
      const vv = window.visualViewport;
      const h = vv ? vv.height : window.innerHeight;
      const inset = vv ? Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop))) : 0;
      setMaxH(`${Math.max(240, Math.floor(h - 20))}px`);
      setKeyboardInset(inset);
      const kbOpen = inset > 80 || (vv ? vv.height < window.innerHeight * 0.82 : false);
      document.body.classList.toggle("keyboard-open", kbOpen);
    };
    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove("sheet-open");
      document.body.classList.remove("keyboard-open");
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      style={{ bottom: `${keyboardInset}px` }}
      className="fixed inset-x-0 top-0 z-[130] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: maxH }}
        className="flex flex-col w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] text-gray-900 dark:text-[#F1F5F9] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#273244] px-5 py-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-gray-900 dark:text-[#F1F5F9] truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-gray-500 dark:text-[#94A3B8] truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-[#1E293B] text-gray-500 dark:text-[#CBD5E1] hover:text-gray-800 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">{children}</div>

        {footer && (
          <div className="border-t border-gray-100 dark:border-[#273244] bg-white dark:bg-[#111827] px-5 py-3 shrink-0">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export const BottomSheet = FilterSheet;
