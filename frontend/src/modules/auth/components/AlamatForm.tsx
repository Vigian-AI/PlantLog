import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { ApiError } from '../../../core/api';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import type { Alamat, AlamatPayload } from '../types';

export type AlamatFormProps = {
  initial?: Alamat | null;
  isStoreMode?: boolean;
  submitLabel?: string;
  loading?: boolean;
  onSubmit: (payload: AlamatPayload) => Promise<void>;
};

export function AlamatForm({
  initial,
  isStoreMode = false,
  submitLabel = 'Simpan Alamat',
  loading = false,
  onSubmit,
}: AlamatFormProps) {
  const { colors } = useThemeColors();
  const [label, setLabel] = useState(initial?.label ?? (isStoreMode ? 'Kebun PlantLog' : ''));
  const [penerima, setPenerima] = useState(initial?.penerima ?? '');
  const [noHp, setNoHp] = useState(initial?.no_hp ?? '');
  const [alamatLengkap, setAlamatLengkap] = useState(initial?.alamat_lengkap ?? '');
  const [kota, setKota] = useState(initial?.kota ?? '');
  const [provinsi, setProvinsi] = useState(initial?.provinsi ?? '');
  const [kodePos, setKodePos] = useState(initial?.kode_pos ?? '');
  const [areaId, setAreaId] = useState(initial?.area_id ?? '');
  const [latitude, setLatitude] = useState(
    initial?.latitude !== null && initial?.latitude !== undefined
      ? String(initial.latitude)
      : '',
  );
  const [longitude, setLongitude] = useState(
    initial?.longitude !== null && initial?.longitude !== undefined
      ? String(initial.longitude)
      : '',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!label.trim()) {
      errors.label = 'Label wajib diisi (contoh: Rumah, Kantor, Toko).';
    }
    if (!penerima.trim()) {
      errors.penerima = isStoreMode ? 'Nama pengirim/toko wajib diisi.' : 'Nama penerima wajib diisi.';
    }
    if (noHp.trim().length < 6) {
      errors.no_hp = 'Nomor HP minimal 6 karakter.';
    }
    if (alamatLengkap.trim().length < 5) {
      errors.alamat_lengkap = 'Alamat lengkap minimal 5 karakter.';
    }
    if (!kota.trim()) {
      errors.kota = 'Kota / Kabupaten wajib diisi.';
    }
    if (!provinsi.trim()) {
      errors.provinsi = 'Provinsi wajib diisi.';
    }
    if (latitude.trim()) {
      const lat = Number(latitude.trim());
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        errors.latitude = 'Latitude harus berupa angka antara -90 dan 90.';
      }
    }
    if (longitude.trim()) {
      const lng = Number(longitude.trim());
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        errors.longitude = 'Longitude harus berupa angka antara -180 dan 180.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    setFormError(null);
    if (!validate()) return;

    const parsedLat = latitude.trim() ? Number(latitude.trim()) : null;
    const parsedLng = longitude.trim() ? Number(longitude.trim()) : null;

    try {
      await onSubmit({
        label: label.trim(),
        penerima: penerima.trim(),
        no_hp: noHp.trim(),
        alamat_lengkap: alamatLengkap.trim(),
        kota: kota.trim(),
        provinsi: provinsi.trim(),
        kode_pos: kodePos.trim() || null,
        area_id: areaId.trim() || null,
        latitude: parsedLat,
        longitude: parsedLng,
        is_toko: isStoreMode ? true : Boolean(initial?.is_toko),
      });
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setFieldErrors(err.fields);
      }
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan alamat.');
    }
  };

  return (
    <View className="gap-4">
      {formError ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{formError}</Text>
        </View>
      ) : null}

      <Input
        label={isStoreMode ? 'Nama Lokasi Toko' : 'Label Alamat'}
        leftIcon={isStoreMode ? 'storefront-outline' : 'bookmark-outline'}
        placeholder={isStoreMode ? 'Kebun PlantLog Bandung' : 'Rumah / Kantor / Kos'}
        value={label}
        onChangeText={setLabel}
        error={fieldErrors.label}
        required
      />

      <Input
        label={isStoreMode ? 'Nama Pengirim / Penanggung Jawab' : 'Nama Penerima'}
        leftIcon="person-outline"
        placeholder={isStoreMode ? 'Admin PlantLog' : 'Nama lengkap penerima'}
        value={penerima}
        onChangeText={setPenerima}
        error={fieldErrors.penerima}
        required
      />

      <Input
        label="Nomor HP"
        leftIcon="call-outline"
        placeholder="081234567890"
        keyboardType="phone-pad"
        value={noHp}
        onChangeText={setNoHp}
        error={fieldErrors.no_hp}
        required
      />

      <Input
        label="Alamat Lengkap"
        leftIcon="location-outline"
        placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan"
        multiline
        numberOfLines={3}
        value={alamatLengkap}
        onChangeText={setAlamatLengkap}
        error={fieldErrors.alamat_lengkap}
        required
      />

      <View className="flex-row gap-3">
        <Input
          label="Kota / Kabupaten"
          placeholder="Kota Bandung"
          value={kota}
          onChangeText={setKota}
          error={fieldErrors.kota}
          required
          containerClassName="flex-1"
        />
        <Input
          label="Provinsi"
          placeholder="Jawa Barat"
          value={provinsi}
          onChangeText={setProvinsi}
          error={fieldErrors.provinsi}
          required
          containerClassName="flex-1"
        />
      </View>

      <View className="flex-row gap-3">
        <Input
          label="Kode Pos"
          placeholder="40115"
          keyboardType="number-pad"
          value={kodePos}
          onChangeText={setKodePos}
          error={fieldErrors.kode_pos}
          containerClassName="flex-1"
        />
        <Input
          label="Area ID Kurir"
          placeholder="Opsional"
          value={areaId}
          onChangeText={setAreaId}
          error={fieldErrors.area_id}
          containerClassName="flex-1"
        />
      </View>

      <View className="flex-row gap-3">
        <Input
          label="Latitude (Opsional)"
          placeholder="-6.917464"
          keyboardType="numbers-and-punctuation"
          value={latitude}
          onChangeText={setLatitude}
          error={fieldErrors.latitude}
          containerClassName="flex-1"
        />
        <Input
          label="Longitude (Opsional)"
          placeholder="107.619123"
          keyboardType="numbers-and-punctuation"
          value={longitude}
          onChangeText={setLongitude}
          error={fieldErrors.longitude}
          containerClassName="flex-1"
        />
      </View>

      <Button
        label={submitLabel}
        icon="checkmark-outline"
        onPress={() => void handleSubmit()}
        loading={loading}
        fullWidth
        className="mt-2"
      />
    </View>
  );
}
