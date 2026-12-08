import { Clock, Trash2, X } from 'lucide-react';
import type { SavedReadingSummary } from '../types/palm';

interface HistoryDrawerProps {
  open: boolean;
  items: SavedReadingSummary[];
  onClose: () => void;
  onSelect: (entry: SavedReadingSummary) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryDrawer({
  open,
  items,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Scan-Verlauf">
      <div className="drawer-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-title">
            <Clock size={18} />
            <h3>Das Buch der gelesenen Hände</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Schließen">
            <X size={20} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <p>Noch keine Hand wurde gelesen.</p>
            <span>Reiche der Alten deine Hand – jede Deutung wird hier für dich aufbewahrt.</span>
          </div>
        ) : (
          <>
            <div className="history-list">
              {items.map((item) => (
                <div key={item.id} className="history-card">
                  <button
                    type="button"
                    className="history-card-main"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                  >
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.archetypeTitle}
                      className="history-thumb"
                    />
                    <div className="history-meta">
                      <span className="history-side">
                        {item.handSide === 'left' ? 'Linke Hand' : 'Rechte Hand'} •{' '}
                        {new Date(item.timestamp).toLocaleDateString('de-DE', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <strong>{item.archetypeTitle}</strong>
                      <small>{item.archetypeBadge}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="history-delete-btn"
                    onClick={() => onDelete(item.id)}
                    aria-label="Scan löschen"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="drawer-footer">
              <button type="button" className="btn-ghost-danger" onClick={onClearAll}>
                <Trash2 size={15} />
                Alle Einträge löschen
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
