import { useEffect, useState } from 'react';
import { PhotoAttachment } from '../types/messages';
import { resolveMediaUrl } from '../utils/mediaStore';
import { Icon } from './Icon';
import { PhotoImage } from './MediaImage';

function formatDateTimeFull(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export interface LightboxPhotoItem {
  messageId: string;
  photo: PhotoAttachment;
  senderName: string;
  sentDate: string;
}

interface PhotoLightboxProps {
  items: LightboxPhotoItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onJumpToMessage?: (messageId: string) => void;
  onClose: () => void;
}

export function PhotoLightbox({
  items,
  activeIndex,
  onChangeIndex,
  onJumpToMessage,
  onClose,
}: PhotoLightboxProps) {
  const [zoom, setZoom] = useState(1);

  const safeIndex = items.length > 0 ? Math.max(0, Math.min(activeIndex, items.length - 1)) : -1;
  const activeItem = safeIndex >= 0 ? items[safeIndex] : null;
  const hasMultiple = items.length > 1;

  useEffect(() => {
    setZoom(1);
  }, [safeIndex, activeItem?.photo.url]);

  useEffect(() => {
    if (!activeItem) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === 'ArrowLeft' && hasMultiple) {
        event.preventDefault();
        onChangeIndex((safeIndex - 1 + items.length) % items.length);
      } else if (event.key === 'ArrowRight' && hasMultiple) {
        event.preventDefault();
        onChangeIndex((safeIndex + 1) % items.length);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))));
      } else if (event.key === '0') {
        event.preventDefault();
        setZoom(1);
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [activeItem, hasMultiple, items.length, safeIndex, onChangeIndex, onClose]);

  if (!activeItem) return null;

  const handleDownload = async () => {
    const resolved = await resolveMediaUrl(activeItem.photo.url);
    if (!resolved) return;
    const slug = (activeItem.photo.alt || 'photo')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'photo';
    const anchor = document.createElement('a');
    anchor.href = resolved;
    anchor.download = `${slug}.jpg`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  return (
    <div
      className="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo preview: ${activeItem.photo.alt}`}
      onClick={onClose}
    >
      <div className="lightbox-topbar" onClick={(event) => event.stopPropagation()}>
        <div className="lightbox-meta">
          <strong>{activeItem.senderName}</strong>
          <span>
            {formatDateTimeFull(activeItem.sentDate)}
            {hasMultiple ? ` · ${safeIndex + 1} of ${items.length}` : ''}
          </span>
        </div>
        <div className="lightbox-controls">
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            title="Zoom out (-)"
          >
            <Icon name="zoomOut" size={16} />
          </button>
          <button
            type="button"
            className="lightbox-zoom-pill tabular-nums"
            onClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
            aria-label={`Zoom level ${Math.round(zoom * 100)}%, click to toggle`}
            title="Toggle zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            title="Zoom in (+)"
          >
            <Icon name="zoomIn" size={16} />
          </button>
          {onJumpToMessage && activeItem.messageId && (
            <button
              type="button"
              className="lightbox-icon-btn"
              onClick={() => {
                onClose();
                onJumpToMessage(activeItem.messageId);
              }}
              aria-label="Jump to message"
              title="Jump to message"
            >
              <Icon name="message" size={16} />
            </button>
          )}
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={() => { void handleDownload(); }}
            aria-label="Download photo"
            title="Download photo"
          >
            <Icon name="download" size={16} />
          </button>
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={onClose}
            aria-label="Close photo preview"
            title="Close (Esc)"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>

      <div className="lightbox-stage" onClick={onClose}>
        {hasMultiple && (
          <button
            type="button"
            className="lightbox-nav-btn lightbox-nav-prev"
            onClick={(event) => {
              event.stopPropagation();
              onChangeIndex((safeIndex - 1 + items.length) % items.length);
            }}
            aria-label="Previous photo"
            title="Previous (←)"
          >
            <Icon name="back" size={20} />
          </button>
        )}

        <div
          className={`lightbox-image-frame ${zoom > 1 ? 'lightbox-image-frame-zoomed' : ''}`}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className="lightbox-zoom-surface"
            style={{ transform: `scale(${zoom})` }}
            onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
          >
            <PhotoImage photo={activeItem.photo} className="photo-lightbox-image" />
          </div>
        </div>

        {hasMultiple && (
          <button
            type="button"
            className="lightbox-nav-btn lightbox-nav-next"
            onClick={(event) => {
              event.stopPropagation();
              onChangeIndex((safeIndex + 1) % items.length);
            }}
            aria-label="Next photo"
            title="Next (→)"
          >
            <Icon name="chevron" size={20} />
          </button>
        )}
      </div>

      <div className="lightbox-bottombar" onClick={(event) => event.stopPropagation()}>
        <p className="photo-lightbox-caption">{activeItem.photo.alt}</p>
        {hasMultiple && (
          <div className="lightbox-thumb-strip" role="tablist" aria-label="Conversation photos">
            {items.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={`${item.messageId}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`lightbox-thumb ${active ? 'lightbox-thumb-active' : ''}`}
                  onClick={() => onChangeIndex(idx)}
                  aria-label={`View photo ${idx + 1}: ${item.photo.alt}`}
                >
                  <PhotoImage photo={item.photo} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
