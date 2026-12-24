// Plays the hymns listed in hymns.js through hidden YouTube players.
//
// How it works:
// - Every part of every hymn gets its own YouTube player. Before church each one is loaded muted
//   and held at its first note ("ready"), one at a time, so nothing has to load during the service.
// - Between verses: over the last XF seconds of one part its final chord fades while the next part
//   starts in its own player. If that player is not ready, we fade out, jump and fade in instead.
// - Every hymn fades in over START_FADE s and out over END_FADE s. After the last verse we sing,
//   if the music goes on, it plays LAST_EXTRA s more and fades over LAST_FADE s.
// - Stop, Pause and switching hymns all fade too.
//
// Wrapped in a function so names like stop and status don't clash with the browser's own.
(() => {

// ---------- Settings (seconds) ----------

const XF = 3.4;           // overlap when one verse hands over to the next player
const XF_IN = 2.6;        // fade-in of a later part (parts start this long before their words)
const LEAD = 0.2;         // "blend" hymns: start the next player this early, as YouTube takes a moment
const BLEND_MAX = 2;      // "blend" hymns: if the next player stalls, let go this long after the cut
const START_FADE = 4;     // fade-in at the start of a hymn
const END_FADE = 8;       // fade-out at the end of a "hard" hymn
const MID_FADE = 2;       // fade-out between parts when the next player isn't ready
const LAST_EXTRA = 5;     // extra music after the last cut when the hymn isn't "hard"
const LAST_FADE = 8;      // fade-out over that extra music
const GLIDE = 0.9;        // time for any volume change to glide from 0 to 100
const SWITCH_FADE = 1.2;  // fade-out when another hymn is chosen while one plays
const STOP_FADE = 2.5;    // fade-out after Stop
const PAUSE_FADE = 1.2;   // fade-out/in on Pause and Resume
const SLOW = 15000;       // ms: after this long loading, say the internet is slow
const GIVE_UP = 120000;   // ms: after this long, put the video at the back of the line
const KEY = "hymnTimes.v3"; // localStorage key for times adjusted on the page

const $ = s => document.querySelector(s);


// ---------- Master volume (used by Stop, Pause and switching) ----------

let gain = 1, gainAnim = null, lastV = 100;

// Slide the master volume to `to` over `secs`, then call `done`.
function ramp(to, secs, done) {
  clearInterval(gainAnim);
  const from = gain, t0 = performance.now();
  gainAnim = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
    gain = from + (to - from) * k;
    if (player && player.setVolume) player.setVolume(lastV * gain);
    if (out) out.p.setVolume(out.v * gain);
    if (k >= 1) {
      clearInterval(gainAnim);
      gainAnim = null;
      done && done();
    }
  }, 25);
}


// ---------- Saved times ----------

// Times changed with "Adjust times" are kept in this browser, keyed by video id.
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(KEY) || "null");
  if (!saved) {
    // Carry over times saved by the older version, which keyed them by hymn number.
    const old = JSON.parse(localStorage.getItem("hymnTimes.v2") || "{}");
    const ids = ["b-qpRa-sWKg", "idLLzk7yeS8", "PpJZlEz-sgY", "-8BaZXzF994", "-klIRTCIhMY", "ASeIqkyHIBE", "n3EzRBb3PBk", "L5XCupv2duQ"];
    saved = {};
    for (const k in old) if (ids[k - 1]) saved[ids[k - 1]] = old[k];
  }
} catch (e) {
  saved = {};
}
HYMNS.forEach(h => {
  h.def = h.segs.map(s => s.slice());
  // Ignore times saved when this video was used with a different set of verses.
  if (saved[h.id] && saved[h.id].length === h.segs.length) h.segs = saved[h.id];
});

function save() {
  const o = {};
  HYMNS.forEach(h => {
    if (JSON.stringify(h.segs) !== JSON.stringify(h.def)) o[h.id] = h.segs;
  });
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
}


// ---------- The hymn list on the page ----------

