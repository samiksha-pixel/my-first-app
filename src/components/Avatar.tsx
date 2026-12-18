import { useEffect, useState } from 'react';
import type { MemberRole } from '../types';

interface AvatarProps {
  name: string;
  avatarUrl?: string;
  role?: MemberRole;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  ringClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-12 h-12 text-base',
};

const ICON_SIZES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'text-[13px]',
  sm: 'text-[16px]',
  md: 'text-[20px]',
  lg: 'text-[24px]',
};

export function Avatar({
  name,
  avatarUrl,
  role = 'member',
  size = 'md',
  online = false,
  ringClassName = 'ring-2 ring-crisp-white',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_CLASSES[size];
  const initials = name.trim().slice(0, 1).toUpperCase() || 'P';

  return (
    <div className="relative inline-flex shrink-0">
      {role === 'watcher' ? (
        <span
          role="img"
          aria-label={`${name} (Guest Watcher)`}
          className={`${sizeClass} rounded-full bg-light-surface-container-low text-light-on-surface-variant ${ringClassName} flex items-center justify-center`}
        >
          <span className={`material-symbols-outlined ${ICON_SIZES[size]}`} aria-hidden="true">
            person
          </span>
        </span>
      ) : (
        <span
          role="img"
          aria-label={name}
          className={`${sizeClass} rounded-full bg-light-primary text-light-on-primary font-label font-semibold ${ringClassName} flex items-center justify-center`}
        >
          {initials}
        </span>
      )}

      {avatarUrl && !imgFailed && (
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 ${sizeClass} rounded-full object-cover ${ringClassName} transition-opacity duration-150 ${
            imgLoaded ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      {online && role !== 'watcher' && (
        <span
          role="status"
          aria-label={`${name} online`}
          className="inline-block w-2.5 h-2.5 rounded-full bg-success ring-2 ring-crisp-white absolute bottom-0 right-0 z-10"
        />
      )}
    </div>
  );
}
