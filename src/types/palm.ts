export type HandSide = 'left' | 'right';

export type HumorMode = 'witzig' | 'drama' | 'roast';

export type PalmElement = 'feuer' | 'wasser' | 'luft' | 'erde';

export type PalmLineId = 'heart' | 'head' | 'life' | 'fate' | 'bonus';

export interface NormalizedPoint {
  /** Normalized x in [0, 1] relative to image width */
  x: number;
  /** Normalized y in [0, 1] relative to image height */
  y: number;
}

export interface DetectedLine {
  fork?: { t: number; points: NormalizedPoint[] };
  id: PalmLineId;
  name: string;
  color: string;
  points: NormalizedPoint[];
  /** Length score 0..100 */
  lengthScore: number;
  /** Curvature score 0..100 */
  curvatureScore: number;
  /** Crease contrast/depth score 0..100 */
  depthScore: number;
  /** Confidence 0..1 */
  confidence: number;
}

export interface PalmFeatures {
  measuredCreases?: boolean;
  /** Deterministic 32-bit fingerprint derived from the image pixels & lines */
  fingerprint: number;
  /** Skin coverage ratio in the palm ROI (0..1) */
  skinCoverage: number;
  /** Average lighting brightness (0..1) */
  brightness: number;
  /** Edge/crease sharpness metric (0..1) */
  sharpness: number;
  /** Estimated palm aspect ratio (height / width of skin blob) */
  aspectRatio: number;
  /** Estimated element from palm geometry + crease density */
  element: PalmElement;
  /** Overall line density (0..100) */
  creaseDensity: number;
  /** Detected lines in normalized image coordinates */
  lines: DetectedLine[];
  /** 21 MediaPipe hand landmarks (normalized), when a hand was detected */
  landmarks?: NormalizedPoint[];
  /** Hand side derived from landmark geometry (assumes the palm faces the camera) */
  detectedHandSide?: HandSide;
  /** Measured hand proportions, when landmarks are available */
  geometry?: {
    /** Palm length (wrist → middle knuckle) / palm width (index → pinky knuckle) */
    palmRatio: number;
    /** Middle finger length / palm length */
    fingerRatio: number;
  };
}

export interface LineReading {
  id: PalmLineId;
  name: string;
  funnySubtitle: string;
  color: string;
  headline: string;
  summary: string;
  metricLabel: string;
  score: number;
  points: NormalizedPoint[];
}

export interface FunStat {
  label: string;
  emoji: string;
  value: number; // 0..100
  comment: string;
}

export type YogaMark = 'fork' | 'trident' | 'fish' | 'star' | 'triangle';

export interface YogaSign {
  branchPoints?: NormalizedPoint[];
  /** German display name, e.g. "Lakshmi-Yoga" */
  name: string;
  /** Devanagari name, e.g. "लक्ष्मी योग" */
  devanagari: string;
  /** Short description of where the sign sits */
  location: string;
  /** Line the sign is drawn on */
  lineId: PalmLineId;
  /** Position along the line (0 = start, 1 = end) */
  t: number;
  /** Shape drawn in red on the palm */
  mark: YogaMark;
  meaning: string;
  upay: string;
}

export interface PalmReading {
  id: string;
  timestamp: number;
  handSide: HandSide;
  humorMode: HumorMode;
  imageDataUrl: string;
  thumbnailDataUrl: string;
  features: PalmFeatures;
  archetypeTitle: string;
  archetypeBadge: string;
  elementTitle: string;
  elementDescription: string;
  openingQuip: string;
  handSideNote: string;
  lines: LineReading[];
  stats: FunStat[];
  forecast48h: string;
  luckyNumber: number;
  luckySnack: string;
  dailyWarning: string;
  oracleStamp: string;
  /** Special red-marked sign (optional for readings saved by older versions) */
  yoga?: YogaSign;
}

export interface SavedReadingSummary {
  id: string;
  timestamp: number;
  handSide: HandSide;
  humorMode: HumorMode;
  thumbnailDataUrl: string;
  archetypeTitle: string;
  archetypeBadge: string;
  oracleStamp: string;
  reading: PalmReading;
}
