import { useEffect, useRef, useState } from 'react';
import { VoiceNoteAttachment } from '../types/messages';
import { resolveMediaUrl, saveMediaBlob } from '../utils/mediaStore';
import {
  PLAYBACK_SPEED_KEY,
  PLAYBACK_SPEEDS,
  PlaybackSpeed,
  readPlaybackSpeed,
} from '../utils/storage';

const DEFAULT_WAVEFORM = [
  0.34, 0.56, 0.78, 0.45, 0.92, 0.64, 0.42, 0.74, 0.88, 0.51, 0.39, 0.81,
  0.96, 0.63, 0.48, 0.72, 0.55, 0.84, 0.67, 0.44, 0.69, 0.53, 0.38, 0.46,
];

interface UseVoiceOptions {
  onBeforeRecord?: () => void;
}

export function useVoiceRecorderAndPlayer({ onBeforeRecord }: UseVoiceOptions = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingIsReal, setRecordingIsReal] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [recordingBars, setRecordingBars] = useState<number[]>(DEFAULT_WAVEFORM);
  const [pendingVoiceNote, setPendingVoiceNote] = useState<VoiceNoteAttachment | null>(null);

  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(readPlaybackSpeed);

  const realAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number>(0);
  const playbackIntervalRef = useRef<number | null>(null);
  const voicePlaybackRef = useRef<{ durationSec: number; progress: number; lastTickAt: number } | null>(null);
  const playbackSpeedRef = useRef<PlaybackSpeed>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;

  useEffect(() => {
    try {
      localStorage.setItem(PLAYBACK_SPEED_KEY, String(playbackSpeed));
    } catch {
      // Storage is optional.
    }
    if (realAudioRef.current) {
      realAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current !== null) window.clearInterval(recordingIntervalRef.current);
      if (playbackIntervalRef.current !== null) window.clearInterval(playbackIntervalRef.current);
      if (realAudioRef.current) {
        realAudioRef.current.pause();
        realAudioRef.current.src = '';
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const cyclePlaybackSpeed = () => {
    setPlaybackSpeed((current) => {
      const index = PLAYBACK_SPEEDS.indexOf(current);
      return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length];
    });
  };

  const stopPlayback = () => {
    if (playbackIntervalRef.current !== null) {
      window.clearInterval(playbackIntervalRef.current);
      playbackIntervalRef.current = null;
    }
    if (realAudioRef.current) {
      realAudioRef.current.pause();
      realAudioRef.current.src = '';
      realAudioRef.current = null;
    }
    voicePlaybackRef.current = null;
    setPlayingVoiceId(null);
    setVoiceProgress(0);
  };

  const startSimulatedAt = (durationSec: number, initialProgress: number) => {
    const safeProgress = Math.max(0, Math.min(0.99, initialProgress));
    voicePlaybackRef.current = {
      durationSec,
      progress: safeProgress,
      lastTickAt: Date.now(),
    };
    setVoiceProgress(safeProgress);
    const durationMs = Math.max(1000, durationSec * 1000);
    playbackIntervalRef.current = window.setInterval(() => {
      const current = voicePlaybackRef.current;
      if (!current) return;
      const now = Date.now();
      const deltaMs = Math.max(0, now - current.lastTickAt);
      current.lastTickAt = now;
      const nextProgress = Math.min(1, current.progress + (deltaMs * playbackSpeedRef.current) / durationMs);
      current.progress = nextProgress;
      setVoiceProgress(nextProgress);
      if (nextProgress >= 1) {
        stopPlayback();
      }
    }, 50);
  };

  const toggleVoicePlayback = (
    voiceId: string,
    durationSec: number,
    audioDataUrl?: string,
    initialProgress = 0,
  ) => {
    if (playingVoiceId === voiceId && initialProgress === 0) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingVoiceId(voiceId);
    const safeProgress = Math.max(0, Math.min(0.99, initialProgress));
    setVoiceProgress(safeProgress);

    if (audioDataUrl) {
      void (async () => {
        try {
          const resolvedSrc = await resolveMediaUrl(audioDataUrl);
          if (!resolvedSrc) {
            startSimulatedAt(durationSec, safeProgress);
            return;
          }
          const audio = new Audio(resolvedSrc);
          audio.playbackRate = playbackSpeedRef.current;
          audio.onloadedmetadata = () => {
            if (safeProgress > 0 && audio.duration && Number.isFinite(audio.duration)) {
              audio.currentTime = audio.duration * safeProgress;
            }
          };
          audio.ontimeupdate = () => {
            if (audio.duration && Number.isFinite(audio.duration)) {
              setVoiceProgress(Math.min(1, audio.currentTime / audio.duration));
            }
          };
          audio.onended = () => stopPlayback();
          audio.onerror = () => stopPlayback();
          realAudioRef.current = audio;
          await audio.play();
        } catch {
          stopPlayback();
        }
      })();
      return;
    }

    startSimulatedAt(durationSec, safeProgress);
  };

  const seekVoice = (
    voiceId: string,
    ratio: number,
    durationSec: number,
    audioDataUrl?: string,
  ) => {
    const safeRatio = Math.max(0, Math.min(0.99, ratio));
    if (playingVoiceId === voiceId) {
      setVoiceProgress(safeRatio);
      if (realAudioRef.current && realAudioRef.current.duration && Number.isFinite(realAudioRef.current.duration)) {
        realAudioRef.current.currentTime = realAudioRef.current.duration * safeRatio;
        return;
      }
      if (voicePlaybackRef.current) {
        voicePlaybackRef.current.progress = safeRatio;
        voicePlaybackRef.current.lastTickAt = Date.now();
        return;
      }
    }
    toggleVoicePlayback(voiceId, durationSec, audioDataUrl, safeRatio);
  };

  const stopRecordingTimer = () => {
    if (recordingIntervalRef.current !== null) {
      window.clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
  };

  const releaseMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    mediaChunksRef.current = [];
  };

  const startRecording = async () => {
    if (isRecording) return;
    stopPlayback();
    onBeforeRecord?.();
    setPendingVoiceNote(null);
    setRecordingElapsedMs(0);
    setRecordingBars(DEFAULT_WAVEFORM);
    setIsRecording(true);
    setRecordingIsReal(false);
    recordingStartRef.current = Date.now();

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        mediaChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) mediaChunksRef.current.push(event.data);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setRecordingIsReal(true);
      } catch {
        setRecordingIsReal(false);
      }
    }

    recordingIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - recordingStartRef.current;
      setRecordingElapsedMs(elapsed);
      setRecordingBars((prev) => [
        ...prev.slice(1),
        Number((0.28 + Math.random() * 0.7).toFixed(2)),
      ]);
      if (elapsed >= 60000) {
        stopRecordingTimer();
      }
    }, 140);
  };

  const cancelRecording = () => {
    stopRecordingTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch { /* ignore */ }
    }
    releaseMediaStream();
    setIsRecording(false);
    setRecordingIsReal(false);
    setRecordingElapsedMs(0);
  };

  const buildRecordedVoiceNote = (): VoiceNoteAttachment => {
    const elapsed = Math.max(1000, Date.now() - recordingStartRef.current);
    return {
      durationSec: Math.max(1, Math.min(60, Math.round(elapsed / 1000))),
      waveform: [...recordingBars],
    };
  };

  const finishRecordingToStage = () => {
    if (!isRecording) return;
    stopRecordingTimer();
    const baseNote = buildRecordedVoiceNote();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      const mimeType = recorder.mimeType || 'audio/webm';
      recorder.onstop = () => {
        const blob = new Blob(mediaChunksRef.current, { type: mimeType });
        releaseMediaStream();
        if (blob.size > 0 && blob.size <= 12_000_000) {
          void saveMediaBlob(blob)
            .then((audioDataUrl) => setPendingVoiceNote({ ...baseNote, audioDataUrl }))
            .catch(() => setPendingVoiceNote(baseNote));
        } else {
          setPendingVoiceNote(baseNote);
        }
      };
      try {
        recorder.stop();
      } catch {
        releaseMediaStream();
        setPendingVoiceNote(baseNote);
      }
    } else {
      releaseMediaStream();
      setPendingVoiceNote(baseNote);
    }
    setIsRecording(false);
    setRecordingIsReal(false);
    setRecordingElapsedMs(0);
  };

  const finalizeActiveRecording = (): VoiceNoteAttachment | null => {
    if (!isRecording) return null;
    stopRecordingTimer();
    const voiceNote = buildRecordedVoiceNote();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch { /* ignore */ }
    }
    releaseMediaStream();
    setIsRecording(false);
    setRecordingIsReal(false);
    setRecordingElapsedMs(0);
    return voiceNote;
  };

  return {
    isRecording,
    recordingIsReal,
    recordingElapsedMs,
    recordingBars,
    pendingVoiceNote,
    setPendingVoiceNote,
    playingVoiceId,
    voiceProgress,
    playbackSpeed,
    cyclePlaybackSpeed,
    toggleVoicePlayback,
    seekVoice,
    stopPlayback,
    startRecording,
    cancelRecording,
    finishRecordingToStage,
    finalizeActiveRecording,
  };
}
