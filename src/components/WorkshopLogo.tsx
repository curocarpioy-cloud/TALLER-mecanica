import { useState } from 'react';
import { Wrench } from 'lucide-react';

interface WorkshopLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const LOGO_SRC = '/src/assets/images/taller_automotriz_logo_1796247256923.jpg';
const HERO_SRC = '/src/assets/images/taller_garage_hero_1796247257655.jpg';

export function WorkshopLogo({ size = 'sm', className = '' }: WorkshopLogoProps) {
  const [imgError, setImgError] = useState(false);

  const sizeClasses = {
    sm: 'w-9 h-9 rounded-lg',
    md: 'w-14 h-14 rounded-xl',
    lg: 'w-20 h-20 rounded-2xl',
  }[size];

  if (imgError) {
    return (
      <div
        className={`${sizeClasses} bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 shadow-sm ${className}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 48 48"
          className="w-2/3 h-2/3"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="24" cy="24" r="20" stroke="#94A3B8" strokeWidth="2" />
          <rect x="17" y="10" width="14" height="12" rx="2" stroke="#D97706" strokeWidth="2" />
          <line x1="17" y1="14" x2="31" y2="14" stroke="#F8FAFC" strokeWidth="1.5" />
          <line x1="24" y1="22" x2="24" y2="38" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M13 28C17 31 31 31 35 28"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} overflow-hidden bg-slate-900 border border-slate-200/20 shrink-0 shadow-sm ${className}`}
    >
      <img
        src={LOGO_SRC}
        alt="Emblema Taller Automotriz Precision"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function WorkshopHeroImage() {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div className="w-full h-full min-h-[380px] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-10 text-center">
        <Wrench className="w-14 h-14 text-amber-500 mb-4" />
        <p className="font-display text-xl font-semibold text-white">
          Taller Automotriz Precision
        </p>
        <p className="text-sm text-slate-300 mt-2 max-w-sm">
          Control técnico de recepción, procedimientos y repuestos sincronizado con Google Sheets.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[380px] overflow-hidden bg-slate-900">
      <img
        src={HERO_SRC}
        alt="Área de servicio automotriz de precisión"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
        <p className="text-xs font-medium tracking-wide text-amber-300 mb-1.5">
          Control operativo de taller
        </p>
        <p className="font-display text-xl font-semibold leading-snug max-w-md">
          Historial de vehículos, procedimientos y repuestos siempre respaldado en tu hoja de cálculo.
        </p>
      </div>
    </div>
  );
}
