import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BedDouble, Loader2, Lock, Phone, RefreshCw, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { mapFriendlyError } from '../lib/errorMessages';

interface RoommateItem {
  id: string;
  name: string;
  bedNumber?: string | number | null;
  profileImage?: string | null;
  phone?: string | null;
}

export const RoommatesPage: React.FC = () => {
  const navigate = useNavigate();
  const [roommates, setRoommates] = useState<RoommateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoommates = useCallback(() => {
    setLoading(true);
    setError(null);
    apiClient
      .get<{ roommates: RoommateItem[] }>('/tenants/roommates')
      .then((res) => {
        setRoommates(Array.isArray(res.data?.roommates) ? res.data.roommates : []);
      })
      .catch((err) => {
        setError(mapFriendlyError(err, 'Could not load roommates. Please try again.'));
        setRoommates([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadRoommates();
  }, [loadRoommates]);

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
          <h1 className="text-lg font-bold text-gray-900 dark:text-[#F1F5F9]">Roommates</h1>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">Co-residents sharing your room</p>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#008080]" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40/70 dark:bg-rose-950/30 p-6 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800 dark:text-rose-200">Unable to load roommates</p>
          <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>
          <button
            type="button"
            onClick={loadRoommates}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#008080] px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      ) : roommates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-8 text-center space-y-2">
          <Users className="h-8 w-8 text-[#008080] mx-auto" />
          <p className="text-sm font-bold text-gray-900 dark:text-[#F1F5F9]">No roommates right now</p>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
            You currently have no other active residents assigned to this room.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {roommates.map((rm) => {
            const initials = rm.name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((s) => s[0]?.toUpperCase())
              .join('') || 'R';
            return (
              <div
                key={rm.id}
                className="rounded-2xl border border-gray-200 dark:border-[#273244] bg-white dark:bg-[#111827] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {rm.profileImage ? (
                    <img
                      src={rm.profileImage}
                      alt={rm.name}
                      className="h-11 w-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="h-11 w-11 rounded-full bg-[#E6F7F7] dark:bg-teal-950/60 text-[#008080] dark:text-teal-200 font-bold text-xs flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-[#F1F5F9] truncate">{rm.name}</p>
                    <p className="text-xs text-gray-500 dark:text-[#94A3B8] flex items-center gap-1 mt-0.5">
                      <BedDouble className="h-3.5 w-3.5 text-[#008080]" />
                      {rm.bedNumber ? `Bed ${rm.bedNumber}` : 'Same Room'}
                    </p>
                  </div>
                </div>
                {rm.phone ? (
                  <a
                    href={`tel:${rm.phone}`}
                    className="h-9 w-9 rounded-xl bg-[#E6F7F7] dark:bg-teal-950/60 text-[#008080] dark:text-teal-200 flex items-center justify-center shrink-0"
                    aria-label={`Call ${rm.name}`}
                  >
                    <Phone className="h-4 w-4" />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 dark:border-[#273244] bg-gray-50 dark:bg-[#1E293B] px-2.5 py-1 text-[11px] font-medium text-gray-500 dark:text-[#94A3B8] shrink-0">
                    <Lock className="h-3 w-3" />
                    Contact hidden
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
