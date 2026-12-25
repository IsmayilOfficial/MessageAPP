import { FileAttachment } from '../types/messages';
import {
  downloadFileAttachment,
  formatFileSize,
  getFileBadgeLabel,
  isPreviewableFile,
} from '../utils/fileAttachments';
import { Icon } from './Icon';

interface FileAttachmentCardProps {
  file: FileAttachment;
  variant?: 'incoming' | 'outgoing' | 'staged';
  onPreview?: (file: FileAttachment) => void;
  onRemove?: () => void;
}

export function FileAttachmentCard({
  file,
  variant = 'incoming',
  onPreview,
  onRemove,
}: FileAttachmentCardProps) {
  const badge = getFileBadgeLabel(file.name, file.mimeType);
  const canPreview = Boolean(onPreview) && isPreviewableFile(file);

  return (
    <div className={`file-card file-card-${variant}`}>
      <span className="file-type-badge" aria-hidden="true">
        {badge}
      </span>
      <div className="file-card-copy">
        <strong className="file-card-name" title={file.name}>
          {file.name}
        </strong>
        <span className="file-card-meta">
          {formatFileSize(file.size)}
        </span>
      </div>
      <div className="file-card-actions">
        {canPreview && onPreview && (
          <button
            type="button"
            className="file-card-btn"
            onClick={(event) => {
              event.stopPropagation();
              onPreview(file);
            }}
            aria-label={`Preview ${file.name}`}
            title="Preview file"
          >
            <Icon name="eye" size={14} />
          </button>
        )}
        {variant !== 'staged' && (
          <button
            type="button"
            className="file-card-btn"
            onClick={(event) => {
              event.stopPropagation();
              void downloadFileAttachment(file);
            }}
            aria-label={`Download ${file.name}`}
            title="Download file"
          >
            <Icon name="download" size={14} />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            className="file-card-btn"
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
            aria-label={`Remove ${file.name}`}
            title="Remove file"
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
