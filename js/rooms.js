/* AlgeRPG Arena: the line from the big screen and from every phone to an online room (rooms/worker.js).
   It keeps itself open: a line that breaks is made again by itself, and nobody loses their seat. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(root);
  else root.TU_Rooms = make(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  const SERVER = 'wss://algerpg-rooms.algerpg.workers.dev'; // the room service. Empty: no online rooms, only phones on the same Wi-Fi
  const at = root.location, here = !!at && ['localhost', '127.0.0.1'].includes(at.hostname);
  // On this computer itself, ?rooms=ws://localhost:8787 tries out a room service that runs here (tests/rooms-local.js)
  const server = here ? new URLSearchParams(at.search).get('rooms') || '' : at && at.protocol === 'https:' ? SERVER : '';
  const words = { 4000: 'replaced', 4001: 'taken', 4003: 'gone', 4004: 'none', 4005: 'away', 4008: 'open', 4009: 'full', 4013: 'wrong', 4029: 'often' };
  const LETTERS = 'BCDFGHJKLMNPRSTVWXZ', bytes = (n) => root.crypto.getRandomValues(new Uint8Array(n)); // no vowels, so no words come out
  const code = () => Array.from(bytes(4), (b) => LETTERS[b % LETTERS.length]).join('');
  const key = () => Array.from(bytes(16), (b) => b.toString(16).padStart(2, '0')).join('');

  /* hello(): the first thing to say, every time the line opens.
     on.got(message), on.down(n): not connected, for the n-th time in a row, and trying again. on.end(why): over, and not trying again */
  function open(room, hello, on, opt = {}) {
    const url = opt.server || server, pace = opt.pace || 1, Socket = opt.Socket || root.WebSocket;
    let ws = null, over = false, up = false, was = false, heard = true, tries = 0, again = 0, slow = 0;
    function go() {
      clearTimeout(again); if (over || ws) return;
      const mine = ws = new Socket(`${url}/room?code=${encodeURIComponent(room)}`); heard = true;
      slow = setTimeout(() => { if (ws === mine && !up) lost(0); }, 10000 * pace);
      mine.onopen = () => { if (ws === mine) mine.send(JSON.stringify(hello())); };
      mine.onmessage = (e) => { if (ws !== mine) return; heard = true; if (e.data === 'pong') return; clearTimeout(slow); up = was = true; tries = 0; on.got(JSON.parse(e.data)); };
      mine.onclose = (e) => { if (ws === mine) lost(e.code); };
    }
    function lost(why) {
      const old = ws; ws = null; up = false; clearTimeout(slow); if (over) return;
      const word = words[why]; if (word && !(word === 'often' && was)) { close(); on.end(word); return; }
      try { old.close(); } catch { /* was not open yet */ }
      again = setTimeout(go, (word ? 15000 : Math.min(8000, 400 * 2 ** tries)) * pace); on.down(++tries);
    }
    // Is the line still alive? A phone that was asleep often doesn't notice by itself that it isn't
    function check(ms) { if (over) return; if (!ws) { go(); return; } const mine = ws; if (mine.readyState !== 1) return; heard = false; mine.send('ping'); if (ms) setTimeout(() => { if (ws === mine && !heard) lost(0); }, ms * pace); }
    const beat = setInterval(() => { if (!ws || ws.readyState !== 1) return; if (!heard) lost(0); else check(0); }, 20000 * pace);
    const wake = () => { if (!root.document || root.document.visibilityState === 'visible') check(4000); };
    if (root.document) { root.document.addEventListener('visibilitychange', wake); root.addEventListener('online', wake); }
    function close() { over = true; clearTimeout(again); clearTimeout(slow); clearInterval(beat); if (root.document) { root.document.removeEventListener('visibilitychange', wake); root.removeEventListener('online', wake); } const old = ws; ws = null; if (old) try { old.close(1000); } catch { /* was not open yet */ } }
    go();
    return { send: (d) => { if (!ws || !up || ws.readyState !== 1) return false; ws.send(JSON.stringify(d)); return true; }, close, get up() { return up; } };
  }
  // Where the phones go: next to this page
  const address = () => `${at.host}${at.pathname.replace(/[^/]*$/, '')}phone`;
  return { on: !!server, open, code, key, address };
});
