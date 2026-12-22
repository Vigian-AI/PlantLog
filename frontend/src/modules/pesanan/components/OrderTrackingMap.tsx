import { createElement, useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Badge, Icon3D } from '../../../shared/ui';
import type { OrderStatus } from '../types';

type Coordinates = {
  latitude?: number | null;
  longitude?: number | null;
  label?: string;
  address?: string;
};

type OrderTrackingMapProps = {
  status: OrderStatus;
  kurir?: string;
  noResi?: string;
  origin?: Coordinates;
  destination?: Coordinates;
};

function haversineKm(a: Coordinates, b: Coordinates): number | null {
  if (
    a.latitude === null ||
    a.latitude === undefined ||
    a.longitude === null ||
    a.longitude === undefined ||
    b.latitude === null ||
    b.latitude === undefined ||
    b.longitude === null ||
    b.longitude === undefined
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLon * sinLon;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function progressForStatus(status: OrderStatus): { ratio: number; label: string } {
  switch (status) {
    case 'menunggu_bayar':
      return { ratio: 0.04, label: 'Menunggu Pembayaran' };
    case 'dibayar':
      return { ratio: 0.15, label: 'Pembayaran Terverifikasi' };
    case 'diproses':
      return { ratio: 0.3, label: 'Sedang Dikemas di Kebun' };
    case 'dikirim':
      return { ratio: 0.72, label: 'Kurir Menuju Lokasi Anda' };
    case 'selesai':
      return { ratio: 1, label: 'Tiba di Tujuan' };
    default:
      return { ratio: 0, label: 'Dibatalkan' };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildTrackingMapHtml(params: {
  originLat?: number | null;
  originLng?: number | null;
  originLabel: string;
  originQuery: string;
  destLat?: number | null;
  destLng?: number | null;
  destLabel: string;
  destQuery: string;
  ratio: number;
  statusLabel: string;
  kurirLabel: string;
  isDark: boolean;
}): string {
  const cfg = JSON.stringify({
    originLat: params.originLat ?? null,
    originLng: params.originLng ?? null,
    originLabel: params.originLabel,
    originQuery: params.originQuery,
    destLat: params.destLat ?? null,
    destLng: params.destLng ?? null,
    destLabel: params.destLabel,
    destQuery: params.destQuery,
    ratio: params.ratio,
    statusLabel: params.statusLabel,
    kurirLabel: params.kurirLabel,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: ${params.isDark ? '#18241D' : '#EAE3D2'}; }
    .map-pill {
      position: absolute; top: 8px; left: 8px; z-index: 1000;
      background: rgba(28, 42, 34, 0.88); color: #FBF7EC;
      padding: 4px 10px; border-radius: 999px; font-size: 11px;
      pointer-events: none; max-width: calc(100% - 60px);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .pin {
      width: 18px; height: 18px; border-radius: 50%; border: 3px solid #FBF7EC;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    }
    .pin-origin { background: #2D5A3D; }
    .pin-dest { background: #C45A3B; }
    .pin-courier {
      width: 24px; height: 24px; border-radius: 50%;
      background: #1C2A22; border: 3px solid #FBF7EC;
      display: flex; align-items: center; justify-content: center;
      color: #FBF7EC; font-size: 11px; font-weight: bold;
      box-shadow: 0 0 0 6px rgba(45, 90, 61, 0.25), 0 2px 8px rgba(0,0,0,0.4);
    }
  </style>
</head>
<body>
  <div class="map-pill" id="routePill">${escapeHtml(params.statusLabel)}</div>
  <div id="map"></div>
  <script>
    var cfg = ${cfg};
    var pill = document.getElementById('routePill');
    var defaultOrigin = [-6.5971, 106.8060];
    var defaultDest = [-6.2088, 106.8456];

    var map = L.map('map', { zoomControl: true, attributionControl: false }).setView(defaultOrigin, 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    function emit(payload) {
      var json = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(json);
      } else if (window.parent) {
        window.parent.postMessage(json, '*');
      }
    }

    function geocode(query) {
      if (!query) return Promise.resolve(null);
      return fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&q=' + encodeURIComponent(query))
        .then(function(r) { return r.json(); })
        .then(function(rows) {
          if (Array.isArray(rows) && rows.length > 0) {
            return [parseFloat(rows[0].lat), parseFloat(rows[0].lon)];
          }
          return null;
        })
        .catch(function() { return null; });
    }

    function interpolateAlong(coords, ratio) {
      if (!coords || coords.length === 0) return defaultOrigin;
      if (ratio <= 0) return coords[0];
      if (ratio >= 1) return coords[coords.length - 1];
      var totalLen = 0;
      var segLens = [];
      for (var i = 1; i < coords.length; i++) {
        var dLat = coords[i][0] - coords[i - 1][0];
        var dLng = coords[i][1] - coords[i - 1][1];
        var len = Math.sqrt(dLat * dLat + dLng * dLng);
        segLens.push(len);
        totalLen += len;
      }
      if (totalLen === 0) return coords[0];
      var target = totalLen * ratio;
      var acc = 0;
      for (var j = 0; j < segLens.length; j++) {
        if (acc + segLens[j] >= target) {
          var segRatio = segLens[j] === 0 ? 0 : (target - acc) / segLens[j];
          return [
            coords[j][0] + (coords[j + 1][0] - coords[j][0]) * segRatio,
            coords[j][1] + (coords[j + 1][1] - coords[j][1]) * segRatio
          ];
        }
        acc += segLens[j];
      }
      return coords[coords.length - 1];
    }

    function sliceCoordsUpTo(coords, ratio) {
      if (!coords || coords.length < 2) return coords;
      if (ratio <= 0) return [coords[0]];
      if (ratio >= 1) return coords;
      var idx = Math.max(1, Math.floor((coords.length - 1) * ratio));
      var sliced = coords.slice(0, idx + 1);
      sliced.push(interpolateAlong(coords, ratio));
      return sliced;
    }

    Promise.all([
      cfg.originLat !== null && cfg.originLng !== null
        ? Promise.resolve([cfg.originLat, cfg.originLng])
        : geocode(cfg.originQuery),
      cfg.destLat !== null && cfg.destLng !== null
        ? Promise.resolve([cfg.destLat, cfg.destLng])
        : geocode(cfg.destQuery)
    ]).then(function(pts) {
      var o = pts[0] || defaultOrigin;
      var d = pts[1] || defaultDest;

      var originIcon = L.divIcon({ className: '', html: '<div class="pin pin-origin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
      var destIcon = L.divIcon({ className: '', html: '<div class="pin pin-dest"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });

      L.marker(o, { icon: originIcon }).addTo(map).bindPopup('<b>Asal Toko:</b><br/>' + cfg.originLabel);
      L.marker(d, { icon: destIcon }).addTo(map).bindPopup('<b>Tujuan Pembeli:</b><br/>' + cfg.destLabel);

      var osrmUrl = 'https://router.project-osrm.org/route/v1/driving/' +
        o[1] + ',' + o[0] + ';' + d[1] + ',' + d[0] +
        '?overview=full&geometries=geojson';

      return fetch(osrmUrl)
        .then(function(r) { return r.json(); })
        .then(function(res) {
          var routeCoords = [o, d];
          var distKm = null;
          var durMin = null;
          if (res && res.routes && res.routes.length > 0) {
            var route = res.routes[0];
            if (route.geometry && Array.isArray(route.geometry.coordinates)) {
              routeCoords = route.geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
            }
            if (typeof route.distance === 'number') {
              distKm = Math.round((route.distance / 1000) * 10) / 10;
            }
            if (typeof route.duration === 'number') {
              durMin = Math.max(1, Math.round(route.duration / 60));
            }
          }

          var plannedLine = L.polyline(routeCoords, {
            color: '#6C7A70',
            weight: 4,
            opacity: 0.65,
            dashArray: '8 6'
          }).addTo(map);

          var doneCoords = sliceCoordsUpTo(routeCoords, cfg.ratio);
          L.polyline(doneCoords, {
            color: '#2D5A3D',
            weight: 5,
            opacity: 0.95
          }).addTo(map);

          var courierPt = interpolateAlong(routeCoords, cfg.ratio);
          var courierIcon = L.divIcon({
            className: '',
            html: '<div class="pin-courier">🚚</div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });
          L.marker(courierPt, { icon: courierIcon })
            .addTo(map)
            .bindPopup('<b>' + cfg.kurirLabel + '</b><br/>' + cfg.statusLabel);

          map.fitBounds(plannedLine.getBounds(), { padding: [28, 28], maxZoom: 15 });

          if (distKm !== null) {
            pill.textContent = cfg.statusLabel + ' · ' + distKm + ' km';
            emit({ type: 'route_info', distanceKm: distKm, durationMin: durMin });
          }
        })
        .catch(function() {
          var fallbackLine = L.polyline([o, d], {
            color: '#2D5A3D',
            weight: 4,
            dashArray: '7 6'
          }).addTo(map);
          var courierPt = interpolateAlong([o, d], cfg.ratio);
          var courierIcon = L.divIcon({
            className: '',
            html: '<div class="pin-courier">🚚</div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });
          L.marker(courierPt, { icon: courierIcon }).addTo(map);
          map.fitBounds(fallbackLine.getBounds(), { padding: [28, 28], maxZoom: 15 });
        });
    });
  </script>
</body>
</html>`;
}

export function OrderTrackingMap({
  status,
  kurir,
  noResi,
  origin,
  destination,
}: OrderTrackingMapProps) {
  const progress = progressForStatus(status);
  const fallbackDistanceKm = useMemo(
    () => (origin && destination ? haversineKm(origin, destination) : null),
    [destination, origin],
  );
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [routeDurationMin, setRouteDurationMin] = useState<number | null>(null);

  const html = useMemo(
    () =>
      buildTrackingMapHtml({
        originLat: origin?.latitude,
        originLng: origin?.longitude,
        originLabel: origin?.label || 'Kebun Penjual',
        originQuery: origin?.address || origin?.label || '',
        destLat: destination?.latitude,
        destLng: destination?.longitude,
        destLabel: destination?.label || 'Alamat Pembeli',
        destQuery: destination?.address || destination?.label || '',
        ratio: progress.ratio,
        statusLabel: progress.label,
        kurirLabel: kurir ? kurir.toUpperCase() : 'KURIR',
        isDark: false,
      }),
    [
      destination?.address,
      destination?.label,
      destination?.latitude,
      destination?.longitude,
      kurir,
      origin?.address,
      origin?.label,
      origin?.latitude,
      origin?.longitude,
      progress.label,
      progress.ratio,
    ],
  );

  const handleRawMessage = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as {
        type?: string;
        distanceKm?: number;
        durationMin?: number | null;
      };
      if (parsed.type === 'route_info' && typeof parsed.distanceKm === 'number') {
        setRouteDistanceKm(parsed.distanceKm);
        setRouteDurationMin(parsed.durationMin ?? null);
      }
    } catch {
      // Abaikan pesan non-JSON
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onMessage = (ev: MessageEvent) => {
      if (typeof ev.data === 'string') {
        handleRawMessage(ev.data);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    handleRawMessage(event.nativeEvent.data);
  };

  const displayDistanceKm = routeDistanceKm ?? fallbackDistanceKm;

  return (
    <View className="gap-3 rounded-2xl border border-line bg-paper p-3.5 dark:border-line-dark dark:bg-paper-dark">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="location" size={20} />
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">
            Peta Pantau Pengiriman
          </Text>
        </View>
        <Badge tone={status === 'selesai' ? 'moss' : 'rust'}>{progress.label}</Badge>
      </View>

      <View
        className="overflow-hidden rounded-xl border border-border dark:border-border-dark"
        style={{ height: 240, width: '100%' }}
      >
        {Platform.OS === 'web' ? (
          createElement('iframe', {
            srcDoc: html,
            title: 'Peta Pantau Pengiriman',
            style: { width: '100%', height: '100%', border: 'none' },
          })
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            onMessage={handleWebViewMessage}
            javaScriptEnabled
            domStorageEnabled
            style={{ flex: 1 }}
          />
        )}
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
            Asal Toko
          </Text>
          <Text className="font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
            {origin?.label || 'Kebun Penjual'}
          </Text>
        </View>
        <View className="items-center px-2">
          <Text className="font-mono text-[10px] text-leaf dark:text-leaf-dark">
            {displayDistanceKm !== null
              ? `± ${displayDistanceKm.toFixed(1)} km${routeDurationMin ? ` · ~${routeDurationMin} mnt` : ''}`
              : kurir?.toUpperCase() || 'KURIR'}
          </Text>
          {noResi ? (
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">{noResi}</Text>
          ) : null}
        </View>
        <View className="flex-1 items-end">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
            Tujuan Pembeli
          </Text>
          <Text className="font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
            {destination?.label || 'Alamat Pembeli'}
          </Text>
        </View>
      </View>
    </View>
  );
}