const fmt = t => {
  t = Math.max(0, Math.round(t));
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
};
const len = h => h.segs.reduce((a, s) => a + (s[1] - s[0]), 0);
const meta = h =>
  `${h.role ? `<b>${h.role}</b> · ` : ""}${h.page ? `Page ${h.page} · ` : ""}${h.verses} · about ${fmt(len(h))}`;

function render() {
  $("#list").innerHTML = HYMNS.map(h => `<li id="h${h.n}">
   <div class="top"><span class="num">${h.n}</span><span class="name">${h.title}</span><button class="play" data-play="${h.n}" type="button">Play</button></div>
   <div class="meta">${meta(h)}</div>
   <div class="links"><span class="chip" id="chip${h.n}">Waiting</span><a class="yt" href="https://www.youtube.com/watch?v=${h.id}" target="_blank" rel="noopener">Open on YouTube ↗</a><button class="tune" data-tune="${h.n}" type="button">Adjust times</button></div>
   <div class="edit">${h.segs.map((s, i) => `<div class="seg">Part ${i + 1}: from <input type="number" step="0.1" min="0" data-h="${h.n}" data-i="${i}" data-k="0" value="${s[0]}"> to <input type="number" step="0.1" min="0" data-h="${h.n}" data-i="${i}" data-k="1" value="${s[1]}"> sec</div>`).join("")}
     <div class="seg">${h.segs.length > 1 || h.words ? `<button class="tune" data-join="${h.n}" type="button">Test the join</button>` : ""}<button class="tune" data-end="${h.n}" type="button">Test the ending</button><button class="tune" data-reset="${h.n}" type="button">Reset</button></div>
   </div></li>`).join("");
}
render();

function warn(m) {
  const w = $("#warn");
  w.textContent = m;
  w.style.display = "block";
}
function status(html) {
  $("#status").innerHTML = html;
}


// ---------- Playback state ----------

let switching = false;  // fading out one hymn before starting another
let player = null;      // the YouTube player we hear right now
let out = null;         // the player fading out while the next part starts: {p, end, v}
let cur = null;         // the hymn playing
let seg = 0;            // which part of it
let words = null;       // the silent player showing the words, while it is on screen
let plan = null;        // the parts being played: [from, to] pairs
let timer = null;
let paused = false;
let apiUp = false;      // YouTube's player code has loaded

// One "slot" per part of each hymn. state: wait, loading, ad, slow, ready or error.
const slots = [];
HYMNS.forEach(h => {
  h.slots = h.segs.map((s, i) => {
    const x = {h, i, p: null, up: false, state: "wait", since: 0};
    slots.push(x);
    return x;
  });
  // A silent extra player that only shows the words (see "words" in hymns.js).
  if (h.words) {
    const x = {h, i: h.segs.length, words: true, p: null, up: false, state: "wait", since: 0};
    slots.push(x);
    h.slots.push(x);
  }
});
// Where a slot waits: the first note of its part, or the first words to show.
const at = s => s.words ? s.h.words[0] : s.h.segs[s.i][0];


// ---------- Loading YouTube ----------

const tag = document.createElement("script");
tag.src = "https://www.youtube.com/iframe_api";
tag.onerror = () => warn("Could not reach YouTube. Check the internet connection, then reload this page.");
document.head.appendChild(tag);

if (location.protocol === "file:")
  warn("This page was opened as a file, so YouTube will refuse to play (Error 153). Close it and double-click “Start Hymn Player.bat” in the same folder instead.");

window.onYouTubeIframeAPIReady = () => {
  apiUp = true;
  setInterval(prep, 250);
};

const busy = s => ["loading", "ad", "slow"].includes(s.state);

function drop(s) {
  if (s.up) s.p.stopVideo();
  s.state = "wait";
}

