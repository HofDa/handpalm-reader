import type { HandSide } from '../types/palm';

export interface DemoHandPreset {
  id: string;
  label: string;
  subtitle: string;
  skinBase: string;
  skinShadow: string;
  creaseColor: string;
  seedOffset: number;
}

export const DEMO_HAND_PRESETS: DemoHandPreset[] = [
  {
    id: 'mondlicht',
    label: 'Die Hand der Träumerin',
    subtitle: 'Geschwungene Kopflinie zum Mondberg',
    skinBase: '#e3b494',
    skinShadow: '#c78f6c',
    creaseColor: '#7a4932',
    seedOffset: 0,
  },
  {
    id: 'herz',
    label: 'Die Hand der Liebenden',
    subtitle: 'Tiefe Herzlinie, Zeichen der Venus',
    skinBase: '#d49d79',
    skinShadow: '#b47855',
    creaseColor: '#693c26',
    seedOffset: 1,
  },
  {
    id: 'glueck',
    label: 'Die gezeichnete Hand',
    subtitle: 'Schicksalslinie & Mal der Seherin',
    skinBase: '#c68863',
    skinShadow: '#9e6543',
    creaseColor: '#562f1c',
    seedOffset: 2,
  },
];

/**
 * Renders a realistic stylized hand with genuine dark palm creases onto a canvas
 * so users without a camera (or testing on desktop) can run the full CV pipeline.
 */
export function renderDemoHandDataUrl(
  preset: DemoHandPreset,
  handSide: HandSide,
  width = 540,
  height = 720
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Atmospheric dark background
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    height * 0.7
  );
  bg.addColorStop(0, '#231842');
  bg.addColorStop(1, '#0b0816');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative starfield in background
  ctx.fillStyle = 'rgba(244, 201, 93, 0.28)';
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 97 + preset.seedOffset * 41) % width);
    const sy = ((i * 131 + preset.seedOffset * 73) % height);
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  if (handSide === 'right') {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  // Draw hand silhouette (left palm facing camera: thumb on left, pinky on right)
  const palmGrad = ctx.createLinearGradient(width * 0.2, height * 0.15, width * 0.82, height * 0.88);
  palmGrad.addColorStop(0, preset.skinBase);
  palmGrad.addColorStop(1, preset.skinShadow);

  ctx.fillStyle = palmGrad;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 24;

  // Wrist + palm base
  ctx.beginPath();
  ctx.roundRect(width * 0.25, height * 0.41, width * 0.5, height * 0.43, [46, 46, 86, 86]);
  ctx.fill();

  // Wrist extension
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.roundRect(width * 0.34, height * 0.78, width * 0.32, height * 0.22, 22);
  ctx.fill();

  // Fingers (index, middle, ring, pinky)
  const fingers = [
    { x: 0.27, y: 0.17, w: 0.095, h: 0.29, rot: -0.06 },
    { x: 0.40, y: 0.11, w: 0.10, h: 0.35, rot: -0.01 },
    { x: 0.53, y: 0.15, w: 0.095, h: 0.32, rot: 0.04 },
    { x: 0.65, y: 0.24, w: 0.085, h: 0.25, rot: 0.1 },
  ];

  for (const f of fingers) {
    ctx.save();
    ctx.translate(width * (f.x + f.w / 2), height * (f.y + f.h));
    ctx.rotate(f.rot);
    ctx.beginPath();
    ctx.roundRect(-width * (f.w / 2), -height * f.h, width * f.w, height * f.h, 28);
    ctx.fill();
    ctx.restore();
  }

  // Thumb on left side
  ctx.save();
  ctx.translate(width * 0.28, height * 0.68);
  ctx.rotate(-0.62);
  ctx.beginPath();
  ctx.roundRect(-width * 0.06, -height * 0.25, width * 0.11, height * 0.28, 30);
  ctx.fill();
  ctx.restore();

  // Soft anatomical mount shading on the palm
  const mountGrad = ctx.createRadialGradient(
    width * 0.36,
    height * 0.67,
    10,
    width * 0.36,
    height * 0.67,
    width * 0.19
  );
  mountGrad.addColorStop(0, 'rgba(255, 232, 210, 0.22)');
  mountGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = mountGrad;
  ctx.beginPath();
  ctx.arc(width * 0.36, height * 0.67, width * 0.19, 0, Math.PI * 2);
  ctx.fill();

  // Draw distinct palm creases so the real CV algorithm detects different curves per preset!
  const d = preset.seedOffset;
  ctx.lineCap = 'round';
  ctx.strokeStyle = preset.creaseColor;

  // Heart line
  ctx.lineWidth = 4.2 + d * 0.4;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(width * 0.72, height * (0.52 + d * 0.01));
  ctx.quadraticCurveTo(width * 0.54, height * (0.54 - d * 0.018), width * 0.33, height * (0.47 + d * 0.01));
  ctx.stroke();

  // Head line
  ctx.lineWidth = 3.8;
  ctx.globalAlpha = 0.68;
  ctx.beginPath();
  ctx.moveTo(width * 0.30, height * 0.56);
  ctx.quadraticCurveTo(width * 0.50, height * (0.60 + d * 0.015), width * 0.70, height * (0.64 + d * 0.012));
  ctx.stroke();

  // Life line
  ctx.lineWidth = 4.4;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(width * 0.30, height * 0.56);
  ctx.quadraticCurveTo(width * (0.46 + d * 0.018), height * 0.68, width * (0.41 + d * 0.01), height * 0.81);
  ctx.stroke();

  // Fate line
  ctx.lineWidth = 2.9;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(width * (0.52 - d * 0.01), height * 0.81);
  ctx.quadraticCurveTo(width * (0.53 + d * 0.015), height * 0.66, width * 0.50, height * 0.50);
  ctx.stroke();

  // Bonus outer crease
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.moveTo(width * 0.72, height * 0.69);
  ctx.quadraticCurveTo(width * 0.65, height * (0.73 + d * 0.01), width * 0.58, height * 0.77);
  ctx.stroke();

  // Subtle fine micro-lines for texture
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(width * (0.35 + i * 0.06), height * (0.50 + (i % 3) * 0.08));
    ctx.lineTo(width * (0.42 + i * 0.05), height * (0.54 + (i % 2) * 0.09));
    ctx.stroke();
  }

  ctx.restore();
  return canvas.toDataURL('image/jpeg', 0.92);
}
