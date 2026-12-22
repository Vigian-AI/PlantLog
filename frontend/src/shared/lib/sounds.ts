import { useCallback } from 'react';
import { useAudioPlayer } from 'expo-audio';

const PAYMENT_CHIME = require('../../../assets/sounds/payment-success.wav');
const PAYOUT_CHIME = require('../../../assets/sounds/payout-success.wav');

export type SuccessSoundType = 'payment' | 'payout';

/**
 * Hook that plays a synthesized botanical chime when payment or payout succeeds.
 * Audio errors are caught silently so they never block transaction state.
 */
export function useSuccessSound(type: SuccessSoundType) {
  const source = type === 'payout' ? PAYOUT_CHIME : PAYMENT_CHIME;
  const player = useAudioPlayer(source);

  return useCallback(() => {
    try {
      void player.seekTo(0);
      player.play();
    } catch {
      // Abaikan error audio perangkat agar alur transaksi tetap berjalan
    }
  }, [player]);
}