// Start loading a slot's video, muted, at the start of its part.
function load(s) {
  s.since = Date.now();
  s.state = "loading";
  const go = () => {
    if (s.state !== "loading") return;
    s.p.mute();
    s.p.loadVideoById({videoId: s.h.id, startSeconds: at(s)});
  };
  if (s.p) {
    if (s.up) go();
    return;
  }
  const d = document.createElement("div");
  d.className = "pane off small";
  d.innerHTML = "<div></div>";
  $(".vid").appendChild(d);
  s.pane = d;
  s.p = new YT.Player(d.firstChild, {
    width: "100%",
    height: "100%",
    playerVars: {
      rel: 0, playsinline: 1, controls: 1, disablekb: 1, iv_load_policy: 3,
      origin: location.origin && location.origin !== "null" ? location.origin : undefined,
    },
    events: {
      onReady: () => {
        s.up = true;
        s.p.mute();
        go();
      },
      onError: e => {
        s.tries = (s.tries || 0) + 1;
        s.state = s.tries < 3 && cur !== s.h ? "wait" : "error";
        if (cur === s.h)
          warn("YouTube refused to play this video (error " + e.data + "). If it says 153, start the player with “Start Hymn Player.bat”.");
      },
    },
  });
}

// True when the player holds the hymn itself, not an ad (judged by its length).
const real = s => {
  const D = s.up && s.p.getDuration ? s.p.getDuration() : 0;
  return D > 0 && Math.abs(D - s.h.dur) <= 4;
};

// Pause a slot silently at the first note of its part.
function hold(s) {
  s.p.setVolume(0);
  s.p.mute();
  s.p.pauseVideo();
  s.p.seekTo(at(s), true);
  s.state = "ready";
}

// Runs four times a second: loads the videos one after another and holds each at its first note.
function prep() {
  // Stop any idle player that started playing by itself.
  for (const s of slots)
    if (s.state === "wait" && s.up && s.p !== player && s.p.getPlayerState && [1, 3].includes(s.p.getPlayerState()))
      s.p.stopVideo();

  for (const s of slots) {
    if (!busy(s)) continue;
    if (s.up && s.p.getPlayerState && s.p.getPlayerState() === 1) {
      if (!real(s)) {
        if (s.p.getDuration() > 0) s.state = "ad";
      } else if (cur !== s.h || s.p !== player) hold(s);
      else s.state = "ready";
    }
    if (busy(s)) {
      const w = Date.now() - s.since;
      if (w > GIVE_UP && s.p !== player) {
        s.tries = (s.tries || 0) + 1;
        drop(s);
        if (s.tries >= 3) s.state = "error";
      } else if (s.state === "loading" && w > SLOW) s.state = "slow";
    }
  }

  // One video at a time. While a hymn plays, only its own next part may load, so nothing competes with it.
  if (!slots.some(busy)) {
    const n = slots
      .filter(s => s.state === "wait" && (!cur || s.h === cur))
      .sort((a, b) => (a.tries || 0) - (b.tries || 0))[0];
    if (n) load(n);
  }

  // Before anything plays, show the video that is loading so a Skip button on an ad can be clicked.
  if (!cur) {
    const s = slots.find(s => s.pane && busy(s));
    if (s && s.pane.classList.contains("off")) show(s.p);
  }

  // Status chips beside each hymn, and the yellow/green bar.
  const W = {wait: "Waiting", loading: "Loading…", ad: "Ad playing, sound off", slow: "Loading, internet is slow", error: "Not loaded", ready: "✓ Ready"};
  const bad = ["error", "slow", "ad", "loading", "wait"];
  for (const h of HYMNS) {
    const st = bad.find(b => h.slots.some(s => s.state === b)) || "ready";
    const c = $("#chip" + h.n);
    if (c.textContent !== W[st]) {
      c.textContent = W[st];
      c.className = "chip " + (st === "error" ? "slow" : st);
    }
  }
  const ok = HYMNS.filter(h => h.slots.every(s => s.state === "ready")).length;
  const all = ok === HYMNS.length;
  const msg = all ? "✓ All hymns are ready" : `Getting the hymns ready: ${ok} of ${HYMNS.length}`;
  if ($("#prepText").textContent !== msg) {
    $("#prepText").textContent = msg;
    $("#prep").classList.toggle("ok", all);
  }
  $("#again").hidden = !slots.some(s => s.state === "error");
}

