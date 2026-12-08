import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Compass,
  Download,
  Hand,
  Hash,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { HumorMode, PalmLineId, PalmReading } from '../types/palm';
import { HUMOR_MODES } from '../engine/readingGenerator';
import { renderShareCardBlob } from '../engine/exportCard';
import { PalmLinesCanvas } from './PalmLinesCanvas';

interface ReadingResultProps {
  reading: PalmReading;
  scanVisionUrl?: string;
  onChangeHumorMode: (mode: HumorMode) => void;
  onScanAgain: () => void;
  onScanOtherHand: () => void;
}

export function ReadingResult({
  reading,
  scanVisionUrl,
  onChangeHumorMode,
  onScanAgain,
  onScanOtherHand,
}: ReadingResultProps) {
  const [selectedLineId, setSelectedLineId] = useState<PalmLineId>(reading.yoga?.lineId ?? reading.lines[0]?.id ?? 'heart');
  const [exportState, setExportState] = useState<'idle' | 'busy' | 'done'>('idle');

  const selectedLine =
    reading.lines.find((l) => l.id === selectedLineId) ?? reading.lines[0];

  const handleShareOrDownload = async (preferShare: boolean) => {
    setExportState('busy');
    try {
      const blob = await renderShareCardBlob(reading);
      const file = new File([blob], `aurelia-noctis-${reading.handSide}.png`, {
        type: 'image/png',
      });

      if (
        preferShare &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Aurelia Noctis: ${reading.archetypeTitle}`,
          text: `Aurelia Noctis hat in meiner Hand gelesen: „${reading.archetypeTitle}“ 🔮`,
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aurelia-noctis-${reading.handSide}-orakel.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }

      setExportState('done');
      window.setTimeout(() => setExportState('idle'), 2200);
    } catch {
      setExportState('idle');
    }
  };

  return (
    <div className="result-layout">
      {/* Live Humor Mode Switcher */}
      <div className="result-mode-bar">
        <span className="mode-label">Stimme der Lesung:</span>
        <div className="humor-pills">
          {HUMOR_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`humor-pill ${reading.humorMode === m.id ? 'active' : ''}`}
              onClick={() => onChangeHumorMode(m.id)}
            >
              <span>{m.emoji}</span>
              <span>{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Hero Archetype Card */}
      <section className="hero-reading-card">
        <div className="hero-badges-row">
          <div className="oracle-stamp">{reading.oracleStamp}</div>
          <div className="archetype-badge">
            <Sparkles size={14} />
            <span>{reading.archetypeBadge}</span>
          </div>
        </div>
        <h2 className="archetype-title">{reading.archetypeTitle}</h2>
        <p className="opening-quip">{reading.openingQuip}</p>

        {reading.yoga && (
          <div className="yoga-box">
            <div className="yoga-box-head">
              <span className="yoga-dot" aria-hidden="true" />
              <div>
                <strong>
                  {reading.yoga.name} <span className="yoga-deva">{reading.yoga.devanagari}</span>
                </strong>
                <small>Rot markiert: {reading.yoga.location}</small>
              </div>
            </div>
            <p>{reading.yoga.meaning}</p>
          </div>
        )}

        <div className="element-box">
          <strong>{reading.elementTitle}</strong>
          <p>{reading.elementDescription}</p>
        </div>

        <div className="hand-side-note">
          <Hand size={15} className={reading.handSide === 'left' ? 'flip-h' : ''} />
          <span>{reading.handSideNote}</span>
        </div>

        <div className={`detection-note ${reading.features.landmarks ? 'ok' : 'warn'}`}>
          {reading.features.measuredCreases
            ? `${reading.lines.length} von 5 Linien sichtbar. ${reading.features.landmarks ? 'An der erkannten Handfläche ausgerichtet.' : 'Handposition anhand der Hautfläche geschätzt.'}`
            : reading.features.landmarks
            ? '✓ Hand erkannt – die Linien wurden an deiner Hand ausgerichtet.'
            : '⚠ Keine Hand erkannt – die Linien folgen einer Standard-Schablone. Für eine echte Lesung: offene Handfläche, gutes Licht.'}
        </div>
      </section>

      {/* Interactive Hand Map + Line Spotlight */}
      <section className="panel-card">
        <div className="section-head">
          <h3>Was deine Linien verraten</h3>
          <span className="section-hint">{reading.yoga ? 'Tippe auf eine Linie · Rot markiert ist die gedeutete Stelle.' : 'Tippe auf eine sichtbare Linie für ihre Deutung.'}</span>
        </div>

        <div className="lines-split">
          <PalmLinesCanvas
            imageDataUrl={reading.imageDataUrl}
            scanVisionUrl={scanVisionUrl}
            lines={reading.lines}
            selectedLineId={selectedLineId}
            onSelectLine={setSelectedLineId}
            yoga={reading.yoga}
          />

          <div className="line-detail-column">
            {selectedLine && (
              <div
                className="line-spotlight-card"
                style={{ '--line-color': selectedLine.color } as React.CSSProperties}
              >
                <div className="line-spotlight-top">
                  <span
                    className="line-dot-lg"
                    style={{ backgroundColor: selectedLine.color }}
                  />
                  <div>
                    <h4>{selectedLine.name}</h4>
                    <small>{selectedLine.funnySubtitle}</small>
                  </div>
                </div>

                <p className="line-headline">{selectedLine.headline}</p>
                <p className="line-summary">{selectedLine.summary}</p>

                <div className="line-metric">
                  <div className="line-metric-row">
                    <span>{selectedLine.metricLabel}</span>
                    <strong>{selectedLine.score} / 100</strong>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{
                        width: `${selectedLine.score}%`,
                        backgroundColor: selectedLine.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Compact overview of all other lines */}
            <div className="all-lines-list">
              {reading.lines.map((line) => {
                const isSelected = line.id === selectedLineId;
                return (
                  <button
                    key={line.id}
                    type="button"
                    className={`mini-line-card ${isSelected ? 'active' : ''}`}
                    style={{ '--line-color': line.color } as React.CSSProperties}
                    onClick={() => setSelectedLineId(line.id)}
                  >
                    <span className="mini-line-bar" style={{ backgroundColor: line.color }} />
                    <div className="mini-line-text">
                      <strong>{line.name}</strong>
                      <span>{line.headline}</span>
                    </div>
                    <span className="mini-line-score">{line.score}%</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Hilarious Stats */}
      <section className="panel-card">
        <div className="section-head">
          <h3>Grahas & Yogas in deiner Hand</h3>
          <span className="section-hint">Gelesen nach Hast Samudrik Shastra</span>
        </div>

        <div className="stats-list">
          {reading.stats.map((stat) => (
            <div key={stat.label} className="stat-item">
              <div className="stat-top">
                <span className="stat-name">
                  {stat.emoji} {stat.label}
                </span>
                <strong className="stat-val">{stat.value}%</strong>
              </div>
              <div className="meter-track">
                <div className="meter-fill gradient" style={{ width: `${stat.value}%` }} />
              </div>
              <p className="stat-comment">{stat.comment}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 48h Forecast & Fun Extras */}
      <section className="panel-card forecast-card">
        <div className="section-head">
          <h3>🪔 Was die Grahas dir ankündigen</h3>
        </div>
        <p className="forecast-text">{reading.forecast48h}</p>

        <div className="extras-grid">
          <div className="extra-tile">
            <div className="extra-icon gold">
              <Compass size={18} />
            </div>
            <div>
              <small>Dein Glücksstein (Ratna)</small>
              <strong>{reading.luckySnack}</strong>
            </div>
          </div>

          <div className="extra-tile">
            <div className="extra-icon mint">
              <Hash size={18} />
            </div>
            <div>
              <small>Mulank (Wurzelzahl)</small>
              <strong>{reading.luckyNumber}</strong>
            </div>
          </div>

          <div className="extra-tile warning-tile">
            <div className="extra-icon rose">
              <AlertTriangle size={18} />
            </div>
            <div>
              <small>Upay – deine Abhilfe</small>
              <strong>{reading.dailyWarning}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <div className="result-actions">
        <button
          type="button"
          className="btn-primary"
          disabled={exportState === 'busy'}
          onClick={() => void handleShareOrDownload(true)}
        >
          {exportState === 'done' ? <Check size={18} /> : <Share2 size={18} />}
          <span>
            {exportState === 'busy'
              ? 'Karte wird gezeichnet…'
              : exportState === 'done'
                ? 'Orakel-Karte bereit!'
                : 'Orakel-Karte teilen'}
          </span>
        </button>

        <button
          type="button"
          className="btn-secondary"
          disabled={exportState === 'busy'}
          onClick={() => void handleShareOrDownload(false)}
        >
          <Download size={18} />
          <span>Als PNG speichern</span>
        </button>

        <button type="button" className="btn-secondary" onClick={onScanOtherHand}>
          <Hand size={18} />
          <span>{reading.handSide === 'left' ? 'Rechte Hand scannen' : 'Linke Hand scannen'}</span>
        </button>

        <button type="button" className="btn-ghost" onClick={onScanAgain}>
          <Camera size={18} />
          <span>Neuer Scan</span>
        </button>
      </div>

      <p className="disclaimer-note">
        *Die Deutungen von Aurelia Noctis entstammen den verborgenen Linien deiner Hand – bitte triff dennoch keine übereilten Karriereentscheidungen allein wegen einer Falte.
      </p>
    </div>
  );
}
