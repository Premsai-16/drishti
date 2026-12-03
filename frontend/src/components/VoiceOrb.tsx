import { motion, AnimatePresence } from 'framer-motion';
import { Search, Mic, X, AlertCircle, Ear } from 'lucide-react';

type AudioState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error' | 'live';

const stateColors: Record<AudioState, string> = {
  idle: 'bg-saffron/10 border-saffron/30',
  listening: 'bg-listening-teal/20 border-listening-teal/40 animate-pulse',
  thinking: 'bg-ink-text/20 border-ink-text/40 animate-spin',
  speaking: 'bg-primary/20 border-primary/40',
  error: 'bg-alert-coral/20 border-alert-coral/40',
  live: 'bg-alert-coral/20 border-alert-coral/40 animate-pulse',
};

const stateLabels: Record<AudioState, string> = {
  idle: 'Tap or say "Hey Drishti"',
  listening: 'Listening...',
  thinking: 'Thinking...',
  speaking: 'Speaking',
  error: 'Error - try again',
  live: 'Live mode',
};

const stateIcons: Record<AudioState, React.ComponentType<{ className?: string }>> = {
  idle: Search,
  listening: Mic,
  thinking: X,
  speaking: AlertCircle,
  error: AlertCircle,
  live: Ear,
};

export function VoiceOrb({
  state,
  onTrigger,
  isListening,
}: { state: AudioState; onTrigger: () => void; isListening: boolean }) {
  const StateIcon = stateIcons[state];

  const handlePress = () => {
    if (!isListening) {
      onTrigger();
    }
  };

  return (
    <div className="relative flex flex-col items-center gap-4 max-w-md mx-auto">
      <AnimatePresence>
        {state !== 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-sm text-ink-text/70"
          >
            {stateLabels[state]}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={handlePress}
        whileTap={{ scale: 0.95 }}
        className={`
          relative w-32 h-32 rounded-2xl flex flex-col items-center gap-2
          shadow-2xl transition-all duration-200
          ${stateColors[state]}
          border-2 border-current/30
        `}
        aria-label="Voice trigger"
        disabled={isListening}
        style={{ pointerEvents: isListening ? 'none' : 'auto' }}
      >
        <motion.div
          animate={isListening ? { scale: [1, 1.1, 1] } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="text-3xl flex flex-col items-center gap-1"
        >
          <StateIcon className="w-5 h-5" />
          <span className="text-xs capitalize">{stateLabels[state]}</span>
        </motion.div>

        {/* Glow effect when listening */}
        {state === 'live' && (
          <motion.div
            animate={{ opacity: [1, 0.5, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="absolute -inset-1 rounded-2xl border-2 border-alert-coral opacity-70"
          />
        )}

        {/* Recording indicator when actively listening */}
        {isListening && (
          <motion.div
            animate={{ opacity: [0, 1, 0]}}
            transition={{ duration: 1.2, repeat: Infinity }}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-listening-teal/30 w-6 h-6 flex items-center justify-center text-listening-teal text-xs"
          >
            <svg
              className="w-3 h-3"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <circle cx="12" cy="12" r="5" />
              <path d="M12 1v4m0 4v4m0-3v4" />
            </svg>
          </motion.div>
        )}
      </motion.button>
    </div>
  );
}