import React from 'react';
import { RobotBug } from '../types/game';

interface BugSvgProps {
  bug: RobotBug;
  size?: number;
  silhouette?: boolean;
  className?: string;
}

export const BugSvg: React.FC<BugSvgProps> = ({
  bug,
  size = 88,
  silhouette = false,
  className = '',
}) => {
  const fill = silhouette ? '#CBD5E1' : bug.color;
  const accent = silhouette ? '#94A3B8' : bug.accentColor;
  const stroke = silhouette ? '#94A3B8' : '#1E293B';
  const eyeFill = silhouette ? '#94A3B8' : '#FFFFFF';
  const pupilFill = silhouette ? '#94A3B8' : '#1E293B';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={silhouette ? `Mystery bug ${bug.name}` : bug.name}
    >
      {/* Subtle ground shadow */}
      <ellipse cx="50" cy="84" rx="26" ry="7" fill="rgba(30,41,59,0.12)" />

      {/* Mechanical legs */}
      {bug.bugShape === 'spiderbot' ? (
        <g stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M31 40 L14 28 L8 36" />
          <path d="M29 49 L11 46 L7 55" />
          <path d="M29 59 L12 64 L9 73" />
          <path d="M34 68 L20 79 L18 86" />
          <path d="M69 40 L86 28 L92 36" />
          <path d="M71 49 L89 46 L93 55" />
          <path d="M71 59 L88 64 L91 73" />
          <path d="M66 68 L80 79 L82 86" />
        </g>
      ) : bug.bugShape === 'grasshopper' ? (
        <g stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 48 L17 42 L13 48" />
          <path d="M32 62 L14 44 L11 76 L20 79" fill="none" />
          <path d="M70 48 L83 42 L87 48" />
          <path d="M68 62 L86 44 L89 76 L80 79" fill="none" />
        </g>
      ) : (
        <g stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 46 L16 40 L12 46" />
          <path d="M28 56 L14 56 L11 63" />
          <path d="M32 66 L19 72 L17 79" />
          <path d="M70 46 L84 40 L88 46" />
          <path d="M72 56 L86 56 L89 63" />
          <path d="M68 66 L81 72 L83 79" />
        </g>
      )}

      {/* Antennae / Beetle Horns */}
      {bug.bugShape === 'rhino' ? (
        <g>
          <path
            d="M46 27 Q50 8 58 12 Q54 21 54 27 Z"
            fill={accent}
            stroke={stroke}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="57" cy="12" r="3" fill={accent} stroke={stroke} strokeWidth="2" />
        </g>
      ) : bug.bugShape === 'stagbeetle' ? (
        <g stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 26 Q31 12 42 10 Q38 18 44 25" fill={accent} />
          <path d="M60 26 Q69 12 58 10 Q62 18 56 25" fill={accent} />
        </g>
      ) : (
        <>
          <g stroke={stroke} strokeWidth="3" strokeLinecap="round">
            <path d="M41 28 Q34 15 26 16" />
            <path d="M59 28 Q66 15 74 16" />
          </g>
          <circle cx="25" cy="16" r="4" fill={accent} stroke={stroke} strokeWidth="2.5" />
          <circle cx="75" cy="16" r="4" fill={accent} stroke={stroke} strokeWidth="2.5" />
        </>
      )}

      {/* Shape-specific wings or accessories */}
      {(bug.bugShape === 'bee' ||
        bug.bugShape === 'firefly' ||
        bug.bugShape === 'cicada' ||
        bug.bugShape === 'moth') && (
        <g opacity={silhouette ? 0.8 : 0.92}>
          <ellipse
            cx="28"
            cy="46"
            rx="16"
            ry="9"
            transform="rotate(-24 28 46)"
            fill={silhouette ? '#CBD5E1' : '#E0F2FE'}
            stroke={stroke}
            strokeWidth="3"
          />
          <ellipse
            cx="72"
            cy="46"
            rx="16"
            ry="9"
            transform="rotate(24 72 46)"
            fill={silhouette ? '#CBD5E1' : '#E0F2FE'}
            stroke={stroke}
            strokeWidth="3"
          />
        </g>
      )}

      {bug.bugShape === 'dragonfly' && (
        <g opacity={silhouette ? 0.85 : 0.95}>
          <ellipse cx="24" cy="40" rx="19" ry="6.5" transform="rotate(-14 24 40)" fill={silhouette ? '#CBD5E1' : '#BAE6FD'} stroke={stroke} strokeWidth="2.8" />
          <ellipse cx="76" cy="40" rx="19" ry="6.5" transform="rotate(14 76 40)" fill={silhouette ? '#CBD5E1' : '#BAE6FD'} stroke={stroke} strokeWidth="2.8" />
          <ellipse cx="26" cy="54" rx="16" ry="5.5" transform="rotate(12 26 54)" fill={silhouette ? '#CBD5E1' : '#E0F2FE'} stroke={stroke} strokeWidth="2.8" />
          <ellipse cx="74" cy="54" rx="16" ry="5.5" transform="rotate(-12 74 54)" fill={silhouette ? '#CBD5E1' : '#E0F2FE'} stroke={stroke} strokeWidth="2.8" />
        </g>
      )}

      {bug.bugShape === 'butterfly' && (
        <g opacity={silhouette ? 0.85 : 0.96}>
          <ellipse cx="26" cy="42" rx="18" ry="13" transform="rotate(-18 26 42)" fill={silhouette ? '#CBD5E1' : accent} stroke={stroke} strokeWidth="3" />
          <ellipse cx="74" cy="42" rx="18" ry="13" transform="rotate(18 74 42)" fill={silhouette ? '#CBD5E1' : accent} stroke={stroke} strokeWidth="3" />
          <ellipse cx="29" cy="61" rx="13" ry="10" transform="rotate(18 29 61)" fill={fill} stroke={stroke} strokeWidth="3" />
          <ellipse cx="71" cy="61" rx="13" ry="10" transform="rotate(-18 71 61)" fill={fill} stroke={stroke} strokeWidth="3" />
          {!silhouette && (
            <>
              <circle cx="23" cy="40" r="4.5" fill="#FFFFFF" />
              <circle cx="77" cy="40" r="4.5" fill="#FFFFFF" />
            </>
          )}
        </g>
      )}

      {bug.bugShape === 'mantis' && (
        <g stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 38 L18 26 L24 20" fill="none" />
          <path d="M66 38 L82 26 L76 20" fill="none" />
          <circle cx="24" cy="20" r="4" fill={accent} />
          <circle cx="76" cy="20" r="4" fill={accent} />
        </g>
      )}

      {/* Main robot body */}
      {bug.bugShape === 'snail' ? (
        <>
          <rect x="28" y="54" width="44" height="22" rx="11" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <circle cx="52" cy="46" r="22" fill={accent} stroke={stroke} strokeWidth="3.5" />
          <circle cx="52" cy="46" r="11" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <circle cx="52" cy="46" r="4" fill={stroke} />
        </>
      ) : bug.bugShape === 'caterpillar' ? (
        <>
          <circle cx="50" cy="69" r="14" fill={accent} stroke={stroke} strokeWidth="3.2" />
          <circle cx="50" cy="56" r="16" fill={fill} stroke={stroke} strokeWidth="3.2" />
          <circle cx="50" cy="44" r="17" fill={accent} stroke={stroke} strokeWidth="3.2" />
        </>
      ) : bug.bugShape === 'roboroly' ? (
        <>
          <circle cx="50" cy="54" r="26" fill={fill} stroke={stroke} strokeWidth="3.5" />
          {!silhouette && (
            <>
              <path d="M27 48 Q50 56 73 48" stroke={accent} strokeWidth="4" fill="none" />
              <path d="M26 59 Q50 67 74 59" stroke={accent} strokeWidth="4" fill="none" />
              <path d="M32 70 Q50 76 68 70" stroke={stroke} strokeWidth="2.5" fill="none" />
            </>
          )}
        </>
      ) : bug.bugShape === 'dragonfly' ? (
        <rect x="40" y="34" width="20" height="47" rx="10" fill={fill} stroke={stroke} strokeWidth="3.5" />
      ) : (
        <ellipse cx="50" cy="54" rx="23" ry="25" fill={fill} stroke={stroke} strokeWidth="3.5" />
      )}

      {/* Shape-specific mechanical details */}
      {bug.bugShape === 'ladybug' && !silhouette && (
        <>
          <line x1="50" y1="39" x2="50" y2="79" stroke={stroke} strokeWidth="3" />
          <rect x="37" y="45" width="9" height="10" rx="2" fill="#334155" stroke={stroke} strokeWidth="1.5" />
          <rect x="54" y="45" width="9" height="10" rx="2" fill="#334155" stroke={stroke} strokeWidth="1.5" />
          <circle cx="40" cy="65" r="3.5" fill={accent} stroke={stroke} strokeWidth="1.5" />
          <circle cx="60" cy="65" r="3.5" fill={accent} stroke={stroke} strokeWidth="1.5" />
        </>
      )}

      {bug.bugShape === 'bee' && !silhouette && (
        <>
          <path d="M30 50 H70" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <path d="M31 62 H69" stroke={accent} strokeWidth="5" strokeLinecap="round" />
        </>
      )}

      {bug.bugShape === 'pillbug' && !silhouette && (
        <>
          <path d="M31 48 Q50 53 69 48" stroke={stroke} strokeWidth="2.5" fill="none" />
          <path d="M29 58 Q50 63 71 58" stroke={stroke} strokeWidth="2.5" fill="none" />
          <path d="M34 68 Q50 72 66 68" stroke={stroke} strokeWidth="2.5" fill="none" />
        </>
      )}

      {(bug.bugShape === 'beetle' || bug.bugShape === 'rhino' || bug.bugShape === 'stagbeetle') && !silhouette && (
        <>
          <polygon points="50,43 60,54 50,69 40,54" fill={accent} stroke={stroke} strokeWidth="2" />
          <line x1="50" y1="43" x2="50" y2="69" stroke={stroke} strokeWidth="2" />
        </>
      )}

      {(bug.bugShape === 'cricket' || bug.bugShape === 'grasshopper') && !silhouette && (
        <>
          <circle cx="50" cy="58" r="9" fill={accent} stroke={stroke} strokeWidth="2.5" />
          <circle cx="50" cy="58" r="3" fill={stroke} />
        </>
      )}

      {bug.bugShape === 'spiderbot' && !silhouette && (
        <>
          <circle cx="50" cy="57" r="11" fill={accent} stroke={stroke} strokeWidth="2.5" />
          <circle cx="50" cy="57" r="4" fill="#FFFFFF" />
        </>
      )}

      {(bug.bugShape === 'ant' ||
        bug.bugShape === 'weevil' ||
        bug.bugShape === 'cicada' ||
        bug.bugShape === 'moth' ||
        bug.bugShape === 'firefly') &&
        !silhouette && (
          <>
            <circle cx="50" cy="58" r="8" fill={accent} stroke={stroke} strokeWidth="2" />
            <circle cx="43" cy="68" r="2.2" fill={stroke} />
            <circle cx="57" cy="68" r="2.2" fill={stroke} />
          </>
        )}

      {/* Robot head / visor */}
      <rect x="33" y="24" width="34" height="20" rx="10" fill={silhouette ? '#CBD5E1' : '#334155'} stroke={stroke} strokeWidth="3" />

      {/* Expressive robot eyes */}
      {bug.bugShape === 'spiderbot' ? (
        <>
          <circle cx="40" cy="34" r="3.6" fill={eyeFill} />
          <circle cx="50" cy="32" r="4.4" fill={eyeFill} />
          <circle cx="60" cy="34" r="3.6" fill={eyeFill} />
          {!silhouette && (
            <>
              <circle cx="40" cy="34" r="1.7" fill={pupilFill} />
              <circle cx="50" cy="32" r="2.1" fill={pupilFill} />
              <circle cx="60" cy="34" r="1.7" fill={pupilFill} />
            </>
          )}
        </>
      ) : (
        <>
          <circle cx="43" cy="34" r="5" fill={eyeFill} />
          <circle cx="57" cy="34" r="5" fill={eyeFill} />
          {!silhouette && (
            <>
              <circle cx="44" cy="34" r="2.3" fill={pupilFill} />
              <circle cx="58" cy="34" r="2.3" fill={pupilFill} />
            </>
          )}
        </>
      )}
    </svg>
  );
};
