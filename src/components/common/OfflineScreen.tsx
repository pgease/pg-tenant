import React from 'react';
import { WifiOff, RotateCw } from 'lucide-react';

interface OfflineScreenProps {
  onRetry: () => void;
}

export const OfflineScreen: React.FC<OfflineScreenProps> = ({ onRetry }) => {
  return (
    <div className="sticky top-0 z-50 w-full bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate font-medium">You&apos;re offline — showing cached data</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-100 shrink-0"
      >
        <RotateCw className="h-3 w-3" />
        Retry
      </button>
    </div>
  );
};
