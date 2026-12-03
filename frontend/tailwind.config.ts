import { type Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Night Ink + Saffron Signal palette
        'night-ink': '#0A0F24',
        'saffron': '#FFB020',
        'listening-teal': '#2DD4BF',
        'alert-coral': '#FF6B5E',
        'paper': '#FBF8F2',
        'ink-text': '#EAF0FF',
        'ink-text-dark': '#10142B',
      },
      fontFamily: {
        'atkinson': ['Atkinson Hyperlegible', 'sans-serif'],
        'kannada': ['Noto Sans Kannada', 'sans-serif'],
        'devanagari': ['Noto Sans Devanagari', 'sans-serif'],
      },
      borderRadius: {
        'orb': '28px',
        'control': '16px',
      },
      fontSize: {
        'base': ['18px', { lineHeight: '1.4' }],
        'h1': ['28px', { lineHeight: '1.3' }],
        'h2': ['32px', { lineHeight: '1.3' }],
        'h3': ['40px', { lineHeight: '1.2' }],
      },
    },
  },
  plugins: [],
} satisfies Config