import React from 'react';

interface PhoneTextProps {
  phone?: string | null;
  className?: string;
}

export const PhoneText: React.FC<PhoneTextProps> = ({ phone, className = '' }) => {
  if (!phone) return null;
  return (
    <span className={`phone-nowrap shrink-0 ${className}`.trim()}>
      {phone}
    </span>
  );
};
