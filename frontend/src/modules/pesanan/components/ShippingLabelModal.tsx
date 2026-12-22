import { useMemo, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Button, Icon3D } from '../../../shared/ui';
import type { Order } from '../types';

const PLANTLOG_LABEL_LOGO_URI =
  'data:image/png;base64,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';

type SimulatedPrinter = {
  id: string;
  name: string;
  connection: 'Bluetooth' | 'USB';
  paper: '58mm' | '80mm' | '100x150mm';
  signal: string;
};

const SIMULATED_PRINTERS: SimulatedPrinter[] = [
  {
    id: 'xp-365b',
    name: 'Xprinter XP-365B',
    connection: 'Bluetooth',
    paper: '80mm',
    signal: 'Kuat (92%)',
  },
  {
    id: 'rpp02n',
    name: 'RPP02N Thermal Printer',
    connection: 'Bluetooth',
    paper: '58mm',
    signal: 'Stabil (84%)',
  },
  {
    id: 'zebra-zd220',
    name: 'Zebra ZD220 Label',
    connection: 'USB',
    paper: '100x150mm',
    signal: 'Siap',
  },
];

type BarcodeBar = { x: number; w: number };

function buildBarcodeBars(value: string, totalWidth = 280): BarcodeBar[] {
  const input = value || 'PLG000000';
  const bits: number[] = [1, 1, 0, 1, 0, 1]; // start guard
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    for (let b = 6; b >= 0; b -= 1) {
      bits.push((code >> b) & 1);
    }
    bits.push(i % 2 === 0 ? 1 : 0);
  }
  bits.push(1, 0, 1, 1, 0, 1); // stop guard

  const unit = totalWidth / bits.length;
  const bars: BarcodeBar[] = [];
  let runStart = -1;
  for (let i = 0; i < bits.length; i += 1) {
    if (bits[i] === 1 && runStart === -1) {
      runStart = i;
    } else if (bits[i] === 0 && runStart !== -1) {
      bars.push({ x: runStart * unit, w: Math.max(0.8, (i - runStart) * unit) });
      runStart = -1;
    }
  }
  if (runStart !== -1) {
    bars.push({ x: runStart * unit, w: Math.max(0.8, (bits.length - runStart) * unit) });
  }
  return bars;
}

function BarcodeSvg({ value, width = 280, height = 46 }: { value: string; width?: number; height?: number }) {
  const bars = useMemo(() => buildBarcodeBars(value, width), [value, width]);
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {bars.map((bar, idx) => (
        <Rect key={idx} x={bar.x} y={0} width={bar.w} height={height} fill="#111111" />
      ))}
    </Svg>
  );
}

function buildBarcodeSvgMarkup(value: string, width = 320, height = 54): string {
  const bars = buildBarcodeBars(value, width);
  const rects = bars
    .map((b) => `<rect x="${b.x.toFixed(2)}" y="0" width="${b.w.toFixed(2)}" height="${height}" fill="#111" />`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;display:block;">${rects}</svg>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractCityAndArea(address: string): { city: string; area: string } {
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      city: parts[parts.length - 2].toUpperCase(),
      area: parts[parts.length - 1].toUpperCase(),
    };
  }
  return {
    city: (parts[0] || 'INDONESIA').toUpperCase(),
    area: 'PLANTLOG VERIFIED',
  };
}

function formatShortDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function buildPrintHtml(params: {
  order: Order;
  resiCode: string;
  sortCode: string;
  courierLabel: string;
  storeName: string;
  storePhone: string;
  storeAddress: string;
  city: string;
  area: string;
  totalQty: number;
  weightGram: number;
  batasKirim: string;
  paper: SimulatedPrinter['paper'];
}): string {
  const { order, resiCode, sortCode, courierLabel, storeName, storePhone, storeAddress, city, area, weightGram, batasKirim, paper } = params;
  const pageSize = paper === '58mm' ? '58mm auto' : paper === '80mm' ? '80mm auto' : '100mm 150mm';
  const bodyWidth = paper === '58mm' ? '54mm' : paper === '80mm' ? '74mm' : '94mm';

  const itemsHtml = (order.items ?? [])
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:3px 4px;vertical-align:top;">${idx + 1}</td>
        <td style="padding:3px 4px;vertical-align:top;">${escapeHtml(item.nama_tanaman)}</td>
        <td style="padding:3px 4px;vertical-align:top;">${escapeHtml(order.opsi_packing || 'standar')}</td>
        <td style="padding:3px 4px;text-align:right;vertical-align:top;">${item.jumlah}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Label Resi ${escapeHtml(resiCode)}</title>
  <style>
    @page { size: ${pageSize}; margin: 3mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 6px;
      font-family: Arial, Helvetica, sans-serif;
      color: #111;
      background: #fff;
      width: ${bodyWidth};
    }
    .label-box {
      border: 2px solid #111;
      padding: 8px;
      width: 100%;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 6px;
      border-bottom: 2px dotted #111;
    }
    .brand { font-size: 17px; font-weight: 900; letter-spacing: 0.5px; }
    .courier { font-size: 14px; font-weight: 900; text-transform: uppercase; }
    .code-row {
      display: flex;
      gap: 6px;
      margin-top: 6px;
    }
    .code-cell {
      border: 1.5px solid #111;
      padding: 4px 6px;
      font-size: 11px;
      font-weight: 700;
      text-align: center;
    }
    .barcode-main { margin: 6px 0; }
    .dotted { border-top: 2px dotted #111; margin: 6px 0; }
    .addr-grid {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      line-height: 1.35;
    }
    .addr-col { flex: 1; }
    .badge {
      display: inline-block;
      border: 1.5px solid #111;
      padding: 1px 6px;
      font-size: 10px;
      font-weight: 800;
      margin: 3px 0;
    }
    .loc-row {
      display: flex;
      gap: 6px;
      margin-top: 6px;
    }
    .loc-box {
      flex: 1;
      border: 1.5px solid #111;
      padding: 3px 6px;
      font-size: 10px;
      font-weight: 700;
      text-align: center;
    }
    .cashless {
      display: flex;
      align-items: center;
      border-top: 1.5px solid #111;
      border-bottom: 1.5px solid #111;
      margin-top: 6px;
      padding: 4px 0;
      font-size: 11px;
    }
    .cashless-tag {
      font-weight: 900;
      padding: 0 8px;
      border-right: 2px solid #111;
    }
    .cashless-note {
      padding-left: 8px;
      font-style: italic;
      font-size: 10px;
    }
    .meta-grid {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      font-size: 10.5px;
      line-height: 1.4;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      border-top: 1.5px solid #111;
      font-size: 10.5px;
    }
    th {
      text-align: left;
      padding: 4px;
      border-bottom: 1px solid #111;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="label-box">
    <div class="header">
      <div class="brand" style="display:flex;align-items:center;gap:6px;">
        <img src="${PLANTLOG_LABEL_LOGO_URI}" alt="PlantLog" style="width:20px;height:20px;border-radius:4px;object-fit:contain;" />
        <span>PlantLog</span>
      </div>
      <div class="courier">${escapeHtml(courierLabel)}</div>
    </div>
    <div class="code-row">
      <div class="code-cell" style="flex:0.42;">${escapeHtml(sortCode)}</div>
      <div class="code-cell" style="flex:0.58;">No. Resi: ${escapeHtml(resiCode)}</div>
    </div>
    <div class="barcode-main">
      ${buildBarcodeSvgMarkup(resiCode, 320, 52)}
    </div>
    <div class="dotted"></div>
    <div class="addr-grid">
      <div class="addr-col">
        <div><strong>Penerima:</strong> ${escapeHtml(order.alamat_kirim.penerima)}</div>
        <div class="badge">${escapeHtml((order.alamat_kirim.label || 'HOME').toUpperCase())}</div>
        <div>${escapeHtml(order.alamat_kirim.no_hp)}</div>
        <div>${escapeHtml(order.alamat_kirim.alamat_lengkap)}</div>
      </div>
      <div class="addr-col" style="text-align:right;">
        <div><strong>Pengirim:</strong> ${escapeHtml(storeName)}</div>
        ${storePhone ? `<div>${escapeHtml(storePhone)}</div>` : ''}
        ${storeAddress ? `<div>${escapeHtml(storeAddress)}</div>` : ''}
      </div>
    </div>
    <div class="loc-row">
      <div class="loc-box">${escapeHtml(city)}</div>
      <div class="loc-box">${escapeHtml(area)}</div>
    </div>
    <div class="cashless">
      <div class="cashless-tag">CASHLESS</div>
      <div class="cashless-note">Penjual tidak perlu bayar ongkir ke Kurir</div>
    </div>
    <div class="meta-grid">
      <div>
        <div><strong>Berat:</strong> ${weightGram} gr &nbsp; <strong>COD:</strong> Rp0</div>
        <div><strong>Batas Kirim:</strong> ${escapeHtml(batasKirim)}</div>
        <div><strong>No. Pesanan:</strong> ${escapeHtml(order.kode)}</div>
      </div>
      <div style="width:125px;">
        ${buildBarcodeSvgMarkup(order.kode, 160, 34)}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:20px;">#</th>
          <th>Nama Produk</th>
          <th>Packing</th>
          <th style="text-align:right;width:30px;">Qty</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
        <tr>
          <td colspan="4" style="padding:4px;border-top:1px dashed #999;font-size:10px;">
            Pesan: (${escapeHtml(order.kode)})
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 180);
    };
  </script>
</body>
</html>`;
}

type ShippingLabelModalProps = {
  visible: boolean;
  onClose: () => void;
  order: Order;
  resiCode: string;
  storePhone?: string;
  storeAddress?: string;
};

export function ShippingLabelModal({
  visible,
  onClose,
  order,
  resiCode,
  storePhone = '',
  storeAddress = '',
}: ShippingLabelModalProps) {
  const [scanning, setScanning] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectedPrinter, setConnectedPrinter] = useState<SimulatedPrinter | null>(null);
  const [paperSize, setPaperSize] = useState<SimulatedPrinter['paper']>('100x150mm');
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  const courierLabel = `${(order.kurir || 'KURIR').toUpperCase()} ${order.layanan ?? ''}`.trim();
  const storeName = order.nama_toko || 'Kebun PlantLog';
  const { city, area } = useMemo(
    () => extractCityAndArea(order.alamat_kirim.alamat_lengkap),
    [order.alamat_kirim.alamat_lengkap],
  );
  const sortCode = useMemo(() => {
    const cityTag = city.replace(/[^A-Z]/g, '').slice(0, 3) || 'PLG';
    const orderTag = order.kode.replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase();
    return `PLG-${cityTag}-${orderTag}`;
  }, [city, order.kode]);

  const totalQty = useMemo(
    () => (order.items ?? []).reduce((sum, i) => sum + i.jumlah, 0) || 1,
    [order.items],
  );
  const weightGram = Math.max(500, totalQty * 500);
  const batasKirim = formatShortDate(order.expires_at || order.created_at);

  const handleScanPrinters = () => {
    setPrintFeedback(null);
    setScanning(true);
    setShowDevices(true);
    setTimeout(() => {
      setScanning(false);
    }, 650);
  };

  const handleConnectPrinter = (printer: SimulatedPrinter) => {
    setPrintFeedback(null);
    setConnectingId(printer.id);
    setTimeout(() => {
      setConnectedPrinter(printer);
      setPaperSize(printer.paper);
      setConnectingId(null);
      setShowDevices(false);
      setPrintFeedback(`Terhubung ke ${printer.name} (${printer.connection} · ${printer.paper}).`);
    }, 550);
  };

  const handlePrintNow = () => {
    setPrintFeedback(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const html = buildPrintHtml({
        order,
        resiCode,
        sortCode,
        courierLabel,
        storeName,
        storePhone,
        storeAddress,
        city,
        area,
        totalQty,
        weightGram,
        batasKirim,
        paper: paperSize,
      });
      const printWin = window.open('', '_blank', 'width=460,height=720');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
        setPrintFeedback(
          connectedPrinter
            ? `Mengirim label (${paperSize}) ke ${connectedPrinter.name}...`
            : `Dialog cetak label (${paperSize}) dibuka.`,
        );
        return;
      }
      setPrintFeedback('Popup cetak diblokir browser. Izinkan popup untuk mencetak label resi.');
      return;
    }

    if (!connectedPrinter) {
      setShowDevices(true);
      setPrintFeedback('Hubungkan printer thermal terlebih dahulu atau gunakan Bagikan Resi.');
      return;
    }

    setPrintFeedback(
      `Simulasi ESC/POS: Label ${resiCode} (${paperSize}) berhasil dikirim ke ${connectedPrinter.name}.`,
    );
  };

  const handleTestPrint = () => {
    if (!connectedPrinter) {
      setShowDevices(true);
      setPrintFeedback('Pilih & hubungkan printer terlebih dahulu untuk Test Print.');
      return;
    }
    setPrintFeedback(
      `Test Print berhasil dikirim ke ${connectedPrinter.name} (${paperSize} · OK).`,
    );
  };

  const handleShareText = async () => {
    try {
      await Share.share({
        title: `Label Pengiriman ${order.kode}`,
        message: [
          `PLANTLOG · LABEL PENGIRIMAN`,
          `No. Resi: ${resiCode}`,
          `No. Pesanan: ${order.kode}`,
          `Kurir: ${courierLabel}`,
          `Pengirim: ${storeName}`,
          `Penerima: ${order.alamat_kirim.penerima} (${order.alamat_kirim.no_hp})`,
          `Alamat: ${order.alamat_kirim.alamat_lengkap}`,
        ].join('\n'),
      });
    } catch {
      // Abaikan jika dibatalkan
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/55 sm:items-center sm:justify-center sm:p-4">
        <View className="max-h-[92%] w-full max-w-lg overflow-hidden rounded-t-2xl border border-line bg-paper sm:rounded-2xl dark:border-line-dark dark:bg-paper-dark">
          <View className="flex-row items-center justify-between border-b border-line px-4 py-3 dark:border-line-dark">
            <View className="flex-row items-center gap-2">
              <Icon3D name="receipt" size={22} />
              <Text className="font-display text-base text-ink dark:text-ink-dark">
                Label Resi & Printer Thermal
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              className="h-8 w-8 items-center justify-center rounded-full bg-canvas dark:bg-canvas-dark"
            >
              <Icon3D name="close" size={18} />
            </Pressable>
          </View>

          <ScrollView className="px-4 py-3" contentContainerClassName="gap-3 pb-6">
            {/* Printer Connection Simulation Panel */}
            <View className="gap-2.5 rounded-xl border border-border bg-canvas p-3 dark:border-border-dark dark:bg-canvas-dark">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1">
                  <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
                    Status Printer (Simulasi)
                  </Text>
                  <Text
                    className={`font-bold text-xs ${
                      connectedPrinter
                        ? 'text-leaf dark:text-leaf-dark'
                        : 'text-rust dark:text-rust-dark'
                    }`}
                  >
                    {connectedPrinter
                      ? `Terhubung: ${connectedPrinter.name} (${connectedPrinter.connection})`
                      : 'Belum terhubung ke printer thermal'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleScanPrinters}
                  className="rounded-lg border border-leaf/40 bg-paper px-3 py-1.5 dark:border-leaf-dark/40 dark:bg-paper-dark"
                >
                  <Text className="font-mono text-[11px] font-bold text-leaf dark:text-leaf-dark">
                    {connectedPrinter ? 'Ganti Printer' : 'Hubungkan Printer'}
                  </Text>
                </Pressable>
              </View>

              <View className="flex-row items-center gap-1.5">
                <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">Kertas:</Text>
                {(['58mm', '80mm', '100x150mm'] as const).map((sz) => {
                  const active = paperSize === sz;
                  return (
                    <Pressable
                      key={sz}
                      onPress={() => setPaperSize(sz)}
                      className={`rounded border px-2 py-0.5 ${
                        active
                          ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                          : 'border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                      }`}
                    >
                      <Text
                        className={`font-mono text-[10px] ${
                          active
                            ? 'text-paper dark:text-canvas-dark'
                            : 'text-ink dark:text-ink-dark'
                        }`}
                      >
                        {sz}
                      </Text>
                    </Pressable>
                  );
                })}
                {connectedPrinter ? (
                  <Pressable
                    onPress={handleTestPrint}
                    className="ml-auto rounded border border-border bg-paper px-2.5 py-0.5 dark:border-border-dark dark:bg-paper-dark"
                  >
                    <Text className="font-mono text-[10px] text-ink dark:text-ink-dark">
                      Test Print
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {showDevices ? (
                <View className="gap-1.5 border-t border-line pt-2 dark:border-line-dark">
                  <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                    {scanning ? 'Memindai printer Bluetooth / USB...' : 'Pilih perangkat printer:'}
                  </Text>
                  {!scanning &&
                    SIMULATED_PRINTERS.map((p) => {
                      const isConnecting = connectingId === p.id;
                      const isCurrent = connectedPrinter?.id === p.id;
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => handleConnectPrinter(p)}
                          className={`flex-row items-center justify-between rounded-lg border p-2 ${
                            isCurrent
                              ? 'border-leaf bg-leaf/10'
                              : 'border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                          }`}
                        >
                          <View>
                            <Text className="font-bold text-xs text-ink dark:text-ink-dark">
                              {p.name}
                            </Text>
                            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                              {p.connection} · {p.paper} · {p.signal}
                            </Text>
                          </View>
                          <Text className="font-mono text-[11px] font-bold text-leaf dark:text-leaf-dark">
                            {isConnecting ? 'Menghubungkan...' : isCurrent ? 'Terhubung' : 'Pilih'}
                          </Text>
                        </Pressable>
                      );
                    })}
                </View>
              ) : null}

              {printFeedback ? (
                <View className="rounded-lg border border-leaf/30 bg-leaf/10 px-2.5 py-1.5">
                  <Text className="font-body text-[11px] text-leaf dark:text-leaf-dark">
                    {printFeedback}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Thermal Shipping Label Preview (Shopee / iD Express style) */}
            <View className="rounded-sm border-2 border-[#111111] bg-white p-3">
              {/* Header */}
              <View className="flex-row items-center justify-between border-b-2 border-dotted border-[#111111] pb-2">
                <View className="flex-row items-center gap-1.5">
                  <Image
                    source={require('../../../../assets/logo-badge.png')}
                    style={{ width: 22, height: 22, borderRadius: 5 }}
                    resizeMode="contain"
                  />
                  <Text className="text-base font-black tracking-tight text-[#111111]">
                    PlantLog
                  </Text>
                </View>
                <Text className="text-sm font-black uppercase text-[#111111]">
                  {courierLabel}
                </Text>
              </View>

              {/* Sort Code + Resi */}
              <View className="mt-2 flex-row gap-1.5">
                <View className="flex-[0.42] items-center justify-center border border-[#111111] px-1.5 py-1">
                  <Text className="font-mono text-[11px] font-bold text-[#111111]" numberOfLines={1}>
                    {sortCode}
                  </Text>
                </View>
                <View className="flex-[0.58] items-center justify-center border border-[#111111] px-1.5 py-1">
                  <Text className="font-mono text-[11px] font-bold text-[#111111]" numberOfLines={1}>
                    No. Resi: {resiCode}
                  </Text>
                </View>
              </View>

              {/* Main Barcode */}
              <View className="my-2">
                <BarcodeSvg value={resiCode} width={300} height={48} />
              </View>

              {/* Penerima & Pengirim */}
              <View className="flex-row gap-2 border-t-2 border-dotted border-[#111111] pt-2">
                <View className="flex-1 gap-0.5">
                  <Text className="text-[11px] text-[#111111]">
                    <Text className="font-bold">Penerima: </Text>
                    {order.alamat_kirim.penerima}
                  </Text>
                  <View className="my-0.5 self-start border border-[#111111] px-1.5 py-0.5">
                    <Text className="text-[9px] font-extrabold uppercase text-[#111111]">
                      {(order.alamat_kirim.label || 'HOME').toUpperCase()}
                    </Text>
                  </View>
                  <Text className="text-[10px] text-[#111111]">{order.alamat_kirim.no_hp}</Text>
                  <Text className="text-[10px] leading-tight text-[#111111]">
                    {order.alamat_kirim.alamat_lengkap}
                  </Text>
                </View>

                <View className="flex-1 items-end gap-0.5">
                  <Text className="text-right text-[11px] text-[#111111]">
                    <Text className="font-bold">Pengirim: </Text>
                    {storeName}
                  </Text>
                  {storePhone ? (
                    <Text className="text-right text-[10px] text-[#111111]">{storePhone}</Text>
                  ) : null}
                  {storeAddress ? (
                    <Text className="text-right text-[10px] leading-tight text-[#111111]">
                      {storeAddress}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* City / Area boxes */}
              <View className="mt-2 flex-row gap-1.5">
                <View className="flex-1 items-center border border-[#111111] px-1.5 py-1">
                  <Text className="text-[10px] font-bold text-[#111111]" numberOfLines={1}>
                    {city}
                  </Text>
                </View>
                <View className="flex-1 items-center border border-[#111111] px-1.5 py-1">
                  <Text className="text-[10px] font-bold text-[#111111]" numberOfLines={1}>
                    {area}
                  </Text>
                </View>
              </View>

              {/* Cashless strip */}
              <View className="mt-2 flex-row items-center border-y border-[#111111] py-1">
                <Text className="border-r-2 border-[#111111] px-2 text-[10px] font-black text-[#111111]">
                  CASHLESS
                </Text>
                <Text className="flex-1 pl-2 text-[10px] italic text-[#111111]">
                  Penjual tidak perlu bayar ongkir ke Kurir
                </Text>
              </View>

              {/* Weight / COD / Order code + secondary barcode */}
              <View className="mt-2 flex-row items-center justify-between gap-2">
                <View className="flex-1 gap-0.5">
                  <Text className="text-[10px] text-[#111111]">
                    <Text className="font-bold">Berat:</Text> {weightGram} gr{'  '}
                    <Text className="font-bold">COD:</Text> Rp0
                  </Text>
                  <Text className="text-[10px] text-[#111111]">
                    <Text className="font-bold">Batas Kirim:</Text> {batasKirim}
                  </Text>
                  <Text className="text-[10px] text-[#111111]">
                    <Text className="font-bold">No. Pesanan:</Text> {order.kode}
                  </Text>
                </View>
                <View style={{ width: 115 }}>
                  <BarcodeSvg value={order.kode} width={140} height={32} />
                </View>
              </View>

              {/* Items table */}
              <View className="mt-2 border-t border-[#111111] pt-1">
                <View className="flex-row border-b border-[#111111] pb-1">
                  <Text className="w-5 text-[10px] font-bold text-[#111111]">#</Text>
                  <Text className="flex-1 text-[10px] font-bold text-[#111111]">Nama Produk</Text>
                  <Text className="w-16 text-[10px] font-bold text-[#111111]">Packing</Text>
                  <Text className="w-8 text-right text-[10px] font-bold text-[#111111]">Qty</Text>
                </View>
                {(order.items ?? []).map((item, idx) => (
                  <View key={item.id ?? idx} className="flex-row py-1">
                    <Text className="w-5 text-[10px] text-[#111111]">{idx + 1}</Text>
                    <Text className="flex-1 pr-1 text-[10px] text-[#111111]">
                      {item.nama_tanaman}
                    </Text>
                    <Text className="w-16 text-[10px] capitalize text-[#111111]">
                      {order.opsi_packing || 'standar'}
                    </Text>
                    <Text className="w-8 text-right text-[10px] text-[#111111]">
                      {item.jumlah}
                    </Text>
                  </View>
                ))}
                <Text className="border-t border-dashed border-[#888888] pt-1 text-[9.5px] text-[#111111]">
                  Pesan: ({order.kode})
                </Text>
              </View>
            </View>
          </ScrollView>

          <View className="flex-row gap-2 border-t border-line px-4 py-3 dark:border-line-dark">
            <View className="flex-1">
              <Button
                title="Bagikan Resi"
                icon="send"
                variant="secondary"
                onPress={() => void handleShareText()}
              />
            </View>
            <View className="flex-1">
              <Button title="Cetak Label" icon="receipt" onPress={handlePrintNow} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
