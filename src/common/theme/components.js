/*
 * The app's parts (wlab-track `src/ui.tsx`), applied to every page from here so no page styles
 * its own: surfaces with a hairline edge and no shadow, one filled button in the team colour,
 * quiet outlined buttons, text-only actions, and text boxes that look the same everywhere.
 */
const hairline = (theme) => `1px solid ${theme.palette.divider}`;

export default {
  MuiUseMediaQuery: {
    defaultProps: {
      noSsr: true,
    },
  },
  MuiCssBaseline: {
    styleOverrides: (theme) => ({
      /* The map's own controls (maplibre), so they match the cards beside them. */
      '.maplibregl-ctrl-group:not(:empty)': {
        background: theme.palette.background.paper,
        border: hairline(theme),
        borderRadius: theme.shape.borderRadius,
        boxShadow: 'none',
        overflow: 'hidden',
      },
      '.maplibregl-ctrl-group button + button': {
        borderTop: hairline(theme),
      },
      '.maplibregl-ctrl-group button.maplibregl-ctrl-icon': {
        color: theme.palette.text.primary,
      },
      /* Their icons are dark drawings: turned light on a dark surface. */
      '.maplibregl-ctrl-group button > span.maplibregl-ctrl-icon': {
        filter: theme.palette.mode === 'dark' ? 'invert(1)' : 'none',
      },
      '.maplibregl-ctrl-scale': {
        background: theme.palette.background.paper,
        color: theme.palette.text.secondary,
        borderColor: theme.palette.text.secondary,
      },
      '.maplibregl-ctrl.maplibregl-ctrl-attrib': {
        background: theme.palette.background.paper,
        color: theme.palette.text.secondary,
        '& a': { color: theme.palette.text.secondary },
      },
      '.maplibregl-ctrl-attrib-button': {
        filter: theme.palette.mode === 'dark' ? 'invert(1)' : 'none',
      },
      '@media print': {
        '.maplibregl-ctrl-group:not(:empty)': { border: 'none' },
      },
    }),
  },
  MuiPaper: {
    styleOverrides: {
      root: ({ theme, ownerState }) => ({
        backgroundImage: 'none',
        ...(ownerState.variant !== 'outlined' && {
          boxShadow: 'none',
          ...(ownerState.elevation > 0 && { border: hairline(theme) }),
        }),
      }),
    },
  },
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
      color: 'inherit',
    },
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.default,
        color: theme.palette.text.primary,
        border: 'none',
        borderBottom: hairline(theme),
      }),
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.divider,
        },
        '&:hover:not(.Mui-error):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.text.secondary,
        },
        '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.text.primary,
          borderWidth: 1,
        },
      }),
    },
  },
  MuiInputBase: {
    styleOverrides: {
      /* 16 px, as in the app. An iPhone also zooms the page on anything smaller. */
      root: {
        fontSize: '1rem',
      },
    },
  },
  MuiInputLabel: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontSize: '1rem',
        '&.Mui-focused:not(.Mui-error)': {
          color: theme.palette.text.secondary,
        },
      }),
    },
  },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: ({ theme, ownerState }) => {
        const brandColor = theme.palette[ownerState.color]?.main;
        const plain = ownerState.color === 'primary' || ownerState.color === 'secondary';
        return {
          ...(ownerState.variant === 'contained' && {
            fontWeight: 600,
            /* The app fades a button that can't be pressed, and keeps its colour. */
            ...(brandColor && {
              '&.Mui-disabled': {
                backgroundColor: brandColor,
                color: theme.palette[ownerState.color].contrastText,
                opacity: 0.5,
              },
            }),
          }),
          ...(ownerState.variant === 'outlined' &&
            plain && {
              color: theme.palette.text.primary,
              borderColor: theme.palette.divider,
              '&:hover': {
                borderColor: theme.palette.text.secondary,
                backgroundColor: theme.palette.action.hover,
              },
            }),
          ...(ownerState.variant === 'text' &&
            plain && {
              color: theme.palette.text.primary,
              '&:hover': { backgroundColor: theme.palette.action.hover },
            }),
        };
      },
      sizeMedium: {
        height: '40px',
      },
      /* Tall enough to hit with gloves, as in the app. */
      sizeLarge: {
        minHeight: '50px',
        fontSize: '1rem',
      },
    },
  },
  MuiFormControl: {
    defaultProps: {
      size: 'small',
    },
  },
  MuiLink: {
    defaultProps: {
      color: 'textPrimary',
    },
    styleOverrides: {
      root: ({ theme }) => ({
        textDecorationColor: theme.palette.text.secondary,
      }),
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: ({ theme }) => ({
        backgroundColor: theme.palette.text.primary,
      }),
    },
  },
  MuiTab: {
    styleOverrides: {
      root: ({ theme }) => ({
        '&.Mui-selected': {
          color: theme.palette.text.primary,
          fontWeight: 600,
        },
      }),
    },
  },
  MuiBottomNavigation: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
      }),
    },
  },
  MuiBottomNavigationAction: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: theme.palette.text.secondary,
        '&.Mui-selected': {
          color: theme.palette.text.primary,
        },
      }),
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        '&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible': {
          backgroundColor: theme.palette.action.selected,
        },
      }),
    },
  },
  /* A message is a surface with a hairline; only its icon carries the colour. */
  MuiAlert: {
    styleOverrides: {
      root: ({ theme, ownerState }) => ({
        backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
        border: hairline(theme),
        '& .MuiAlert-icon': {
          color: theme.palette[ownerState.severity || 'success']?.main,
        },
      }),
    },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: {
        vertical: 'bottom',
        horizontal: 'center',
      },
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
      }),
    },
  },
  MuiTooltip: {
    defaultProps: {
      enterDelay: 500,
      enterNextDelay: 500,
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderBottomColor: theme.palette.divider,
        '@media print': {
          color: theme.palette.alwaysDark.main,
        },
      }),
      head: ({ theme }) => ({
        color: theme.palette.text.secondary,
        fontWeight: 400,
      }),
    },
  },
};
