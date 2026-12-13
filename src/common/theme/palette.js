import { grey } from '@mui/material/colors';
import { appColors, textOn } from './app';

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

/**
 * The account's own colours win over the server's.
 *
 * Upstream reads these from the server record only, which is one install and
 * one brand. We run several events off one install and a spectator account is
 * granted exactly one of them, so the account is a perfectly good proxy for
 * "which event is this person here for" - and it needs no new entity, no redux
 * change and nothing lifted out of MainPage.
 *
 * Per-EVENT theming, keyed off the route filter, is the fuller answer and is
 * open in docs/CONTEXT.md. It only earns its keep for an account granted more
 * than one event, which today is only the admin.
 *
 * Note what this deliberately does not touch: the tab title, the PWA name and
 * the browser theme colour come from OverrideTextFilter.java, which runs
 * server-side before any session exists. Those stay server-wide, and that is
 * fine while one event runs at a time.
 */
const brand = (server, user, key) =>
  validatedColor(user?.attributes?.[key]) || validatedColor(server?.attributes?.[key]);

/*
 * The surfaces, text and hairlines are the WLAB Track app's (./app.js). A host brings its own
 * colour, logo and title, as docs/BRANDING.md describes; `backgroundColor` and `textColor` are
 * the two keys the app also reads for a host (AppBranding.java).
 */
export default (server, user, darkMode) => {
  const colors = darkMode ? appColors.dark : appColors.light;
  const brandPrimary = brand(server, user, 'colorPrimary');
  const primary = brandPrimary || appColors.primary;
  const secondary = brand(server, user, 'colorSecondary') || primary;
  /*
   * The login sidebar's fill. Upstream paints it with primary, which was fine
   * while primary was a wall colour; under the graphite+orange standard
   * (docs/BRAND.md) primary is an accent, and a full slab of it is exactly
   * what the standard forbids. `colorSidebar` overrides the slab alone -
   * per host via hostBranding like any other colour key - and an absent key
   * falls back to the host's primary, which is what keeps ROA's gold sidebar
   * untouched. A host with neither gets the plain surface, not a slab of orange.
   */
  const sidebar = brand(server, user, 'colorSidebar') || brandPrimary || colors.surface;
  return {
    mode: darkMode ? 'dark' : 'light',
    background: {
      default: brand(server, user, 'backgroundColor') || colors.background,
      paper: colors.surface,
    },
    text: {
      primary: brand(server, user, 'textColor') || colors.text,
      secondary: colors.muted,
    },
    divider: colors.line,
    primary: {
      main: primary,
      contrastText: textOn(primary),
    },
    sidebar: {
      main: sidebar,
      contrastText: textOn(sidebar),
    },
    secondary: {
      main: secondary,
      contrastText: textOn(secondary),
    },
    error: {
      main: appColors.danger,
    },
    success: {
      main: appColors.ok,
    },
    neutral: {
      main: colors.muted,
    },
    geometry: {
      main: '#3bb2d0',
    },
    alwaysDark: {
      main: grey[900],
    },
  };
};
