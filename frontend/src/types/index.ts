export type VisionMode = 'read' | 'currency' | 'scene' | 'document' | 'medicine' | 'nutrition' | 'shopping' | 'safety' | 'memory';

export interface VisionResponse {
  headline: string;
  spokenSummary: string;
  extractedText?: string;
  details?: Record<string, unknown>;
  confidence: 'high' | 'medium' | 'low';
  needsRetry: boolean;
  disclaimer: string;
  language: 'en' | 'kn' | 'hi';
}

export interface VisionScanResult {
  response: VisionResponse;
  frame?: string; // Base64, transient only
}

export interface GuardianDetection {
  label: string;
  direction: 'left' | 'center' | 'right';
  proximity: 'far' | 'near' | 'very-near';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MemoryEntry {
  id: string;
  name: string;
  location: {
    x: number;
    y: number;
    description: string;
  };
  createdAt: Date;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship?: string;
}

export interface Settings {
  language: 'en' | 'kn' | 'hi';
  speechRate: number;
  theme: 'dark' | 'light';
  highContrast: boolean;
  largeText: boolean;
  screenOffAssist: boolean;
  haptics: boolean;
  allergens: string[];
  wakePhrase: boolean;
}

export interface AudioState {
  speaking: boolean;
  listening: boolean;
  error?: string;
}

export interface LiveSession {
  isActive: boolean;
  language: 'en' | 'kn' | 'hi';
  startTime: Date;
  minutesRemaining: number;
}