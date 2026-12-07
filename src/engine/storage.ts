import type { PalmReading, SavedReadingSummary } from '../types/palm';

const STORAGE_KEY = 'aurelia-noctis-history-v1';
const MAX_HISTORY = 12;

export function loadSavedReadings(): SavedReadingSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedReadingSummary[];
  } catch {
    return [];
  }
}

export function saveReadingToHistory(reading: PalmReading): SavedReadingSummary[] {
  const existing = loadSavedReadings().filter((item) => item.id !== reading.id);
  // Store lightweight image in history (reuse thumbnail for imageDataUrl if large) to stay well within localStorage quota
  const compactReading: PalmReading = {
    ...reading,
    imageDataUrl: reading.imageDataUrl.length > 180_000 ? reading.thumbnailDataUrl : reading.imageDataUrl,
  };

  const entry: SavedReadingSummary = {
    id: reading.id,
    timestamp: reading.timestamp,
    handSide: reading.handSide,
    humorMode: reading.humorMode,
    thumbnailDataUrl: reading.thumbnailDataUrl,
    archetypeTitle: reading.archetypeTitle,
    archetypeBadge: reading.archetypeBadge,
    oracleStamp: reading.oracleStamp,
    reading: compactReading,
  };

  const next = [entry, ...existing].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // If quota is tight, trim aggressively
    const trimmed = next.slice(0, 4).map((e) => ({
      ...e,
      reading: { ...e.reading, imageDataUrl: e.thumbnailDataUrl },
    }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage errors gracefully
    }
    return trimmed;
  }
  return next;
}

export function deleteSavedReading(id: string): SavedReadingSummary[] {
  const next = loadSavedReadings().filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearSavedReadings(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
