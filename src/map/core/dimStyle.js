// "Dim": the LocationIQ Dark map lifted to mid-grey, so roads, borders and place names read against
// dark panels (Ryan, 18 Dec: "Dim map much better"; "Add the Dim map to the website too"). The same lift
// as the WLAB Track app (src/map/dim.ts there): lightness L becomes floor + (1 - floor) * L, which keeps
// the order of colours. Areas get the least lift, roads and borders more, place names most.

const LIFT = {
  'background-color': 0.2,
  'fill-color': 0.2,
  'fill-extrusion-color': 0.2,
  'fill-outline-color': 0.42,
  'line-color': 0.42,
  'text-color': 0.78,
};

const hslToRgb = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};

const rgbToHsl = (r0, g0, b0) => {
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
};

export const parseColour = (text) => {
  const s = text.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let hex = m[1];
    if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((c) => c + c).join('');
    if (hex.length !== 6 && hex.length !== 8) return null;
    const n = (i) => parseInt(hex.slice(i, i + 2), 16);
    return { rgb: [n(0), n(2), n(4)], alpha: hex.length === 8 ? n(6) / 255 : 1 };
  }
  m = /^(rgba?|hsla?)\(([^)]+)\)$/.exec(s);
  if (!m) return null;
  const parts = m[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const num = (p) => parseFloat(p);
  let alpha = 1;
  if (parts[3] !== undefined) alpha = parts[3].endsWith('%') ? num(parts[3]) / 100 : num(parts[3]);
  if (m[1].startsWith('rgb')) {
    const c = (p) => (p.endsWith('%') ? (num(p) / 100) * 255 : num(p));
    return { rgb: [c(parts[0]), c(parts[1]), c(parts[2])], alpha };
  }
  return { rgb: hslToRgb(num(parts[0]), num(parts[1]) / 100, num(parts[2]) / 100), alpha };
};

export const liftColour = (text, floor) => {
  const c = parseColour(text);
  if (!c) return text;
  const [h, s, l] = rgbToHsl(...c.rgb);
  const [r, g, b] = hslToRgb(h, s, floor + (1 - floor) * l).map((v) =>
    Math.round(Math.max(0, Math.min(255, v))),
  );
  return c.alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${Number(c.alpha.toFixed(3))})`;
};

const liftValue = (value, floor) => {
  if (typeof value === 'string') return liftColour(value, floor);
  if (Array.isArray(value)) return value.map((v) => liftValue(v, floor));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, liftValue(v, floor)]));
  }
  return value;
};

// For map.setStyle's transformStyle: a copy of the incoming style with its colours lifted.
export const dimStyle = (previous, style) => ({
  ...style,
  layers: style.layers?.map((layer) => {
    if (!layer.paint) return layer;
    const paint = { ...layer.paint };
    Object.entries(LIFT).forEach(([key, floor]) => {
      if (key in paint) paint[key] = liftValue(paint[key], floor);
    });
    return { ...layer, paint };
  }),
});
