import { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Mic, PhoneOff, Scale } from 'lucide-react';
import { Room, RoomEvent, Track, ConnectionState, RemoteTrackPublication, RemoteTrack } from 'livekit-client';
import { getVoiceToken } from '../../services/api';
import { useLanguageStore } from '../../store/languageStore';

type VoiceState = 'idle' | 'connecting' | 'connected' | 'disconnecting';

export default function VoiceBot() {
  const language = useLanguageStore((s) => s.language);
  const [state, setState] = useState<VoiceState>('idle');
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Duration timer
  useEffect(() => {
    if (state === 'connected') {
      setDuration(0);
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [state]);

  // Cleanup on unmount
  useEffect(() => {
    return () => { roomRef.current?.disconnect(); };
  }, []);

  // Lock body scroll when fullscreen
  useEffect(() => {
    const active = state === 'connected' || state === 'connecting' || state === 'disconnecting';
    document.body.style.overflow = active ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [state]);

  // Escape to disconnect
  useEffect(() => {
    if (state !== 'connected') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') disconnect(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const attachAudioTrack = useCallback((track: RemoteTrack) => {
    if (track.kind !== Track.Kind.Audio) return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.autoplay = true;
    }
    track.attach(audioRef.current);
  }, []);

  const connect = useCallback(async () => {
    if (state !== 'idle') return;
    setState('connecting');
    setError(null);

    try {
      const { token, url } = await getVoiceToken(language);
      const room = new Room();
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub: RemoteTrackPublication) => {
        attachAudioTrack(track);
      });

      room.on(RoomEvent.Disconnected, () => {
        setState('idle');
        if (audioRef.current) audioRef.current.srcObject = null;
      });

      room.on(RoomEvent.ConnectionStateChanged, (connectionState: ConnectionState) => {
        if (connectionState === ConnectionState.Disconnected) setState('idle');
      });

      await room.connect(url, token);
      await room.localParticipant.setMicrophoneEnabled(true);
      setState('connected');
    } catch (err) {
      console.error('Voice connection failed:', err);
      setError(err instanceof Error ? err.message : 'Connection failed');
      setState('idle');
      roomRef.current?.disconnect();
      roomRef.current = null;
    }
  }, [state, attachAudioTrack, language]);

  const disconnect = useCallback(async () => {
    if (!roomRef.current) return;
    setState('disconnecting');
    try { await roomRef.current.disconnect(); } catch { /* ignore */ }
    roomRef.current = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    setState('idle');
  }, []);

  // Clear error after 4s
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  const isActive = state === 'connecting' || state === 'connected' || state === 'disconnecting';

  return (
    <>
      {/* Mic button — always visible in idle */}
      {state === 'idle' && (
        <div className="relative">
          {error && (
            <div className="absolute bottom-16 right-0 w-64 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 shadow-lg animate-fade-in">
              {error}
            </div>
          )}
          <button
            onClick={connect}
            className="group w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-all active:scale-95 bg-gradient-to-br from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 hover:shadow-xl hover:shadow-amber-200/50"
            title="Talk to AI Legal Guru"
          >
            <Mic className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
          </button>
        </div>
      )}

      {/* Fullscreen overlay when active */}
      {isActive && createPortal(
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900">
          {/* Subtle grid pattern */}
          <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '40px 40px' }} />

          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center">
                <Scale className="w-4 h-4 text-white" />
              </div>
              <span className="text-white/80 font-medium text-sm">AI Legal Guru</span>
            </div>
            {state === 'connected' && (
              <div className="flex items-center gap-2 text-white/60 text-sm">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="tabular-nums">{formatTime(duration)}</span>
              </div>
            )}
          </div>

          {/* Center visualization */}
          <div className="relative flex items-center justify-center">
            {/* Outer ring pulses */}
            {state === 'connected' && (
              <>
                <div className="absolute w-56 h-56 rounded-full border border-amber-400/20 animate-ping" style={{ animationDuration: '3s' }} />
                <div className="absolute w-44 h-44 rounded-full border border-amber-400/15 animate-ping" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }} />
                <div className="absolute w-64 h-64 rounded-full border border-orange-400/10 animate-ping" style={{ animationDuration: '4s', animationDelay: '1s' }} />
              </>
            )}

            {/* Glow background */}
            <div className={`absolute w-40 h-40 rounded-full blur-3xl transition-all duration-1000 ${
              state === 'connected' ? 'bg-amber-500/30 scale-100' : 'bg-amber-500/10 scale-75'
            }`} />

            {/* Center circle */}
            <div className={`relative w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${
              state === 'connecting'
                ? 'bg-gradient-to-br from-amber-400/80 to-orange-500/80 animate-pulse scale-95'
                : state === 'connected'
                ? 'bg-gradient-to-br from-amber-400 to-orange-500 scale-100'
                : 'bg-gradient-to-br from-gray-600 to-gray-700 scale-90'
            }`}>
              {/* Inner shadow/glow */}
              <div className="absolute inset-2 rounded-full bg-gradient-to-br from-white/20 to-transparent" />
              <Mic className={`w-12 h-12 text-white relative z-10 ${state === 'connecting' ? 'animate-pulse' : ''}`} />
            </div>
          </div>

          {/* Status text */}
          <div className="mt-10 text-center">
            <p className={`text-lg font-medium transition-all ${
              state === 'connected' ? 'text-white' : 'text-white/60'
            }`}>
              {state === 'connecting' && 'Connecting...'}
              {state === 'connected' && 'Listening...'}
              {state === 'disconnecting' && 'Ending call...'}
            </p>
            <p className="text-white/40 text-sm mt-1">
              {state === 'connecting' && 'Setting up voice connection'}
              {state === 'connected' && 'Speak your legal question'}
              {state === 'disconnecting' && 'Please wait'}
            </p>
          </div>

          {/* Bottom controls */}
          <div className="absolute bottom-12 flex flex-col items-center gap-4">
            <button
              onClick={disconnect}
              disabled={state === 'disconnecting'}
              className="w-16 h-16 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-all shadow-lg shadow-red-500/30 hover:shadow-red-500/50 active:scale-95 disabled:opacity-50"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <span className="text-white/30 text-xs">Press Esc to end</span>
          </div>

          {/* Error toast */}
          {error && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 px-5 py-3 bg-red-500/90 text-white text-sm rounded-xl shadow-lg animate-fade-in">
              {error}
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
