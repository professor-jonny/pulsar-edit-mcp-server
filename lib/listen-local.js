'use strict';
// Listen on this computer only (2026-12-23). app.listen(port) alone accepts connections from the whole network, and
// the server has no authentication while run-command runs anything. Both loopback addresses are bound because
// "localhost" may resolve to either.

const http = require('http');

// Returns the 127.0.0.1 server ('listening' and 'error' come from it). Its close() closes the ::1 server too.
function listenLocal(app, port) {
  const primary = http.createServer(app);
  const second = http.createServer(app);
  const closePrimary = primary.close.bind(primary);
  let closed = false, started = false;
  const start = (p) => {
    if (closed || started) return;
    started = true;
    primary.listen(p, '127.0.0.1');
  };
  primary.close = (cb) => {
    closed = true;
    if (second.listening) second.close();
    return closePrimary(cb);
  };
  // ::1 first, so it is ready by the time the caller hears 'listening'. No IPv6, or it is taken: carry on without it.
  second.on('error', () => start(port));
  second.listen(port, '::1', () => (closed ? second.close() : start(second.address().port)));
  return primary;
}

module.exports = { listenLocal };
