import { VoiceNoteAttachment } from '../types/messages';
import { formatDurationLabel } from '../utils/messageFormatting';
import { PlaybackSpeed } from '../utils/storage';
import { Icon } from './Icon';

interface VoiceNotePlayerProps {
  voiceNote: VoiceNoteAttachment;
  isPlaying: boolean;
  progress: number;
  onToggle: () => void;
  playbackSpeed?: PlaybackSpeed;
  onCycleSpeed?: () => void;
  variant?: 'incoming' | 'outgoing' | 'staged';
}

export function VoiceNotePlayer({
  voiceNote,
  isPlaying,
  progress,
  onToggle,
  playbackSpeed = 1,
  onCycleSpeed,
  variant = 'incoming',
}: VoiceNotePlayerProps) {
  const displayTime = isPlaying
    ? formatDurationLabel(Math.round(voiceNote.durationSec * progress))
    : formatDurationLabel(voiceNote.durationSec);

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
      <div className="voice-waveform" aria-hidden="true">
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
    </div>
  );
}
