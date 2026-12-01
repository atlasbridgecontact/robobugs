import React from 'react';
import { AvatarConfig } from '../types/game';

interface AvatarPreviewSvgProps {
  avatar: AvatarConfig;
  size?: number;
}

export const AvatarPreviewSvg: React.FC<AvatarPreviewSvgProps> = ({
  avatar,
  size = 110,
}) => {
  const capeColor =
    avatar.cape === 'heroRed'
      ? '#EF4444'
      : avatar.cape === 'polkaGold'
        ? '#F59E0B'
        : avatar.cape === 'frogGreen'
          ? '#10B981'
          : null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Explorer avatar preview"
    >
      {/* Ground shadow */}
      <ellipse cx="54" cy="104" rx="28" ry="8" fill="rgba(30,41,59,0.12)" />

      {/* Cape */}
      {capeColor && (
        <path
          d="M32 62 L20 98 Q54 106 88 98 L76 62 Z"
          fill={capeColor}
          stroke="#1E293B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      )}

      {/* Backpack */}
      <rect
        x="30"
        y="60"
        width="48"
        height="34"
        rx="12"
        fill="#4D7C0F"
        stroke="#1E293B"
        strokeWidth="3"
      />

      {/* Outfit Shirt / Torso */}
      <circle
        cx="54"
        cy="76"
        r="22"
        fill={avatar.outfitColor}
        stroke="#1E293B"
        strokeWidth="3"
      />

      {/* Head */}
      <circle
        cx="54"
        cy="46"
        r="21"
        fill="#FDE68A"
        stroke="#1E293B"
        strokeWidth="3"
      />

      {/* Boy Hair with cheerful tousled tufts */}
      <path
        d="M33 43 A21 21 0 0 1 75 43 Z"
        fill="#78350F"
        stroke="#1E293B"
        strokeWidth="3"
      />
      {avatar.hat === 'none' && (
        <path
          d="M44 26 Q49 16 56 23 Q61 17 65 26"
          fill="#78350F"
          stroke="#1E293B"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}

      {/* Eyes / Glasses */}
      {avatar.glasses === 'none' && (
        <>
          <circle cx="46" cy="48" r="3.2" fill="#1E293B" />
          <circle cx="62" cy="48" r="3.2" fill="#1E293B" />
        </>
      )}

      {avatar.glasses === 'googly' && (
        <>
          <circle cx="45" cy="47" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="63" cy="47" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="47" cy="45" r="3" fill="#1E293B" />
          <circle cx="61" cy="49" r="3" fill="#1E293B" />
        </>
      )}

      {avatar.glasses === 'star' && (
        <>
          <polygon
            points="45,39 48,45 54,46 49,50 50,56 45,53 40,56 41,50 36,46 42,45"
            fill="#FACC15"
            stroke="#1E293B"
            strokeWidth="2"
          />
          <polygon
            points="63,39 66,45 72,46 67,50 68,56 63,53 58,56 59,50 54,46 60,45"
            fill="#FACC15"
            stroke="#1E293B"
            strokeWidth="2"
          />
        </>
      )}

      {avatar.glasses === 'goggles' && (
        <>
          <rect x="34" y="40" width="18" height="14" rx="5" fill="#7DD3FC" stroke="#1E293B" strokeWidth="2.5" />
          <rect x="56" y="40" width="18" height="14" rx="5" fill="#7DD3FC" stroke="#1E293B" strokeWidth="2.5" />
          <line x1="52" y1="47" x2="56" y2="47" stroke="#1E293B" strokeWidth="3" />
        </>
      )}

      {/* Smile */}
      <path
        d="M47 56 Q54 61 61 56"
        stroke="#1E293B"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Funny Hats */}
      {avatar.hat === 'propeller' && (
        <g>
          <path d="M35 32 Q54 15 73 32 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="2.5" />
          <line x1="54" y1="22" x2="54" y2="14" stroke="#1E293B" strokeWidth="3" />
          <ellipse cx="45" cy="14" rx="10" ry="3.5" fill="#FACC15" stroke="#1E293B" strokeWidth="2" />
          <ellipse cx="63" cy="14" rx="10" ry="3.5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
        </g>
      )}

      {avatar.hat === 'frog' && (
        <g>
          <path d="M33 34 Q54 18 75 34 Z" fill="#22C55E" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="42" cy="24" r="7" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="66" cy="24" r="7" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="42" cy="24" r="3" fill="#1E293B" />
          <circle cx="66" cy="24" r="3" fill="#1E293B" />
        </g>
      )}

      {avatar.hat === 'cheeseCrown' && (
        <g>
          <polygon
            points="35,33 40,16 50,26 54,13 58,26 68,16 73,33"
            fill="#FACC15"
            stroke="#1E293B"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="47" cy="28" r="2.2" fill="#D97706" />
          <circle cx="60" cy="27" r="2.6" fill="#D97706" />
        </g>
      )}

      {avatar.hat === 'wizard' && (
        <g>
          <ellipse cx="54" cy="31" rx="26" ry="5" fill="#6366F1" stroke="#1E293B" strokeWidth="2.5" />
          <polygon points="39,30 54,6 69,30" fill="#818CF8" stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="54" cy="20" r="3" fill="#FDE047" />
        </g>
      )}

      {/* Helper Pet Follower */}
      {avatar.pet === 'duckbot' && (
        <g transform="translate(86, 78)">
          <circle cx="14" cy="16" r="11" fill="#FACC15" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="16" cy="5" r="8" fill="#FACC15" stroke="#1E293B" strokeWidth="2.5" />
          <polygon points="23,4 30,6 23,8" fill="#F97316" stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="18" cy="4" r="2" fill="#1E293B" />
        </g>
      )}

      {avatar.pet === 'toast' && (
        <g transform="translate(86, 78)">
          <rect x="4" y="4" width="22" height="22" rx="6" fill="#FDE68A" stroke="#92400E" strokeWidth="3" />
          <rect x="10" y="9" width="10" height="7" rx="2" fill="#FACC15" />
          <circle cx="11" cy="18" r="1.8" fill="#1E293B" />
          <circle cx="19" cy="18" r="1.8" fill="#1E293B" />
        </g>
      )}

      {avatar.pet === 'pocketbug' && (
        <g transform="translate(86, 80)">
          <circle cx="14" cy="14" r="11" fill="#EC4899" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="11" cy="11" r="2.2" fill="#FFFFFF" />
          <circle cx="17" cy="11" r="2.2" fill="#FFFFFF" />
          <line x1="10" y1="4" x2="7" y2="-2" stroke="#1E293B" strokeWidth="2" />
          <line x1="18" y1="4" x2="21" y2="-2" stroke="#1E293B" strokeWidth="2" />
        </g>
      )}

      {avatar.pet === 'slimecube' && (
        <g transform="translate(86, 80)">
          <rect x="3" y="4" width="22" height="20" rx="6" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="10" cy="13" r="2.2" fill="#1E293B" />
          <circle cx="18" cy="13" r="2.2" fill="#1E293B" />
        </g>
      )}
    </svg>
  );
};
