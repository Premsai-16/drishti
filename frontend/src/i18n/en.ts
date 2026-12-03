export const EN = {
  // App name
  appName: 'Drishti AI',
  drishtiAI: 'Drishti AI',

  // Navigation
  home: 'Home',
  vision: 'Vision',
  safety: 'Safety',
  memory: 'Memory',
  settings: 'Settings',

  // Language toggle
  english: 'English',
  kannada: 'ಕನ್ನಡ',
  hindi: 'हिन्दी',

  // Voice orb states
  idle: 'Say "Hey Drishti" or tap the orb',
  listening: 'Listening...',
  thinking: 'Thinking...',
  speaking: '',
  live: 'Live mode',
  error: 'Error occurred',

  // Onboarding
  welcome: 'Hello! I am Drishti AI, your assistive vision companion.',
  languagePrompt: 'Which language would you prefer? Say English, Kannada, or Hindi.',
  gestureExplanation: 'I support gestures: single tap to talk, double tap to repeat, long press for Guardian Mode, swipe down to stop speaking.',
  permissionExplain: 'I need camera access to see your surroundings and microphone to listen to your voice.',
  tryNow: 'Try it now',
  skip: 'Skip',

  // Camera
  startCamera: 'Start camera',
  stopCamera: 'Stop camera',
  tooDark: 'Too dark, turn on a light or tilt toward the window',
  blurry: 'Blurry image, hold the phone steady',
  objectNotFound: 'I cannot see any object clearly',

  // Guardian Mode
  guardian: 'Guardian Mode',
  guardianActive: 'Guardian Mode is ON',
  guardianInactive: 'Guardian Mode is OFF',
  pathClear: 'Path looks clear',

  // Detection messages
  detected: '{{label}}, {{direction}}, {{proximity}}',
  approaching: '{{label}} is approaching, {{direction}}',
  vehicle: 'Vehicle, {{direction}}, {{proximity}}',
  person: 'Person, {{direction}}, {{proximity}}',
  chair: 'Chair, {{direction}}, {{proximity}}',

  // Vision modes
  readText: 'Read text',
  readCurrency: 'Read money',
  readDocument: 'Read document',
  readScene: 'Describe scene',
  readMedicine: 'Read medicine label',
  readNutrition: 'Read nutrition facts',
  readShopping: 'Read shopping label',
  currencyNotes: 'Notes',
  totalAmount: 'Total: {{amount}}',

  // SOS
  emergency: 'Emergency',
  sendHelp: 'Send help',
  confirmSOS: 'Are you sure? Say YES to confirm or NO to cancel',
  sending: 'Sending help...',
  helpSent: 'Help has been sent',
  cancel: 'Cancel',

  // Memory
  rememberLocation: 'Remember location',
  whereIs: 'Where is {{name}}?',
  savedLocations: 'Saved locations',

  // Error messages
  cameraUnavailable: 'Camera not available. Please enable camera access.',
  internetRequired: 'Internet connection required for this feature.',
  offlineMode: 'You are offline. Some features are unavailable.',
  invalidInput: 'I didn\'t understand that. Could you repeat?',

  // Settings
  theme: 'Theme',
  dark: 'Dark',
  light: 'Light',
  highContrast: 'High Contrast',
  speechRate: 'Speech Rate',
  haptics: 'Haptics',
  wakePhrase: 'Wake Phrase ("Hey Drishti")',
  screenOffAssist: 'Screen-off Assist (wearable mode)',
  deleteAll: 'Delete Everything',
  confirmDelete: 'Delete all data? This cannot be undone.',
  deleted: 'All data deleted',

  // Footer
  drishti: 'Drishti AI',
  privacy: 'Privacy Policy',

  // Gestures
  gestureTap: 'Single tap: talk',
  gestureDoubleTap: 'Double tap: repeat',
  gestureLongPress: 'Long press: Guardian Mode',
  gestureSwipe: 'Swipe down: stop speaking',
  gestureThreeFinger: 'Three-finger tap: SOS',

  // Disclaimers
  disclaimer: 'Drishti assists, it does not replace a white cane or guide dog.',
  notMedical: 'I cannot provide medical advice. Consult a healthcare professional.',
  notSecurity: 'I cannot identify security threats.',
} as const;