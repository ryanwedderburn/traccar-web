import { useMemo } from 'react';
import {
  Collapse,
  FormControl,
  IconButton,
  MenuItem,
  Select,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import RouteIcon from '@mui/icons-material/Route';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { makeStyles } from 'tss-react/mui';
import { useSelector } from 'react-redux';
import useRouteFilter, { matchesRouteFilter, isPlace } from '../../common/util/useRouteFilter';
import usePersistedState from '../../common/util/usePersistedState';
import { formatEventDate } from '../../common/util/useEventDays';

/**
 * Event, day and class filtering for the routes and points on the map.
 *
 * Renders nothing until the data carries events, so an install that has never
 * run one is unaffected.
 *
 * Deliberately not a saved-views feature: the dimensions are few even though
 * the combinations are endless, so each is a control and the state persists
 * per browser - whatever combination you leave it in is your preset.
 *
 * COLLAPSIBLE, AND NAMED. Two unlabelled rows of selects and toggle buttons at
 * the top of a phone say nothing about what they act on, and a spectator reads
 * them as more device filtering - the search box is directly below them. So the
 * block leads with a row that says what it is and what is currently applied,
 * and the controls themselves fold away behind it.
 *
 * Collapsed by default, which is a different thing from the route controls
 * being hidden on a phone - that was tried, and spectators never found them,
 * because there was nothing on screen to find. Here the row is always present,
 * always says "Tracks on map", and always shows the selection in force. The
 * state persists, so anyone who wants the controls open keeps them open.
 */

const useStyles = makeStyles()((theme) => ({
  root: {
    // 12px everywhere: the gap between the rows inside this block, the gap to
    // the search row below, and the margin to the screen edge. One rhythm for
    // the whole header.
    padding: theme.spacing(0.75, 1.5),
    flexShrink: 0,
  },
  summary: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    cursor: 'pointer',
    minWidth: 0,
  },
  icon: {
    color: theme.palette.text.secondary,
    flexShrink: 0,
  },
  label: {
    flexShrink: 0,
  },
  // The selection in force, so a collapsed block is still informative. Ellipsis
  // rather than wrap: this row must never grow, or collapsing has bought
  // nothing back.
  value: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: theme.palette.text.secondary,
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    paddingTop: theme.spacing(1.5),
  },
  select: {
    flex: 1,
    minWidth: 110,
  },
  classes: {
    flexBasis: '100%',
    flexWrap: 'wrap',
  },
  // 13 Dec 2026: the selected one is filled in the text colour, as the WLAB Track app's
  // chips are; the team colour is kept for the one main button on a screen. Before that:
  // Selected classes carry the account's brand colour rather than MUI's grey
  // "selected" wash. On a phone in daylight the default is barely a state
  // change at all, and which classes are showing is the single most consequential
  // thing this header says.
  class: {
    flex: 1,
    minWidth: 0,
    padding: theme.spacing(0.25, 1),
    textTransform: 'capitalize',
    '&.Mui-selected': {
      backgroundColor: theme.palette.text.primary,
      color: theme.palette.background.default,
      '&:hover': {
        backgroundColor: theme.palette.text.primary,
      },
    },
  },
}));