$("#again").onclick = () => {
  for (const s of slots)
    if (s.state === "error" && s.p !== player) {
      s.tries = 0;
      s.state = "wait";
    }
};


// ---------- Playing ----------

// Show player p full size and hide the others.
function show(p) {
  for (const s of slots)
    if (s.pane) {
      s.pane.classList.toggle("off", s.p !== p);
      s.pane.classList.toggle("small", s.p !== player && s !== words);
    }
}

// Hand over to the next part's player while the current one fades out.
function swap() {
  out = {p: player, end: plan[seg][1], v: 100, late: plan[seg][1] + BLEND_MAX};
  seg++;
  player = cur.slots[seg].p;
  lastV = 0;
  player.setVolume(0);
  player.unMute();
  player.playVideo();
  show(player);
}

// Play hymn h. `custom` is an optional list of parts, used by "Test the join" and "Test the ending".
function start(h, custom) {
  if (!apiUp) {
    warn("The player is still loading. Wait a moment and try again.");
    return;
  }
  if (switching) return;
  if (custom && h.slots.some(s => s.state !== "ready")) {
    warn("Wait until this hymn says Ready, then test it.");
    return;
  }
  if (cur) {
    // Fade out what is playing, then come back here.
    switching = true;
    status("Fading out…");
    ramp(0, paused ? .05 : SWITCH_FADE, () => {
      switching = false;
      stop();
      start(h, custom);
    });
    return;
  }

  $("#warn").style.display = "none";
  cur = h;
  plan = (custom || h.segs).map(s => s.slice());
  seg = 0;
  paused = false;
  $("#pause").textContent = "Pause";
  const L = plan[plan.length - 1];
  if (!h.hard) L[1] = Math.min(L[1] + LAST_EXTRA, h.dur - 0.5);
  clearInterval(gainAnim);
  gainAnim = null;
  gain = 1;
  out = null;
  lastV = 0;
  document.querySelectorAll("#list li").forEach(l => l.classList.toggle("on", l.id === "h" + h.n));

  // Stop other hymns loading so this one has the whole connection.
  for (const x of slots) if (x.h !== h && busy(x)) drop(x);

  const s = h.slots[0];
  if (s.state === "ready") {
    h.slots.forEach((x, i) => {
      if (plan[i] && x.state === "ready" && Math.abs(plan[i][0] - h.segs[i][0]) > .01) x.p.seekTo(plan[i][0], true);
    });
    s.p.setVolume(0);
    s.p.unMute();
    s.p.playVideo();
  } else if (!busy(s) || !s.p) {
    h.slots.forEach(x => { if (x !== s && busy(x)) drop(x); });
    load(s);
  }
  player = s.p;
  const w = h.slots.find(x => x.words);
  words = null;
  if (w && w.state === "ready" && s.state === "ready" && plan[0][0] < h.words[1]) {
    words = w;
    const skip = plan[0][0] - h.segs[0][0];
    if (skip > .01) w.p.seekTo(h.words[0] + skip, true);
    w.p.mute();
    w.p.playVideo();
  }
  wordsFixed = 0;
  show(words ? words.p : player);
  clearInterval(timer);
  timer = setInterval(tick, 30);
}

// YouTube reports its time only a few times a second. Fill in between so the volume glides instead of stepping.
function clock(p) {
  const t = p.getCurrentTime() || 0, n = performance.now();
  const c = p._clock || (p._clock = {t: -1, n: n, e: t});
  if (c.t !== t) {
    c.t = t;
    c.n = n;
  }
  let e = t + (p.getPlayerState() === 1 ? Math.min(.6, (n - c.n) / 1000) : 0);
  if (e < c.e && c.e - e < .6) e = c.e;
  return c.e = e;
}

