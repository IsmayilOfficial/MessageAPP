import { useEffect, useState } from 'react';
import { PasscodeConfig } from '../types/messages';
import { verifyPasscode } from '../utils/passcode';
import { Icon } from './Icon';

interface PasscodeLockScreenProps {
  config: PasscodeConfig;
  userName: string;
  onUnlock: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PasscodeLockScreen({ config, userName, onUnlock }: PasscodeLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [shaking, setShaking] = useState(false);

  const submitPin = async (candidate: string) => {
    if (!candidate || candidate.length < 4 || checking) return;
    setChecking(true);
    setError(null);
    const valid = await verifyPasscode(candidate, config);
    setChecking(false);
    if (valid) {
      setPin('');
      onUnlock();
    } else {
      setError('Incorrect passcode. Try again.');
      setShaking(true);
      setPin('');
      window.setTimeout(() => setShaking(false), 420);
    }
  };

  const appendDigit = (digit: string) => {
    if (pin.length >= 6 || checking) return;
    setError(null);
    setPin((prev) => `${prev}${digit}`);
  };

  const removeDigit = () => {
    if (checking) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        appendDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        removeDigit();
      } else if (event.key === 'Enter' && pin.length >= 4) {
        event.preventDefault();
        void submitPin(pin);
      } else if (event.key === 'Escape') {
        setPin('');
        setError(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [pin, checking]);

  return (
    <div className="lock-screen-overlay" role="dialog" aria-modal="true" aria-labelledby="lock-screen-title">
      <div className={`lock-screen-card ${shaking ? 'lock-screen-shake' : ''}`}>
        <div className="lock-screen-badge" aria-hidden="true">
          <Icon name="lock" size={24} />
        </div>
        <h1 id="lock-screen-title">mellow<span>.</span> is locked</h1>
        <p className="lock-screen-sub">Enter your local passcode to unlock {userName}&apos;s messages.</p>

        <div className="lock-pin-dots" aria-label={`${pin.length} digits entered`}>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <span
              key={idx}
              className={`lock-pin-dot ${idx < pin.length ? 'lock-pin-dot-filled' : ''} ${idx >= 4 ? 'lock-pin-dot-optional' : ''}`}
              aria-hidden="true"
            />
          ))}
        </div>

        {error && <p className="lock-screen-error" role="alert">{error}</p>}

        <div className="lock-keypad" role="group" aria-label="Passcode keypad">
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              className="lock-key"
              onClick={() => appendDigit(digit)}
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            className="lock-key lock-key-secondary"
            onClick={() => {
              setPin('');
              setError(null);
            }}
            disabled={!pin}
            aria-label="Clear digits"
          >
            Clear
          </button>
          <button type="button" className="lock-key" onClick={() => appendDigit('0')}>
            0
          </button>
          <button
            type="button"
            className="lock-key lock-key-secondary"
            onClick={removeDigit}
            disabled={!pin}
            aria-label="Delete last digit"
          >
            ⌫
          </button>
        </div>

        <button
          type="button"
          className="contact-primary-button lock-unlock-btn"
          onClick={() => { void submitPin(pin); }}
          disabled={pin.length < 4 || checking}
        >
          <Icon name="unlock" size={15} />
          <span>{checking ? 'Checking...' : 'Unlock'}</span>
        </button>
      </div>
    </div>
  );
}
