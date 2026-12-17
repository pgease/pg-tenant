import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Share2,
  Phone,
  MessageSquare,
  Bookmark,
  MapPin,
  Star,
  ShieldCheck,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  AlertCircle,
  Building,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { searchService } from '../services/searchService';
import { mapFriendlyError } from '../lib/errorMessages';
import { useAuth } from '../context/AuthContext';
import { toast } from '../components/ui/use-toast';
import { PullToRefresh } from '../components/common/PullToRefresh';

export const PgDetailPage: React.FC = () => {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [property, setProperty] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const touchStartXRef = useRef<number | null>(null);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [inquirySending, setInquirySending] = useState<boolean>(false);
  const [inquirySent, setInquirySent] = useState<boolean>(false);

  const fetchProperty = useCallback(async (silent = false) => {
    if (!idOrSlug) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await searchService.getPropertyDetails(idOrSlug);
      setProperty(data);
      if (data?.isBookmarked) setIsSaved(true);
      try {
        const sentTs = Number(localStorage.getItem(`pgease_inquiry_sent_${data.id}`) || 0);
        if (sentTs && Date.now() - sentTs < 24 * 60 * 60 * 1000) {
          setInquirySent(true);
        }
      } catch {}
    } catch (err) {
      console.error('Failed to load PG details:', err);
      if (!silent) {
        setError('This PG listing could not be found or is not currently active.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [idOrSlug]);

  useEffect(() => {
    void fetchProperty(false);
  }, [fetchProperty]);

  useEffect(() => {
    const onFocus = () => void fetchProperty(true);
    const onVis = () => {
      if (document.visibilityState === 'visible') void fetchProperty(true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);

    let capHandle: { remove: () => void } | null = null;
    const AppPlugin = (window as any)?.Capacitor?.Plugins?.App;
    if (AppPlugin?.addListener) {
      Promise.resolve(
        AppPlugin.addListener('appStateChange', ({ isActive }: { isActive: boolean }) => {
          if (isActive) void fetchProperty(true);
        }),
      )
        .then((h: any) => {
          capHandle = h;
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
      capHandle?.remove?.();
    };
  }, [fetchProperty]);

  useEffect(() => {
    if (!isAuthenticated || !property?.id || inquirySent || inquirySending) return;
    let pendingId: string | null = null;
    try {
      pendingId = sessionStorage.getItem('pgease_pending_inquiry');
    } catch {}
    if (pendingId === property.id) {
      setInquirySending(true);
      searchService
        .sendInquiry(property.id)
        .then(() => {
          try {
            sessionStorage.removeItem('pgease_pending_inquiry');
            localStorage.setItem(`pgease_inquiry_sent_${property.id}`, String(Date.now()));
          } catch {}
          setInquirySent(true);
          toast({ title: 'Inquiry sent', description: 'The owner will contact you on your registered number.' });
        })
        .catch(() => {
          toast({
            title: 'Could not send inquiry. Tap to retry.',
            description: 'Tap Send Inquiry below to try again.',
            variant: 'destructive',
          });
        })
        .finally(() => setInquirySending(false));
    }
  }, [isAuthenticated, property?.id, inquirySent, inquirySending]);

  const handleShare = async () => {
    const slug = property?.slug || idOrSlug;
    const url = `https://pgease.com/pg/${slug}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: property?.name || 'Verified PG on PG Ease',
          text: `Check out ${property?.name || 'this PG'} on PG Ease!`,
          url,
        });
        if (property?.id) searchService.recordContactClick(property.id, 'share');
      } catch {}
    } else {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      if (property?.id) searchService.recordContactClick(property.id, 'share');
    }
  };

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      if (window.confirm('Please log in to save this PG to your bookmarks. Go to Login?')) {
        navigate('/login');
      }
      return;
    }

    if (!property?.id) return;
    try {
      const next = !isSaved;
      setIsSaved(next);
      await searchService.toggleBookmark(property.id);
    } catch {
      setIsSaved(!isSaved);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-[var(--muted)]">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
        <p className="text-xs font-semibold">Loading PG details & pricing...</p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4 pt-16">
        <AlertCircle className="h-12 w-12 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-[var(--text)]">Property Not Available</h2>
        <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
          {error || 'This property may have been unpublished by the owner or removed from public listing.'}
        </p>
        <button
          onClick={() => navigate('/search')}
          className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-white shadow-md shadow-primary/20 hover:bg-primary-dark tap-target"
        >
          Back to Search
        </button>
      </div>
    );
  }

  const listing = (property as any).publicListingDetails || (property as any).searchListing || {};
  const pricing = (property as any).pricing || listing.pricing || {};
  const photoList = (Array.isArray(property.photos) && property.photos.length > 0)
    ? property.photos
    : (Array.isArray(listing.photos) && listing.photos.length > 0)
      ? listing.photos
      : [];
  const photos = photoList.map((item: any) => (typeof item === 'string' ? item : item?.url)).filter(Boolean);

  const ownerPhone = property.mobileContactNumber || listing.contactNumber || property.owner?.contactNumber || property.owner?.mobileContactNumber || property.adminPhone;
  const mapQuery =
    property.latitude && property.longitude
      ? `${property.latitude},${property.longitude}`
      : `${property.name} ${property.address || property.city || ''}`.trim();
  const mapUrl = property.locationPin
    ? property.locationPin
    : `https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`;

  const singlePrice = property.singleSharingPrice || pricing?.single?.withFood || pricing?.single?.withoutFood || property.startingPrice;
  const doublePrice = property.doubleSharingPrice || pricing?.double?.withFood || pricing?.double?.withoutFood;
  const triplePrice = property.tripleSharingPrice || pricing?.triple?.withFood || pricing?.triple?.withoutFood;
  const fourPrice = property.fourSharingPrice || pricing?.fourSharing?.withFood || pricing?.fourSharing?.withoutFood;

  const sharingTiers = [
    { key: 'single', label: '1 Sharing (Single)', base: singlePrice, variants: pricing?.single, tone: 'bg-teal-50 dark:bg-teal-950/50 border-teal-100/80 text-[#008080] dark:bg-teal-950/40 dark:border-teal-800/60 dark:text-teal-200' },
    { key: 'double', label: '2 Sharing (Double)', base: doublePrice, variants: pricing?.double, tone: 'bg-amber-50 dark:bg-amber-950/40 border-amber-100/80 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-200' },
    { key: 'triple', label: '3 Sharing (Triple)', base: triplePrice, variants: pricing?.triple, tone: 'bg-[var(--surface-2)] border-slate-200/80 text-[var(--text-2)] dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-200' },
    { key: 'fourSharing', label: '4 Sharing (Four)', base: fourPrice, variants: pricing?.fourSharing, tone: 'bg-indigo-50/60 border-indigo-100/80 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-800/60 dark:text-indigo-200' },
  ].filter((t) => Boolean(t.base || t.variants?.withFood || t.variants?.withoutFood || t.variants?.withAc || t.variants?.withoutAc));

  // Deduplicated Amenities & Facilities from DB + listing
  const rawAmenityItems: any[] = [
    ...(Array.isArray(property.amenities) ? property.amenities : []),
    ...(Array.isArray(property.facilities) ? property.facilities : []),
    ...(Array.isArray(listing.amenities) ? listing.amenities : []),
  ];
  const normalizeItemKey = (val: string) =>
    val.toLowerCase().trim().replace(/\s+/g, ' ');

  const uniqueAmenities: string[] = [];
  const seenAmenity = new Set<string>();
  for (const item of rawAmenityItems) {
    const label = String(typeof item === 'string' ? item : item?.name || item?.label || '').trim();
    if (!label || /^(test|dummy|asdf|na|n\/a)$/i.test(label)) continue;
    const key = normalizeItemKey(label) || label.toLowerCase();
    if (!seenAmenity.has(key)) {
      seenAmenity.add(key);
      uniqueAmenities.push(label);
    }
  }

  // Restrictions & Guidelines from DB + listing
  const rawRestrictions: any[] = [
    ...(Array.isArray(property.restrictions) ? property.restrictions : []),
    ...(Array.isArray(property.houseRules) ? property.houseRules : typeof property.houseRules === 'string' ? [property.houseRules] : []),
    ...(Array.isArray(listing.houseRules) ? listing.houseRules : typeof listing.houseRules === 'string' ? [listing.houseRules] : []),
    ...(Array.isArray(listing.restrictions) ? listing.restrictions : []),
  ];
  const uniqueRestrictions: string[] = [];
  const seenRestriction = new Set<string>();
  for (const item of rawRestrictions) {
    const label = String(typeof item === 'string' ? item : item?.name || item?.label || '').trim();
    if (!label) continue;
    const key = normalizeItemKey(label) || label.toLowerCase();
    if (!seenRestriction.has(key)) {
      seenRestriction.add(key);
      uniqueRestrictions.push(label);
    }
  }

  // Nearby Places
  const nearbyPlaces: any[] =
    Array.isArray((property as any).nearbyPlaces) && (property as any).nearbyPlaces.length > 0
      ? (property as any).nearbyPlaces
      : Array.isArray(listing.nearbyPlaces) && listing.nearbyPlaces.length > 0
        ? listing.nearbyPlaces
        : Array.isArray(listing.nearbyLandmarks) && listing.nearbyLandmarks.length > 0
          ? listing.nearbyLandmarks
          : [];

  const descriptionText =
    property.description || listing.description || (property.descriptionI18n as any)?.en || '';
  const noticePeriodDays = listing.noticePeriodDays ?? property.noticePeriodDays ?? null;
  const securityDepositVal =
    listing.securityDeposit ??
    property.securityDeposit ??
    (listing.securityDepositMonths ? `${listing.securityDepositMonths} Month(s)` : null);

  return (
    <PullToRefresh onRefresh={() => fetchProperty(true)}>
    <div className="space-y-5 animate-fade-in pb-28">
      {/* 1. Header Navigation Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 dark:bg-[#1E293B] text-[var(--text)] hover:bg-gray-200 active:scale-95 transition-all tap-target"
          title="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 dark:bg-[#1E293B] text-[var(--text)] hover:bg-gray-200 active:scale-95 transition-all tap-target"
            title="Share PG"
          >
            {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
          </button>

          <button
            onClick={handleToggleBookmark}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95 tap-target ${
              isSaved
                ? 'bg-primary text-white shadow-sm'
                : 'bg-gray-100 dark:bg-[#1E293B] text-[var(--text)] hover:bg-gray-200'
            }`}
            title="Save PG"
          >
            <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* 2. Photo Gallery Carousel */}
      <div
        className="relative overflow-hidden rounded-3xl bg-slate-100 dark:bg-[#1E293B] shadow-md"
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null || photos.length <= 1) return;
          const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(deltaX) > 40) {
            if (deltaX < 0) {
              setActivePhotoIndex((prev) => (prev + 1) % photos.length);
            } else {
              setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
            }
          }
        }}
      >
        <div
          className="h-64 w-full flex items-center justify-center bg-slate-100 dark:bg-[#1E293B] cursor-pointer"
          onClick={() => {
            if (photos.length > 0) setLightboxOpen(true);
          }}
        >
          {photos.length > 0 ? (
            <img
              src={photos[activePhotoIndex]}
              alt={property.name}
              className="h-full w-full object-contain transition-all duration-300"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-[var(--muted)] p-8 text-center">
              <Building className="h-16 w-16 mb-2 text-gray-300" />
              <span className="text-xs font-semibold">No property photos uploaded by owner</span>
            </div>
          )}
        </div>

        {/* Photo Counter */}
        {photos.length > 1 && (
          <div className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
            {activePhotoIndex + 1} / {photos.length}
          </div>
        )}

        {/* Thumbnail Selector */}
        {photos.length > 1 && (
          <div className="absolute bottom-3 left-3 flex gap-1.5 overflow-x-auto max-w-[70%] no-scrollbar">
            {photos.map((item: string, idx: number) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`h-9 w-9 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                  idx === activePhotoIndex ? 'border-white scale-105 shadow-md' : 'border-white/50 opacity-80'
                }`}
                aria-label={`View photo ${idx + 1}`}
              >
                <img src={item} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Title & Basic Info */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 text-xs font-bold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Listing
          </span>

          {property.pgTypeName && (
            <span className="rounded-full bg-gray-100 dark:bg-[#1E293B] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)] capitalize">
              {property.pgTypeName}
            </span>
          )}

          {property.averageRating ? (
            <div className="ml-auto flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-lg">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
              <span>{property.averageRating.toFixed(1)}</span>
              {property.noOfRatings ? (
                <span className="text-[10px] text-[var(--muted)]">
                  ({property.noOfRatings})
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <h1 className="text-2xl font-black tracking-tight text-[var(--text)] leading-tight">
          {property.name}
        </h1>

        <p className="flex items-start gap-1 text-xs text-[var(--muted)] leading-relaxed">
          <MapPin className="h-4 w-4 flex-shrink-0 text-primary mt-0.5" />
          <span>{property.address || property.locality || property.cityName || property.city || ''}</span>
        </p>

        {descriptionText && (
          <p className="text-xs text-[var(--text-2)] leading-relaxed pt-1">
            {descriptionText}
          </p>
        )}

        {(noticePeriodDays || securityDepositVal) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {securityDepositVal ? (
              <span className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
                Security Deposit: ₹{Number(securityDepositVal).toLocaleString('en-IN')}
              </span>
            ) : null}
            {noticePeriodDays ? (
              <span className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
                Notice Period: {noticePeriodDays} days
              </span>
            ) : null}
          </div>
        )}

        {/* Embedded Google Map Preview & Directions */}
        <div className="pt-2 space-y-2">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-gray-100 dark:bg-[#1E293B] h-44 w-full">
            <iframe
              title={`${property.name} location map`}
              src={mapEmbedUrl}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <a
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* 4. Room Sharing Rent Tiers (With/Without Food, With/Without AC) */}
      {sharingTiers.length > 0 ? (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card-soft space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
              Rent by Sharing Type
            </h3>
            <span className="text-[11px] font-semibold text-[#008080] bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 rounded-full border border-teal-100">
              Monthly Rent
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sharingTiers.map((tier) => {
              const v = tier.variants || {};
              const hasBreakdown = Boolean(v.withFood || v.withoutFood || v.withAc || v.withoutAc);
              return (
                <div key={tier.key} className={`rounded-2xl p-3.5 border space-y-2 ${tier.tone}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{tier.label}</span>
                    {tier.base && (
                      <span className="text-sm font-black text-[var(--text)]">
                        ₹{Number(tier.base).toLocaleString('en-IN')}/mo
                      </span>
                    )}
                  </div>
                  {hasBreakdown && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-black/5 text-[11px]">
                      {v.withFood ? (
                        <div className="flex items-center justify-between bg-white/80 rounded-lg px-2 py-1">
                          <span className="text-[var(--text-2)]">With Food</span>
                          <span className="font-bold text-[var(--text)]">₹{Number(v.withFood).toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      {v.withoutFood ? (
                        <div className="flex items-center justify-between bg-white/80 rounded-lg px-2 py-1">
                          <span className="text-[var(--text-2)]">Without Food</span>
                          <span className="font-bold text-[var(--text)]">₹{Number(v.withoutFood).toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      {v.withAc ? (
                        <div className="flex items-center justify-between bg-white/80 rounded-lg px-2 py-1">
                          <span className="text-[var(--text-2)]">With AC</span>
                          <span className="font-bold text-[var(--text)]">₹{Number(v.withAc).toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      {v.withoutAc ? (
                        <div className="flex items-center justify-between bg-white/80 rounded-lg px-2 py-1">
                          <span className="text-[var(--text-2)]">Without AC</span>
                          <span className="font-bold text-[var(--text)]">₹{Number(v.withoutAc).toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 5. Amenities & Facilities */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card-soft space-y-3">
        <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
          Facilities
        </h3>

        {uniqueAmenities.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5">
            {uniqueAmenities.map((label, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                <div className="h-6 w-6 rounded-lg bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-primary flex-shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <span>{label}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--muted)]">Amenities details available upon inquiry with property owner.</p>
        )}
      </div>

      {/* 6. PG Guidelines & Restrictions */}
      {(uniqueRestrictions.length > 0 || property.gateClosingTime) && (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card-soft space-y-2.5">
          <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
            House Rules
          </h3>
          <div className="space-y-1.5 text-xs text-[var(--muted)]">
            {property.gateClosingTime && (
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-semibold bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl">
                <Clock className="h-4 w-4 flex-shrink-0 text-amber-700" />
                <span>Curfew: Gate closes at {property.gateClosingTime}</span>
              </div>
            )}
            {uniqueRestrictions.map((rule, i) => (
              <p key={i} className="text-[var(--text-2)] font-medium">• {rule}</p>
            ))}
          </div>
        </div>
      )}

      {/* 7. Nearby Places */}
      {nearbyPlaces.length > 0 && (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card-soft space-y-3">
          <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
            Nearby Places
          </h3>
          <div className="flex flex-wrap gap-2">
            {nearbyPlaces.map((place, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 dark:bg-teal-950/50 px-3 py-1.5 text-xs font-semibold text-[#005F5F]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#008080]" />
                {typeof place === 'string' ? place : (place as any)?.name || String(place)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 7. Bottom Fixed Contact Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-md border-t border-gray-200 dark:border-[#273244] bg-white/95 dark:bg-[#0F172A]/95 px-4 py-3 pb-safe backdrop-blur-md shadow-2xl flex flex-col gap-2">
        {ownerPhone ? (
          <div className="flex items-center gap-2.5 w-full">
            <button
              type="button"
              disabled={inquirySending || inquirySent}
              onClick={async () => {
                if (!isAuthenticated) {
                  try { sessionStorage.setItem('pgease_pending_inquiry', property.id); } catch {}
                  navigate(`/login?redirect=${encodeURIComponent(`/pg/${property.slug || idOrSlug}`)}`);
                  return;
                }
                setInquirySending(true);
                try {
                  await searchService.sendInquiry(property.id);
                  setInquirySent(true);
                  try { localStorage.setItem(`pgease_inquiry_sent_${property.id}`, String(Date.now())); } catch {}
                  toast({ title: 'Inquiry sent', description: 'The owner will reach out to you shortly.' });
                } catch (err: any) {
                  toast({
                    title: 'Could not send inquiry',
                    description: mapFriendlyError(err, 'Please try again.'),
                    variant: 'destructive',
                  });
                } finally {
                  setInquirySending(false);
                }
              }}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl border border-[#008080] bg-[#E6F7F7] dark:bg-teal-950/60 py-3 text-xs font-bold text-[#005F5F] dark:text-teal-200 shadow-sm active:scale-95 transition-all tap-target disabled:opacity-75"
            >
              {inquirySending ? 'Sending...' : inquirySent ? 'Inquiry sent ✓' : 'Send Inquiry'}
            </button>

            <a
              href={`https://wa.me/91${ownerPhone}?text=Hi,%20I%20am%20interested%20in%20${encodeURIComponent(property.name)}%20via%20PG%20Ease`}
              target="_blank"
              rel="noreferrer"
              onClick={() => searchService.recordContactClick(property.id, 'whatsapp')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 py-3 text-xs font-bold text-emerald-800 dark:text-emerald-200 shadow-sm active:scale-95 transition-all tap-target"
            >
              <MessageSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              WhatsApp
            </a>

            <a
              href={`tel:+91${ownerPhone}`}
              onClick={() => searchService.recordContactClick(property.id, 'call')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-[#008080] py-3 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary-dark active:scale-95 transition-all tap-target"
            >
              <Phone className="h-4 w-4" />
              Call Owner
            </a>
          </div>
        ) : (
          <div className="w-full space-y-1.5">
            <button
              type="button"
              disabled={inquirySending || inquirySent}
              onClick={async () => {
                if (!isAuthenticated) {
                  try { sessionStorage.setItem('pgease_pending_inquiry', property.id); } catch {}
                  navigate(`/login?redirect=${encodeURIComponent(`/pg/${property.slug || idOrSlug}`)}`);
                  return;
                }
                setInquirySending(true);
                try {
                  await searchService.sendInquiry(property.id);
                  setInquirySent(true);
                  try { localStorage.setItem(`pgease_inquiry_sent_${property.id}`, String(Date.now())); } catch {}
                  toast({ title: 'Inquiry sent', description: 'The owner will contact you on your registered number.' });
                } catch (err: any) {
                  toast({
                    title: 'Could not send inquiry',
                    description: mapFriendlyError(err, 'Please try again.'),
                    variant: 'destructive',
                  });
                } finally {
                  setInquirySending(false);
                }
              }}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#008080] py-3 text-xs font-bold text-white shadow-md active:scale-95 transition-all tap-target disabled:opacity-75"
            >
              {inquirySending ? 'Sending...' : inquirySent ? 'Inquiry sent ✓ – owner will contact you' : 'Send Inquiry'}
            </button>
            <p className="text-center text-[11px] font-medium text-gray-500 dark:text-[#94A3B8]">
              The owner will contact you on your registered number.
            </p>
          </div>
        )}
      </div>

      {lightboxOpen && photos.length > 0 && (
        <div
          className="fixed inset-0 z-[120] bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={photos[activePhotoIndex]}
            alt={property.name}
            className="max-h-[82vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {photos.length > 1 && (
            <div className="mt-4 flex items-center gap-4 text-white" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length)}
                className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs font-semibold">
                {activePhotoIndex + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => setActivePhotoIndex((prev) => (prev + 1) % photos.length)}
                className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
    </PullToRefresh>
  );
};
