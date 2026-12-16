import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import LocationSearchingIcon from '@mui/icons-material/LocationSearching';
import RouteIcon from '@mui/icons-material/Route';
import {
  formatAddress,
  formatDistance,
  formatSpeed,
  formatVolume,
  formatTime,
  formatNumericHours,
} from '../common/util/formatter';
import usePagedItems from './components/usePagedItems';
import ReportFilter from './components/ReportFilter';
import { useAttributePreference, usePreference } from '../common/util/preferences';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ColumnSelect from './components/ColumnSelect';
import ResizeHandle from './components/ResizeHandle';
import usePersistedState from '../common/util/usePersistedState';
import { useCatch, useCatchCallback, useAsyncTask } from '../reactHelper';
import useReportStyles from './common/useReportStyles';
import MapView from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import AddressValue from '../common/components/AddressValue';
import TableShimmer from '../common/components/TableShimmer';
import MapMarkers from '../map/MapMarkers';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import scheduleReport from './common/scheduleReport';
import MapScale from '../map/MapScale';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import { deviceEquality } from '../common/util/deviceEquality';

const columnsArray = [
  ['startTime', 'reportStartTime'],
  ['startOdometer', 'reportStartOdometer'],
  ['startAddress', 'reportStartAddress'],
  ['endTime', 'reportEndTime'],
  ['endOdometer', 'reportEndOdometer'],
  ['endAddress', 'reportEndAddress'],
  ['distance', 'sharedDistance'],
  ['averageSpeed', 'reportAverageSpeed'],
  ['maxSpeed', 'reportMaximumSpeed'],
  ['duration', 'reportDuration'],
  ['spentFuel', 'reportSpentFuel'],
  ['driverName', 'sharedDriver'],
];
const columnsMap = new Map(columnsArray);

