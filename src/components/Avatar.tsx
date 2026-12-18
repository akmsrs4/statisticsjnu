import { useEffect, useState } from 'react';

interface AvatarProps {
  name: string;
  initials: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Avatar({
  name,
  initials,
  photoUrl = '',
  size = 'md',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-xs rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 text-base rounded-xl'
        : 'w-11 h-11 text-sm rounded-lg';

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={`${name} profile photo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-cover border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} bg-slate-900 text-white flex items-center justify-center font-semibold tracking-wide shrink-0 font-mono tabular-nums`}
    >
      {initials}
    </div>
  );
}
