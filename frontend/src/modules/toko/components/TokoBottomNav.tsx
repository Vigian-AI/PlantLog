import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon3D, type Icon3DName } from '../../../shared/ui';

export type TokoTabKey = 'beranda' | 'produk' | 'pesanan' | 'dompet' | 'jurnal';

const tokoTabs: {
  key: TokoTabKey;
  label: string;
  icon: Icon3DName;
  route: string;
}[] = [
  { key: 'beranda', label: 'Beranda', icon: 'store', route: '/toko' },
  { key: 'produk', label: 'Produk', icon: 'plant', route: '/toko/produk' },
  { key: 'pesanan', label: 'Pesanan', icon: 'receipt', route: '/toko/pesanan' },
  { key: 'dompet', label: 'Dompet', icon: 'wallet', route: '/toko/dompet' },
  { key: 'jurnal', label: 'Jurnal', icon: 'book', route: '/jurnal' },
];

export function TokoBottomNav({ active }: { active: TokoTabKey }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
      className="border-t border-border bg-paper px-2 pt-2 dark:border-border-dark dark:bg-paper-dark"
    >
      <View className="mx-auto w-full max-w-xl flex-row justify-around">
        {tokoTabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                if (!isActive) {
                  router.replace(tab.route as never);
                }
              }}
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
