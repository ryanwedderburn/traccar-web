import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { ButtonBase, Drawer, List, ListItemButton, ListItemText, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { devicesActions, followActions } from '../store';

dayjs.extend(relativeTime);

/**
 * OURS. The devices on the map inside the WLAB Track phone app, by name (Ryan, 17 Dec 2026: "How
 * do we select/focus on a specific device in an account like the wedderburn family account so
 * that we can track it selectively?"; "Yes, build it").
 *
 * The app's map has no search row and no list, so the only way to a device was to find its
 * marker. This is a button on the map that opens the list; picking a device selects it, which
 * centres the map and opens its card, and follows it, so the map stays on it as it moves. The
 * button then names the device being followed, and the list offers to stop.
 *
 * It shows what the session already holds: the server decides which devices those are.
 */

const MOVING_MS = 10 * 60 * 1000;

const useStyles = makeStyles()((theme) => ({
  button: {
    position: 'fixed',
    top: 12,
    left: 12,
    zIndex: 4,
    maxWidth: 'calc(100vw - 80px)',
    height: 40,
    padding: theme.spacing(0, 1.75),
    borderRadius: 20,
    background: theme.palette.background.paper,
    color: theme.palette.text.primary,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: theme.shadows[3],
    fontSize: 15,
    fontWeight: 600,
    gap: theme.spacing(0.75),
  },
  name: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flex: 'none',
    background: theme.palette.success.main,
  },
  sheet: {
    maxHeight: '75dvh',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: theme.spacing(1),
  },
  title: {
    padding: theme.spacing(2, 2, 0.5),
    fontSize: 13,
    color: theme.palette.text.secondary,
  },
  state: {
    flex: 'none',
    marginLeft: theme.spacing(1.5),
    fontSize: 14,
    color: theme.palette.text.secondary,
  },
  following: {
    color: theme.palette.success.main,
    fontWeight: 600,
  },
}));

export const deviceState = (position, now) => {
  if (!position) {
    return { moving: false, at: 0, text: 'No reports yet' };
  }
  const at = dayjs(position.fixTime).valueOf();
  const moving = Boolean(position.attributes?.motion) && now - at < MOVING_MS;
  return { moving, at, text: moving ? 'Moving' : `Seen ${dayjs(at).from(now)}` };
};

const AppDeviceList = () => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const followedId = useSelector((state) => state.follow.deviceId);

  const rows = useMemo(() => {
    if (!open) {
      return [];
    }
    const now = Date.now();
    return Object.values(devices)
      .map((device) => ({ device, ...deviceState(positions[device.id], now) }))
      .sort(
        (a, b) =>
          Number(b.moving) - Number(a.moving) ||
          b.at - a.at ||
          a.device.name.localeCompare(b.device.name),
      );
  }, [open, devices, positions]);

  const count = Object.keys(devices).length;
  // With one device there is nothing to choose between: its marker is the whole map.
  if (count < 2) {
    return null;
  }
  const followed = followedId ? devices[followedId] : null;

  const pick = (deviceId) => {
    dispatch(devicesActions.selectId(deviceId));
    dispatch(followActions.set(deviceId));
    setOpen(false);
  };

  return (
    <>
      <ButtonBase
        className={classes.button}
        onClick={() => setOpen(true)}
        aria-label={followed ? `Following ${followed.name}. Choose a device` : 'Choose a device'}
      >
        {followed && <span className={classes.dot} />}
        <span className={classes.name}>{followed ? followed.name : `Devices (${count})`}</span>
      </ButtonBase>
      <Drawer
        anchor="bottom"
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { className: classes.sheet } }}
      >
        <Typography className={classes.title}>Pick one to keep the map on it</Typography>
        <List dense disablePadding data-testid="app-device-list">
          {followed && (
            <ListItemButton
              onClick={() => {
                dispatch(followActions.clear());
                setOpen(false);
              }}
            >
              <ListItemText primary="Stop following" secondary={followed.name} />
            </ListItemButton>
          )}
          {rows.map(({ device, text }) => (
            <ListItemButton key={device.id} onClick={() => pick(device.id)}>
              <ListItemText primary={device.name} slotProps={{ primary: { noWrap: true } }} />
              <span className={cx(classes.state, device.id === followedId && classes.following)}>
                {device.id === followedId ? 'Following' : text}
              </span>
            </ListItemButton>
          ))}
        </List>
      </Drawer>
    </>
  );
};

export default AppDeviceList;
