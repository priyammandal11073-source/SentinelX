import React from 'react';

export interface LivePulseProps {
  color?: 'emerald' | 'red' | 'amber' | 'blue' | 'indigo' | 'purple';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  label?: string;
}

const COLOR_MAP = {
  emerald: {
    dot: 'bg-[#4A111A]',
    ring: 'bg-[#4A111A]/30',
  },
  red: {
    dot: 'bg-[#790B13]',
    ring: 'bg-[#790B13]/30',
  },
  amber: {
    dot: 'bg-[#4A111A]',
    ring: 'bg-[#4A111A]/30',
  },
  blue: {
    dot: 'bg-[#4A111A]',
    ring: 'bg-[#4A111A]/30',
  },
  indigo: {
    dot: 'bg-[#4A111A]',
    ring: 'bg-[#4A111A]/30',
  },
  purple: {
    dot: 'bg-[#4A111A]',
    ring: 'bg-[#4A111A]/30',
  },
};

const SIZE_MAP = {
  xs: {
    dot: 'h-1.5 w-1.5',
    ring: 'h-3.5 w-3.5',
  },
  sm: {
    dot: 'h-2 w-2',
    ring: 'h-4 w-4',
  },
  md: {
    dot: 'h-2.5 w-2.5',
    ring: 'h-5 w-5',
  },
};

export const LivePulse: React.FC<LivePulseProps> = ({
  color = 'emerald',
  size = 'sm',
  className = '',
  label,
}) => {
  const colorStyles = COLOR_MAP[color] || COLOR_MAP.emerald;
  const sizeStyles = SIZE_MAP[size] || SIZE_MAP.sm;

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <span
        className={`relative inline-block rounded-full ${colorStyles.dot} ${sizeStyles.dot}`}
      />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
};
