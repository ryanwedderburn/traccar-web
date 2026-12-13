import { useSelector } from 'react-redux';

/**
 * True when this page is the map inside the WLAB Track phone app.
 *
 * The app opens the map in a web view under its own header, team chips, panel and account
 * screen, so the web app shows the map and the device card and nothing around them (Ryan,
 * 13 Dec 2026: "Yes, hide them").
 *
 * FROM THE SERVER, NEVER FROM THE ADDRESS. `/app-login` gives a session of its own, and
 * `AppWebScope` marks the account it returns `appScoped` and always read-only. A browser user
 * cannot add either to a normal session by editing a URL. Both are asked for, so an
 * `appScoped` attribute typed onto an ordinary account does not take its bars away.
 *
 * This only ever hides things. What the session may reach is decided on the server.
 */
export default () =>
  useSelector((state) => {
    const user = state.session.user;
    return Boolean(user?.attributes?.appScoped === true && user?.readonly === true);
  });
