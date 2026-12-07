import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { LineReading, NormalizedPoint, PalmLineId } from '../types/palm';

interface PalmLinesCanvasProps {
  imageDataUrl: string;
  lines: LineReading[];
  selectedLineId: PalmLineId | null;
  onSelectLine: (id: PalmLineId) => void;
}

function buildSmoothSvgPath(points: NormalizedPoint[], width = 1000, height = 1000): string {
  if (points.length < 2) return '';
  const scaled = points.map((p) => ({ x: p.x * width, y: p.y * height }));
  let d = `M ${scaled[0].x.toFixed(1)} ${scaled[0].y.toFixed(1)}`;
  for (let i = 1; i < scaled.length - 1; i++) {
    const midX = (scaled[i].x + scaled[i + 1].x) / 2;
    const midY = (scaled[i].y + scaled[i + 1].y) / 2;
    d += ` Q ${scaled[i].x.toFixed(1)} ${scaled[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = scaled[scaled.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function PalmLinesCanvas({
  imageDataUrl,
  lines,
  selectedLineId,
  onSelectLine,
}: PalmLinesCanvasProps) {
  const [showOverlay, setShowOverlay] = useState(true);
  const [aspect, setAspect] = useState<{ w: number; h: number }>({ w: 3, h: 4 });

  return (
    <div className="palm-canvas-wrap">
      <div
        className="palm-canvas-stage"
        style={{ aspectRatio: `${aspect.w} / ${aspect.h}` }}
      >
        <img
          src={imageDataUrl}
          alt="Analysierte Handfläche"
          className="palm-result-img"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              setAspect({ w: img.naturalWidth, h: img.naturalHeight });
            }
          }}
        />

        {showOverlay && (
          <svg
            viewBox={`0 0 ${aspect.w} ${aspect.h}`}
            preserveAspectRatio="none"
            className="palm-lines-svg"
            role="img"
            aria-label="Erkannte Handlinien"
          >
            <defs>
              <filter id="palmGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {lines.map((line) => {
              const isSelected = selectedLineId === line.id;
              const isDimmed = selectedLineId !== null && !isSelected;
              const pathD = buildSmoothSvgPath(line.points, aspect.w, aspect.h);
              const strokeBase = Math.max(aspect.w, aspect.h) * 0.011;
              const midPt = line.points[Math.floor(line.points.length / 2)];

              return (
                <g
                  key={line.id}
                  className={`palm-line-group ${isSelected ? 'selected' : ''} ${
                    isDimmed ? 'dimmed' : ''
                  }`}
                  onClick={() => onSelectLine(line.id)}
                >
                  {/* Wide transparent hit target */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={strokeBase * 4}
                    strokeLinecap="round"
                  />
                  {/* Glowing colored stroke */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={line.color}
                    strokeWidth={isSelected ? strokeBase * 1.45 : strokeBase}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#palmGlow)"
                    className="palm-line-stroke"
                  />
                  {/* Interactive midpoint dot */}
                  {midPt && (
                    <circle
                      cx={midPt.x * aspect.w}
                      cy={midPt.y * aspect.h}
                      r={isSelected ? strokeBase * 1.35 : strokeBase * 0.9}
                      fill={line.color}
                      stroke="#0c0918"
                      strokeWidth={strokeBase * 0.45}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        )}

        <button
          type="button"
          className="overlay-toggle-btn"
          onClick={() => setShowOverlay((v) => !v)}
        >
          {showOverlay ? <EyeOff size={15} /> : <Eye size={15} />}
          <span>{showOverlay ? 'Linien aus' : 'Linien an'}</span>
        </button>
      </div>

      {/* Quick selectable legend pills */}
      <div className="line-legend">
        {lines.map((line) => {
          const active = selectedLineId === line.id;
          return (
            <button
              key={line.id}
              type="button"
              className={`legend-chip ${active ? 'active' : ''}`}
              style={{ '--line-color': line.color } as React.CSSProperties}
              onClick={() => onSelectLine(line.id)}
            >
              <span className="legend-dot" style={{ backgroundColor: line.color }} />
              <span>{line.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
