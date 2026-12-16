import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Icon3D } from '../../../shared/ui';

export type MapPickedLocation = {
  latitude: number;
  longitude: number;
  alamatLengkap: string;
  kecamatan: string;
  kabupaten: string;
  provinsi?: string;
  kodePos?: string;
};

type OpenStreetMapPickerProps = {
  latitude?: number | null;
  longitude?: number | null;
  onSelectLocation: (loc: MapPickedLocation) => void;
};

function buildLeafletHtml(initialLat: number, initialLng: number): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: sans-serif; }
    .hint {
      position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 1000;
      background: rgba(28,42,34,0.88); color: #FBF7EC; padding: 5px 12px;
      border-radius: 999px; font-size: 11px; white-space: nowrap; pointer-events: none;
    }
    .gps-btn {
      position: absolute; bottom: 14px; right: 12px; z-index: 1000;
      background: #1C2A22; color: #FBF7EC; border: 1px solid rgba(251,247,236,0.3);
      padding: 8px 12px; border-radius: 999px; font-size: 11px; font-weight: bold;
      cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    }
  </style>
</head>
<body>
  <div class="hint" id="status">Ketuk peta atau geser pin untuk pilih lokasi</div>
  <button class="gps-btn" id="gpsBtn" type="button">GPS Saya</button>
  <div id="map"></div>
  <script>
    var map = L.map('map').setView([${initialLat}, ${initialLng}], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    var marker = L.marker([${initialLat}, ${initialLng}], { draggable: true }).addTo(map);
    var statusEl = document.getElementById('status');

    function emit(payload) {
      var json = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(json);
      } else if (window.parent) {
        window.parent.postMessage(json, '*');
      }
    }

    function selectPoint(rawLat, rawLng, recenter) {
      var lat = Number(Number(rawLat).toFixed(6));
      var lng = Number(Number(rawLng).toFixed(6));
      marker.setLatLng([lat, lng]);
      if (recenter) {
        map.setView([lat, lng], 16);
      }
      statusEl.textContent = 'Mengambil alamat...';

      fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lng + '&addressdetails=1&accept-language=id')
        .then(function(r) { return r.json(); })
        .then(function(data) {
          var addr = data.address || {};
          var kecamatan = addr.suburb || addr.city_district || addr.town || addr.village || addr.municipality || '';
          var kabupaten = addr.city || addr.county || addr.regency || addr.state_district || '';
          var provinsi = addr.state || '';
          var kodePos = addr.postcode || '';
          var road = [addr.road, addr.house_number, addr.neighbourhood].filter(Boolean).join(' ');
          var full = road || data.display_name || (lat + ', ' + lng);
          statusEl.textContent = (kecamatan || kabupaten || 'Titik dipilih') + ' (' + lat + ', ' + lng + ')';
          emit({
            type: 'location_selected',
            latitude: lat,
            longitude: lng,
            alamatLengkap: full,
            kecamatan: kecamatan,
            kabupaten: kabupaten,
            provinsi: provinsi,
            kodePos: kodePos
          });
        })
        .catch(function() {
          statusEl.textContent = 'Koordinat dipilih: ' + lat + ', ' + lng;
          emit({
            type: 'location_selected',
            latitude: lat,
            longitude: lng,
            alamatLengkap: 'Titik Peta (' + lat + ', ' + lng + ')',
            kecamatan: '',
            kabupaten: '',
            provinsi: '',
            kodePos: ''
          });
        });
    }

    map.on('click', function(e) {
      selectPoint(e.latlng.lat, e.latlng.lng, false);
    });

    marker.on('dragend', function() {
      var pos = marker.getLatLng();
      selectPoint(pos.lat, pos.lng, false);
    });

    function detectGps() {
      if (!navigator.geolocation) {
        statusEl.textContent = 'GPS tidak didukung di perangkat ini';
        emit({ type: 'gps_error', message: 'Browser/perangkat tidak mendukung GPS.' });
        return;
      }
      statusEl.textContent = 'Mendeteksi lokasi GPS...';
      navigator.geolocation.getCurrentPosition(
        function(pos) {
          selectPoint(pos.coords.latitude, pos.coords.longitude, true);
        },
        function() {
          statusEl.textContent = 'Izin GPS ditolak atau sinyal lemah';
          emit({ type: 'gps_error', message: 'Gagal mengakses GPS. Pastikan izin lokasi diaktifkan.' });
        },
        { enableHighAccuracy: true, timeout: 12000 }
      );
    }

    document.getElementById('gpsBtn').addEventListener('click', detectGps);

    window.addEventListener('message', function(ev) {
      try {
        var msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg && msg.type === 'trigger_gps') {
          detectGps();
        } else if (msg && msg.type === 'set_coords' && typeof msg.latitude === 'number' && typeof msg.longitude === 'number') {
          marker.setLatLng([msg.latitude, msg.longitude]);
          map.setView([msg.latitude, msg.longitude], 15);
        }
      } catch (_) {}
    });
  </script>
