import { useEffect, useState } from 'react';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { PhotoAttachment } from '../types/messages';
import { Icon } from './Icon';

export function PhotoImage({ photo, className }: { photo: PhotoAttachment; className?: string }) {
  const [failed, setFailed] = useState(false);
  const resolvedUrl = useMediaUrl(photo.url);

  useEffect(() => {
    setFailed(false);
  }, [photo.url]);

  if (failed || !resolvedUrl) {
    return (
      <div className={`photo-fallback ${className ?? ''}`} role="img" aria-label={photo.alt}>
        <Icon name="image" size={20} />
        <span>{photo.alt}</span>
      </div>
    );
  }
  return (
    <img
      src={resolvedUrl}
      alt={photo.alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
