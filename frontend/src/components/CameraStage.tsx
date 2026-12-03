import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '../utils/cn';

interface CameraStageProps {
  isActive: boolean;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  mode?: string | null;
}

export function CameraStage({ isActive, videoRef: externalVideoRef, mode }: CameraStageProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);

  const currentVideoRef = externalVideoRef ?? internalVideoRef;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    if (currentVideoRef.current) {
      currentVideoRef.current.srcObject = null;
    }
  }, [currentVideoRef]);

  const startCamera = useCallback(async () => {
    if (!mountedRef.current || streamRef.current) return;
    setCameraError(null);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API unavailable. Open on localhost or HTTPS.');
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      if (!mountedRef.current) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
    } catch (err) {
      console.error('Camera error:', err);
      setCameraError(err instanceof Error ? err.message : 'Camera permission denied or unavailable.');
    }
  }, []);

  // Attach stream to video element whenever stream or active state changes
  useEffect(() => {
    const video = currentVideoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {
      // Autoplay handled via muted + playsInline
    });
  }, [currentVideoRef, isActive, stream]);

  useEffect(() => {
    if (isActive && !streamRef.current) {
      void startCamera();
    } else if (!isActive && streamRef.current) {
      stopCamera();
    }
  }, [isActive, startCamera, stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const modeColors = {
    read: 'bg-blue-500/30 text-blue-100',
    currency: 'bg-emerald-500/30 text-emerald-100',
    scene: 'bg-purple-500/30 text-purple-100',
    document: 'bg-orange-500/30 text-orange-100',
    medicine: 'bg-rose-500/30 text-rose-100',
    nutrition: 'bg-amber-500/30 text-amber-100',
    shopping: 'bg-pink-500/30 text-pink-100',
  };

  return (
    <div className="w-full max-w-md aspect-video rounded-control overflow-hidden relative bg-surface border border-border flex items-center justify-center shadow-lg">
      {isActive ? (
        <>
          <video
            ref={currentVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
            aria-label={mode ? `Camera - ${mode} mode` : 'Camera active'}
          />
          {mode && (
            <div
              className={cn(
                'absolute top-2 left-2 px-2.5 py-1 rounded-lg text-xs font-bold backdrop-blur-sm',
                modeColors[mode as keyof typeof modeColors] || 'bg-black/60 text-white'
              )}
            >
              {mode.toUpperCase()}
            </div>
          )}
          {cameraError && (
            <div className="absolute inset-0 bg-night-ink/90 flex items-center justify-center p-4 text-center text-sm text-alert-coral">
              {cameraError}
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center justify-center p-6">
          <p className="text-ink-text/60 text-center text-sm">
            Camera Stage
            <br />
            <span className="text-xs text-ink-text/40">
              {mode ? `${mode} mode` : 'Select a mode or activate Guardian Mode'}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
