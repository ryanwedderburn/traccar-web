import { useEffect, useReducer } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import {
  IconButton,
  Tooltip,
  Avatar,
  ListItemAvatar,
  ListItemText,
  ListItemButton,
  Typography,
} from '@mui/material';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';
import Battery60Icon from '@mui/icons-material/Battery60';
import BatteryCharging60Icon from '@mui/icons-material/BatteryCharging60';
import Battery20Icon from '@mui/icons-material/Battery20';
import BatteryCharging20Icon from '@mui/icons-material/BatteryCharging20';
import ErrorIcon from '@mui/icons-material/Error';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import GpsNotFixedIcon from '@mui/icons-material/GpsNotFixed';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { devicesActions, followActions } from '../store';
import {
  formatAlarm,
  formatBoolean,
  formatPercentage,
  formatStatus,
  getStatusColor,
} from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { brandIcons, brandKey, mapIcons, unitIconKey } from '../map/core/preloadImages';
import { useAdministrator } from '../common/util/permissions';
import EngineIcon from '../resources/images/data/engine.svg?react';
import { useAttributePreference } from '../common/util/preferences';
import useFavourites from '../common/util/useFavourites';
import useFollowUi from '../common/util/useFollowUi';
import useFavouritesUi from '../common/util/useFavouritesUi';
import useKiosk from '../common/util/useKiosk';
import GeofencesValue from '../common/components/GeofencesValue';
import DriverValue from '../common/components/DriverValue';
import MotionBar from './components/MotionBar';

dayjs.extend(relativeTime);

const useStyles = makeStyles()((theme) => ({
  icon: {
    width: '25px',
    height: '25px',
    filter: 'brightness(0) invert(1)',
  },
  brand: {
    maxWidth: '34px',
    maxHeight: '30px',
    objectFit: 'contain',
  },
  batteryText: {
    fontSize: '0.75rem',
    fontWeight: 'normal',
    lineHeight: '0.875rem',
  },
  success: {
    color: theme.palette.success.main,
  },
  warning: {
    color: theme.palette.warning.main,
  },
  error: {
    color: theme.palette.error.main,
  },
  neutral: {
    color: theme.palette.neutral.main,
  },
  selected: {
    backgroundColor: theme.palette.action.selected,
  },
  // Padding is left at the size="small" default so these line up with the
  // status icons alongside them. Overriding it here made the interactive pair
  // 6px wider than the decorative ones and threw the spacing out.
  rowButton: {
    padding: 5,
  },
  favouriteOn: {
    color: theme.palette.warning.main,
  },
  followOn: {
    color: theme.palette.primary.main,
  },
}));

