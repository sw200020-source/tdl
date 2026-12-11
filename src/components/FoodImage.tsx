import React, { useState } from 'react';
import {
  Coffee,
  Croissant,
  CupSoda,
  Drumstick,
  Popcorn,
  Utensils,
} from 'lucide-react';
import { FoodCategory } from '../types';

interface FoodImageProps {
  src: string;
  alt: string;
  category: FoodCategory;
  className?: string;
}

const FALLBACK_META: Record<
  FoodCategory,
  { bg: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  churros_sweets: {
    bg: 'from-[#F9ECEF] to-[#F3DDE2]',
    iconColor: 'text-[#C83E59]',
    Icon: Coffee,
  },
  meat_savory: {
    bg: 'from-[#F8EFE7] to-[#EFE0D0]',
    iconColor: 'text-[#A95624]',
    Icon: Drumstick,
  },
  popcorn: {
    bg: 'from-[#FAF4E5] to-[#F2E5C6]',
    iconColor: 'text-[#B86B19]',
    Icon: Popcorn,
  },
  drink: {
    bg: 'from-[#EAF5F7] to-[#D6ECEF]',
    iconColor: 'text-[#136F7D]',
    Icon: CupSoda,
  },
  restaurant: {
    bg: 'from-[#F2EFEA] to-[#E6E0D6]',
    iconColor: 'text-[#5C544B]',
    Icon: Utensils,
  },
  bakery_cafe: {
    bg: 'from-[#F7EFE6] to-[#ECDEC8]',
    iconColor: 'text-[#965410]',
    Icon: Croissant,
  },
};

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  alt,
  category,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const meta = FALLBACK_META[category];
  const Icon = meta.Icon;

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${meta.bg} px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className={`h-8 w-8 ${meta.iconColor} opacity-80`} />
        <span className="mt-2 line-clamp-2 text-xs font-medium text-[#4A443D]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