let glideAt = 0, wordsFixed = 0;
// Keep the words in step with the piano, and take them off once the piano's own video has the right ones.
function followWords(t) {
  if (t >= cur.words[1]) {
    const w = words;
    words = null;
    show(player);
    setTimeout(() => { if (words !== w) hold(w); }, 1000);  // after it has faded from the screen
    return;
  }
  const want = cur.words[0] + t - cur.segs[0][0];
  if (words.p.getPlayerState() === 1 && Math.abs(clock(words.p) - want) > .5 && performance.now() - wordsFixed > 4000) {
    wordsFixed = performance.now();
    words.p.seekTo(want + .2, true);
  }
}
// Move `from` toward `to` by at most `step`.
const glide = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
// Smooth 0-1 curve, scaled to volume 0-100.
const ease = x => {
  x = Math.max(0, Math.min(1, x));
  return 100 * x * x * (3 - 2 * x);
};

// Runs every 30 ms while a hymn plays: sets the volume, moves between parts and ends the hymn.
function tick() {
  const nowT = performance.now();
  const step = 100 * Math.min(.1, (nowT - glideAt) / 1000) / GLIDE;
  glideAt = nowT;
  if (!cur || !player || !player.getCurrentTime) return;
  if (paused) return;

  // "Blend" hymns: the old part stays at full volume until the new one is really playing, then they
  // trade places over the held chord. The two always add up to full loudness, so there is no gap.
  if (out && cur.blend) {
    const k = Math.max(0, Math.min(1, (clock(player) - plan[seg][0]) / cur.blend));
    const give = Math.max(0, Math.min(1, out.late - clock(out.p)));
    if (player.isMuted()) player.unMute();
    lastV = 100 * Math.sin(Math.PI / 2 * k);
    out.v = 100 * Math.cos(Math.PI / 2 * k) * give;
    player.setVolume(lastV * gain);
    out.p.setVolume(out.v * gain);
    if (k >= 1 || give <= 0) {
      const s = cur.slots.find(x => x.p === out.p);
      out = null;
      hold(s);
    }
    return;
  }

  // The previous part's player, fading out under the new one.
  if (out) {
    const left = out.end - clock(out.p);
    out.v = glide(out.v, left > 0 ? 100 * Math.sin(Math.PI / 2 * Math.min(1, left / XF)) : 0, step);
    out.p.setVolume(out.v * gain);
    if (left <= 0 && out.v <= 1) {
      const s = cur.slots.find(x => x.p === out.p);
      out = null;
      hold(s);
    }
  }

  // Keep quiet until the real video (not an ad) is playing.
  const D = player.getDuration ? player.getDuration() : 0;
  if (!D || Math.abs(D - cur.dur) > 4) {
    player.mute && player.mute();
    status(`<b>${cur.n}. ${cur.title}</b> — loading, or waiting for a silent ad to finish…`);
    return;
  }
  if (player.isMuted()) player.unMute();

  const t = clock(player), [a, b] = plan[seg], last = seg === plan.length - 1;
  if (words) followWords(t);
  const nextUp = !last && !out && cur.slots[seg + 1] && cur.slots[seg + 1].state === "ready" && cur.slots[seg + 1].p !== player;
  if (nextUp && t >= b - (cur.blend ? cur.blend + LEAD : XF)) {
    swap();
    return;
  }

  // Volume: fade in at the start of the part, fade out at its end.
  const fade = !last ? (nextUp ? 0 : MID_FADE) : cur.fade || (cur.hard ? END_FADE : LAST_FADE);
  const left = b - t, since = t - a;
  let v = left < fade ? ease(left / fade) : 100;
  const fin = seg > 0 ? (cur.blend || XF_IN) : START_FADE;
  if (since < fin) v = Math.min(v, ease(since / fin));
  lastV = glide(lastV, Math.max(0, Math.min(100, v)), step);
  player.setVolume(lastV * gain);

  const done = plan.slice(0, seg).reduce((x, s) => x + s[1] - s[0], 0) + Math.max(0, t - a);
  const total = plan.reduce((x, s) => x + s[1] - s[0], 0);
  status(`<b>${cur.n}. ${cur.title}</b> — part ${seg + 1} of ${plan.length} · ${fmt(done)} / ${fmt(total)}`);

  if (t >= b) {
    if (!last) {
      // Next player wasn't ready: jump within this one.
      seg++;
      lastV = 0;
      player.setVolume(0);
      player.seekTo(plan[seg][0], true);
    } else stop(`Finished: ${cur.title}.`);
  }
}

