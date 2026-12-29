import { buildLocalLinkPreview } from '../data/productivity';
import { Icon } from './Icon';

interface LinkPreviewCardProps {
  url: string;
  outgoing?: boolean;
}

export function LinkPreviewCard({ url, outgoing = false }: LinkPreviewCardProps) {
  const preview = buildLocalLinkPreview(url);
  if (!preview) return null;

  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`link-preview-card ${outgoing ? 'link-preview-card-outgoing' : ''}`}
      onClick={(event) => event.stopPropagation()}
      aria-label={`Open link ${preview.title} on ${preview.hostname}`}
    >
      <span className="link-preview-monogram" aria-hidden="true">
        {preview.monogram}
      </span>
      <span className="link-preview-copy">
        <span className="link-preview-title">{preview.title}</span>
        <span className="link-preview-subtitle">{preview.subtitle}</span>
      </span>
      <span className="link-preview-icon" aria-hidden="true">
        <Icon name="link" size={13} />
      </span>
    </a>
  );
}
