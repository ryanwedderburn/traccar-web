import { appFont } from './app';

/*
 * The app's type (wlab-track `src/ui.tsx`): the phone's own font, regular weight throughout and
 * medium for the few things that matter. Title 20/600, body 15, small text and labels 13.
 */
export default {
  fontFamily: appFont,
  h5: { fontSize: '1.375rem', fontWeight: 600, letterSpacing: '-0.3px' },
  h6: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.2px' },
  subtitle1: { fontSize: '0.9375rem', lineHeight: 1.4 },
  subtitle2: { fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.4 },
  body1: { fontSize: '0.9375rem', lineHeight: 1.4 },
  body2: { fontSize: '0.8125rem', lineHeight: 1.4 },
  caption: { fontSize: '0.8125rem', lineHeight: 1.4 },
  button: { fontSize: '0.9375rem', fontWeight: 400, textTransform: 'none', letterSpacing: 0 },
};
