import { useMemo } from 'react';
import { createTheme } from '@mui/material/styles';
import palette from './palette';
import dimensions from './dimensions';
import components from './components';
import typography from './typography';
import { appRadius } from './app';

export default (server, user, darkMode, direction) =>
  useMemo(
    () =>
      createTheme({
        typography,
        shape: { borderRadius: appRadius },
        palette: palette(server, user, darkMode),
        direction,
        dimensions,
        components,
      }),
    [server, user, darkMode, direction],
  );
