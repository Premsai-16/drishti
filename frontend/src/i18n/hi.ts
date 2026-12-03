export const HI = {
  // App name
  appName: 'दृष्टि AI',
  drishtiAI: 'दृष्टि AI',

  // Navigation
  home: 'मुख्य पृष्ठ',
  vision: 'दृष्टि',
  safety: 'सुरक्षा',
  memory: 'स्मृति',
  settings: 'सेटिंग्स',

  // Language toggle (spoken prompts only)
  english: 'English',
  kannada: 'ಕನ್ನಡ',
  hindi: 'हिन्दी',

  // Voice orb states
  idle: '"हे दृष्टि" कहें या ऑब पर टैप करें',
  listening: 'सुन रहा है...',
  thinking: 'सोच रहा है...',
  speaking: '',
  live: 'लाइव मोड',
  error: 'त्रुटि हुई',

  // Onboarding
  welcome: 'नमस्ते! मैं आपका सहायक दृष्टि AI हूँ।',
  languagePrompt: 'आप कौन-सी भाषा पसंद करेंगे? इंग्लिश, कन्नड़, या हिंदी कहें।',
  gestureExplanation: 'मुझे जेस्चर के साथ काम करना है: एक टैप कहें, दो बार दोहराएं, भारी नज़र दें, स्पीक बंद करें।',
  permissionExplain: 'मुझे आपका कैमरा और माइक्रोफ़ोन चाहिए।',
  tryNow: 'अभी कोशिश करें',
  skip: 'छोड़ें',

  // Camera
  startCamera: 'कैमरा शुरू करें',
  stopCamera: 'कैमरा बंद करें',
  tooDark: 'धूल से भरप्बड़, अंचल पर रोशनी भरें',
  blurry: 'धुंधला चित्र, स्थिर रखें',
  objectNotFound: 'मैं कुछ साफ़ नहीं देख पा रहा हूँ',

  // Guardian Mode
  guardian: 'गार्डियन मोड',
  guardianActive: 'गार्डियन मोड चालू है',
  guardianInactive: 'गार्डियन मोड बंद है',
  pathClear: 'रास्ता साफ़ है',

  // Detection messages
  detected: '{{label}}, {{direction}}, {{proximity}}',
  approaching: '{{label}} कर रहा है, {{direction}}',
  vehicle: 'गाड़ी, {{direction}}, {{proximity}}',
  person: 'व्यक्ति, {{direction}}, {{proximity}}',
  chair: 'कुर्सी, {{direction}}, {{proximity}}',

  // Vision modes
  readText: 'टेक्स्ट पढ़ें',
  readCurrency: 'पैसे पढ़ें',
  readDocument: 'दस्तावेज़ पढ़ें',
  readScene: 'दृश्य वर्णन करें',
  readMedicine: 'दवा के लेबल पढ़ें',
  readNutrition: 'पोषण तथ्य पढ़ें',
  readShopping: 'शॉपिंग लेबल पढ़ें',
  currencyNotes: 'नोट्स',
  totalAmount: 'कुल: {{amount}}',

  // SOS
  emergency: 'आपातकाल',
  sendHelp: 'मदद भेजें',
  confirmSOS: 'यकीनतः? हाँ कहें या ना कहें',
  sending: 'मदद भेज रहा है...',
  helpSent: 'मदद भेज दी गई है',
  cancel: 'रद्द करें',

  // Memory
  rememberLocation: 'स्थान याद रखें',
  whereIs: '{{name}} कहाँ है?',
  savedLocations: 'सहेजे गए स्थान',

  // Error messages
  cameraUnavailable: 'कैमरा उपलब्ध नहीं है।',
  internetRequired: 'इस लक्ष्य के लिए इंटरनेट चाहिए।',
  offlineMode: 'आप ऑफलाइन हैं। कुछ लक्ष्य उपलब्ध नहीं।',
  invalidInput: 'मैं समझ नहीं पा रहा हूँ। दोहराएं?',

  // Settings
  theme: 'थीम',
  dark: 'डार्क',
  light: 'लाइट',
  highContrast: 'हाई कोंट्रास्ट',
  speechRate: 'स्पीच रेट',
  haptics: 'हैप्स',
  wakePhrase: 'वाक फ़्रेज़ ("हे दृष्टि")',
  screenOffAssist: 'स्क्रीन ऑफ़ सहायता',
  deleteAll: 'सब डिलीट करें',
  confirmDelete: 'क्या आप सब डेटा हटाना चाहते हैं?',
  deleted: 'सभी डेटा हटा दिया गया है',

  // Footer
  drishti: 'दृष्टि AI',
  privacy: 'गोपनीयता नीति',

  // Gestures
  gestureTap: 'एक टैप: बात करें',
  gestureDoubleTap: 'डबल टैप: दोहराएं',
  gestureLongPress: 'लॉन्ग प्रेस: गार्डियन मोड',
  gestureSwipe: 'स्�्वाइप डाउन: स्पीक बंद करें',
  gestureThreeFinger: 'तीन अंगुल में टैप',

  // Disclaimers
  disclaimer: 'दृष्टि सहायता करता है, पर व्हाइट केन या गाइड डॉग का विकल्प नहीं है।',
  notMedical: 'मैं डॉक्टऱ की सलाह नहीं दे सकता।',
  notSecurity: 'मैं सुरक्षा खतरे नहीं पहचान सकता।',
} as const;