const RouteFilter = ({ filter, setFilter, eventDays }) => {
  const { classes: styles } = useStyles();
  const { events, classes, days } = useRouteFilter(filter);

  const [open, setOpen] = usePersistedState('routeFilterOpen', false);

  /* WHETHER THIS SELECTION DRAWS ANY ROUTES AT ALL.
     MapRouteCamera used to answer this with the camera - framing the event's
     waypoints when a selection had no routes, so that the selector visibly did
     something. That threw the view out to the whole district and was reverted
     on 2026-08-29. The concern behind it was sound though, and this is where it
     is answered instead: the control says what it found rather than the map
     acting it out. Same predicate the map draws with, so the two cannot
     disagree. */
  const geofences = useSelector((state) => state.geofences.items);
  const anyRoutes = useMemo(
    () =>
      Object.values(geofences).some(
        (geofence) =>
          !geofence.attributes?.hide &&
          !isPlace(geofence) &&
          matchesRouteFilter(geofence, filter),
      ),
    [geofences, filter],
  );

  // Reads back what is applied, in the order the controls appear. "All tracks"
  // rather than an empty string when nothing is set - a blank value looks like
  // a control that failed to load.
  const summary = useMemo(() => {
    const parts = [];
    if (events.length > 1 && filter.event) {
      parts.push(filter.event);
    }
    /* The date beside the day, so "Day 3" says which day it is. Today is
       named as such, which is the one thing a spectator arriving at 07:00
       needs to read. */
    const date = filter.day && eventDays?.dates?.[filter.day];
    let dayText = `Day ${filter.day || 'all'}`;
    if (date) {
      dayText += date === eventDays.today ? ' (today)' : ` (${formatEventDate(date)})`;
    }
    parts.push(dayText);
    if (filter.classes?.length) {
      parts.push(filter.classes.join(', '));
      /* Say what the riders are doing, always. A filter that hides riders
         silently reads as tracking failure - the spectator who never opens
         this row must be able to tell "only Gold" from "lost the rest". */
      parts.push(filter.ridersAll ? 'riders: all' : 'riders: these classes');
    }
    /* Last, and only when true. A spectator who picks Gold on a day Gold does
       not ride needs to know the map is empty on purpose - otherwise the
       absence of lines reads as the platform having lost them. */
    if (!anyRoutes) {
      parts.push('no routes');
    }
    return parts.join(' · ');
  }, [
    events.length,
    filter.event,
    filter.day,
    filter.classes,
    filter.ridersAll,
    anyRoutes,
    eventDays,
  ]);

  if (!events.length) {
    return null;
  }

  const update = (changes) => setFilter({ ...filter, ...changes });

  return (
    <div className={styles.root}>
      <div
        className={styles.summary}
        onClick={() => setOpen(!open)}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setOpen(!open);
          }
        }}
      >
        <RouteIcon className={styles.icon} fontSize="small" />
        <Typography className={styles.label} variant="body2">
          Tracks on map
        </Typography>
        <Typography className={styles.value} variant="body2">
          {summary}
        </Typography>
        <IconButton className={styles.icon} size="small" tabIndex={-1} aria-hidden>
          {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
        </IconButton>
      </div>

      <Collapse in={open} unmountOnExit>
        <div className={styles.controls}>
          {/*
            Hidden when there is only one event to choose from - a spectator
            granted a single event should not be asked which one.

            No InputLabel anywhere here: with displayEmpty the outline is not
            notched for the floating label, so the two overlap. Prefixing the
            value says the same thing in less vertical space, which matters on
            a phone.
          */}
          {events.length > 1 && (
            <FormControl className={styles.select} size="small">
              <Select
                value={filter.event || ''}
                // Changing event invalidates the class and day chosen under the
                // previous one - Senqu's "lite" does not exist at ROA.
                onChange={(e) => update({ event: e.target.value || null, classes: [], day: null })}
                renderValue={(value) => `Event: ${value || 'All'}`}
                displayEmpty
              >
                <MenuItem value="">All</MenuItem>
                {events.map((event) => (
                  <MenuItem key={event} value={event}>
                    {event}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {days.length > 0 && (
            <FormControl className={styles.select} size="small">
              <Select
                value={filter.day || ''}
                // A pick holds for the date it was made on; tomorrow the
                // selector follows the calendar again. See MainPage.
                onChange={(e) =>
                  update({ day: e.target.value || null, dayPickedOn: eventDays?.today || null })
                }
                renderValue={(value) => `Day: ${value || 'All'}`}
                displayEmpty
              >
                <MenuItem value="">All</MenuItem>
                {days.map((day) => (
                  <MenuItem key={day} value={day}>
                    {day}
                    {eventDays?.dates?.[day] &&
                      ` · ${eventDays.dates[day] === eventDays.today ? 'today' : formatEventDate(eventDays.dates[day])}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {classes.length > 0 && (
            <ToggleButtonGroup
              className={styles.classes}
              size="small"
              value={filter.classes || []}
              onChange={(event, value) => update({ classes: value })}
            >
              {classes.map((name) => (
                <ToggleButton key={name} className={styles.class} value={name}>
                  {name}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}

          {/* Whether the class selection also narrows the riders. On by
              default - picking Gold to watch Gold is what a parent asked for -
              and switchable, so routes can stay on Gold while the whole field
              is on the map. Only meaningful once a class is chosen. */}
          {filter.classes?.length > 0 && (
            <ToggleButtonGroup
              className={styles.classes}
              size="small"
              exclusive
              value={filter.ridersAll ? 'all' : 'classes'}
              onChange={(event, value) => value && update({ ridersAll: value === 'all' })}
            >
              <ToggleButton className={styles.class} value="classes">
                Riders: {filter.classes.join(', ')}
              </ToggleButton>
              <ToggleButton className={styles.class} value="all">
                Riders: all
              </ToggleButton>
            </ToggleButtonGroup>
          )}
        </div>
      </Collapse>
    </div>
  );
};

export default RouteFilter;
