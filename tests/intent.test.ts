import { describe, it, expect } from 'vitest';
import { classifyIntent, normalizeText } from '../backend/routes/intentEngine';

const intent = (text: string) => classifyIntent(text).intent;

describe('Intent engine (the real backend module)', () => {
  describe('English', () => {
    it('identifies READ_TEXT intent', () => {
      expect(intent('read this')).toBe('READ_TEXT');
      expect(intent('scan the text')).toBe('READ_TEXT');
      expect(intent('what is this text')).toBe('READ_TEXT');
    });

    it('identifies READ_CURRENCY intent', () => {
      expect(intent('read the currency')).toBe('READ_CURRENCY');
      expect(intent('scan money')).toBe('READ_CURRENCY');
      expect(intent('read money')).toBe('READ_CURRENCY');
    });

    it('identifies other read modes', () => {
      expect(intent('read this document')).toBe('READ_DOCUMENT');
      expect(intent('scan medicine')).toBe('READ_MEDICINE');
      expect(intent('read the nutrition label')).toBe('READ_NUTRITION');
      expect(intent('read the price')).toBe('READ_SHOPPING');
    });

    it('identifies READ_SCENE intent', () => {
      expect(intent('what is around me')).toBe('READ_SCENE');
      expect(intent("what's around")).toBe('READ_SCENE');
      expect(intent('describe the scene')).toBe('READ_SCENE');
    });

    it('identifies GUARDIAN_START and GUARDIAN_STOP intents', () => {
      expect(intent('start tracking')).toBe('GUARDIAN_START');
      expect(intent('stop tracking')).toBe('GUARDIAN_STOP');
      expect(intent('guardian mode')).toBe('GUARDIAN_START');
      expect(intent('watch surroundings')).toBe('GUARDIAN_START');
      expect(intent('stop guardian')).toBe('GUARDIAN_STOP');
    });

    it('identifies SOS intent', () => {
      expect(intent('sos')).toBe('SOS');
      expect(intent('emergency help')).toBe('SOS');
      expect(intent('help me')).toBe('SOS');
    });

    it('does not raise an SOS for a plain help request', () => {
      expect(intent('help')).toBe('HELP');
      expect(intent('what can you do')).toBe('HELP');
    });

    it('identifies STOP_SPEAKING intent', () => {
      expect(intent('stop')).toBe('STOP_SPEAKING');
      expect(intent('enough')).toBe('STOP_SPEAKING');
    });

    it('normalizes text correctly', () => {
      expect(normalizeText('Hello!!!   World')).toBe('hello world');
      expect(normalizeText("What's this???")).toBe('what s this');
    });
  });

  describe('Hindi and Kannada', () => {
    it('matches native-script commands', () => {
      expect(intent('नोट पढ़ें')).toBe('READ_CURRENCY');
      expect(intent('दवा')).toBe('READ_MEDICINE');
      expect(intent('मदद')).toBe('SOS');
      expect(intent('ಹಣ ಓದಿ')).toBe('READ_CURRENCY');
      expect(intent('ನಿಲ್ಲಿಸು')).toBe('STOP_SPEAKING');
    });
  });

  describe('Typos', () => {
    it('tolerates a typo in longer keywords', () => {
      expect(intent('guardan')).toBe('GUARDIAN_START');
      expect(intent('curreny')).toBe('READ_CURRENCY');
    });

    it('never treats short filler words as commands', () => {
      expect(intent('ok')).toBe('UNKNOWN');
      expect(intent('hmm')).toBe('UNKNOWN');
    });
  });

  describe('Unknown intent', () => {
    it('returns UNKNOWN for unrecognized input', () => {
      expect(intent('xyzzylplugh')).toBe('UNKNOWN');
      expect(classifyIntent('xyzzylplugh').confidence).toBeLessThanOrEqual(0.5);
    });
  });
});
