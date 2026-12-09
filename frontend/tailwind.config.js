/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#F3EDE0',
        paper: '#FBF7EC',
        ink: '#1C2A22',
        moss: '#51624F',
        leaf: '#4A6B4C',
        muted: '#7C8A78',
        rust: '#A8532C',
        border: '#D9CFBB',
        line: '#E7DFCF',
        'image-fallback': '#E4DDCE',
      },
      fontFamily: {
        display: ['Fraunces_600SemiBold'],
        body: ['Karla_400Regular'],
        medium: ['Karla_600SemiBold'],
        bold: ['Karla_700Bold'],
        mono: ['IBMPlexMono_400Regular'],
      },
    },
  },
  plugins: [],
};
