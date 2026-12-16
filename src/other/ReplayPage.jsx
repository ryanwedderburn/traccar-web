import { useState, useEffect, useRef, useCallback } from 'react';
import {
  GlobalStyles,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Slider,
  Toolbar,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import TuneIcon from '@mui/icons-material/Tune';
import DownloadIcon from '@mui/icons-material/Download';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import FastForwardIcon from '@mui/icons-material/FastForward';
import FastRewindIcon from '@mui/icons-material/FastRewind';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import MapView from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import { trimDeadLocations } from '../common/util/routeGaps';
import MapRoutePoints from '../map/MapRoutePoints';
import MapPositions from '../map/MapPositions';
import { formatTime } from '../common/util/formatter';
import ReportFilter from '../reports/components/ReportFilter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useCatchCallback } from '../reactHelper';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import StatusCard from '../common/components/StatusCard';
import MapScale from '../map/MapScale';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';
import MapOverlay from '../map/overlay/MapOverlay';
import ReplayObdCard from './ReplayObdCard';
import useAppView from '../common/util/useAppView';

/* OURS: the app's strip, and the room the camera leaves for it and for the map's own buttons on
   the right, in CSS pixels. */
const APP_STRIP_HEIGHT = 44;
// The top and the left leave room for the marker and the time written over it, which is centred
// on the marker and about 110 wide.
const APP_ROUTE_PADDING = { top: 64, left: 64, right: 64, bottom: APP_STRIP_HEIGHT + 8 + 28 };
// The speed key and the scale sit in the map's bottom corners: lifted clear of the strip.
const APP_MAP_CORNERS = {
  '.maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right': {
    bottom: APP_STRIP_HEIGHT + 8,
  },
};

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    zIndex: 3,
    left: 0,
    top: 0,
    margin: theme.spacing(1.5),
    width: theme.dimensions.drawerWidthDesktop,
    [theme.breakpoints.down('md')]: {
      width: '100%',
      margin: 0,
    },
  },
  /* OURS: INSIDE THE PHONE APP (useAppView) the page is one trip's route, opened by the app from
     its History screen with the device and the times in the address. The app has its own title,
     back button and figures, so this is the map and a strip to move along the route, at the
     bottom where it does not cover the start of the ride. */
  appStrip: {
    position: 'fixed',
    zIndex: 3,
    left: 0,
    right: 0,
    bottom: 0,
    margin: theme.spacing(1),
    padding: theme.spacing(0, 1.5),
    // One row: play, the slider, the time. The map is small in the app, so the strip is thin
    // and the route is framed above it (APP_STRIP_CLEARANCE).
    height: APP_STRIP_HEIGHT,
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
  },
  appNote: {
    position: 'fixed',
    zIndex: 3,
    left: 0,
    right: 0,
    top: '40%',
    textAlign: 'center',
    padding: theme.spacing(0, 3),
  },
  title: {
    flexGrow: 1,
  },
  slider: {
    width: '100%',
  },
  controls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formControlLabel: {
    height: '100%',
    width: '100%',
    paddingRight: theme.spacing(1),
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(2),
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(1),
    },
    [theme.breakpoints.up('md')]: {
      marginTop: theme.spacing(1),
    },
  },
}));

