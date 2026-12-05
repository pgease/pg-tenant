import React, { useState } from 'react';
import { Wifi, Copy, Check, Shield, Eye, EyeOff } from 'lucide-react';
import { BottomSheet } from '../shared/UiKit';

interface WifiModalProps {
  isOpen: boolean;
  onClose: () => void;
  wifiData: {
    ssid?: string;
    password?: string;
    details?: string;
  } | null;
}

export const WifiModal: React.FC<WifiModalProps> = ({ isOpen, onClose, wifiData }) => {
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const ssid = wifiData?.ssid || null;
  const password = wifiData?.password || null;

  const copyPassword = () => {
    if (!password) return;
    navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="Floor Wi-Fi Credentials"
      subtitle="High-Speed Resident Internet"
      icon={
        <div className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-primary font-bold shrink-0">
          <Wifi className="h-4 w-4" />
        </div>
      }
    >
        {/* Content */}
        <div className="space-y-5">
          {ssid ? (
            <>
              <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-gradient-to-br from-primary-50 to-teal-50/50 border border-teal-100 text-center">
                <div className="h-16 w-16 rounded-full bg-[var(--surface)] flex items-center justify-center text-primary shadow-sm mb-3">
                  <Wifi className="h-8 w-8" />
                </div>
                <span className="text-xs font-semibold text-[var(--muted)]">Network Name (SSID)</span>
                <p className="text-lg font-black text-[var(--text)] tracking-tight">{ssid}</p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                      Wi-Fi Password
                    </span>
                    <span className="text-base font-mono font-bold text-[var(--text)]">
                      {password ? (showPassword ? password : '••••••••••••') : 'Open Network'}
                    </span>
                  </div>

                  {password && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="rounded-lg bg-[var(--surface)] p-2 text-[var(--muted)] border border-[var(--border)] hover:bg-gray-100"
                        title={showPassword ? 'Hide Password' : 'Show Password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={copyPassword}
                        className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white shadow-md shadow-primary/20 hover:bg-primary-dark active:scale-95 transition-all tap-target"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>

                {wifiData?.details && (
                  <p className="text-[11px] text-[var(--muted)] border-t border-gray-200/60 pt-2">
                    {wifiData.details}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="p-6 text-center space-y-2 rounded-2xl bg-[var(--surface-2)] border border-dashed border-[var(--border)]">
              <Wifi className="h-10 w-10 text-gray-300 mx-auto" />
              <p className="text-xs font-bold text-[var(--text)]">Your PG hasn't added Wi-Fi details yet</p>
              <p className="text-[11px] text-[var(--muted)]">
                Contact your property caretaker to obtain the network name and access key.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/50 p-3 flex items-center gap-2 border border-teal-100/60">
            <Shield className="h-4 w-4 text-primary flex-shrink-0" />
            <p className="text-[11px] text-[var(--muted)] leading-tight">
              Please do not share resident Wi-Fi with outside visitors to keep network speeds optimal.
            </p>
          </div>
        </div>
    </BottomSheet>
  );
};
