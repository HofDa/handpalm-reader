import type { PalmReading } from '../types/palm';
import { loadImage } from './imageUtils';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        let clipped = rest;
        while (ctx.measureText(`${clipped}…`).width > maxWidth && clipped.length > 4) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(clipped === rest ? clipped : `${clipped}…`, x, curY);
        return curY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Renders a shareable vertical Oracle Card PNG (900x1400) with the scanned palm,
 * glowing detected lines, archetype title, stats, and stamp.
 */
export async function renderShareCardBlob(reading: PalmReading): Promise<Blob> {
  const W = 900;
  const H = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#181034');
  bg.addColorStop(0.55, '#0e0a1e');
  bg.addColorStop(1, '#1a1130');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative outer gold frame
  ctx.strokeStyle = 'rgba(244, 201, 93, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 36);
  ctx.stroke();

  // Header branding
  ctx.fillStyle = '#f4c95d';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ AURELIA NOCTIS – DAS HAND-ORAKEL ✦', W / 2, 86);

  // Scanned hand image frame with drawn lines
  const imgBoxX = 90;
  const imgBoxY = 120;
  const imgBoxW = W - 180;
  const imgBoxH = 520;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 28);
  ctx.clip();

  try {
    const img = await loadImage(reading.imageDataUrl);
    // Cover-fit image
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = imgBoxW / imgBoxH;
    let drawW = imgBoxW;
    let drawH = imgBoxH;
    let drawX = imgBoxX;
    let drawY = imgBoxY;

    if (imgRatio > boxRatio) {
      drawW = imgBoxH * imgRatio;
      drawX = imgBoxX - (drawW - imgBoxW) / 2;
    } else {
      drawH = imgBoxW / imgRatio;
      drawY = imgBoxY - (drawH - imgBoxH) / 2;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Subtle dark vignette for glowing lines
    ctx.fillStyle = 'rgba(12, 9, 24, 0.25)';
    ctx.fillRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH);

    // Draw detected palm lines
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const strokes = reading.lines.map(({ points, color }) => ({ points, color }));
    if (reading.yoga?.branchPoints) strokes.push({ points: reading.yoga.branchPoints, color: '#ff2d2d' });
    for (const line of strokes) {
      if (line.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = line.color;
      ctx.shadowColor = line.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 6;
      ctx.beginPath();
      line.points.forEach((p, idx) => {
        const px = drawX + p.x * drawW;
        const py = drawY + p.y * drawH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }
  } catch {
    ctx.fillStyle = '#231842';
    ctx.fillRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH);
  }
  ctx.restore();

  // Image border
  ctx.strokeStyle = 'rgba(244, 201, 93, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 28);
  ctx.stroke();

  // Tilted Oracle Stamp
  ctx.save();
  ctx.translate(imgBoxX + imgBoxW - 135, imgBoxY + 66);
  ctx.rotate(0.14);
  ctx.fillStyle = 'rgba(244, 201, 93, 0.16)';
  ctx.strokeStyle = '#f4c95d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-120, -26, 240, 52, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe596';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(reading.oracleStamp, 0, 7);
  ctx.restore();

  // Archetype Badge
  ctx.fillStyle = '#a87ffb';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(reading.archetypeBadge.toUpperCase(), W / 2, 690);

  // Archetype Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px Georgia, serif';
  let nextY = wrapText(ctx, reading.archetypeTitle, W / 2, 742, W - 140, 46, 2);

  // Element subtitle
  ctx.fillStyle = '#f4c95d';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(reading.elementTitle, W / 2, nextY + 18);

  // Top 3 fun stats bars
  let statY = nextY + 72;
  ctx.textAlign = 'left';
  for (const stat of reading.stats.slice(0, 4)) {
    ctx.fillStyle = '#e7e2f8';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(`${stat.emoji} ${stat.label}`, 90, statY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4c95d';
    ctx.fillText(`${stat.value}%`, W - 90, statY);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(90, statY + 12, W - 180, 16, 8);
    ctx.fill();

    const barGrad = ctx.createLinearGradient(90, 0, W - 90, 0);
    barGrad.addColorStop(0, '#ff6b8b');
    barGrad.addColorStop(1, '#f4c95d');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(90, statY + 12, ((W - 180) * stat.value) / 100, 16, 8);
    ctx.fill();

    ctx.textAlign = 'left';
    statY += 66;
  }

  // Forecast box
  const boxY = Math.max(statY + 14, 1085);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.strokeStyle = 'rgba(168, 127, 251, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(76, boxY, W - 152, 185, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3ef0b4';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(reading.yoga ? `🔴 ${reading.yoga.name.toUpperCase()} · ${reading.yoga.location}` : '🪔 WAS DIE GRAHAS ANKÜNDIGEN', 106, boxY + 38);

  ctx.fillStyle = '#f3efff';
  ctx.font = '400 21px system-ui, sans-serif';
  wrapText(ctx, reading.yoga?.meaning ?? reading.forecast48h, 106, boxY + 74, W - 212, 30, 3);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(231, 226, 248, 0.6)';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText(
    `Ratna: ${reading.luckySnack}  •  Mulank: ${reading.luckyNumber}`,
    W / 2,
    H - 56
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Karten-Export fehlgeschlagen'));
    }, 'image/png');
  });
}
