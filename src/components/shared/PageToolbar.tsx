import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface PageToolbarProps {
  title?: string;
  subtitle?: string;
  actions: React.ReactNode;
}

export const PageToolbar: React.FC<PageToolbarProps> = ({
  title,
  subtitle,
  actions,
}) => {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="page-back hidden lg:flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        {(title || subtitle) && (
          <div className="min-w-0 lg:hidden">
            {title && (
              <p className="text-sm font-bold text-[var(--text)] truncate leading-tight">
                {title}
              </p>
            )}
            {subtitle && (
              <p className="text-[11px] font-medium text-[var(--muted)] truncate leading-tight">
                {subtitle}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">{actions}</div>
    </div>
  );
};
