import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';

export default function OAuthCallbackRoute() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/');
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View className="flex-1 items-center justify-center bg-canvas dark:bg-canvas-dark">
      <ActivityIndicator size="large" />
    </View>
  );
}
