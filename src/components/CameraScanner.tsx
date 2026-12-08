import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Flashlight,
  Hand,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { HandSide, HumorMode } from '../types/palm';
import { assessFrameQuality, type FrameQuality } from '../engine/palmVision';
import { DEMO_HAND_PRESETS, renderDemoHandDataUrl, type DemoHandPreset } from '../engine/demoHand';
import { readFileAsDataUrl } from '../engine/imageUtils';
import { HUMOR_MODES } from '../engine/readingGenerator';
import { PalmGuideOverlay } from './PalmGuideOverlay';

interface CameraScannerProps {
  handSide: HandSide;
  humorMode: HumorMode;
  onHandSideChange: (side: HandSide) => void;
  onHumorModeChange: (mode: HumorMode) => void;
  onCapture: (imageDataUrl: string) => void;
}

export function CameraScanner({
  handSide,
  humorMode,
  onHandSideChange,
  onHumorModeChange,
  onCapture,
}: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qualityCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);

  const [quality, setQuality] = useState<FrameQuality>({
    brightness: 0.5,
    sharpness: 0.3,
    skinCoverage: 0,
    ready: false,
    status: 'warn',
    hint: 'Starte die Kamera oder lade ein Handfoto hoch!',
  });

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraError(
          'Dieser Browser erlaubt keinen Kamera-Zugriff (oft braucht es HTTPS oder localhost). Nutze einfach „Foto hochladen“ oder eine Demo-Hand!'
        );
        return;
      }

      setCameraState('starting');
      setCameraError('');

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1920 },
              height: { ideal: 1440 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available camera (e.g. desktop webcam)
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }

        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
            focusMode?: string[];
          };
          setTorchSupported(Boolean(caps.torch));
          if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
            track
              .applyConstraints({
                advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
              })
              .catch(() => {
                // Continuous autofocus is optional
              });
          }
        }

        setCameraState('active');
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Kamera-Zugriff wurde blockiert. Du kannst ihn im Browser erlauben – oder einfach ein Foto hochladen bzw. die Demo-Hand testen!'
            : 'Keine Kamera gefunden oder gerade belegt. Kein Problem: Lade einfach ein Foto hoch oder teste eine Demo-Hand!';
        setCameraError(msg);
        setCameraState('error');
      }
    },
    [stopCamera]
  );

  // Auto-start camera when component mounts or facingMode toggles
  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopCamera();
    };
  }, [facingMode, startCamera, stopCamera]);

  // Periodically check live frame quality while camera is active
  useEffect(() => {
    if (cameraState !== 'active') return;
    if (!qualityCanvasRef.current) {
      qualityCanvasRef.current = document.createElement('canvas');
      qualityCanvasRef.current.width = 120;
      qualityCanvasRef.current.height = 160;
    }

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = qualityCanvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setQuality(
        assessFrameQuality({
          data: frame.data,
          width: canvas.width,
          height: canvas.height,
        })
      );
    }, 380);

    return () => window.clearInterval(interval);
  }, [cameraState]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      // Mirror front camera so the captured image matches the user's preview
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();
    onCapture(dataUrl);
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      stopCamera();
      onCapture(dataUrl);
    } catch {
      setCameraError('Bilddatei konnte leider nicht gelesen werden.');
    }
  };

  const handleDemoSelect = (preset: DemoHandPreset) => {
    const dataUrl = renderDemoHandDataUrl(preset, handSide);
    stopCamera();
    onCapture(dataUrl);
  };

  return (
    <div className="scanner-layout">
      {/* Mode & Hand selectors */}
      <div className="controls-strip">
        <div className="segmented-control" role="group" aria-label="Handseite wählen">
          <button
            type="button"
            className={`seg-btn ${handSide === 'left' ? 'active' : ''}`}
            onClick={() => onHandSideChange('left')}
          >
            <Hand size={16} className="flip-h" />
            <span>Linke Hand</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${handSide === 'right' ? 'active' : ''}`}
            onClick={() => onHandSideChange('right')}
          >
            <Hand size={16} />
            <span>Rechte Hand</span>
          </button>
        </div>

        <div className="humor-pills" role="group" aria-label="Stimme des Orakels wählen">
          {HUMOR_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`humor-pill ${humorMode === m.id ? 'active' : ''}`}
              onClick={() => onHumorModeChange(m.id)}
              title={m.tagline}
            >
              <span>{m.emoji}</span>
              <span>{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Camera Viewfinder */}
      <div className="viewfinder-card">
        <div className="viewfinder-frame">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`camera-video ${facingMode === 'user' ? 'mirrored' : ''} ${
              cameraState === 'active' ? 'visible' : ''
            }`}
          />

          {cameraState === 'active' && (
            <>
              <PalmGuideOverlay handSide={handSide} status={quality.status} />
              <div className={`quality-pill status-${quality.status}`}>
                <span className="quality-dot" />
                <span>{quality.hint}</span>
              </div>

              <div className="viewfinder-top-actions">
                {torchSupported && (
                  <button
                    type="button"
                    className={`icon-glass-btn ${torchOn ? 'active' : ''}`}
                    onClick={handleToggleTorch}
                    aria-label="Blitzlicht umschalten"
                    title="Licht an/aus"
                  >
                    <Flashlight size={18} />
                  </button>
                )}
                <button
                  type="button"
                  className="icon-glass-btn"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  aria-label="Kamera wechseln"
                  title="Kamera wechseln"
                >
                  <RefreshCw size={18} />
                </button>
              </div>
            </>
          )}

          {cameraState === 'starting' && (
            <div className="camera-fallback">
              <div className="spinner-ring" />
              <p>Kamera wird gestartet…</p>
              <span className="muted-small">Falls gefragt, bitte Kamera-Zugriff erlauben.</span>
            </div>
          )}

          {cameraState === 'error' && (
            <div className="camera-fallback">
              <div className="fallback-icon">
                <CameraOff size={34} />
              </div>
              <h3>Kein Live-Kamerabild</h3>
              <p>{cameraError}</p>
              <div className="fallback-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void startCamera(facingMode)}
                >
                  <RefreshCw size={16} />
                  Erneut versuchen
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} />
                  Handfoto hochladen
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Capture Action Bar */}
        <div className="capture-bar">
          <button
            type="button"
            className="side-action-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={19} />
            <span>Foto</span>
          </button>

          <button
            type="button"
            className="shutter-btn"
            onClick={handleSnapPhoto}
            disabled={cameraState !== 'active'}
            aria-label="Hand jetzt scannen"
          >
            <span className="shutter-inner">
              <Camera size={24} />
            </span>
          </button>

          <button
            type="button"
            className={`side-action-btn ${showDemoPicker ? 'active' : ''}`}
            onClick={() => setShowDemoPicker((v) => !v)}
          >
            <Sparkles size={19} />
            <span>Demo</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={handleFileSelected}
        />
      </div>

      {/* Demo Hand Picker */}
      {showDemoPicker && (
        <div className="demo-drawer">
          <div className="demo-drawer-head">
            <span>Gerade keine Hand frei? Probiere eine Beispiel-Hand aus dem Archiv:</span>
          </div>
          <div className="demo-grid">
            {DEMO_HAND_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="demo-preset-btn"
                onClick={() => handleDemoSelect(preset)}
              >
                <span
                  className="demo-swatch"
                  style={{ background: `linear-gradient(135deg, ${preset.skinBase}, ${preset.skinShadow})` }}
                >
                  ✋
                </span>
                <span className="demo-info">
                  <strong>{preset.label}</strong>
                  <small>{preset.subtitle}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Privacy & Fun note */}
      <p className="privacy-footnote">
        🔒 100 % lokal auf deinem Gerät: Deine Hand bleibt bei dir (kein Cloud-Upload, kein API-Key).
      </p>
    </div>
  );
}
