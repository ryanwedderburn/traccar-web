/**
 * Stale wake-up fixes and gap jumps, cut out of every drawn route.
 *
 * Ryan, 2026-11-26, looking at Gav's replay (a straight line from Johannesburg
 * to Howick): "We need automatic trim of dead previous location to be cutout,
 * especially when there's such a big move between last and new location. I've
 * seen this on all the current FMC's out there."
 *
 * What the FMC units do (2296, 26 Nov): asleep on the trailer they send a
 * heartbeat every 2 h carrying the last fix. On waking they send a few records
 * with valid=false and sat=0 still at the OLD place (09:47:13-14, the ignition
 * events among them), then the first real fix 449 km away four seconds later.
 * Drawing joins all of it with one long straight line across a journey that was
 * never recorded.
 *
 * Two rules, applied only to what is DRAWN. The stored positions, their events
 * and the replay timeline's raw data are untouched, so nothing is lost:
 *  1. Stale fix: an invalid position whose next valid fix, within
 *     STALE_WINDOW_MS, is more than STALE_DISTANCE_M away. It is the old place,
 *     not where the unit is.
 *  2. Gap jump: consecutive positions more than GAP_MS apart AND more than
 *     GAP_DISTANCE_M apart, or any pair implying more than MAX_SPEED_KMH. The
 *     line is broken there, not drawn: we don't know the path in between.
 * A coverage gap within a ride (a few minutes, a few hundred metres) is still
 * joined, since that line is a fair guess.
 */

export const STALE_WINDOW_MS = 10 * 60 * 1000;
export const STALE_DISTANCE_M = 2000;
export const GAP_MS = 10 * 60 * 1000;
export const GAP_DISTANCE_M = 5000;
export const MAX_SPEED_KMH = 300;
// Live trails only see positions as they arrive, without the time gap.
export const LIVE_JUMP_M = 10000;

export const distanceMeters = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const timeOf = (position) => new Date(position.fixTime || position.deviceTime).getTime();

export const dropStaleFixes = (positions) => {
  if (!positions?.length) return positions || [];
  return positions.filter((position, index) => {
    if (position.valid !== false) return true;
    const start = timeOf(position);
    for (let i = index + 1; i < positions.length; i += 1) {
      const next = positions[i];
      if (timeOf(next) - start > STALE_WINDOW_MS) break;
      if (next.valid !== false) {
        return distanceMeters(position, next) <= STALE_DISTANCE_M;
      }
    }
    return true;
  });
};

export const isGapJump = (a, b) => {
  const meters = distanceMeters(a, b);
  const ms = Math.abs(timeOf(b) - timeOf(a));
  if (ms > GAP_MS && meters > GAP_DISTANCE_M) return true;
  return ms > 0 && meters > 1000 && meters / 1000 / (ms / 3600000) > MAX_SPEED_KMH;
};

/** Positions to draw: stale fixes removed, split into runs at gap jumps. */
export const routeSegments = (positions) => {
  const clean = dropStaleFixes(positions);
  const segments = [];
  let current = [];
  clean.forEach((position, index) => {
    if (index > 0 && isGapJump(clean[index - 1], position)) {
      if (current.length) segments.push(current);
      current = [];
    }
    current.push(position);
  });
  if (current.length) segments.push(current);
  return segments;
};

// A run that never left one spot (all fixes within PARKED_RADIUS_M of its first,
// never faster than PARKED_SPEED_KN) is a unit sitting where it was left.
export const PARKED_RADIUS_M = 300;
export const PARKED_SPEED_KN = 3;

const isParked = (segment) =>
  segment.every(
    (position) =>
      distanceMeters(segment[0], position) <= PARKED_RADIUS_M &&
      (position.speed || 0) <= PARKED_SPEED_KN,
  );

/**
 * The positions worth replaying: stale fixes dropped, and parked runs on the
 * far side of a gap jump trimmed away.
 *
 * Ryan, 2026-11-26, on the first version (line gone, but replay still opening
 * on Gav's home 449 km from the ride): "Not exactly what I had in mind". The
 * 2-hourly heartbeats at home before the trailer trip are the dead previous
 * location too. A parked run is only trimmed when some other run in the period
 * actually moved, so a day the bike never left home still shows where it is.
 */
export const trimDeadLocations = (positions) => {
  const segments = routeSegments(positions);
  if (segments.length < 2 || segments.every(isParked)) {
    return segments.flat();
  }
  return segments.filter((segment) => !isParked(segment)).flat();
};