const TripReportPage = () => {
  const navigate = useNavigate();
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  const devices = useSelector((state) => state.devices.items, deviceEquality(['id', 'name']));

  const distanceUnit = useAttributePreference('distanceUnit');
  const speedUnit = useAttributePreference('speedUnit');
  const volumeUnit = useAttributePreference('volumeUnit');
  const coordinateFormat = usePreference('coordinateFormat');

  const [columns, setColumns] = usePersistedState('tripColumns', [
    'startTime',
    'endTime',
    'distance',
    'averageSpeed',
  ]);
  const [items, setItems] = useState([]);
  const [pagedItems, pagination, sortCell] = usePagedItems(items, 'trip');
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [route, setRoute] = useState(null);

  /* OURS: a person can take a trip of their own out of this report and the app's History, and restore
     it. Nothing is deleted. The server says which devices' trips are theirs to remove. */
  const [ownDevices, setOwnDevices] = useState([]);
  const [removedTrips, setRemovedTrips] = useState([]);
  const [removing, setRemoving] = useState(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const [restoring, setRestoring] = useState(null);
  const lastFilterRef = useRef(null);

  /* OURS: a ride more than one of the person's own devices recorded is one row, as in the app's
     History (Ryan, 16 Dec 2026). The row carries the lead device's distance and speeds; opening it
     shows each device's own figures, with its own map and route. */
  const [opened, setOpened] = useState([]);
  const toggleOpened = (key) =>
    setOpened((current) =>
      current.includes(key) ? current.filter((it) => it !== key) : [...current, key],
    );
  const deviceNames = (item) =>
    item.parts?.length
      ? item.parts.map((part) => devices[part.deviceId].name).join(' + ')
      : devices[item.deviceId].name;

  const loadRemoved = useCallback(async () => {
    try {
      const response = await fetch('/api/reports/trips/removed', {
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const answer = await response.json();
        setOwnDevices(answer.deviceIds ?? []);
        setRemovedTrips(answer.trips ?? []);
      }
    } catch {
      // The report works without it; only the remove control is missing.
    }
  }, []);

  useEffect(() => {
    loadRemoved();
  }, [loadRemoved]);

  const createMarkers = () => [
    {
      latitude: selectedItem.startLat,
      longitude: selectedItem.startLon,
      image: 'start-success',
    },
    {
      latitude: selectedItem.endLat,
      longitude: selectedItem.endLon,
      image: 'finish-error',
    },
  ];

  useAsyncTask(
    async ({ signal }) => {
      if (selectedItem) {
        const query = new URLSearchParams({
          deviceId: selectedItem.deviceId,
          from: selectedItem.startTime,
          to: selectedItem.endTime,
        });
        const response = await fetchOrThrow(`/api/reports/route?${query.toString()}`, {
          headers: { Accept: 'application/json' },
          signal,
        });
        setRoute(await response.json());
      } else {
        setRoute(null);
      }
    },
    [selectedItem],
  );

  const onShow = useCatchCallback(async ({ deviceIds, groupIds, from, to }) => {
    lastFilterRef.current = { deviceIds, groupIds, from, to };
    const query = new URLSearchParams({ from, to });
    deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    groupIds.forEach((groupId) => query.append('groupId', groupId));
    setLoading(true);
    try {
      const response = await fetchOrThrow(`/api/reports/trips?${query.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const onRemove = useCatch(async () => {
    const item = removing;
    setRemoving(null);
    // A combined ride goes as one: every device's part of it is removed.
    for (const part of item.parts?.length ? item.parts : [item]) {
      await fetchOrThrow('/api/reports/trips/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: part.deviceId,
          startTime: part.startTime,
          endTime: part.endTime,
          distance: part.distance,
        }),
      });
    }
    if (selectedItem === item || item.parts?.includes(selectedItem)) {
      setSelectedItem(null);
    }
    setItems((current) => current.filter((it) => it !== item));
    await loadRemoved();
  });

  const onRestore = useCatchCallback(
    async (id) => {
      setRestoring(null);
      await fetchOrThrow('/api/reports/trips/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      await loadRemoved();
      if (lastFilterRef.current) {
        await onShow(lastFilterRef.current);
      }
    },
    [loadRemoved, onShow],
  );

  useEffect(() => {
    if (showRemoved && !removedTrips.length) {
      setShowRemoved(false);
    }
  }, [showRemoved, removedTrips.length]);

  const onExport = useCatch(async () => {
    const sheets = new Map();
    items.forEach((item) => {
      const deviceName = devices[item.deviceId].name;
      if (!sheets.has(deviceName)) {
        sheets.set(deviceName, []);
      }
      const row = {};
      columns.forEach((key) => {
        const header = t(columnsMap.get(key));
        if (key === 'startAddress') {
          row[header] = formatAddress(
            {
              address: item.startAddress,
              latitude: item.startLat,
              longitude: item.startLon,
            },
            coordinateFormat,
          );
        } else if (key === 'endAddress') {
          row[header] = formatAddress(
            {
              address: item.endAddress,
              latitude: item.endLat,
              longitude: item.endLon,
            },
            coordinateFormat,
          );
        } else {
          row[header] = formatValue(item, key);
        }
      });
      sheets.get(deviceName).push(row);
    });
    await exportExcel(t('reportTrips'), 'trips.xlsx', sheets, theme);
  });

  const onSchedule = useCatch(async (deviceIds, groupIds, report) => {
    report.type = 'trips';
    await scheduleReport(deviceIds, groupIds, report);
    navigate('/reports/scheduled');
  });

  const navigateToReplay = (item) => {
    navigate({
      pathname: '/replay',
      search: new URLSearchParams({
        from: item.startTime,
        to: item.endTime,
        deviceId: item.deviceId,
      }).toString(),
    });
  };

  const formatValue = (item, key) => {
    const value = item[key];
    switch (key) {
      case 'deviceId':
        return devices[value].name;
      case 'startTime':
      case 'endTime':
        return formatTime(value, 'minutes');
      case 'startOdometer':
      case 'endOdometer':
      case 'distance':
        return formatDistance(value, distanceUnit, t);
      case 'averageSpeed':
      case 'maxSpeed':
        return value > 0 ? formatSpeed(value, speedUnit, t) : null;
      case 'duration':
        return formatNumericHours(value, t);
      case 'spentFuel':
        return value > 0 ? formatVolume(value, volumeUnit, t) : null;
      case 'startAddress':
        return (
          <AddressValue
            latitude={item.startLat}
            longitude={item.startLon}
            originalAddress={value}
          />
        );
      case 'endAddress':
        return (
          <AddressValue latitude={item.endLat} longitude={item.endLon} originalAddress={value} />
        );
      default:
        return value;
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportTrips']}>
      <div className={classes.container}>
        {selectedItem && (
          <>
            <div className={classes.containerMap}>
              <MapView>
                <MapGeofence />
                {route && (
                  <>
                    <MapRoutePath positions={route} />
                    <MapMarkers markers={createMarkers()} />
                    <MapCamera positions={route} />
                  </>
                )}
              </MapView>
              <MapScale />
            </div>
            <ResizeHandle />
          </>
        )}
        <div className={classes.containerMain}>
          <div className={classes.header}>
            <ReportFilter
              onShow={onShow}
              onExport={onExport}
              onSchedule={onSchedule}
              deviceType="multiple"
              loading={loading}
              formats={['xlsx']}
            >
              <ColumnSelect columns={columns} setColumns={setColumns} columnsArray={columnsArray} />
            </ReportFilter>
          </div>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell className={classes.columnAction} />
                {sortCell('deviceId', t('sharedDevice'))}
                {columns.map((key) => sortCell(key, t(columnsMap.get(key))))}
              </TableRow>
            </TableHead>
            <TableBody>
              {!loading ? (
                pagedItems.map((item) => (
                  <Fragment key={item.startPositionId}>
                    <TableRow>
                      <TableCell className={classes.columnAction} padding="none">
                        <div className={classes.columnActionContainer}>
                          {selectedItem === item ? (
                            <IconButton size="small" onClick={() => setSelectedItem(null)}>
                              <GpsFixedIcon fontSize="small" />
                            </IconButton>
                          ) : (
                            <IconButton size="small" onClick={() => setSelectedItem(item)}>
                              <LocationSearchingIcon fontSize="small" />
                            </IconButton>
                          )}
                          <IconButton size="small" onClick={() => navigateToReplay(item)}>
                            <RouteIcon fontSize="small" />
                          </IconButton>
                          {item.parts?.length > 0 && (
                            <Tooltip title="Recorded by">
                              <IconButton
                                size="small"
                                aria-label={
                                  opened.includes(item.startPositionId)
                                    ? 'Hide each device'
                                    : 'Show each device'
                                }
                                onClick={() => toggleOpened(item.startPositionId)}
                              >
                                {opened.includes(item.startPositionId) ? (
                                  <ExpandLessIcon fontSize="small" />
                                ) : (
                                  <ExpandMoreIcon fontSize="small" />
                                )}
                              </IconButton>
                            </Tooltip>
                          )}
                          {ownDevices.includes(item.deviceId) && (
                            <Tooltip title="Remove trip">
                              <IconButton
                                size="small"
                                aria-label="Remove trip"
                                onClick={() => setRemoving(item)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{deviceNames(item)}</TableCell>
                      {columns.map((key) => (
                        <TableCell key={key}>{formatValue(item, key)}</TableCell>
                      ))}
                    </TableRow>
                    {opened.includes(item.startPositionId) &&
                      item.parts?.map((part) => (
                        <TableRow
                          key={`${item.startPositionId}-${part.deviceId}`}
                          data-testid="trip-part"
                          sx={{ '& td': { color: 'text.secondary' } }}
                        >
                          <TableCell className={classes.columnAction} padding="none">
                            <div className={classes.columnActionContainer}>
                              {selectedItem === part ? (
                                <IconButton size="small" onClick={() => setSelectedItem(null)}>
                                  <GpsFixedIcon fontSize="small" />
                                </IconButton>
                              ) : (
                                <IconButton size="small" onClick={() => setSelectedItem(part)}>
                                  <LocationSearchingIcon fontSize="small" />
                                </IconButton>
                              )}
                              <IconButton size="small" onClick={() => navigateToReplay(part)}>
                                <RouteIcon fontSize="small" />
                              </IconButton>
                            </div>
                          </TableCell>
                          <TableCell sx={{ pl: 4 }}>{devices[part.deviceId].name}</TableCell>
                          {columns.map((key) => (
                            <TableCell key={key}>{formatValue(part, key)}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                  </Fragment>
                ))
              ) : (
                <TableShimmer columns={columns.length + 2} startAction />
              )}
            </TableBody>
          </Table>
          {pagination}
          {removedTrips.length > 0 && (
            <Button size="small" sx={{ m: 1 }} onClick={() => setShowRemoved(true)}>
              {`Removed trips (${removedTrips.length})`}
            </Button>
          )}
          <Dialog open={Boolean(removing)} onClose={() => setRemoving(null)}>
            <DialogTitle>Remove this trip?</DialogTitle>
            <DialogContent>
              <DialogContentText>
                It leaves this report and History in the app. You can restore it from Removed trips.
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setRemoving(null)}>Cancel</Button>
              <Button color="error" onClick={onRemove}>
                Remove
              </Button>
            </DialogActions>
          </Dialog>
          <Dialog open={Boolean(restoring)} onClose={() => setRestoring(null)}>
            <DialogTitle>Restore this trip?</DialogTitle>
            <DialogContent>
              <DialogContentText>
                It goes back into this report and History in the app.
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setRestoring(null)}>Cancel</Button>
              <Button onClick={() => onRestore(restoring.id)}>Restore</Button>
            </DialogActions>
          </Dialog>
          <Dialog open={showRemoved} onClose={() => setShowRemoved(false)} fullWidth maxWidth="xs">
            <DialogTitle>Removed trips</DialogTitle>
            <DialogContent>
              <DialogContentText>
                Removed trips are left out of this report and History in the app. Nothing is
                deleted.
              </DialogContentText>
              <List dense>
                {removedTrips.map((trip) => (
                  <ListItem
                    key={trip.id}
                    disableGutters
                    secondaryAction={
                      <Button size="small" onClick={() => setRestoring(trip)}>
                        Restore
                      </Button>
                    }
                  >
                    <ListItemText
                      primary={`${formatTime(trip.start, 'minutes')} · ${formatDistance(trip.distanceM, distanceUnit, t)}`}
                      secondary={trip.device.name}
                    />
                  </ListItem>
                ))}
              </List>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowRemoved(false)}>Close</Button>
            </DialogActions>
          </Dialog>
        </div>
      </div>
    </PageLayout>
  );
};

export default TripReportPage;
