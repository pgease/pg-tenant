import React from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { usePullToRefresh } from "../../hooks/usePullToRefresh";

export function PullToRefresh({
  onRefresh,
  disabled = false,
  header,
  children,
  className = "",
}: {
  onRefresh: () => Promise<unknown>;
  disabled?: boolean;
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const { containerRef, pullDistance, isRefreshing, readyToRefresh, statusMessage } =
    usePullToRefresh({
      onRefresh,
      disabled,
    });

  const showIndicator = pullDistance > 6 || isRefreshing || Boolean(statusMessage);

  return (
    <div ref={containerRef} className={`overscroll-y-contain ${className}`}>
      {header}
      {showIndicator && (
        <div
          aria-live="polite"
          style={{
            height: isRefreshing ? 46 : statusMessage ? 36 : Math.min(96, pullDistance),
          }}
          className="flex items-center justify-center overflow-hidden transition-[height] duration-150 ease-out"
        >
          {statusMessage ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium shadow-xs ${
                statusMessage.isError
                  ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800"
                  : "bg-white text-slate-700 border-slate-200 dark:bg-[#111827] dark:text-slate-200 dark:border-[#273244]"
              }`}
            >
              {statusMessage.text}
            </span>
          ) : isRefreshing ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273244] px-3 py-1.5 shadow-xs text-[12px] font-medium text-slate-700 dark:text-slate-200">
              <Loader2 className="h-4 w-4 animate-spin text-[#008080] dark:text-[#2DD4BF]" />
              <span>Refreshing…</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273244] px-3 py-1 text-[11.5px] text-slate-500 dark:text-slate-400 shadow-xs">
              <ArrowDown
                className={`h-3.5 w-3.5 transition-transform duration-150 text-[#008080] dark:text-[#2DD4BF] ${
                  readyToRefresh ? "rotate-180" : ""
                }`}
              />
              <span>{readyToRefresh ? "Release to refresh" : "Pull to refresh"}</span>
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
