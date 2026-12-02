import React, { useState, useEffect } from 'react';
import {
  Building2,
  Wifi,
  FileText,
  Utensils,
  Phone,
  Globe,
  Star,
  Bed,
  MapPin,
  CreditCard,
  MessageSquareWarning,
  Users,
  Calendar,
  ShieldCheck,
  X,
  Keyboard,
  Package,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  Moon,
  BellRing,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AmenitiesModal } from '../components/my-pg/AmenitiesModal';
import { TenantInventoryModal } from '../components/inventory/TenantInventoryModal';
import { AgreementsKycModal } from '../components/my-pg/AgreementsKycModal';
import { RentPaymentModal } from '../components/my-pg/RentPaymentModal';
import { tenantService, type RentCollectionDetails } from '../services/tenantService';

export const MyPgPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isAuthenticated,
    isLinkedTenant,
    propertyDetails,
    checkTenancy,
  } = useAuth();

  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showAgreementsKycModal, setShowAgreementsKycModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [rentDues, setRentDues] = useState<RentCollectionDetails | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [linking, setLinking] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Wi-Fi card state
  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [wifiCopied, setWifiCopied] = useState(false);

  const fetchDues = () => {
    if (isLinkedTenant) {
      tenantService
        .getRentDues()
        .then((d) => {
          if (d) setRentDues(d);
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    fetchDues();
  }, [isLinkedTenant]);

  // Derived Dynamic Data for Linked PG
  const propertyName = propertyDetails?.property?.name || 'Active PG Stay';
  const propertyAddress = propertyDetails?.property?.address || propertyDetails?.property?.cityName || '';
  const roomNumber = propertyDetails?.room?.roomNumber ? `Room ${propertyDetails.room.roomNumber}` : '';
  const bedNumber =
    propertyDetails?.bed?.bedNumber ||
    propertyDetails?.roomTenant?.bedNumberOnAssignment ||
    (propertyDetails as any)?.bedNumber;
  const roomAndBedLabel = roomNumber ? `${roomNumber}${bedNumber ? ` · Bed ${bedNumber}` : ''}` : '';

  const monthlyRent = Number(
    rentDues?.lineItems?.rent?.amount ??
    propertyDetails?.roomTenant?.rentAmount ??
    (propertyDetails?.roomTenant as any)?.monthlyRent ??
    propertyDetails?.room?.monthlyRent ??
    0
  );

  const securityDeposit = Number(
    rentDues?.lineItems?.securityDeposit?.amount ??
    propertyDetails?.roomTenant?.securityDeposit ??
    (propertyDetails?.roomTenant as any)?.depositAmount ??
    propertyDetails?.room?.securityDeposit ??
    0
  );

  const balanceDue = rentDues?.summary?.balanceDue !== undefined
    ? Number(rentDues.summary.balanceDue)
    : rentDues?.summary?.totalPayable !== undefined
    ? Number(rentDues.summary.totalPayable)
    : rentDues?.payable !== undefined
    ? Number(rentDues.payable)
    : Number(rentDues?.totalPayable || 0);

  const isRentPaid = Boolean(
    rentDues?.lineItems?.rent?.isPaid ||
    (rentDues?.summary?.rentDue !== undefined && rentDues.summary.rentDue === 0)
  );

  const isSecurityPaid = Boolean(
    rentDues?.lineItems?.securityDeposit?.isPaid ||
    (propertyDetails?.roomTenant as any)?.isSecurityPaid
  );

  const otherDuesList = Array.isArray(rentDues?.lineItems?.miscellaneous?.otherDues)
    ? rentDues.lineItems.miscellaneous.otherDues
    : [];

  const mapsUrl =
    (propertyDetails?.property as any)?.googleMapsUrl ||
    (propertyAddress
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${propertyName} ${propertyAddress}`)}`
      : '');

  // Owner details (TW-12)
  const owner = (propertyDetails as any)?.owner || {
    name: propertyDetails?.property?.ownerName || 'Property Owner',
    phone: propertyDetails?.property?.contactNumber,
  };
  const rawOwnerPhone = owner?.phone || owner?.mobileContactNumber || propertyDetails?.property?.contactNumber;
  const cleanOwnerPhone = rawOwnerPhone ? String(rawOwnerPhone).replace(/[^0-9]/g, '').slice(-10) : '';

  // Staff list (TW-12)
  const staffList = Array.isArray(propertyDetails?.staff)
    ? propertyDetails.staff.filter((s: any) => !s.isMainOwner)
    : [];

  // Amenities list (TW-12) — case-insensitive exact deduplication + alias map
  const rawAmenities: any[] = [
    ...(Array.isArray(propertyDetails?.amenities) ? propertyDetails.amenities : []),
    ...(Array.isArray(propertyDetails?.facilities) ? propertyDetails.facilities : []),
  ];
  const displayAmenities = (() => {
    const ALIAS_MAP: Record<string, string> = {
      'cctv surveillance': 'CCTV',
      'cctv cameras': 'CCTV',
      'cctv camera': 'CCTV',
      'wi-fi': 'WiFi',
      'high speed wifi': 'WiFi',
      'high-speed wifi': 'WiFi',
      'air conditioning': 'AC',
      'air conditioner': 'AC',
      'power back up': 'Power Backup',
      'power backup': 'Power Backup',
      'ro water': 'RO Drinking Water',
      'drinking water': 'RO Drinking Water',
    };
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of rawAmenities) {
      const text = String(typeof raw === 'string' ? raw : raw?.name || raw?.label || '').trim();
      if (text.length < 2 || /^(test|dummy|asdf|na|n\/a)$/i.test(text)) continue;
      const canonical = ALIAS_MAP[text.toLowerCase()] || text;
      const key = canonical.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(canonical);
      }
    }
    return result;
  })();

  // Wi-Fi details (TW-09)
  const wifi = propertyDetails?.wifi || null;
  const wifiSsid = wifi?.ssid || null;
  const wifiPassword = wifi?.password || null;

  const handleCopyWifi = () => {
    if (!wifiPassword) return;
    navigator.clipboard.writeText(wifiPassword);
    setWifiCopied(true);
    setTimeout(() => setWifiCopied(false), 2000);
  };

  const handleManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      setInviteError('Please enter a valid invite code or property code');
      return;
    }
    setLinking(true);
    setInviteError(null);
    try {
      await checkTenancy();
      const linkedCode = String((propertyDetails as any)?.property?.propertyCode || '').toUpperCase();
      if (isLinkedTenant && (!linkedCode || linkedCode === code)) {
        setShowInviteModal(false);
      } else {
        setInviteError('Invalid invite code. Ask your PG manager to add your mobile number or share the valid PG code.');
      }
    } catch {
      setInviteError('Could not verify invite code. Please check with your PG manager.');
    } finally {
      setLinking(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="pt-12 pb-16 text-center space-y-4 animate-fade-in">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-teal-50 text-[#008080] shadow-sm border border-teal-100">
          <Building2 className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">Sign In to View Your PG Stay</h2>
          <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto leading-relaxed">
            Please log in with your registered phone number to view your room, roommates, food menu and Wi-Fi.
          </p>
        </div>
        <div className="flex gap-2.5 justify-center max-w-xs mx-auto pt-2">
          <button
            onClick={() => navigate('/login')}
            className="flex-1 rounded-xl bg-[#008080] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#005F5F] transition-all"
          >
            Sign In with OTP
          </button>
          <button
            onClick={() => navigate('/search')}
            className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-bold text-[#1F2937] shadow-sm hover:bg-gray-50 transition-all"
          >
            Explore PGs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-1 pb-6 animate-fade-in">
      {/* Amenities & Security Modal */}
      <AmenitiesModal
        isOpen={showSecurityModal}
        onClose={() => setShowSecurityModal(false)}
        amenities={propertyDetails?.amenities}
        facilities={propertyDetails?.facilities}
        restrictions={propertyDetails?.restrictions}
        security={(propertyDetails as any)?.security}
      />

      {/* Manual Invite Code Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="h-5 w-5 text-[#008080]" />
                <h3 className="text-sm font-bold text-gray-900">Enter Invite Code</h3>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">
              Enter the PG property code (e.g. PROP-...) shared by your hostel manager.
            </p>

            <form onSubmit={handleManualLink} className="space-y-3">
              <input
                type="text"
                maxLength={24}
                placeholder="e.g. PROP-..."
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.slice(0, 20).toUpperCase())}
                autoFocus
                className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-900 placeholder:text-gray-400 focus:border-[#008080] focus:outline-none uppercase tracking-widest text-center"
              />

              {inviteError && (
                <p className="text-xs font-semibold text-red-500 text-center">{inviteError}</p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linking || !inviteCode.trim()}
                  className="flex-1 rounded-xl bg-[#008080] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#006b6b] disabled:opacity-50"
                >
                  {linking ? 'Linking...' : 'Join Property'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* SCENARIO 1: Tenant is LINKED to an active PG -> Show Full PG Hub   */}
      {/* ------------------------------------------------------------------ */}
      {isAuthenticated && isLinkedTenant ? (
        <div className="space-y-5">
          {/* Linked Stay Hero Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#008080] via-[#006b6b] to-[#004d4d] p-5 text-white shadow-xl shadow-[#008080]/20 space-y-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold backdrop-blur-md">
                <span>Active Stay</span>
              </span>
              {roomAndBedLabel && (
                <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold backdrop-blur-md">
                  {roomAndBedLabel}
                </span>
              )}
            </div>

            <div>
              <h2 className="text-xl font-black tracking-tight">{propertyName}</h2>
              {propertyAddress && (
                <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
                  <p className="flex items-center gap-1 text-xs text-white/80">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                    <span className="break-anywhere">{propertyAddress}</span>
                  </p>

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-teal-100 hover:bg-white/25 transition-all"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open in Maps</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Inner Rent & Outstanding Breakdown Card */}
            <div className="rounded-2xl bg-white p-4 text-gray-900 shadow-sm space-y-3">
              <div className="grid grid-cols-2 gap-3 pb-2.5 border-b border-gray-100">
                {/* 1. Monthly Rent (Contracted) */}
                <div>
                  <span className="text-[11px] font-semibold text-gray-500 block">Monthly Rent</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-base font-black text-gray-900">
                      ₹{monthlyRent.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] font-medium text-gray-400">/mo</span>
                  </div>
                  <div className="mt-1">
                    {isRentPaid ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        <span>Paid</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200/80 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <AlertCircle className="h-3 w-3 text-rose-600" />
                        <span>Unpaid</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Outstanding Balance / Dues */}
                <div className="border-l border-gray-100 pl-3">
                  <span className="text-[11px] font-semibold text-gray-500 block">
                    {balanceDue > 0 ? 'Pending Dues' : 'Current Dues'}
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className={`text-base font-black ${balanceDue > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      ₹{balanceDue.toLocaleString('en-IN')}
                    </span>
                    {balanceDue > 0 && <span className="text-[10px] font-bold text-rose-500">due</span>}
                  </div>
                  <div className="mt-1">
                    {balanceDue > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#E6F3F3] border border-[#008080]/30 px-2 py-0.5 text-[10px] font-bold text-[#005F5F]">
                        <Clock className="h-3 w-3 text-[#005F5F]" />
                        <span>Action Required</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        <span>Cleared</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Itemized extra dues (Wifi, Laundry, Joining fee, etc.) if any pending */}
              {otherDuesList.length > 0 && balanceDue > 0 && (
                <div className="pt-1 pb-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5 flex items-center justify-between">
                    <span>Due Breakdown</span>
                    <span>{otherDuesList.length} item{otherDuesList.length === 1 ? '' : 's'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {otherDuesList.map((d: any, i: number) => (
                      <span
                        key={d.id || i}
                        className="inline-flex items-center gap-1 rounded-md bg-rose-50/70 border border-rose-200/70 px-2 py-0.5 text-[10px] font-medium text-rose-900"
                      >
                        <span className="text-gray-600">{d.title || d.dueType}:</span>
                        <span className="font-bold text-rose-700">₹{Number(d.amount).toLocaleString('en-IN')}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Sub-bar: Security Deposit & Action Button */}
              <div className="flex flex-col items-stretch gap-3 border-t border-gray-100 pt-3 min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span className="font-semibold text-gray-700">Deposit:</span>
                  <span className="font-bold text-gray-900">₹{securityDeposit.toLocaleString('en-IN')}</span>
                  {securityDeposit > 0 && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isSecurityPaid ? 'text-emerald-700 bg-emerald-50' : 'text-[#005F5F] bg-[#E6F3F3]'}`}>
                      {isSecurityPaid ? '(Settled ✓)' : '(Pending)'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {balanceDue > 0 ? (
                    <button
                      onClick={() => setShowPayModal(true)}
                      className="w-full min-[480px]:w-auto justify-center rounded-xl bg-[#008080] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#008080]/20 hover:bg-[#006b6b] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Pay Dues (₹{balanceDue.toLocaleString('en-IN')})</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => navigate('/payments')}
                      className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-100 active:scale-95 transition-all cursor-pointer"
                    >
                      View Ledger
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Agreements & KYC Legal Card */}
          <div
            onClick={() => setShowAgreementsKycModal(true)}
            className="rounded-3xl border border-indigo-100 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/40 dark:from-indigo-950/40 dark:via-[#111827] dark:to-purple-950/30 p-4 flex items-center justify-between cursor-pointer hover:border-indigo-300 shadow-xs active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs text-gray-900">Agreements & Aadhaar KYC</span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                    Compliance
                  </span>
                </div>
                <p className="text-[11px] text-gray-600 mt-0.5">
                  View DigiLocker KYC verification & digital tenancy agreement
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-indigo-700 shrink-0" />
          </div>

          {/* Move-In Inventory Handover Banner Card */}
          <div
            onClick={() => setShowInventoryModal(true)}
            className="rounded-3xl border border-teal-200/90 dark:border-teal-800/50 bg-gradient-to-r from-teal-50/90 via-emerald-50/50 to-teal-50/70 dark:from-[#0F766E]/25 dark:via-[#111827] dark:to-[#111827] p-4 flex items-center justify-between cursor-pointer hover:border-teal-300 shadow-xs active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#008080] text-white shadow-md shadow-[#008080]/20">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs text-gray-900">Items Given to Me</span>
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    Annexure A
                  </span>
                </div>
                <p className="text-[11px] text-gray-600 mt-0.5">
                  View bed & room furniture, electronics, keys & move-in condition
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-teal-700 shrink-0" />
          </div>

          {/* Quick Actions 4x2 Grid */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider px-1">
              PG Features & Services
            </h3>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              <button
                onClick={() => navigate('/wifi')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-teal-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-[#008080] mb-1.5">
                  <Wifi className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">WiFi</span>
              </button>

              <button
                onClick={() => navigate('/food')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-[#008080]/30 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F3F3] text-[#005F5F] mb-1.5">
                  <Utensils className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Meals</span>
              </button>

              <button
                onClick={() => navigate('/payments')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-teal-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-[#008080] mb-1.5">
                  <CreditCard className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Rent</span>
              </button>

              <button
                onClick={() => navigate('/complaints')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-red-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-500 mb-1.5">
                  <MessageSquareWarning className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Tickets</span>
              </button>

              <button
                onClick={() => navigate('/guests')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-blue-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-1.5">
                  <Users className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Guests</span>
              </button>

              <button
                onClick={() => navigate('/night-out')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-indigo-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-1.5">
                  <Moon className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Night Out</span>
              </button>

              <button
                onClick={() => navigate('/announcements')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-[#008080]/30 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F3F3] text-[#005F5F] mb-1.5">
                  <BellRing className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center leading-tight">Notice Board</span>
              </button>

              <button
                onClick={() => navigate('/notice')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-[#008080]/30 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F3F3] text-[#005F5F] mb-1.5">
                  <Calendar className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Notice</span>
              </button>

              <button
                onClick={() => setShowSecurityModal(true)}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-emerald-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-1.5">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Security</span>
              </button>

              <button
                onClick={() => navigate('/documents')}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm hover:border-indigo-200 active:scale-95 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-1.5">
                  <FileText className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold text-gray-900 text-center">Docs</span>
              </button>
            </div>
          </div>

          {/* Owner & Staff Contacts Section (TW-12) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider px-1">
              Owner & Staff Contacts
            </h3>

            {/* Owner Card */}
            <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 block">
                    Property Owner / Manager
                  </span>
                  <p className="text-sm font-bold text-gray-900 mt-0.5">
                    {owner?.name || 'Property Owner'}
                  </p>
                  {cleanOwnerPhone ? (
                    <p className="text-xs text-gray-500 font-mono mt-0.5">
                      +91 {cleanOwnerPhone}
                    </p>
                  ) : (
                    <p className="text-xs text-gray-400 italic">Contact phone available in office</p>
                  )}
                </div>

                {cleanOwnerPhone && (
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:+91${cleanOwnerPhone}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-primary hover:bg-teal-100 transition-colors"
                      title="Call Owner"
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                    <a
                      href={`https://wa.me/91${cleanOwnerPhone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                      title="WhatsApp Owner"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Staff list if any */}
            {staffList.length > 0 && (
              <div className="space-y-2">
                {staffList.map((st: any, idx: number) => {
                  const staffPhone = st.mobileContactNumber || st.phone;
                  const cleanStaffPhone = staffPhone ? String(staffPhone).replace(/[^0-9]/g, '').slice(-10) : '';

                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-gray-100 bg-white p-3.5 shadow-2xs flex items-center justify-between"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                          {st.designation || 'Hostel Staff'}
                        </span>
                        <p className="text-xs font-bold text-gray-900 mt-0.5">
                          {st.name || 'Staff Member'}
                        </p>
                        {cleanStaffPhone && (
                          <p className="text-[11px] text-gray-500 font-mono">+91 {cleanStaffPhone}</p>
                        )}
                      </div>

                      {cleanStaffPhone && (
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:+91${cleanStaffPhone}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-50 text-gray-700 hover:bg-gray-100 transition-colors"
                            title="Call Staff"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/91${cleanStaffPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                            title="WhatsApp Staff"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Wi-Fi Preview Card (TW-09) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider px-1">
              PG Wi-Fi Network
            </h3>

            {wifiSsid ? (
              <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-primary">
                      <Wifi className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">SSID</span>
                      <p className="text-sm font-bold text-gray-900">{wifiSsid}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => navigate('/wifi')}
                    className="text-xs font-bold text-primary hover:underline flex items-center gap-0.5"
                  >
                    <span>Details</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {wifiPassword && (
                  <div className="rounded-xl border border-dashed border-teal-200 bg-teal-50/40 p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold text-teal-800">Pass:</span>
                      <span className="font-mono text-xs font-bold text-gray-900">
                        {showWifiPassword ? wifiPassword : '••••••••'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowWifiPassword(!showWifiPassword)}
                        className="p-1 rounded-md text-gray-500 hover:bg-white"
                        title={showWifiPassword ? 'Hide password' : 'Show password'}
                      >
                        {showWifiPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyWifi}
                        className="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[11px] font-bold text-primary hover:bg-teal-50 flex items-center gap-1"
                      >
                        {wifiCopied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        <span>{wifiCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 p-4 text-center text-xs text-gray-500">
                Your PG hasn't added Wi-Fi details yet.
              </div>
            )}
          </div>

          {/* Amenities & Facilities Preview Grid (TW-12) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                Amenities & Facilities
              </h3>
              <button
                type="button"
                onClick={() => setShowSecurityModal(true)}
                className="text-xs font-bold text-primary hover:underline flex items-center gap-0.5"
              >
                <span>View All ({displayAmenities.length})</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            {displayAmenities.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {displayAmenities.slice(0, 6).map((item: string, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-xl border border-gray-100 bg-white p-2.5 shadow-2xs"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-primary shrink-0">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-gray-800 truncate">{item}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 p-4 text-center text-xs text-gray-500">
                Amenities not specified yet by PG manager.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------------ */
        /* SCENARIO 2: NOT linked to any PG -> Matches Screenshot 3 Exactly   */
        /* ------------------------------------------------------------------ */
        <div className="space-y-4 animate-fade-in">
          {/* Main Hero Card: No Active PG Stay */}
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm text-center space-y-4">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#E6F7F7] text-[#008080]">
              <Bed className="h-9 w-9 stroke-[1.8]" />
            </div>

            <div>
              <h2 className="text-xl font-black tracking-tight text-gray-900">
                No Active PG Stay
              </h2>
              <p className="mt-2 text-xs text-gray-500 leading-relaxed max-w-xs mx-auto">
                Ask your PG owner to add you as a tenant in their PG Ease Manager app using your registered mobile number.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              {!isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: { pathname: '/my-pg' } } })}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#008080] py-3.5 text-xs font-bold text-white shadow-md shadow-[#008080]/20 hover:bg-[#006b6b] active:scale-[0.98] transition-all tap-target"
                >
                  <span>Sign In to View Your PG</span>
                </button>
              ) : (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs font-semibold text-teal-900 leading-relaxed">
                  Ask your PG owner to add you as a tenant in their PG Ease Manager app.
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate('/search')}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-[#008080] bg-white py-3 text-xs font-bold text-[#008080] hover:bg-teal-50 active:scale-[0.98] transition-all tap-target"
              >
                <Globe className="h-4 w-4" />
                <span>Explore Available PGs</span>
              </button>
            </div>
          </div>

          {/* "What you get in My PG" Section */}
          <div className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F3F3] text-[#005F5F]">
                <Star className="h-4 w-4 fill-amber-400 stroke-amber-500" />
              </span>
              <h3 className="text-sm font-bold text-gray-900">What you get in My PG</h3>
            </div>

            <div className="space-y-3.5 pt-1">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F7] text-[#008080] shrink-0">
                  <Wifi className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Instant PG WiFi Credentials</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                    One-tap access to your property WiFi password & network
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F7] text-[#008080] shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Digital Rent Dues & Receipts</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                    Track monthly rent, pay securely & download rent receipts
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F7] text-[#008080] shrink-0">
                  <Utensils className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Daily Food Menu & Timing</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                    Breakfast, lunch & dinner timings with live daily meals
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F7] text-[#008080] shrink-0">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Direct Staff & Owner Contacts</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                    Instant access to property caretaker, manager & emergency helpline
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Move-In Handover Inventory Modal */}
      <TenantInventoryModal
        open={showInventoryModal}
        onClose={() => setShowInventoryModal(false)}
        tenantId={propertyDetails?.roomTenant?.id || propertyDetails?.tenant?.id || ''}
        roomNumber={String(propertyDetails?.room?.roomNumber || '')}
        bedNumber={String(propertyDetails?.roomTenant?.bedNumber || propertyDetails?.tenant?.bedNumber || '')}
      />

      {/* Agreements & KYC Status Modal */}
      <AgreementsKycModal
        isOpen={showAgreementsKycModal}
        onClose={() => setShowAgreementsKycModal(false)}
        tenantData={propertyDetails?.tenant}
      />

      {/* Instant Rent & Dues Payment Modal */}
      {showPayModal && (
        <RentPaymentModal
          isOpen={showPayModal}
          onClose={() => {
            setShowPayModal(false);
            fetchDues();
          }}
          dues={rentDues}
          onPaymentSuccess={() => {
            setShowPayModal(false);
            fetchDues();
          }}
          securityDepositAmount={securityDeposit}
          isSecurityPaid={isSecurityPaid}
        />
      )}
    </div>
  );
};
