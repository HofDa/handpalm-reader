import { useState } from 'react';
import { Eye, EyeOff, ScanLine } from 'lucide-react';
import type { LineReading, NormalizedPoint, PalmLineId, YogaMark, YogaSign } from '../types/palm';

interface PalmLinesCanvasProps {
  imageDataUrl: string;
  /** Preprocessed Retinex+CLAHE+Hessian crease map visualization */
  scanVisionUrl?: string;
  lines: LineReading[];
  selectedLineId: PalmLineId | null;
  onSelectLine: (id: PalmLineId) => void;
  /** Special sign drawn in red on the palm, like a palmist's marker */
  yoga?: YogaSign;
}

const YOGA_RED = '#ff2d2d';

/** Point and tangent angle (degrees) at position t (0..1) along a polyline, in pixel space. */
function pointAlong(points: NormalizedPoint[], t: number, w: number, h: number) {
  const n = points.length;
  const f = Math.max(0, Math.min(1, t)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const a = points[i];
  const b = points[i + 1];
  const k = f - i;
  const x = (a.x + (b.x - a.x) * k) * w;
  const y = (a.y + (b.y - a.y) * k) * h;
  const angle = (Math.atan2((b.y - a.y) * h, (b.x - a.x) * w) * 180) / Math.PI;
  return { x, y, angle };
}

/** Path for each sign shape in local coordinates (x axis = line direction), scaled by s. */
function yogaMarkPath(mark: YogaMark, s: number): string {
  const p = (x: number, y: number) => `${(x * s).toFixed(1)} ${(y * s).toFixed(1)}`;
  switch (mark) {
    case 'fork':
      return `M ${p(-1.3, 0)} L ${p(0, 0)} M ${p(0, 0)} L ${p(1.1, -0.6)} M ${p(0, 0)} L ${p(1.25, 0.05)} M ${p(0, 0)} L ${p(1, 0.65)}`;
    case 'trident':
      return `M ${p(-1.1, 0)} L ${p(0.2, 0)} M ${p(0.2, -0.65)} L ${p(0.2, 0.65)} M ${p(0.2, -0.65)} L ${p(1.05, -0.65)} M ${p(0.2, 0)} L ${p(1.2, 0)} M ${p(0.2, 0.65)} L ${p(1.05, 0.65)}`;
    case 'fish':
      return `M ${p(-0.9, 0)} Q ${p(0, -0.75)} ${p(0.95, 0)} Q ${p(0, 0.75)} ${p(-0.9, 0)} M ${p(-0.9, 0)} L ${p(-1.45, -0.45)} M ${p(-0.9, 0)} L ${p(-1.45, 0.45)}`;
    case 'star':
      return `M ${p(-1, 0)} L ${p(1, 0)} M ${p(0, -1)} L ${p(0, 1)} M ${p(-0.7, -0.7)} L ${p(0.7, 0.7)} M ${p(-0.7, 0.7)} L ${p(0.7, -0.7)}`;
    case 'triangle':
      return `M ${p(-0.85, 0.6)} L ${p(0, -0.85)} L ${p(0.85, 0.6)} Z`;
  }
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
  scanVisionUrl,
  lines,
  selectedLineId,
  onSelectLine,
  yoga,
}: PalmLinesCanvasProps) {
  const [viewMode, setViewMode] = useState<'lines' | 'vision' | 'photo'>('lines');
  const [aspect, setAspect] = useState<{ w: number; h: number }>({ w: 3, h: 4 });

  const activeMode = viewMode === 'vision' && !scanVisionUrl ? 'lines' : viewMode;
  const showOverlay = activeMode !== 'photo';
  const activeImgSrc = activeMode === 'vision' && scanVisionUrl ? scanVisionUrl : imageDataUrl;

  const cycleViewMode = () => {
    setViewMode((prev) => {
      if (prev === 'lines') return scanVisionUrl ? 'vision' : 'photo';
      if (prev === 'vision') return 'photo';
      return 'lines';
    });
  };

  return (
    <div className="palm-canvas-wrap">
      <div
        className="palm-canvas-stage"
        style={{ aspectRatio: `${aspect.w} / ${aspect.h}` }}
      >
        <img
          src={activeImgSrc}
          alt={activeMode === 'vision' ? 'Vorverarbeitete Faltenkarte der Hand' : 'Analysierte Handfläche'}
          className="palm-result-img"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (activeMode !== 'vision' && img.naturalWidth && img.naturalHeight) {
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

            {(() => {
              const yogaLine = yoga && lines.find((l) => l.id === yoga.lineId);
              if (!yoga || !yogaLine || yogaLine.points.length < 2) return null;
              if (yoga.branchPoints) return (
                <path d={buildSmoothSvgPath(yoga.branchPoints, aspect.w, aspect.h)}
                  fill="none" stroke={YOGA_RED} strokeWidth={Math.max(aspect.w, aspect.h) * 0.005}
                  strokeLinecap="round" onClick={() => onSelectLine(yoga.lineId)} />
              );
              const { x, y, angle } = pointAlong(yogaLine.points, yoga.t, aspect.w, aspect.h);
              const size = Math.max(aspect.w, aspect.h) * 0.04;
              const stroke = Math.max(aspect.w, aspect.h) * 0.0065;
              return (
                <g
                  className="yoga-mark"
                  transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                  onClick={() => onSelectLine(yoga.lineId)}
                >
                  <circle
                    r={size * 2}
                    fill="none"
                    stroke={YOGA_RED}
                    strokeWidth={stroke * 0.6}
                    strokeDasharray={`${stroke * 2} ${stroke * 1.6}`}
                    className="yoga-ring"
                  />
                  <path
                    d={yogaMarkPath(yoga.mark, size)}
                    transform={`rotate(${angle.toFixed(1)})`}
                    fill="none"
                    stroke={YOGA_RED}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })()}
          </svg>
        )}

        <button
          type="button"
          className="overlay-toggle-btn"
          onClick={cycleViewMode}
          title="Ansicht umschalten: Linien, Falten-Scan oder Foto"
        >
          {activeMode === 'lines' ? (
            <>
              <ScanLine size={15} />
              <span>{scanVisionUrl ? 'Scan-Sicht' : 'Linien aus'}</span>
            </>
          ) : activeMode === 'vision' ? (
            <>
              <EyeOff size={15} />
              <span>Nur Foto</span>
            </>
          ) : (
            <>
              <Eye size={15} />
              <span>Linien an</span>
            </>
          )}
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
