import React from 'react';
import { cn } from '../../lib/utils';

interface AnalystAvatarProps {
  avatarUrl?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * AnalystAvatar renders a high-definition human headshot illustration as default,
 * or the user's custom uploaded picture if provided.
 */
export const AnalystAvatar: React.FC<AnalystAvatarProps> = ({
  avatarUrl,
  firstName,
  lastName,
  username,
  size = 'sm',
  className,
}) => {
  const sizeClasses = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
  };

  const name = firstName ? `${firstName} ${lastName || ''}`.trim() : username || 'Analyst';

  if (avatarUrl) {
    return (
      <div
        className={cn(
          'relative rounded-lg overflow-hidden border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] shrink-0 shadow-xs select-none',
          sizeClasses[size],
          className
        )}
      >
        <img
          src={avatarUrl}
          alt={name}
          className="w-full h-full object-cover object-top"
          onError={(e) => {
            // Hide image if broken so default fallback renders
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      </div>
    );
  }

  // Default Professional Forensic Analyst Headshot SVG (Crisp, High-Resolution Vector)
  return (
    <div
      className={cn(
        'relative rounded-lg overflow-hidden border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-gradient-to-b from-[#FFF0DC] via-[#FFF0DC] to-[#FFF0DC] dark:from-[#4A111A] dark:via-[#171416] dark:to-[#171416] shrink-0 shadow-xs select-none flex items-center justify-center',
        sizeClasses[size],
        className
      )}
      title={name}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id="avatar-suit" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#171416" />
            <stop offset="1" stopColor="#171416" />
          </linearGradient>
          <linearGradient id="avatar-skin" x1="20" y1="18" x2="44" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFF0DC" />
            <stop offset="1" stopColor="#4A111A" />
          </linearGradient>
          <linearGradient id="avatar-hair" x1="20" y1="10" x2="44" y2="24" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2B090E" />
            <stop offset="1" stopColor="#171416" />
          </linearGradient>
          <linearGradient id="avatar-accent" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#790B13" />
            <stop offset="1" stopColor="#790B13" />
          </linearGradient>
        </defs>

        {/* Outer background glow */}
        <circle cx="32" cy="32" r="30" fill="url(#avatar-accent)" fillOpacity="0.08" />

        {/* Shoulders / Tactical SOC Coat */}
        <path
          d="M12 64 C12 50, 20 45, 32 45 C44 45, 52 50, 52 64 Z"
          fill="url(#avatar-suit)"
        />

        {/* Shirt collar / Inner lapel */}
        <path
          d="M26 45 L32 55 L38 45 L35 44 L32 49 L29 44 Z"
          fill="#FFF0DC"
          fillOpacity="0.85"
        />

        {/* Crimson Tie / Tactical Accent */}
        <path
          d="M31 49 L33 49 L34 59 L32 63 L30 59 Z"
          fill="url(#avatar-accent)"
        />

        {/* Neck */}
        <path
          d="M27 38 L37 38 L36 46 L28 46 Z"
          fill="#4A111A"
        />

        {/* Head / Jaw */}
        <path
          d="M22 24 C22 17, 42 17, 42 24 C42 32, 38 39, 32 39 C26 39, 22 32, 22 24 Z"
          fill="url(#avatar-skin)"
        />

        {/* Professional Styled Hair */}
        <path
          d="M21 23 C20 16, 26 12, 33 12 C40 12, 44 15, 43 21 C41 18, 38 15, 32 15 C26 15, 23 18, 21 23 Z"
          fill="url(#avatar-hair)"
        />

        {/* Ears */}
        <circle cx="21.5" cy="26" r="2.5" fill="#4A111A" />
        <circle cx="42.5" cy="26" r="2.5" fill="#4A111A" />

        {/* Subtle Cybernetic Comm-link / Earpiece */}
        <rect x="42.5" y="25" width="2" height="4" rx="1" fill="#790B13" />
      </svg>
    </div>
  );
};
