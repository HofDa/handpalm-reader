import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { SCAN_MESSAGES } from '../engine/readingGenerator';

interface ScanAnimationProps {
  imageDataUrl: string;
}

export function ScanAnimation({ imageDataUrl }: ScanAnimationProps) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % SCAN_MESSAGES.length);
    }, 520);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="scan-stage">
      <div className="scan-photo-frame">
        <img src={imageDataUrl} alt="Gescannte Handfläche" className="scan-photo" />
        <div className="scan-grid-overlay" />
        <div className="scan-laser-beam" />
        <div className="scan-corner tl" />
        <div className="scan-corner tr" />
        <div className="scan-corner bl" />
        <div className="scan-corner br" />
      </div>

      <div className="scan-status-box">
        <div className="scan-badge">
          <Sparkles size={16} className="spin-slow" />
          <span>Handlinien werden entschlüsselt…</span>
        </div>
        <p className="scan-funny-msg">{SCAN_MESSAGES[msgIndex]}</p>
      </div>
    </div>
  );
}
