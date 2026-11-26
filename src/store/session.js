import { createSlice } from '@reduxjs/toolkit';
import { distanceMeters, LIVE_JUMP_M } from '../common/util/routeGaps';

const { reducer, actions } = createSlice({
  name: 'session',
  initialState: {
    server: null,
    user: null,
    socket: null,
    includeLogs: false,
    logs: [],
    positions: {},
    history: {},
  },
  reducers: {
    updateServer(state, action) {
      state.server = action.payload;
    },
    updateUser(state, action) {
      state.user = action.payload;
    },
    updateSocket(state, action) {
      state.socket = action.payload;
    },
    enableLogs(state, action) {
      state.includeLogs = action.payload;
      if (!action.payload) {
        state.logs = [];
      }
    },
    updateLogs(state, action) {
      state.logs.push(...action.payload);
    },
    updatePositions(state, action) {
      const liveRoutes =
        state.user.attributes.mapLiveRoutes || state.server.attributes.mapLiveRoutes || 'none';
      const liveRoutesLimit =
        state.user.attributes['web.liveRouteLength'] ||
        state.server.attributes['web.liveRouteLength'] ||
        10;
      action.payload.forEach((position) => {
        state.positions[position.deviceId] = position;
        if (liveRoutes !== 'none') {
          let route = state.history[position.deviceId] || [];
          const last = route.at(-1);
          // A record without a fix carries the last known place, not where the
          // unit is; a jump of more than LIVE_JUMP_M starts a new trail rather
          // than drawing a straight line across it. See routeGaps.js.
          if (position.valid === false) {
            return;
          }
          if (
            last &&
            distanceMeters({ longitude: last[0], latitude: last[1] }, position) > LIVE_JUMP_M
          ) {
            route = [];
          }
          const tail = route.at(-1);
          if (!tail || (tail[0] !== position.longitude && tail[1] !== position.latitude)) {
            state.history[position.deviceId] = [
              ...route.slice(1 - liveRoutesLimit),
              [position.longitude, position.latitude],
            ];
          }
        } else {
          state.history = {};
        }
      });
    },
  },
});

export { actions as sessionActions };
export { reducer as sessionReducer };
