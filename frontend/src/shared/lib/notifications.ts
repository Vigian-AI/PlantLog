import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('plantlog-orders', {
      name: 'Pembaruan Pesanan & Restock',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function notifyOrderStatusUpdate(orderCode: string, statusLabel: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  const granted = await requestNotificationPermission();
  if (!granted) {
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Pesanan ${orderCode}`,
      body: statusLabel,
      data: { type: 'order_status', orderCode },
    },
    trigger: null,
  });
}

export async function notifyPlantRestock(plantName: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  const granted = await requestNotificationPermission();
  if (!granted) {
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Stok Tanaman Tersedia Lagi',
      body: `${plantName} di wishlist Anda kembali tersedia.`,
      data: { type: 'restock', plantName },
    },
    trigger: null,
  });
}