const ReplayPage = () => {
  const t = useTranslation();
  const { classes } = useStyles();
  const navigate = useNavigate();
  const timerRef = useRef();
  const appView = useAppView();

  const [searchParams] = useSearchParams();

  const defaultDeviceId = useSelector((state) => state.devices.selectedId);

  const [positions, setPositions] = useState([]);
  const [index, setIndex] = useState(0);
  const [selectedDeviceId, setSelectedDeviceId] = useState(defaultDeviceId);
  const [showCard, setShowCard] = useState(false);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  // OURS: asked and answered, whatever the answer. The app's view says so when a trip has no route.
  const [asked, setAsked] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [downloadAnchor, setDownloadAnchor] = useState(null);

  const loaded = Boolean(from && to && !loading && positions.length);

  const deviceName = useSelector((state) => {
    if (selectedDeviceId) {
      const device = state.devices.items[selectedDeviceId];
      if (device) {
        return device.name;
      }
    }
    return null;
  });

  useEffect(() => {
    if (!from && !to) {
      setPositions([]);
    }
  }, [from, to, setPositions]);

  useEffect(() => {
    if (playing && positions.length > 0) {
      timerRef.current = setInterval(() => {
        setIndex((index) => index + 1);
      }, 500);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [playing, positions]);

  useEffect(() => {
    if (index >= positions.length - 1) {
      clearInterval(timerRef.current);
      setPlaying(false);
    }
  }, [index, positions]);

  const onPointClick = useCallback(
    (_, index) => {
      setIndex(index);
    },
    [setIndex],
  );

  const onMarkerClick = useCallback(
    (positionId) => {
      setShowCard(!!positionId);
    },
    [setShowCard],
  );

  const onShow = useCatchCallback(
    async ({ deviceIds, from, to }) => {
      const deviceId = deviceIds.find(() => true);
      setLoading(true);
      setSelectedDeviceId(deviceId);
      const query = new URLSearchParams({ deviceId, from, to });
      try {
        const response = await fetchOrThrow(`/api/positions?${query.toString()}`);
        setIndex(0);
        // Wake-up records still at the previous place, and parked runs left
        // behind by a long unrecorded move, are trimmed (routeGaps.js), so the
        // replay and its camera open where the unit actually went.
        const positions = trimDeadLocations(await response.json());
        setPositions(positions);
        if (!positions.length) {
          throw Error(t('sharedNoData'));
        }
        setFilterOpen(false);
      } finally {
        setLoading(false);
        setAsked(true);
      }
    },
    [t],
  );

  const handleDownload = (format) => {
    setDownloadAnchor(null);
    const query = new URLSearchParams({ deviceId: selectedDeviceId, from, to });
    window.location.assign(`/api/positions/${format}?${query.toString()}`);
  };

  return (
    <div className={classes.root}>
      <MapView>
        <MapOverlay />
        <MapGeofence />
        <MapRoutePath positions={positions} />
        <MapRoutePoints positions={positions} onClick={onPointClick} showSpeedControl />
        {index < positions.length && (
          <MapPositions
            positions={[positions[index]]}
            onMarkerClick={onMarkerClick}
            titleField="fixTime"
          />
        )}
      </MapView>
      <MapScale />
      <MapCamera positions={positions} padding={appView ? APP_ROUTE_PADDING : undefined} />
      {appView && loaded && <GlobalStyles styles={APP_MAP_CORNERS} />}
      {appView && loaded && (
        <Paper className={classes.appStrip} elevation={3}>
          <IconButton
            edge="start"
            aria-label={playing ? 'Pause' : 'Play the route'}
            onClick={() => setPlaying(!playing)}
            disabled={index >= positions.length - 1}
          >
            {playing ? <PauseIcon /> : <PlayArrowIcon />}
          </IconButton>
          <Slider
            className={classes.slider}
            size="small"
            aria-label="Along the route"
            max={positions.length - 1}
            value={index}
            onChange={(_, index) => setIndex(index)}
          />
          <Typography variant="caption" noWrap sx={{ flex: 'none' }}>
            {formatTime(positions[index].fixTime, 'time')}
          </Typography>
        </Paper>
      )}
      {appView && asked && !loading && !loaded && (
        <Typography className={classes.appNote} color="textSecondary">
          No route for this trip
        </Typography>
      )}
      {/* OURS: hidden in the app, not removed: the filter inside is what reads the address and
          asks for the route. */}
      <div className={classes.sidebar} style={appView ? { display: 'none' } : undefined}>
        <Paper elevation={3} square>
          <Toolbar>
            <IconButton edge="start" sx={{ mr: 2 }} onClick={() => navigate(-1)}>
              <BackIcon />
            </IconButton>
            <Typography variant="h6" className={classes.title}>
              {t('reportReplay')}
            </Typography>
            {loaded && (
              <>
                <IconButton onClick={(e) => setDownloadAnchor(e.currentTarget)}>
                  <DownloadIcon />
                </IconButton>
                <Menu
                  anchorEl={downloadAnchor}
                  open={Boolean(downloadAnchor)}
                  onClose={() => setDownloadAnchor(null)}
                >
                  {['gpx', 'kml', 'kmz', 'csv'].map((format) => (
                    <MenuItem key={format} onClick={() => handleDownload(format)}>
                      {`${t('reportExport')} (${format.toUpperCase()})`}
                    </MenuItem>
                  ))}
                </Menu>
                <IconButton edge="end" onClick={() => setFilterOpen((open) => !open)}>
                  <TuneIcon />
                </IconButton>
              </>
            )}
          </Toolbar>
        </Paper>
        <Paper className={classes.content} square>
          {loaded && !filterOpen && (
            <>
              <Typography variant="subtitle1" align="center">
                {deviceName}
              </Typography>
              <Slider
                className={classes.slider}
                max={positions.length - 1}
                step={null}
                marks={positions.map((_, index) => ({ value: index }))}
                value={index}
                onChange={(_, index) => setIndex(index)}
              />
              <div className={classes.controls}>
                <Typography variant="caption">{`${index + 1}/${positions.length}`}</Typography>
                <IconButton
                  onClick={() => setIndex((index) => index - 1)}
                  disabled={playing || index <= 0}
                >
                  <FastRewindIcon />
                </IconButton>
                <IconButton
                  onClick={() => setPlaying(!playing)}
                  disabled={index >= positions.length - 1}
                >
                  {playing ? <PauseIcon /> : <PlayArrowIcon />}
                </IconButton>
                <IconButton
                  onClick={() => setIndex((index) => index + 1)}
                  disabled={playing || index >= positions.length - 1}
                >
                  <FastForwardIcon />
                </IconButton>
                <Typography variant="caption">
                  {formatTime(positions[index].fixTime, 'seconds')}
                </Typography>
              </div>
            </>
          )}
          <div style={{ display: loaded && !filterOpen ? 'none' : 'block' }}>
            <ReportFilter onShow={onShow} deviceType="single" loading={loading} />
          </div>
        </Paper>
      </div>
      {loaded && !showCard && !appView && <ReplayObdCard positions={positions} index={index} />}
      {showCard && index < positions.length && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={positions[index]}
          onClose={() => setShowCard(false)}
          disableActions
        />
      )}
    </div>
  );
};

export default ReplayPage;
