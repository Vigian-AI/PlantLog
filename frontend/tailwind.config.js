/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Botanical light palette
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
        // Botanical dark palette
        'canvas-dark': '#111915',
        'paper-dark': '#19231D',
        'ink-dark': '#F2ECE1',
        'moss-dark': '#A4B8A3',
        'leaf-dark': '#6B9A6E',
        'muted-dark': '#859683',
        'rust-dark': '#DE8258',
        'border-dark': '#2C3B31',
        'line-dark': '#233028',
        'image-fallback-dark': '#212D25',
        // Semantic tokens (shared across all modules)
        primary: {
          50: '#EFF6F0',
          100: '#D8EAD9',
          500: '#4A6B4C',
          600: '#3D5B3F',
          700: '#2E4730',
          900: '#1C2A22',
        },
        danger: '#B83B2A',
        warning: '#C97A2B',
        success: '#3F7A4D',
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
