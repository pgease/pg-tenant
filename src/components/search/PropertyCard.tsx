import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '../ui/use-toast';
import {
  MapPin,
  Star,
  CheckCircle2,
  Bookmark,
  Building,
  Phone,
  MessageCircle,
  Utensils,
} from 'lucide-react';
import { type PropertyListItem, searchService } from '../../services/searchService';
import { useAuth } from '../../context/AuthContext';

interface PropertyCardProps {
  property: PropertyListItem;
  onBookmarkChanged?: (bookmarked: boolean) => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onBookmarkChanged,
}) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [isSaved, setIsSaved] = useState<boolean>(property.isBookmarked ?? true);

  const coverPhoto = property.photos && property.photos.length > 0 ? property.photos[0] : null;

  const sharingPrices = [
    property.fourSharingPrice,
    property.tripleSharingPrice,
    property.doubleSharingPrice,
    property.singleSharingPrice,
  ]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);

  const startingPrice =
    sharingPrices.length > 0
      ? Math.min(...sharingPrices)
      : property.minPrice || property.startingRent || 0;

  const handleToggleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!isAuthenticated) {
      toast({
        title: 'Sign in to save PGs',
        description: 'Log in with your mobile number to bookmark favorite PGs.',
      });
      navigate('/login');
      return;
    }

    try {
      const nextState = !isSaved;
      setIsSaved(nextState);
      await searchService.toggleBookmark(property.id);
      onBookmarkChanged?.(nextState);
    } catch {
      setIsSaved(!isSaved);
    }
  };

  const handleCardClick = () => {
    const targetSlugOrId = property.slug || property.id;
    navigate(`/pg/${targetSlugOrId}`);
  };

  const phoneDigits = property.mobileContactNumber ? property.mobileContactNumber.replace(/\D/g, '') : '';
  const cleanPhone = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : '';

  const hasFood =
    (property.facilities && property.facilities.some((f: string) => f.toLowerCase().includes('food') || f.toLowerCase().includes('meal'))) ||
    (property.amenities && property.amenities.some((a: any) => {
      const n = (typeof a === 'string' ? a : a.name || '').toLowerCase();
      return n.includes('food') || n.includes('meal') || n.includes('mess') || n.includes('dining');
    }));

  const tags =
    property.facilities && property.facilities.length > 0
      ? property.facilities
      : property.amenities && property.amenities.length > 0
      ? property.amenities.map((a: any) => (typeof a === 'string' ? a : a.name)).filter(Boolean)
      : [];

  return (
    <div
      onClick={handleCardClick}
      className="group cursor-pointer rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-3 shadow-card-soft hover:shadow-md hover:border-[#0F766E]/40 transition-all active:scale-[0.99] flex gap-3"
    >
      {/* 1. Square Thumbnail Image */}
      <div className="relative h-32 w-28 flex-shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-[#1F2937] flex items-center justify-center">
        {coverPhoto ? (
          <img
            src={coverPhoto}
            alt={property.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <Building className="h-10 w-10 text-gray-300" />
        )}

        {/* Bookmark heart/icon */}
        <button
          type="button"
          onClick={handleToggleBookmark}
          className={`absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-all active:scale-90 ${
            isSaved
              ? 'bg-primary text-white'
              : 'bg-white/80 text-[var(--text-2)] hover:bg-white'
          }`}
          title={isSaved ? 'Remove from Saved' : 'Save PG'}
        >
          <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        {/* Food Badge Overlay */}
        {hasFood && (
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-md bg-emerald-600/90 text-[9px] font-bold text-white px-1.5 py-0.5 backdrop-blur-xs">
            <Utensils className="h-2.5 w-2.5" /> Food
          </span>
        )}
      </div>

      {/* 2. Details */}
      <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
        <div>
          {/* Title Row + Verified Badge + Star Rating */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-[var(--text)] group-hover:text-primary transition-colors truncate">
                {property.name}
              </h3>
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600 fill-emerald-100" />
            </div>

            {property.averageRating ? (
              <div className="flex items-center gap-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:text-teal-200 flex-shrink-0">
                <Star className="h-3 w-3 text-teal-600 fill-teal-600" />
                <span>{property.averageRating.toFixed(1)}</span>
              </div>
            ) : null}
          </div>

          {/* Location Pin */}
          <p className="flex items-center gap-1 text-[11px] text-[var(--muted)] truncate mt-1">
            <MapPin className="h-3 w-3 flex-shrink-0 text-[var(--muted)]" />
            <span className="truncate">
              {[property.locality, property.cityName || property.city]
                .filter(Boolean)
                .join(', ') || property.address || ''}
            </span>
          </p>

          {/* Feature Badges */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-gray-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--text-2)] truncate max-w-[80px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Price & Action Row */}
        <div className="flex flex-wrap items-center justify-between border-t border-[#E2E8F0] dark:border-[#273244] pt-2.5 mt-1 gap-2">
          <div className="flex items-baseline min-w-0">
            {startingPrice > 0 ? (
              <span className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap tabular-nums">
                ₹{startingPrice.toLocaleString('en-IN')}/mo
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                Price on request
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {cleanPhone ? (
              <>
                <a
                  href={`tel:+91${cleanPhone}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    void searchService.recordContactClick(property.id, 'call');
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-[#0F766E] dark:text-[#2DD4BF] hover:bg-teal-100 active:scale-95 transition-all"
                  title="Call PG Owner"
                >
                  <Phone className="h-3.5 w-3.5" />
                </a>
                <a
                  href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hi, I am interested in ${property.name} shortlisted from PG Ease.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    void searchService.recordContactClick(property.id, 'whatsapp');
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 active:scale-95 transition-all"
                  title="WhatsApp Enquiry"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
              </>
            ) : null}

            <button
              type="button"
              onClick={handleCardClick}
              className="flex-1 sm:flex-initial rounded-xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#1F2937] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] shadow-xs hover:border-[#0F766E] hover:text-[#0F766E] dark:hover:text-[#2DD4BF] active:scale-95 transition-all whitespace-nowrap"
            >
              Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
