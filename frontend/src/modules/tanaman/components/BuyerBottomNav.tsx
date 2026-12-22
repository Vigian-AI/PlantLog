import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';

export type BuyerTabKey = 'katalog' | 'pesanan' | 'toko' | 'notifikasi' | 'profil';

const buyerTabs: {
  key: BuyerTabKey;
  label: string;
  icon: Icon3DName;
  route: string;
}[] = [
  { key: 'katalog', label: 'Katalog', icon: 'plant', route: '/' },
  { key: 'pesanan', label: 'Pesanan', icon: 'receipt', route: '/pesanan' },
  { key: 'toko', label: 'Toko', icon: 'store', route: '/toko' },
  { key: 'notifikasi', label: 'Notifikasi', icon: 'bell', route: '/notifikasi' },
  { key: 'profil', label: 'Profil', icon: 'person', route: '/profile' },
];

export function BuyerBottomNav({ active }: { active: BuyerTabKey }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hasStore, setAppMode } = useAuth();

  const handlePress = async (tab: (typeof buyerTabs)[number]) => {
    if (tab.key === active) return;
    if (tab.key === 'toko') {
      if (hasStore) {
        await setAppMode('toko');
        router.push('/toko');
      } else {
        router.push('/toko/buka');
      }
      return;
    }
    router.replace(tab.route as never);
  };

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
      className="border-t border-border bg-paper px-2 pt-2 dark:border-border-dark dark:bg-paper-dark"
    >
      <View className="mx-auto w-full max-w-xl flex-row justify-around">
        {buyerTabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => void handlePress(tab)}
              className="min-w-[58px] items-center justify-center gap-1 px-2 py-1"
            >
              <Icon3D name={tab.icon} size={24} />
              <Text
                className={`font-mono text-[10px] ${
                  isActive
                    ? 'font-bold text-ink dark:text-ink-dark'
                    : 'text-muted dark:text-muted-dark'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
