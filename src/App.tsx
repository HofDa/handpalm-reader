import { useEffect, useState } from 'react';
import { History, Sparkles } from 'lucide-react';
import type { HandSide, HumorMode, PalmReading, SavedReadingSummary } from './types/palm';
import { prepareImageForAnalysis, rgbaToDataUrl } from './engine/imageUtils';
import { analyzePalmWithOverlay } from './engine/palmVision';
import { detectHandLandmarks, preloadHandLandmarker } from './engine/handLandmarks';
import { generatePalmReading } from './engine/readingGenerator';
import {
  clearSavedReadings,
  deleteSavedReading,
  loadSavedReadings,
  saveReadingToHistory,
} from './engine/storage';
import { CameraScanner } from './components/CameraScanner';
import { ScanAnimation } from './components/ScanAnimation';
import { ReadingResult } from './components/ReadingResult';
import { HistoryDrawer } from './components/HistoryDrawer';

type Stage = 'scan' | 'analyzing' | 'result';

export function App() {
  const [stage, setStage] = useState<Stage>('scan');
  const [handSide, setHandSide] = useState<HandSide>('right');
  const [humorMode, setHumorMode] = useState<HumorMode>('witzig');
  const [capturedPreview, setCapturedPreview] = useState<string>('');
  const [scanVisionUrl, setScanVisionUrl] = useState<string | undefined>(undefined);
  const [currentReading, setCurrentReading] = useState<PalmReading | null>(null);
  const [history, setHistory] = useState<SavedReadingSummary[]>(() => loadSavedReadings());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Load the hand model in the background while the user frames their hand.
  useEffect(() => {
    preloadHandLandmarker();
  }, []);

  const handleCapture = async (imageDataUrl: string) => {
    setErrorMsg('');
    setCapturedPreview(imageDataUrl);
    setStage('analyzing');

    try {
      const startTime = performance.now();
      const prepared = await prepareImageForAnalysis(imageDataUrl);
      const landmarks = await detectHandLandmarks(prepared.previewCanvas);
      const { features, scanVision } = analyzePalmWithOverlay(prepared.buffer, handSide, landmarks, true);
      if (features.lines.length === 0) {
        setErrorMsg('Keine Handlinie deutlich genug sichtbar. Fülle den Rahmen mit der offenen Handfläche und fotografiere sie bei gleichmäßigem Licht erneut.');
        setStage('scan');
        return;
      }
      const nextVisionUrl = scanVision ? rgbaToDataUrl(scanVision.rgba, scanVision.width, scanVision.height) : undefined;
      const side = features.detectedHandSide ?? handSide;
      if (side !== handSide) setHandSide(side);
      const reading = generatePalmReading(features, {
        handSide: side,
        humorMode,
        imageDataUrl: prepared.previewDataUrl,
        thumbnailDataUrl: prepared.thumbnailDataUrl,
      });

      // Let the theatrical scan animation play for at least ~1.85s for comedic pacing
      const elapsed = performance.now() - startTime;
      const waitMs = Math.max(0, 1850 - elapsed);
      if (waitMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, waitMs));
      }

      setScanVisionUrl(nextVisionUrl);
      setCurrentReading(reading);
      setHistory(saveReadingToHistory(reading));
      setStage('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('Die Linien sind nicht klar zu lesen. Bitte noch ein Foto bei gutem Licht.');
      setStage('scan');
    }
  };

  const handleSwitchHumorModeOnResult = (nextMode: HumorMode) => {
    setHumorMode(nextMode);
    if (!currentReading) return;
    const regenerated = generatePalmReading(currentReading.features, {
      handSide: currentReading.handSide,
      humorMode: nextMode,
      imageDataUrl: currentReading.imageDataUrl,
      thumbnailDataUrl: currentReading.thumbnailDataUrl,
      id: currentReading.id,
      timestamp: currentReading.timestamp,
    });
    setCurrentReading(regenerated);
    setHistory(saveReadingToHistory(regenerated));
  };

  const handleScanAgain = () => {
    setStage('scan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScanOtherHand = () => {
    setHandSide((prev) => (prev === 'left' ? 'right' : 'left'));
    setStage('scan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <div className="ambient-glow glow-1" aria-hidden="true" />
      <div className="ambient-glow glow-2" aria-hidden="true" />

      <header className="app-header">
        <button type="button" className="brand-btn" onClick={handleScanAgain}>
          <span className="brand-logo" aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <span className="brand-text">
            <strong>Aurelia Noctis</strong>
            <small>Das Orakel der verborgenen Linien</small>
          </span>
        </button>

        <button
          type="button"
          className="history-btn"
          onClick={() => setHistoryOpen(true)}
          aria-label="Scan-Verlauf öffnen"
        >
          <History size={18} />
          <span>Archiv</span>
          {history.length > 0 && <span className="history-count">{history.length}</span>}
        </button>
      </header>

      <main className="app-main">
        {errorMsg && (
          <div className="error-banner" role="alert">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg('')}>
              OK
            </button>
          </div>
        )}

        {stage === 'scan' && (
          <CameraScanner
            handSide={handSide}
            humorMode={humorMode}
            onHandSideChange={setHandSide}
            onHumorModeChange={setHumorMode}
            onCapture={(url) => void handleCapture(url)}
          />
        )}

        {stage === 'analyzing' && <ScanAnimation imageDataUrl={capturedPreview} />}

        {stage === 'result' && currentReading && (
          <ReadingResult
            reading={currentReading}
            scanVisionUrl={scanVisionUrl}
            onChangeHumorMode={handleSwitchHumorModeOnResult}
            onScanAgain={handleScanAgain}
            onScanOtherHand={handleScanOtherHand}
          />
        )}
      </main>

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={(entry) => {
          setScanVisionUrl(undefined);
          setCurrentReading(entry.reading);
          setHandSide(entry.handSide);
          setHumorMode(entry.humorMode);
          setStage('result');
        }}
        onDelete={(id) => setHistory(deleteSavedReading(id))}
        onClearAll={() => {
          clearSavedReadings();
          setHistory([]);
        }}
      />
    </div>
  );
}

export default App;
