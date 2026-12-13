import { useColorScheme } from 'nativewind';

export const lightColors = {
  canvas: '#F3EDE0',
  paper: '#FBF7EC',
  ink: '#1C2A22',
  moss: '#51624F',
  leaf: '#4A6B4C',
  muted: '#7C8A78',
  rust: '#A8532C',
  border: '#D9CFBB',
  line: '#E7DFCF',
  imageFallback: '#E4DDCE',
  danger: '#B83B2A',
  warning: '#C97A2B',
  success: '#3F7A4D',
} as const;

export const darkColors = {
  canvas: '#111915',
  paper: '#19231D',
  ink: '#F2ECE1',
  moss: '#A4B8A3',
  leaf: '#6B9A6E',
  muted: '#859683',
  rust: '#DE8258',
  border: '#2C3B31',
  line: '#233028',
  imageFallback: '#212D25',
  danger: '#E06453',
  warning: '#E59A4B',
  success: '#63A873',
} as const;

// Preserved default export for light-mode static references
export const colors = lightColors;

export type ThemeColors = {
  [K in keyof typeof lightColors]: string;
};

export function useThemeColors(): {
  colors: ThemeColors;
  isDark: boolean;
  colorScheme: 'light' | 'dark' | undefined;
  setColorScheme: (scheme: 'light' | 'dark' | 'system') => void;
  toggleColorScheme: () => void;
} {
  const { colorScheme, setColorScheme, toggleColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  return {
    colors: isDark ? darkColors : lightColors,
    isDark,
    colorScheme,
    setColorScheme,
    toggleColorScheme,
  };
}
