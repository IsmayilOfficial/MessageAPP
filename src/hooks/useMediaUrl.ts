import { useEffect, useState } from 'react';
import { isIdbRef, resolveMediaUrl } from '../utils/mediaStore';

export function useMediaUrl(src?: string): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() =>
    src && !isIdbRef(src) ? src : undefined,
  );

  useEffect(() => {
    if (!src) {
      setResolved(undefined);
      return;
    }
    if (!isIdbRef(src)) {
      setResolved(src);
      return;
    }
    let cancelled = false;
    void resolveMediaUrl(src).then((url) => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return resolved;
}
