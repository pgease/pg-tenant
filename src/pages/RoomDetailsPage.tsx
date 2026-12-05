import React from 'react';
import { ArrowLeft, BedDouble, Building2, IndianRupee, Layers, Sparkles, Users, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const RoomDetailsPage: React.FC = () => {
  const navigate = useNavigate();
  const { isLinkedTenant, propertyDetails } = useAuth();

  const room = (propertyDetails as any)?.room || {};
  const bed = (propertyDetails as any)?.bed || {};
  const stay = (propertyDetails as any)?.roomTenant || (propertyDetails as any)?.tenancy || {};
  const property = (propertyDetails as any)?.property || {};
  const bedNumber = bed?.bedNumber || stay?.bedNumber;
  const rawFloor = String(room?.floorName ?? room?.floor ?? (room?.floorNumber != null ? room.floorNumber : '')).trim();
  const floorVal = rawFloor ? (/^\d+$/.test(rawFloor) ? `Floor ${rawFloor}` : rawFloor) : null;
  const blockVal = String(room?.block || room?.blockName || '').trim() || null;
  const floorBlockDisplay = [floorVal, blockVal].filter(Boolean).join(' · ') || '—';
  const sharingDisplay =
    room?.sharingType ||
    room?.roomType ||
    (room?.capacity ? `${room.capacity}-Sharing` : room?.totalBeds ? `${room.totalBeds}-Sharing` : null) ||
    '—';
  const amenities: string[] = Array.isArray(room?.amenities)
    ? room.amenities
    : Array.isArray(property?.amenities)
      ? property.amenities
      : [];

  return (
    <div className="space-y-4 pt-1 pb-24 animate-fade-in">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] text-gray-700 dark:text-[#F1F5F9]"
          aria-label="Go back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-[#F1F5F9]">Room Details</h1>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
            {property?.name || 'Your PG residence'}
          </p>
        </div>
      </div>

      {!isLinkedTenant || !room?.roomNumber ? (
        <div className="rounded-2xl border border-dashed border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-8 text-center space-y-2">
          <BedDouble className="h-8 w-8 text-[#008080] mx-auto" />
          <p className="text-sm font-bold text-gray-900 dark:text-[#F1F5F9]">No room allocated yet</p>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
            Your room, floor, and bed specifications will appear once your PG manager allocates a bed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-4 shadow-xs grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-gray-50 dark:bg-[#1E293B] p-3 space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-[#94A3B8] flex items-center gap-1">
                <BedDouble className="h-3.5 w-3.5 text-[#008080]" /> Room / Bed
              </span>
              <p className="font-bold text-gray-900 dark:text-[#F1F5F9]">
                Room {room.roomNumber}{bedNumber ? ` · Bed ${bedNumber}` : ''}
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-[#1E293B] p-3 space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-[#94A3B8] flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-[#008080]" /> Floor / Block
              </span>
              <p className="font-bold text-gray-900 dark:text-[#F1F5F9]">
                {floorBlockDisplay}
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-[#1E293B] p-3 space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-[#94A3B8] flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-[#008080]" /> Sharing Type
              </span>
              <p className="font-bold text-gray-900 dark:text-[#F1F5F9]">
                {sharingDisplay}
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-[#1E293B] p-3 space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-[#94A3B8] flex items-center gap-1">
                <IndianRupee className="h-3.5 w-3.5 text-[#008080]" /> Monthly Rent
              </span>
              <p className="font-bold text-gray-900 dark:text-[#F1F5F9]">
                ₹{Number(stay?.rentAmount || room?.monthlyRent || 0).toLocaleString('en-IN')}/mo
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-4 shadow-xs space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-[#94A3B8] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#008080]" /> Room Amenities
            </h2>
            {amenities.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                No specific room amenities listed by the PG manager yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {amenities.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="rounded-full border border-teal-200 dark:border-teal-800/70 bg-[#E6F7F7] dark:bg-teal-950/60 px-3 py-1 text-xs font-semibold text-[#005F5F] dark:text-teal-200"
                  >
                    {String(typeof item === 'string' ? item : (item as any)?.name || '')}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('/roommates')}
            className="w-full rounded-2xl border border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-4 shadow-xs flex items-center justify-between text-left active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#E6F7F7] dark:bg-teal-950/60 text-[#008080] dark:text-teal-300 flex items-center justify-center">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900 dark:text-[#F1F5F9]">View roommates</p>
                <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">See co-residents sharing your room</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </button>
        </div>
      )}
    </div>
  );
};
