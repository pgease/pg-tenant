import React, { useState } from 'react';
import {
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Users,
  Utensils,
  Sparkle,
  ShieldCheck,
  Camera,
  DoorClosed,
  AlertTriangle,
} from 'lucide-react';
import { BottomSheet } from '../shared/UiKit';

interface SecurityDetails {
  depositAmount?: number;
  depositPaid?: number;
  refundPolicy?: string;
  gateClosingTime?: string;
  cctv?: boolean;
}

interface AmenitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  amenities?: any[];
  facilities?: any[];
  restrictions?: any[];
  security?: SecurityDetails;
}

const getItemName = (item: any): string => {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item.name || item.label || item.title || item.description || '';
};

const getRuleCategoryIcon = (ruleText: string) => {
  const lower = ruleText.toLowerCase();
  if (lower.includes('gate') || lower.includes('time') || lower.includes('curfew') || lower.includes('night') || lower.includes('pm') || lower.includes('am')) {
    return <Clock className="h-4 w-4 text-amber-600" />;
  }
  if (lower.includes('visitor') || lower.includes('guest') || lower.includes('entry') || lower.includes('friend') || lower.includes('male') || lower.includes('female')) {
    return <Users className="h-4 w-4 text-indigo-600" />;
  }
  if (lower.includes('food') || lower.includes('cook') || lower.includes('mess') || lower.includes('kitchen') || lower.includes('dining')) {
    return <Utensils className="h-4 w-4 text-emerald-600" />;
  }
  if (lower.includes('clean') || lower.includes('trash') || lower.includes('garbage') || lower.includes('wash')) {
    return <Sparkle className="h-4 w-4 text-teal-600" />;
  }
  if (lower.includes('smoke') || lower.includes('alcohol') || lower.includes('drink') || lower.includes('drug') || lower.includes('loud') || lower.includes('damage')) {
    return <AlertTriangle className="h-4 w-4 text-rose-600" />;
  }
  return <ShieldAlert className="h-4 w-4 text-amber-600" />;
};

export const AmenitiesModal: React.FC<AmenitiesModalProps> = ({
  isOpen,
  onClose,
  amenities = [],
  facilities = [],
  restrictions = [],
  security,
}) => {
  const [activeTab, setActiveTab] = useState<'amenities' | 'rules' | 'security'>('amenities');

  if (!isOpen) return null;

  const rawAmenities = Array.isArray(amenities) ? amenities : [];
  const rawFacilities = Array.isArray(facilities) ? facilities : [];
  const rawRestrictions = Array.isArray(restrictions) ? restrictions : [];

  const displayAmenities = [...rawAmenities, ...rawFacilities]
    .map(getItemName)
    .filter(Boolean);

  const displayRules = rawRestrictions
    .map(getItemName)
    .filter(Boolean);

  const depositAmount = security?.depositAmount ?? 0;
  const depositPaid = security?.depositPaid ?? 0;
  const gateClosingTime = security?.gateClosingTime || 'Not specified by owner';
  const refundPolicy = security?.refundPolicy || 'No refund policy added by the owner yet.';
  const hasCctv = typeof security?.cctv === 'boolean' ? security.cctv : null;

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="House Rules & Security"
      subtitle="Living guidelines, facilities & security policy"
      icon={
        <div className="h-9 w-9 rounded-2xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-primary dark:text-teal-300 font-bold shrink-0">
          <Sparkles className="h-5 w-5" />
        </div>
      }
    >
      {/* Tab Selector */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-gray-100 dark:border-[#273244] bg-[var(--surface-2)]/70 dark:bg-[#1E293B] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('amenities')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-all ${
            activeTab === 'amenities'
              ? 'bg-white dark:bg-[#111827] text-primary dark:text-teal-300 shadow-xs'
              : 'text-brandText-muted dark:text-[#94A3B8] hover:text-brandText dark:hover:text-[#F1F5F9]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Amenities ({displayAmenities.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-all ${
            activeTab === 'rules'
              ? 'bg-white dark:bg-[#111827] text-amber-700 dark:text-amber-300 shadow-xs'
              : 'text-brandText-muted dark:text-[#94A3B8] hover:text-brandText dark:hover:text-[#F1F5F9]'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          <span>Rules ({displayRules.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-all ${
            activeTab === 'security'
              ? 'bg-white dark:bg-[#111827] text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-brandText-muted dark:text-[#94A3B8] hover:text-brandText dark:hover:text-[#F1F5F9]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Security</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="space-y-3">
        {/* 1. Amenities */}
        {activeTab === 'amenities' && (
          displayAmenities.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 animate-fade-in">
              {displayAmenities.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-2xl border border-gray-100 dark:border-[#273244] bg-white dark:bg-[#1E293B] p-3 shadow-2xs"
                >
                  <div className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-primary dark:text-teal-300 shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-semibold text-brandText dark:text-[#F1F5F9] truncate">{item}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-gray-200 dark:border-[#273244] bg-[var(--surface-2)]/50 dark:bg-[#1E293B]/60 p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
              No amenities added by the owner yet.
            </div>
          )
        )}

        {/* 2. House Rules */}
        {activeTab === 'rules' && (
          displayRules.length > 0 ? (
            <div className="space-y-2.5 animate-fade-in">
              {displayRules.map((rule, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 rounded-2xl border border-gray-100 dark:border-[#273244] bg-white dark:bg-[#1E293B] p-3.5 shadow-2xs"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 shrink-0 mt-0.5">
                    {getRuleCategoryIcon(rule)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-brandText dark:text-[#F1F5F9] leading-relaxed">{rule}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-gray-200 dark:border-[#273244] bg-[var(--surface-2)]/50 dark:bg-[#1E293B]/60 p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
              No PG guidelines added by the owner yet.
            </div>
          )
        )}

        {/* 3. Security & Deposit Policy */}
        {activeTab === 'security' && (
          <div className="space-y-3 animate-fade-in text-xs">
            <div className="rounded-2xl border border-teal-100 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-950/50/40 dark:bg-teal-950/30 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-teal-900 dark:text-teal-200">Security Deposit Status</span>
                <span className="font-bold text-teal-800 dark:text-teal-200 bg-teal-100/80 dark:bg-teal-900/60 px-2 py-0.5 rounded-full text-[11px]">
                  {depositPaid > 0 ? 'Deposit Recorded' : 'Standard Policy'}
                </span>
              </div>
              {depositAmount > 0 && (
                <p className="text-base font-black text-teal-950 dark:text-teal-100">
                  ₹{depositAmount.toLocaleString('en-IN')}
                </p>
              )}
              <p className="text-[11px] text-teal-800/90 dark:text-teal-200/80 leading-relaxed">
                {refundPolicy}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-gray-100 dark:border-[#273244] bg-white dark:bg-[#1E293B] p-3.5 shadow-2xs flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                  <DoorClosed className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-[#94A3B8] block">Gate Curfew</span>
                  <span className="font-bold text-gray-900 dark:text-[#F1F5F9] text-xs">{gateClosingTime}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-100 dark:border-[#273244] bg-white dark:bg-[#1E293B] p-3.5 shadow-2xs flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-700 dark:text-blue-300 shrink-0">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-[#94A3B8] block">CCTV Surveillance</span>
                  <span className="font-bold text-gray-900 dark:text-[#F1F5F9] text-xs">
                    {hasCctv === true ? 'Available' : hasCctv === false ? 'Not installed' : 'Not specified by owner'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
