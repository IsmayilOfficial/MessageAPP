import { KeyboardEvent, MouseEvent, useRef } from 'react';
import { VoiceNoteAttachment } from '../types/messages';
import { resolveMediaUrl } from '../utils/mediaStore';
import { formatDurationLabel } from '../utils/messageFormatting';
import { PlaybackSpeed } from '../utils/storage';
import { Icon } from './Icon';

interface VoiceNotePlayerProps {
  voiceNote: VoiceNoteAttachment;
  isPlaying: boolean;
  progress: number;
  onToggle: () => void;
  onSeek?: (ratio: number) => void;
  playbackSpeed?: PlaybackSpeed;
  onCycleSpeed?: () => void;
  variant?: 'incoming' | 'outgoing' | 'staged';
  downloadLabel?: string;
}

export function VoiceNotePlayer({
  voiceNote,
  isPlaying,
  progress,
  onToggle,
  onSeek,
  playbackSpeed = 1,
  onCycleSpeed,
  variant = 'incoming',
  downloadLabel,
}: VoiceNotePlayerProps) {
  const waveformRef = useRef<HTMLDivElement>(null);
  const displayTime = isPlaying
    ? formatDurationLabel(Math.round(voiceNote.durationSec * progress))
    : formatDurationLabel(voiceNote.durationSec);

  const handleWaveformSeek = (event: MouseEvent<HTMLDivElement>) => {
    if (!onSeek || !waveformRef.current) return;
    const rect = waveformRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(ratio);
  };

  const handleWaveformKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      onSeek(Math.min(0.99, progress + 0.1));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onSeek(Math.max(0, progress - 0.1));
    }
  };

  const handleDownload = async () => {
    if (!voiceNote.audioDataUrl) return;
    const resolved = await resolveMediaUrl(voiceNote.audioDataUrl);
    if (!resolved) return;
    const slug = (downloadLabel || 'voice-note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'voice-note';
    const anchor = document.createElement('a');
    anchor.href = resolved;
    anchor.download = `${slug}.webm`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  return (
    <div className={`voice-note voice-note-${variant}`}>
      <button
        type="button"
        className="voice-play-button"
        onClick={onToggle}
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={14} />
      </button>
      <div
        ref={waveformRef}
        className={`voice-waveform ${onSeek ? 'voice-waveform-seekable' : ''}`}
        role={onSeek ? 'slider' : undefined}
        tabIndex={onSeek ? 0 : undefined}
        aria-label={onSeek ? 'Seek voice note playback' : undefined}
        aria-valuemin={onSeek ? 0 : undefined}
        aria-valuemax={onSeek ? Math.max(1, voiceNote.durationSec) : undefined}
        aria-valuenow={onSeek ? Math.round(voiceNote.durationSec * progress) : undefined}
        onClick={handleWaveformSeek}
        onKeyDown={handleWaveformKeyDown}
        title={onSeek ? 'Click to seek' : undefined}
      >
        {voiceNote.waveform.map((height, idx) => {
          const barThreshold = (idx + 0.5) / voiceNote.waveform.length;
          const active = progress >= barThreshold;
          return (
            <span
              key={idx}
              className={`voice-bar ${active ? 'voice-bar-active' : ''}`}
              style={{ height: `${Math.round(height * 100)}%` }}
            />
          );
        })}
      </div>
      <span className="voice-duration">{displayTime}</span>
      {onCycleSpeed && (
        <button
          type="button"
          className={`voice-speed-button ${playbackSpeed !== 1 ? 'voice-speed-button-active' : ''}`}
          onClick={onCycleSpeed}
          aria-label={`Playback speed ${playbackSpeed}x, switch speed`}
          title={`Playback speed: ${playbackSpeed}x`}
        >
          {playbackSpeed}x
        </button>
      )}
      {voiceNote.audioDataUrl && (
        <button
          type="button"
          className="voice-download-button"
          onClick={() => { void handleDownload(); }}
          aria-label="Download voice note"
          title="Download audio"
        >
          <Icon name="download" size={13} />
        </button>
      )}
    </div>
  );
}
