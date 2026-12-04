import React from 'react';
import { X, Phone, UserCheck, Shield } from 'lucide-react';

const WhatsAppLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.04 3C8.86 3 3.04 8.82 3.04 16c0 2.29.6 4.53 1.74 6.51L3 29l6.66-1.74A12.93 12.93 0 0 0 16.04 29C23.22 29 29.04 23.18 29.04 16S23.22 3 16.04 3Zm0 23.62c-2.06 0-4.08-.55-5.84-1.6l-.42-.25-3.95 1.03 1.05-3.85-.27-.44A10.56 10.56 0 0 1 5.44 16c0-5.84 4.76-10.6 10.6-10.6 5.85 0 10.6 4.76 10.6 10.6 0 5.85-4.75 10.62-10.6 10.62Zm5.81-7.94c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.36-.26-.62-.52-.54-.71-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.56 1.14 3.08 1.3 3.29.16.21 2.25 3.43 5.45 4.81.76.33 1.35.53 1.82.67.76.24 1.46.21 2.01.13.61-.09 1.88-.77 2.15-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37Z" />
  </svg>
);

interface StaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  staffMembers?: any[];
  propertyOwner?: any;
}

export const StaffModal: React.FC<StaffModalProps> = ({
  isOpen,
  onClose,
  staffMembers = [],
  propertyOwner,
}) => {
  if (!isOpen) return null;

  const hasContacts = Boolean(propertyOwner?.contactNumber) || staffMembers.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-fade-in">
      <div className="flex flex-col w-full max-w-md max-h-[85dvh] rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden pb-safe">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-teal-50 flex items-center justify-center text-primary font-bold">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-brandText">Property Staff & Caretaker</h2>
              <p className="text-[11px] text-brandText-muted">Assistance, Emergencies & Gate Inquiries</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-brandText-muted hover:text-brandText tap-target"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-3 overflow-y-auto">
          {propertyOwner?.contactNumber && (
            <div className="rounded-2xl border border-gray-100 bg-teal-50/40 p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                  Owner / Administrator
                </span>
                <h4 className="text-sm font-bold text-brandText mt-0.5">
                  {propertyOwner.name || 'PG Owner'}
                </h4>
                <p className="text-xs text-brandText-muted mt-0.5">+91 {propertyOwner.contactNumber}</p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`https://wa.me/91${propertyOwner.contactNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm active:scale-95 hover:bg-emerald-600"
                  title="WhatsApp"
                >
                  <WhatsAppLogo className="h-4 w-4" />
                </a>
                <a
                  href={`tel:+91${propertyOwner.contactNumber}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm active:scale-95"
                >
                  <Phone className="h-4 w-4" />
                </a>
              </div>
            </div>
          )}

          {staffMembers.map((person, index) => {
            const phone = person.phone || person.contactNumber;
            return (
              <div
                key={index}
                className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm flex items-center justify-between"
              >
                <div>
                  <h4 className="text-sm font-bold text-brandText">{person.name}</h4>
                  <p className="text-xs font-semibold text-primary mt-0.5">
                    {person.role || person.staffRole || 'Caretaker'}
                  </p>
                  {phone && <p className="text-[11px] text-brandText-muted mt-0.5">+91 {phone}</p>}
                </div>

                {phone && (
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/91${phone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm active:scale-95 hover:bg-emerald-600"
                      title="WhatsApp"
                    >
                      <WhatsAppLogo className="h-4 w-4" />
                    </a>

                    <a
                      href={`tel:+91${phone}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm active:scale-95"
                      title="Call"
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}

          {!hasContacts && (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 p-6 text-center text-xs text-gray-400">
              No staff or caretaker contact numbers published by this property yet.
            </div>
          )}

          <div className="rounded-xl bg-gray-50 p-3 flex items-center gap-2 border border-gray-100 text-brandText-muted">
            <Shield className="h-4 w-4 text-primary flex-shrink-0" />
            <p className="text-[11px] leading-tight">
              In case of medical or safety emergencies, reach out to the 24x7 caretaker immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