const DeviceRow = ({ devices, competitors, index, style }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();

  const admin = useAdministrator();
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  const { isFavourite, toggleFavourite } = useFavourites();
  const followedId = useSelector((state) => state.follow.deviceId);
  // Kiosk drops the alarm, ignition and battery indicators from the row. They
  // are fleet-operator telemetry: a spectator following a rider cannot act on
  // any of them, and three icons per row that mean nothing to the reader are
  // three icons of clutter across several hundred rows. Follow and Favourite
  // stay because they are the only two things a spectator does here.
  const kiosk = useKiosk();
  // Follow and Favourite are event chrome; on a stock host the row is
  // upstream's - avatar, name, status, indicators - and nothing else.
  // Per-control gates, each a hostBranding key away for any host - see the
  // hooks for defaults and reasoning.
  const followUi = useFollowUi();
  const favouritesUi = useFavouritesUi();

  const item = devices[index];
  const position = useSelector((state) => state.session.positions[item.id]);

  // OURS: someone following a rider. A phone pauses GPS when it stands still, so "Offline" would be
  // wrong. They get the age of the last position instead, kept current because nothing else redraws it.
  const liveOnly = Boolean(item.attributes?.liveOnly);
  const [, redraw] = useReducer((minute) => minute + 1, 0);
  useEffect(() => {
    if (!liveOnly) return undefined;
    const timer = setInterval(redraw, 60 * 1000);
    return () => clearInterval(timer);
  }, [liveOnly]);

  const devicePrimary = useAttributePreference('devicePrimary', 'name');
  const deviceSecondary = useAttributePreference('deviceSecondary', '');

  const resolveFieldValue = (field) => {
    if (field === 'geofenceIds') {
      const geofenceIds = position?.geofenceIds;
      return geofenceIds?.length ? <GeofencesValue geofenceIds={geofenceIds} /> : null;
    }
    if (field === 'driverUniqueId') {
      const driverUniqueId = position?.attributes?.driverUniqueId;
      return driverUniqueId ? <DriverValue driverUniqueId={driverUniqueId} /> : null;
    }
    if (field === 'motion') {
      return <MotionBar deviceId={item.id} />;
    }
    return item[field];
  };

  /* THE RACE NUMBER, WHERE THERE IS ONE.
   *
   * The number lives on the claim, never on the device, so a device given a
   * number it was not named for reads as its own name in this list - ROA-1395
   * rather than 926 - and a spectator hunting a race number cannot find it.
   * Provisioned riders hide the problem: provision-riders.py names them
   * "922 Route Tester1", so the number is in the string by luck of creation.
   *
   * PREFIXED, NOT SUBSTITUTED. The device name is what an operator reads off
   * the hardware and what every other screen shows; replacing it would trade
   * one lookup failure for another. And nothing is written - this is display
   * only, so the number cannot drift out of step with the claim the way a name
   * does (see docs/COMPETITORS.md on the name being stored twice).
   *
   * Only when the name does not already start with it, so the provisioned
   * riders do not read "922 · 922 Route Tester1". */
  const label = competitors?.[item.id]?.label;
  const primaryRaw = resolveFieldValue(devicePrimary);
  const primaryValue =
    label && devicePrimary === 'name' && !String(item.name || '').startsWith(String(label))
      ? `${label} · ${primaryRaw}`
      : primaryRaw;
  const secondaryValue = resolveFieldValue(deviceSecondary);

  const secondaryText = () => {
    let status;
    // A spectator only receives positions inside the event area, so a device
    // that is reporting from outside it arrives with no position and would
    // otherwise read "Online" beside a map that never moves. Say which it is.
    // Kiosk-only, and only once the device has ever reported: a device that
    // has never reported is a setup problem, not a geography one.
    let colorKey = getStatusColor(item.status);
    if (liveOnly && position) {
      status = dayjs(position.fixTime).fromNow();
      colorKey = 'neutral';
    } else if (kiosk && !position && item.lastUpdate) {
      // The COLOUR still answers "is this thing reporting?" - green for a rider
      // whose phone is live right now - and the WORDS answer "why is there no
      // marker?". Ryan, 2026-09-22: "should be green if the user is in fact
      // online and reporting." Greying it conflated being out of the area with
      // being out of contact, which is the distinction race control needs.
      status = 'Outside race area';
    } else if (item.status === 'online' || !item.lastUpdate) {
      status = formatStatus(item.status, t);
    } else {
      status = dayjs(item.lastUpdate).fromNow();
    }
    return (
      <>
        {secondaryValue && (
          <>
            {secondaryValue}
            {' • '}
          </>
        )}
        {/* Green means reporting, as in the app; anything else is quiet, and the words say
            which. Red is kept for SOS (13 Dec 2026). The map's markers are unchanged. */}
        <span className={classes[colorKey === 'error' ? 'neutral' : colorKey]}>{status}</span>
      </>
    );
  };

  return (
    <div style={style}>
      <ListItemButton
        key={item.id}
        onClick={() => {
          // Selecting a different device ends following. Otherwise the map
          // pans to what you tapped, then snaps back the moment the followed
          // device reports.
          if (followedId && followedId !== item.id) {
            dispatch(followActions.clear());
          }
          dispatch(devicesActions.selectId(item.id));
        }}
        disabled={!admin && item.disabled}
        selected={selectedDeviceId === item.id}
        className={selectedDeviceId === item.id ? classes.selected : null}
      >
        <ListItemAvatar>
          {brandKey(item) ? (
            <Avatar
              variant="rounded"
              sx={{ bgcolor: 'white', border: '1px solid', borderColor: 'divider' }}
            >
              <img
                className={classes.brand}
                src={brandIcons[brandKey(item)]}
                alt={brandKey(item)}
              />
            </Avatar>
          ) : (
            <Avatar>
              <img className={classes.icon} src={mapIcons[unitIconKey(item)]} alt="" />
            </Avatar>
          )}
        </ListItemAvatar>
        <ListItemText
          primary={primaryValue}
          secondary={secondaryText()}
          slots={{
            primary: Typography,
            secondary: Typography,
          }}
          slotProps={{
            primary: { noWrap: true },
            secondary: { noWrap: true },
          }}
        />
        {position && !kiosk && (
          <>
            {position.attributes.hasOwnProperty('alarm') && (
              <Tooltip title={`${t('eventAlarm')}: ${formatAlarm(position.attributes.alarm, t)}`}>
                <IconButton size="small">
                  <ErrorIcon fontSize="small" className={classes.error} />
                </IconButton>
              </Tooltip>
            )}
            {position.attributes.hasOwnProperty('ignition') && (
              <Tooltip
                title={`${t('positionIgnition')}: ${formatBoolean(position.attributes.ignition, t)}`}
              >
                <IconButton size="small">
                  {position.attributes.ignition ? (
                    <EngineIcon width={20} height={20} className={classes.success} />
                  ) : (
                    <EngineIcon width={20} height={20} className={classes.neutral} />
                  )}
                </IconButton>
              </Tooltip>
            )}
            {position.attributes.hasOwnProperty('batteryLevel') && (
              <Tooltip
                title={`${t('positionBatteryLevel')}: ${formatPercentage(position.attributes.batteryLevel)}`}
              >
                <IconButton size="small">
                  {(position.attributes.batteryLevel > 70 &&
                    (position.attributes.charge ? (
                      <BatteryChargingFullIcon fontSize="small" className={classes.success} />
                    ) : (
                      <BatteryFullIcon fontSize="small" className={classes.success} />
                    ))) ||
                    (position.attributes.batteryLevel > 30 &&
                      (position.attributes.charge ? (
                        <BatteryCharging60Icon fontSize="small" className={classes.warning} />
                      ) : (
                        <Battery60Icon fontSize="small" className={classes.warning} />
                      ))) ||
                    (position.attributes.charge ? (
                      <BatteryCharging20Icon fontSize="small" className={classes.error} />
                    ) : (
                      <Battery20Icon fontSize="small" className={classes.error} />
                    ))}
                </IconButton>
              </Tooltip>
            )}
          </>
        )}
        {followUi && (
          <Tooltip title={t('deviceFollow') || 'Follow'}>
            <IconButton
              className={classes.rowButton}
              size="small"
              aria-label={t('deviceFollow') || 'Follow'}
              aria-pressed={followedId === item.id}
              onClick={(event) => {
                event.stopPropagation();
                // Following implies looking at it, so make it the selection
                // too - but only on the way on, or switching it off would
                // nudge the map.
                if (followedId !== item.id) {
                  dispatch(devicesActions.selectId(item.id));
                }
                dispatch(followActions.toggle(item.id));
              }}
            >
              {followedId === item.id ? (
                <GpsFixedIcon fontSize="small" className={classes.followOn} />
              ) : (
                <GpsNotFixedIcon fontSize="small" className={classes.neutral} />
              )}
            </IconButton>
          </Tooltip>
        )}
        {favouritesUi && (
          <Tooltip title={t('sharedFavourite') || 'Favourite'}>
            <IconButton
              className={classes.rowButton}
              size="small"
              aria-label={t('sharedFavourite') || 'Favourite'}
              aria-pressed={isFavourite(item.id)}
              onClick={(event) => {
                // The whole row is a button that selects the device, so the
                // star has to stop the click before it gets there.
                event.stopPropagation();
                toggleFavourite(item.id);
              }}
            >
              {isFavourite(item.id) ? (
                <StarIcon fontSize="small" className={classes.favouriteOn} />
              ) : (
                <StarBorderIcon fontSize="small" className={classes.neutral} />
              )}
            </IconButton>
          </Tooltip>
        )}
      </ListItemButton>
    </div>
  );
};

export default DeviceRow;
