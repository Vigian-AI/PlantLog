import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const isWideTablet = width >= 1024;
  return { width, height, isTablet, isWideTablet };
}
