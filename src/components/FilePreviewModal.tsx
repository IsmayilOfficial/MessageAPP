import { useEffect, useState } from 'react';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { FileAttachment } from '../types/messages';
import {
  downloadFileAttachment,
  formatFileSize,
  getFileBadgeLabel,
  getFilePreviewKind,
} from '../utils/fileAttachments';
import { getMediaBlob } from '../utils/mediaStore';
import { Icon } from './Icon';

interface FilePreviewModalProps {
  file: FileAttachment | null;
  onClose: () => void;
}

const MAX_TEXT_PREVIEW_BYTES = 250 * 1024;

export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textTruncated, setTextTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const resolvedUrl = useMediaUrl(file?.url);

  const previewKind = file ? getFilePreviewKind(file) : 'none';

  useEffect(() => {
    if (!file) return;
    setCopied(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [file, onClose]);

  useEffect(() => {
    if (!file || previewKind !== 'text') {
      setTextContent(null);
      setTextTruncated(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const blob = await getMediaBlob(file.url);
        if (!blob) {
          if (!cancelled) {
            setTextContent(null);
            setLoading(false);
          }
          return;
        }
        const truncated = blob.size > MAX_TEXT_PREVIEW_BYTES;
        const slice = truncated ? blob.slice(0, MAX_TEXT_PREVIEW_BYTES) : blob;
        const text = await slice.text();
        if (!cancelled) {
          setTextContent(text);
          setTextTruncated(truncated);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setTextContent(null);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, previewKind]);

  if (!file) return null;

  const badge = getFileBadgeLabel(file.name, file.mimeType);

  const handleCopyText = async () => {
    if (!textContent) return;
    try {
      await navigator.clipboard.writeText(textContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures.
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
      onClick={onClose}
    >
      <div className="modal-card file-preview-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div className="file-preview-heading">
            <span className="file-type-badge">{badge}</span>
            <div className="file-preview-title-wrap">
              <h2 id="file-preview-title" title={file.name}>{file.name}</h2>
              <span className="file-preview-subtitle">
                {formatFileSize(file.size)} · {file.mimeType}
              </span>
            </div>
          </div>
          <div className="file-preview-header-actions">
            {previewKind === 'text' && textContent !== null && (
              <button
                type="button"
                className="contact-secondary-button bulk-action-btn"
                onClick={handleCopyText}
              >
                <Icon name={copied ? 'check' : 'copy'} size={13} />
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button
              type="button"
              className="contact-primary-button bulk-action-btn"
              onClick={() => void downloadFileAttachment(file)}
            >
              <Icon name="download" size={13} />
              <span>Download</span>
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close file preview"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        <div className="file-preview-body">
          {previewKind === 'text' && (
            loading ? (
              <div className="file-preview-empty">Loading preview…</div>
            ) : textContent !== null ? (
              <div className="file-preview-text-wrap">
                <pre className="file-preview-pre">
                  <code>{textContent}</code>
                </pre>
                {textTruncated && (
                  <p className="file-preview-note">
                    Showing the first 250 KB. Download the file to view the full contents.
                  </p>
                )}
              </div>
            ) : (
              <div className="file-preview-empty">Could not load a text preview for this file.</div>
            )
          )}

          {previewKind === 'pdf' && resolvedUrl && (
            <iframe
              src={resolvedUrl}
              title={file.name}
              className="file-preview-frame"
            />
          )}

          {previewKind === 'image' && resolvedUrl && (
            <div className="file-preview-media-wrap">
              <img src={resolvedUrl} alt={file.name} className="file-preview-image" />
            </div>
          )}

          {previewKind === 'audio' && resolvedUrl && (
            <div className="file-preview-media-wrap">
              <audio controls src={resolvedUrl} className="file-preview-audio" />
            </div>
          )}

          {previewKind === 'video' && resolvedUrl && (
            <div className="file-preview-media-wrap">
              <video controls src={resolvedUrl} className="file-preview-video" />
            </div>
          )}

          {previewKind === 'none' && (
            <div className="file-preview-empty">
              <Icon name="fileText" size={28} />
              <strong>Inline preview unavailable</strong>
              <span>Download this file to open it on your device.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
