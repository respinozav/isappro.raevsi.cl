import {useState} from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const LOGO_SRC = '/assets/aistudio/WhatsApp_Image_2026-12-16_at_21.18.18_7c86a8bf.jpeg';

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string> = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-14 w-14',
  lg: 'h-20 w-20',
  xl: 'h-28 w-28',
};

export function BrandLogo({size = 'md', className = ''}: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${className} rounded-full bg-[#102845] ring-2 ring-[#0AA35F] flex items-center justify-center shrink-0 select-none`}
        aria-label="ISAPPRO"
      >
        <svg viewBox="0 0 64 64" className="h-4/5 w-4/5" aria-hidden="true">
          <path
            d="M32 6L52 14V31C52 44.2 43.4 54.6 32 58C20.6 54.6 12 44.2 12 31V14L32 6Z"
            fill="#0AA35F"
          />
          <path
            d="M23 32.5L29.5 39L42 25.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="44" cy="23.5" r="3" fill="#F4A51C" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${className} rounded-full overflow-hidden shrink-0 bg-white`}
    >
      <img
        src={LOGO_SRC}
        alt="Logotipo oficial de ISAPPRO"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover scale-[1.16]"
      />
    </div>
  );
}
