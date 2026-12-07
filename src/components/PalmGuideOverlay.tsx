import type { HandSide } from '../types/palm';

interface PalmGuideOverlayProps {
  handSide: HandSide;
  status: 'good' | 'warn' | 'low';
}

export function PalmGuideOverlay({ handSide, status }: PalmGuideOverlayProps) {
  const strokeColor =
    status === 'good' ? '#3ef0b4' : status === 'warn' ? '#f4c95d' : 'rgba(255, 255, 255, 0.5)';

  return (
    <div className="palm-guide-overlay" aria-hidden="true">
      <svg
        viewBox="0 0 300 400"
        className={`palm-guide-svg ${handSide === 'right' ? 'mirrored' : ''}`}
        fill="none"
      >
        {/* Corner scanning brackets */}
        <path d="M24 62 V32 H54" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        <path d="M276 62 V32 H246" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        <path d="M24 338 V368 H54" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        <path d="M276 338 V368 H246" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" opacity="0.7" />

        {/* Stylized open left-palm silhouette (thumb on left) */}
        <path
          d="M108 350
             L108 312
             C86 300 72 280 56 250
             C46 232 36 218 44 206
             C52 195 66 202 76 218
             L89 240
             L84 134
             C83 116 105 114 107 132
             L114 204
             L124 88
             C126 70 150 70 151 89
             L151 198
             L169 96
             C172 78 195 82 193 100
             L185 204
             L210 132
             C215 116 236 123 230 140
             L205 234
             C202 268 192 296 176 312
             L176 350"
          stroke={strokeColor}
          strokeWidth="2.6"
          strokeDasharray="7 6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle dotted guide lines inside palm */}
        <path
          d="M196 226 Q150 232 104 214"
          stroke="#ff6b8b"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />
        <path
          d="M100 240 Q148 252 192 264"
          stroke="#4cd7ff"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />
        <path
          d="M100 242 Q132 276 124 316"
          stroke="#3ef0b4"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
