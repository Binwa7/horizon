import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../AppData';
import type { BadgeResult } from '../journal/badges';
import { download } from '../journal/backup';
import { drawShareCard } from '../journal/shareCard';
import type { JournalStats } from '../journal/stats';
import { useResolvedTheme } from '../lib/useTheme';
import { Icon } from './Icon';

export function ShareDialog({ stats, badges, onClose }: { stats: JournalStats; badges: BadgeResult[]; onClose: () => void }) {
  const { countries } = useAppData();
  const theme = useResolvedTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [blob, setBlob] = useState<Blob | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawShareCard(canvas, { stats, badges, countries, dark: theme === 'dark' });
    canvas.toBlob((b) => setBlob(b), 'image/png');
  }, [stats, badges, countries, theme]);

  const file = blob ? new File([blob], 'my-travel-map.png', { type: 'image/png' }) : null;
  const canShare = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label="Share my map" onClick={(e) => e.stopPropagation()}>
        <canvas ref={canvasRef} className="share-preview" />
        <div className="modal-actions">
          {canShare && (
            <button className="btn primary" onClick={() => void navigator.share({ files: [file!], title: 'My travel map' }).catch(() => {})}>
              <Icon name="share" /> Share
            </button>
          )}
          <button className={`btn ${canShare ? '' : 'primary'}`} disabled={!blob} onClick={() => blob && void download(blob, 'my-travel-map.png')}>
            <Icon name="download" /> Download image
          </button>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
