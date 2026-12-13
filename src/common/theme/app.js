/*
 * The WLAB Track app's look, which the web app follows (Ryan, 13 Dec 2026: the platform, the
 * mobile app and the web app match "in features as well as look and feel as far as possible").
 * The values are the app's own, from wlab-track `src/theme.ts` and `src/ui.tsx`. Change them
 * there and here together.
 *
 * Dark is the app's look. Light is the same design for a host that sets "darkMode": false.
 */
export const appColors = {
  dark: {
    background: '#0F1012',
    surface: '#17191C',
    line: '#34373D',
    text: '#F2F3F5',
    muted: '#8E939B',
  },
  light: {
    background: '#F5F6F7',
    surface: '#FFFFFF',
    line: '#D9DCE0',
    text: '#0F1012',
    muted: '#646A73',
  },
  /** Red is for SOS, signing out and removing. */
  danger: '#E8484C',
  /** Green means tracking, everywhere. */
  ok: '#3FB37F',
  /** The WLAB orange: a host with no colour of its own. The server gives the app the same one. */
  primary: '#FF4D00',
};

export const appRadius = 10;

export const appFont =
  '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';

const full = (color) =>
  color.length === 4 ? `#${[...color.slice(1)].map((c) => c + c).join('')}` : color;

/** Dark text on a light colour, light text on a dark one. The app's own rule. */
export const textOn = (color) => {
  const n = parseInt(full(color).slice(1), 16);
  const luminance =
    (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.6 ? '#0F1012' : '#FFFFFF';
};
