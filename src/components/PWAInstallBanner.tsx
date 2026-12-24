import { useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        className={compact ? 'header-menu-item' : 'contact-primary-button pwa-install-btn'}
        onClick={() => void install()}
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          className={compact ? 'header-menu-item' : 'contact-secondary-button pwa-install-btn'}
          onClick={() => setShowIOSGuide(true)}
        >
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          <span>Install on iOS</span>
        </button>
        {showIOSGuide && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Install on iOS" onClick={() => setShowIOSGuide(false)}>
            <div className="modal-card modal-card-compact" onClick={(event) => event.stopPropagation()}>
              <div className="modal-header">
                <h2>Install on iPhone or iPad</h2>
              </div>
              <p className="modal-description">
                Tap the <strong>Share</strong> button in Safari&rsquo;s toolbar, then scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <div className="modal-actions">
                <button type="button" className="contact-primary-button" onClick={() => setShowIOSGuide(false)}>
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="offline-pill" role="status" aria-live="polite">
      <span className="offline-dot" aria-hidden="true" />
      <span>Offline mode — cached data active</span>
    </div>
  );
}