</body>
</html>`;
}

export function OpenStreetMapPicker({
  latitude,
  longitude,
  onSelectLocation,
}: OpenStreetMapPickerProps) {
  const initialLatRef = useRef(latitude ?? -6.5971);
  const initialLngRef = useRef(longitude ?? 106.806);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsTriggerCount, setGpsTriggerCount] = useState(0);

  const html = useMemo(
    () => buildLeafletHtml(initialLatRef.current, initialLngRef.current),
    [],
  );

  const handleRawMessage = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as {
        type?: string;
        message?: string;
      } & Partial<MapPickedLocation>;
      if (parsed.type === 'gps_error') {
        setDetectingGps(false);
        setGpsStatus(parsed.message ?? 'Gagal mendeteksi lokasi GPS.');
        return;
      }
      if (
        parsed.type === 'location_selected' &&
        typeof parsed.latitude === 'number' &&
        typeof parsed.longitude === 'number'
      ) {
        setDetectingGps(false);
        setGpsStatus(null);
        onSelectLocation({
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          alamatLengkap: parsed.alamatLengkap ?? '',
          kecamatan: parsed.kecamatan ?? '',
          kabupaten: parsed.kabupaten ?? '',
          provinsi: parsed.provinsi ?? '',
          kodePos: parsed.kodePos ?? '',
        });
      }
    } catch {
      // Abaikan pesan non-JSON dari frame lain
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onWindowMessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        handleRawMessage(event.data);
      }
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  });

  useEffect(() => {
    if (latitude == null || longitude == null) return;
    const payload = JSON.stringify({ type: 'set_coords', latitude, longitude });
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(payload, '*');
    }
  }, [latitude, longitude]);

  const handleDetectGps = () => {
    setGpsStatus(null);
    setDetectingGps(true);
    const payload = JSON.stringify({ type: 'trigger_gps' });
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(payload, '*');
    } else {
      setGpsTriggerCount((c) => c + 1);
    }
  };

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    handleRawMessage(event.nativeEvent.data);
  };

  return (
    <View className="overflow-hidden rounded-xl border border-border dark:border-border-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-3 py-2 dark:border-line-dark dark:bg-paper-dark">
        <Text className="flex-1 font-mono text-[10px] text-muted dark:text-muted-dark">
          Geser pin atau ketuk peta
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={handleDetectGps}
          disabled={detectingGps}
          className="flex-row items-center gap-1.5 rounded-lg border border-leaf/40 bg-canvas px-2.5 py-1.5 active:opacity-80 dark:border-leaf-dark/40 dark:bg-canvas-dark"
        >
          <Icon3D name="location" size={14} />
          <Text className="font-mono text-[11px] font-bold text-leaf dark:text-leaf-dark">
            {detectingGps ? 'Mendeteksi...' : 'Deteksi Lokasi GPS'}
          </Text>
        </Pressable>
      </View>

      <View style={{ height: 260, width: '100%' }}>
        {Platform.OS === 'web' ? (
          createElement('iframe', {
            ref: iframeRef,
            srcDoc: html,
            title: 'Peta Lokasi',
            allow: 'geolocation',
            style: { width: '100%', height: '100%', border: 'none' },
          })
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            onMessage={handleWebViewMessage}
            injectedJavaScript={gpsTriggerCount > 0 ? 'detectGps(); true;' : undefined}
            javaScriptEnabled
            domStorageEnabled
            geolocationEnabled
            style={{ flex: 1 }}
          />
        )}
      </View>

      <View className="border-t border-line bg-canvas px-3 py-1.5 dark:border-line-dark dark:bg-canvas-dark">
        <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
          {gpsStatus ??
            'Pin dapat digeser · Kecamatan, Kabupaten & Alamat Lengkap terisi otomatis'}
        </Text>
      </View>
    </View>
  );
}
