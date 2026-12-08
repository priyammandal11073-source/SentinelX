import React from 'react';

export interface SentinelIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
}

export type SentinelIcon = React.FC<SentinelIconProps>;
export type LucideIcon = SentinelIcon;

export function createSentinelIcon(
  displayName: string,
  paths: React.ReactNode
): SentinelIcon {
  const IconComponent: SentinelIcon = ({
    size = 24,
    strokeWidth = 1.75,
    className = '',
    ...props
  }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {paths}
    </svg>
  );
  IconComponent.displayName = displayName;
  return IconComponent;
}
