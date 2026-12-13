import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAlamat,
  deleteAlamat,
  fetchAlamatById,
  fetchAlamatList,
  updateAlamat,
} from '../services/alamat';
import type { Alamat, AlamatPayload } from '../types';
import { useAuth } from './AuthProvider';

export const alamatKeys = {
  all: ['alamat'] as const,
  list: (isToko?: boolean) => [...alamatKeys.all, 'list', { isToko }] as const,
  detail: (id: string) => [...alamatKeys.all, 'detail', id] as const,
};

let previewAddresses: Alamat[] = [
  {
    id: 'preview-addr-1',
    user_id: 'preview-user',
    label: 'Rumah Bandung',
    penerima: 'Indah Permata',
    no_hp: '081234567890',
    alamat_lengkap: 'Jl. Melati No. 12, Kel. Cihapit, Kec. Bandung Wetan',
    kota: 'Kota Bandung',
    provinsi: 'Jawa Barat',
    kode_pos: '40114',
    area_id: 'IDNP6IDNC22',
    latitude: -6.906241,
    longitude: 107.624903,
    is_toko: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'preview-addr-toko',
    user_id: 'preview-user',
    label: 'Kebun PlantLog',
    penerima: 'Admin PlantLog',
    no_hp: '081111222333',
    alamat_lengkap: 'Jl. Cempaka No. 14, Kel. Cihapit, Kec. Bandung Wetan',
    kota: 'Kota Bandung',
    provinsi: 'Jawa Barat',
    kode_pos: '40114',
    area_id: 'IDNP6IDNC22',
    latitude: -6.9071,
    longitude: 107.6224,
    is_toko: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function useAlamatList(options?: { isToko?: boolean }) {
  const { isAuthenticated, isPreviewMode } = useAuth();
  return useQuery({
    queryKey: alamatKeys.list(options?.isToko),
    queryFn: async () => {
      if (isPreviewMode) {
        if (options?.isToko === undefined) return [...previewAddresses];
        return previewAddresses.filter((item) => item.is_toko === options.isToko);
      }
      return fetchAlamatList(
        options?.isToko !== undefined ? { is_toko: options.isToko } : undefined,
      );
    },
    enabled: isAuthenticated,
  });
}

export function useStoreAlamat() {
  const { isAuthenticated, isSeller, isPreviewMode } = useAuth();
  return useQuery({
    queryKey: alamatKeys.list(true),
    queryFn: async () => {
      if (isPreviewMode) {
        return previewAddresses.find((item) => item.is_toko) ?? null;
      }
      const rows = await fetchAlamatList({ is_toko: true });
      return rows[0] ?? null;
    },
    enabled: isAuthenticated && isSeller,
  });
}

export function useAlamatDetail(id?: string) {
  const { isAuthenticated, isPreviewMode } = useAuth();
  return useQuery({
    queryKey: alamatKeys.detail(id ?? ''),
    queryFn: async () => {
      if (isPreviewMode) {
        const found = previewAddresses.find((item) => item.id === id);
        if (!found) throw new Error('Alamat tidak ditemukan.');
        return found;
      }
      return fetchAlamatById(id!);
    },
    enabled: isAuthenticated && Boolean(id),
  });
}

export function useCreateAlamat() {
  const { isPreviewMode } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AlamatPayload) => {
      if (isPreviewMode) {
        if (payload.is_toko) {
          previewAddresses = previewAddresses.map((item) =>
            item.is_toko ? { ...item, is_toko: false } : item,
          );
        }
        const created: Alamat = {
          id: `preview-addr-${Date.now()}`,
          user_id: 'preview-user',
          label: payload.label,
          penerima: payload.penerima,
          no_hp: payload.no_hp,
          alamat_lengkap: payload.alamat_lengkap,
          kota: payload.kota,
          provinsi: payload.provinsi,
          kode_pos: payload.kode_pos ?? null,
          area_id: payload.area_id ?? null,
          latitude: payload.latitude ?? null,
          longitude: payload.longitude ?? null,
          is_toko: Boolean(payload.is_toko),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        previewAddresses = [created, ...previewAddresses];
        return created;
      }
      return createAlamat(payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: alamatKeys.all });
    },
  });
}

export function useUpdateAlamat() {
  const { isPreviewMode } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: AlamatPayload }) => {
      if (isPreviewMode) {
        if (payload.is_toko) {
          previewAddresses = previewAddresses.map((item) =>
            item.is_toko && item.id !== id ? { ...item, is_toko: false } : item,
          );
        }
        let updated: Alamat | null = null;
        previewAddresses = previewAddresses.map((item) => {
          if (item.id !== id) return item;
          updated = {
            ...item,
            label: payload.label,
            penerima: payload.penerima,
            no_hp: payload.no_hp,
            alamat_lengkap: payload.alamat_lengkap,
            kota: payload.kota,
            provinsi: payload.provinsi,
            kode_pos: payload.kode_pos ?? null,
            area_id: payload.area_id ?? null,
            latitude: payload.latitude ?? null,
            longitude: payload.longitude ?? null,
            is_toko: Boolean(payload.is_toko),
            updated_at: new Date().toISOString(),
          };
          return updated;
        });
        if (!updated) throw new Error('Alamat tidak ditemukan.');
        return updated;
      }
      return updateAlamat(id, payload);
    },
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: alamatKeys.all });
      void qc.invalidateQueries({ queryKey: alamatKeys.detail(vars.id) });
    },
  });
}

export function useDeleteAlamat() {
  const { isPreviewMode } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (isPreviewMode) {
        previewAddresses = previewAddresses.filter((item) => item.id !== id);
        return { deleted: true };
      }
      return deleteAlamat(id);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: alamatKeys.all });
    },
  });
}