// Stop at once and put the hymn's players back at their first notes.
function stop(msg) {
  clearInterval(timer);
  out = null;
  const h = cur;
  cur = null;
  player = null;
  words = null;
  if (h) for (const s of h.slots) if (s.up && (s.state === "ready" || real(s))) hold(s);
  status(msg || "Stopped.");
}

// Fade out, then stop.
function softStop() {
  if (switching) return;
  if (!cur) {
    stop();
    return;
  }
  const c = cur;
  status(`<b>${c.n}. ${c.title}</b> — fading out…`);
  ramp(0, STOP_FADE, () => { if (cur === c) stop(); });
}

function pause() {
  if (!cur) return;
  paused = !paused;
  if (paused) {
    $("#pause").textContent = "Resume";
    ramp(0, PAUSE_FADE, () => {
      if (paused && player && player.pauseVideo) {
        player.pauseVideo();
        if (out) out.p.pauseVideo();
        if (words) words.p.pauseVideo();
      }
    });
  } else {
    $("#pause").textContent = "Pause";
    gain = 0;
    if (!player || !player.playVideo) return;
    player.setVolume(0);
    player.playVideo();
    if (out) out.p.playVideo();
    if (words) words.p.playVideo();
    ramp(1, PAUSE_FADE);
  }
}


// ---------- Buttons, time boxes and keys ----------

document.addEventListener("click", e => {
  const d = e.target.dataset;
  if (!d) return;
  const h = HYMNS.find(x => x.n == (d.play || d.tune || d.join || d.end || d.reset));
  if (d.play) start(h);
  if (d.tune) $("#h" + h.n).classList.toggle("editing");
  if (d.join && h.words) start(h, [[h.words[1] - 9, h.words[1] + 16]]);
  else if (d.join) start(h, [[Math.max(0, h.segs[0][1] - 7), h.segs[0][1]], [h.segs[1][0], h.segs[1][0] + 16]]);
  if (d.end) {
    const l = h.segs[h.segs.length - 1];
    start(h, [[Math.max(l[0], l[1] - 6), l[1]]]);
  }
  if (d.reset) {
    h.segs = h.def.map(s => s.slice());
    save();
    render();
    if (cur !== h) h.slots.forEach(s => { if (s.state === "ready") hold(s); });
    $("#h" + h.n).classList.add("editing");
  }
});

document.addEventListener("change", e => {
  const d = e.target.dataset;
  if (!d.h) return;
  const h = HYMNS.find(x => x.n == d.h), v = parseFloat(e.target.value);
  if (!isNaN(v)) {
    h.segs[d.i][d.k] = v;
    save();
    if (d.k === "0" && cur !== h && h.slots[d.i].state === "ready") hold(h.slots[d.i]);
    e.target.closest("li").querySelector(".meta").innerHTML = `${meta(h)}`;
  }
});

$("#pause").onclick = pause;
$("#stop").onclick = softStop;
$("#full").onclick = () => {
  const v = $(".vid");
  (v.requestFullscreen ? v.requestFullscreen() : Promise.reject()).catch(() => {});
};

document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  if (e.key >= "1" && e.key <= String(HYMNS.length)) start(HYMNS[e.key - 1]);
  else if (e.key === " ") {
    e.preventDefault();
    pause();
  } else if (e.key === "f" || e.key === "F") $("#full").click();
  else if (e.key === "Escape" && !document.fullscreenElement) softStop();
});

})();
