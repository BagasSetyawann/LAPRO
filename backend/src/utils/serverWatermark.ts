import sharp from 'sharp';

const GLYPHS_5X7: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x06, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ':': [0x00, 0x04, 0x04, 0x00, 0x04, 0x04, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ',': [0x00, 0x00, 0x00, 0x00, 0x04, 0x04, 0x08],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '|': [0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  _: [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1f],
  '±': [0x04, 0x04, 0x1f, 0x04, 0x04, 0x00, 0x1f],
};

function renderLineToSvgPath(
  text: string,
  startX: number,
  startY: number,
  scale: number,
  fill: string,
): string {
  const upper = text.toUpperCase();
  const segments: string[] = [];
  const charStep = 6 * scale;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if (ch === ' ') continue;
    const glyph = GLYPHS_5X7[ch] ?? GLYPHS_5X7['-'];
    const charX = startX + i * charStep;

    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      if (bits === 0) continue;
      let col = 0;
      while (col < 5) {
        if ((bits & (1 << (4 - col))) !== 0) {
          const runStart = col;
          while (col < 5 && (bits & (1 << (4 - col))) !== 0) {
            col++;
          }
          const x = charX + runStart * scale;
          const y = startY + row * scale;
          const w = (col - runStart) * scale;
          segments.push(`M${x} ${y}h${w}v${scale}h-${w}z`);
        } else {
          col++;
        }
      }
    }
  }

  if (segments.length === 0) return '';
  return `<path d="${segments.join('')}" fill="${fill}" />`;
}

function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(1, maxChars - 3))}...`;
}

function formatCapturedTimestamp(date: Date, timezone: string): string {
  const tzOffsetHours =
    timezone.toUpperCase().includes('WIT') && !timezone.toUpperCase().includes('WITA')
      ? 9
      : timezone.toUpperCase().includes('WIB')
        ? 7
        : 8; // Default WITA (UTC+8) for Parigi Moutong (7208)
  const local = new Date(date.getTime() + tzOffsetHours * 3600 * 1000);
  const iso = local.toISOString().replace('T', ' ').slice(0, 19);
  return `${iso} (${timezone})`;
}

export interface ServerWatermarkParams {
  originalBuffer: Buffer;
  activityName: string;
  workerName: string;
  capturedAt: Date;
  deviceTimezone: string;
  latitude: number;
  longitude: number;
  gpsAccuracy: number;
}

/**
 * Generates a JPEG watermarked copy server-side using pure SVG vector paths
 * (zero fontconfig/system-font dependency, <30ms on serverless & Windows).
 */
export async function generateServerWatermarkedJpeg(
  params: ServerWatermarkParams,
): Promise<Buffer> {
  const { data: resizedBuffer, info } = await sharp(params.originalBuffer)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });

  const width = info.width || 1200;
  const height = info.height || 900;
  const scale = width >= 1200 ? 3 : 2;
  const lineHeight = 7 * scale;
  const lineGap = Math.round(scale * 3.5);
  const boxHeight = Math.min(height, Math.max(110, 28 + 5 * lineHeight + 4 * lineGap));
  const boxTop = Math.max(0, height - boxHeight);
  const startX = 34;
  const charStep = 6 * scale;
  const maxChars = Math.max(24, Math.floor((width - startX - 16) / charStep));

  const lines = [
    truncateText('LAPRO | BPS - DOKUMENTASI KEGIATAN', maxChars),
    truncateText(`KEGIATAN : ${params.activityName}`, maxChars),
    truncateText(`PETUGAS  : ${params.workerName}`, maxChars),
    truncateText(`WAKTU    : ${formatCapturedTimestamp(params.capturedAt, params.deviceTimezone)}`, maxChars),
    truncateText(
      `GPS      : ${params.latitude.toFixed(6)}, ${params.longitude.toFixed(6)} (±${params.gpsAccuracy.toFixed(1)} M)`,
      maxChars,
    ),
  ];

  const pathNodes = lines
    .map((line, idx) => {
      const y = boxTop + 14 + idx * (lineHeight + lineGap);
      const fill = idx === 0 ? '#FFFFFF' : '#E5ECE8';
      return renderLineToSvgPath(line, startX, y, scale, fill);
    })
    .join('');

  const accentHeight = Math.max(16, boxHeight - 24);
  const svgOverlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect x="0" y="${boxTop}" width="${width}" height="${boxHeight}" fill="#101613" fill-opacity="0.82" />
    <rect x="16" y="${boxTop + 12}" width="6" height="${accentHeight}" fill="#0066A1" />
    ${pathNodes}
  </svg>`;

  return sharp(resizedBuffer)
    .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
    .jpeg({ quality: 82 })
    .toBuffer();
}
