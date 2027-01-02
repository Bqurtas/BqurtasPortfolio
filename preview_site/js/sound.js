/* =========================================================
   Sound (owner, 2 January 2027): the pen is heard as it writes, the Pen tool clicks like the
   mouse in the hand that draws with it, the drawing is heard as it takes its colour, and every
   card of every room has a sound of its own that suits what it shows. Always on. One button on
   the menu bar (#soundToggle on the dock, #soundToggleM on the phone's bar) turns it off for the
   visit; the next visit begins with its sound again.

   It begins by itself (owner, the same day, for phones too). No browser lets a page be heard before
   the visitor touches it, and no site can change that; so the first sounds are fetched while the page
   is still silent, and the first touch a browser accepts is heard at once: on an iPhone a finger set
   down, also to scroll (offer()); elsewhere a click, a tap or a key, and any finger on the opening
   (css/film.css, touch-action). Where the browser or an app allows more, it begins with the page.

   - main.js (createScene) reports every frame of every scene card to scene(); SCORE says what that
     card sounds like: `loop` is held while its own drawing moves, `at` are the moments of its time
     (0 to 1) where one thing happens, `pin` is heard as the card settles in its place.
   - A scene that knows its moments better says so itself: ctx.cue('click'), ctx.hold('pen').
   - A card that rests (its words fill a small window, so it has no time) is heard once, as it arrives.
   - An article being read aloud, or a film playing with its own sound, silences all of them.
   The recordings are in assets/sound: one-shots with a few takes each, and loops without a seam.
   ========================================================= */
(function siteSound() {
  'use strict';
  const d = document;
  const root = d.documentElement;
  const Context = window.AudioContext || window.webkitAudioContext;
  const KEY = 'bq_sound';   // "off" and when that page was last in sight, once the visitor has turned it off
  const VISIT = 18e5;       // half an hour away ends a visit
  const buttons = ['soundToggle', 'soundToggleM'].map((id) => d.getElementById(id)).filter(Boolean);
  if (!Context || typeof window.fetch !== 'function') {
    buttons.forEach((button) => { button.hidden = true; });
    return;
  }

  /* one-shots: where each take begins in its file and how long it is, in seconds */
  const TAKES = {
    click: ['/assets/sound/click.mp3?v=0', [[.03, .14], [.23, .138], [.428, .078], [.566, .132]]],
    paint: ['/assets/sound/paint.mp3?v=0', [[.03, .86], [.95, .91]]],
    window: ['/assets/sound/window.mp3?v=0', [[.03, .82], [.91, .76]]],
    chime: ['/assets/sound/chime.mp3?v=0', [[.03, 1.99]]],
    open: ['/assets/sound/open.mp3?v=0', [[.03, 1.13]]],
    book: ['/assets/sound/book.mp3?v=0', [[.03, 1.09]]],
    page: ['/assets/sound/page.mp3?v=0', [[.03, 1.12], [1.21, 1.28]]],
    type: ['/assets/sound/type.mp3?v=0', [[.03, .275], [.365, .205], [.63, .215], [.905, .235]]],
    stamp: ['/assets/sound/stamp.mp3?v=0', [[.03, .23], [.32, .455]]],
    shutter: ['/assets/sound/shutter.mp3?v=0', [[.03, .125], [.215, .148]]],
    enter: ['/assets/sound/enter.mp3?v=0', [[.03, .27], [.36, .26], [.68, .32]]],
    swipe: ['/assets/sound/swipe.mp3?v=0', [[.03, .31], [.4, .34], [.8, .37], [1.23, .36]]],
    photo: ['/assets/sound/photo.mp3?v=0', [[.03, .27], [.36, .405]]],
    dial: ['/assets/sound/dial.mp3?v=0', [[.03, .48], [.57, .44], [1.07, .46], [1.59, .46]]],
    bell: ['/assets/sound/bell.mp3?v=0', [[.03, 2.6]]],
    lock: ['/assets/sound/lock.mp3?v=0', [[.03, .63]]],
    lamp: ['/assets/sound/lamp.mp3?v=0', [[.03, 1.16]]],
    drop: ['/assets/sound/drop.mp3?v=0', [[.03, .46], [.55, .38]]],
    plunge: ['/assets/sound/plunge.mp3?v=0', [[.03, .42], [.51, .55]]],
    zoom: ['/assets/sound/zoom.mp3?v=0', [[.03, 1], [1.09, 1.05]]],
    flap: ['/assets/sound/flap.mp3?v=0', [[.03, .3], [.39, .3], [.75, .31], [1.12, .3]]],
    clap: ['/assets/sound/clap.mp3?v=0', [[.03, .345], [.435, .335], [.83, .345]]],
    tile: ['/assets/sound/tile.mp3?v=0', [[.03, .33], [.42, .35]]],
    newspaper: ['/assets/sound/newspaper.mp3?v=0', [[.03, 1.15], [1.24, 1.2]]],
    envelope: ['/assets/sound/envelope.mp3?v=0', [[.03, .65], [.74, .65]]],
    pop: ['/assets/sound/pop.mp3?v=0', [[.03, .215], [.305, .22], [.585, .22]]],
    sent: ['/assets/sound/sent.mp3?v=0', [[.03, .83], [.92, .92]]],
    metal: ['/assets/sound/metal.mp3?v=0', [[.03, 1.23]]],
    tools: ['/assets/sound/tools.mp3?v=0', [[.03, .9]]],
    watch: ['/assets/sound/watch.mp3?v=0', [[.03, .12], [.21, .12], [.39, .12]]],
    chalk: ['/assets/sound/chalk.mp3?v=0', [[.03, 1.57], [1.66, 1.57]]],
    medal: ['/assets/sound/medal.mp3?v=0', [[.03, 1.22]]],
    presscams: ['/assets/sound/presscams.mp3?v=0', [[.03, .29], [.38, .32]]],
    kalimba: ['/assets/sound/kalimba.mp3?v=0', [[.03, 1.835]]],
    seal: ['/assets/sound/seal.mp3?v=0', [[.03, .55], [.64, .6]]],
    sheets: ['/assets/sound/sheets.mp3?v=0', [[.03, 1.68]]],
    letter: ['/assets/sound/letter.mp3?v=0', [[.03, 1.58]]],
    key: ['/assets/sound/key.mp3?v=0', [[.03, .205], [.295, .185], [.54, .17], [.77, .155]]],
    flick: ['/assets/sound/flick.mp3?v=0', [[.03, .36], [.45, .38], [.89, .4]]],
    switch: ['/assets/sound/switch.mp3?v=0', [[.03, .235], [.325, .265]]],
    deal: ['/assets/sound/deal.mp3?v=0', [[.03, .719], [.809, .635]]],
    gather: ['/assets/sound/gather.mp3?v=0', [[.03, .856]]],
    sleeve: ['/assets/sound/sleeve.mp3?v=0', [[.03, .46], [.55, .49]]],
    unroll: ['/assets/sound/unroll.mp3?v=0', [[.03, .98], [1.07, .9]]],
    newyear: ['/assets/sound/newyear.mp3?v=0', [[.03, 2.32]]],
    rocket: ['/assets/sound/rocket.mp3?v=0', [[.03, .492], [.582, .48]]],
    firework: ['/assets/sound/firework.mp3?v=0', [[.03, 2.1], [2.19, 2.1], [4.35, 2]]]
  };
  /* loops: the seconds of one turn (the file carries a margin of the loop's own other end on both sides) */
  const LOOPS = {
    pen: ['/assets/sound/pen.mp3?v=0', 4.97],
    pencil: ['/assets/sound/pencil.mp3?v=0', 3.97],
    shade: ['/assets/sound/shade.mp3?v=0', 4.97],
    brush: ['/assets/sound/brush.mp3?v=0', 2.79],
    air: ['/assets/sound/air.mp3?v=0', 4.85],
    press: ['/assets/sound/press.mp3?v=0', 4.94],
    beads: ['/assets/sound/beads.mp3?v=0', 4.88],
    projector: ['/assets/sound/projector.mp3?v=0', 3.05],
    sand: ['/assets/sound/sand.mp3?v=0', 2.01],
    cards: ['/assets/sound/cards.mp3?v=0', 3.96],
    shelf: ['/assets/sound/shelf.mp3?v=0', 1.7],
    pour: ['/assets/sound/pour.mp3?v=0', 4.88],
    spines: ['/assets/sound/spines.mp3?v=0', 4.95],
    counter: ['/assets/sound/counter.mp3?v=0', 3.1]
  };

  /* The cards, by their id, else their own "…-sheet" class, else their scene's name.
     at: [moment, sound, options]; options.down = only on the way down. also: what the scene itself
     asks for (ctx.cue, ctx.hold), fetched with the card. */
  const SCORE = {
    // Home
    aiBuild: { loop: ['pencil', .015, .34], at: [[.37, 'window'], [.475, 'click'], [.528, 'click'], [.765, 'paint'], [.83, 'paint'], [.85, 'click'], [.935, 'pop', { down: true }]] },
    xray: { loop: ['brush', .05, .9] },
    statement: { pin: 'open' },
    shelves: { loop: ['shelf', .01, .97], pin: 'book' },
    flight: { loop: ['air', .004, .68], also: ['type'] },
    pages: { pin: 'page' },
    orbit: { pin: 'stamp', also: ['book', 'shutter', 'enter'] },
    sites: { pin: 'swipe' },
    index: { pin: 'photo' },
    years: { pin: 'dial', also: ['bell'] },
    figures: { pin: 'lock', also: ['counter'] },
    clients: { pin: 'lamp', at: [[.78, 'lamp']] },
    note: { loop: ['press', .004, .92] },
    talk: { pin: 'drop' },
    signoff: { loop: ['pen', .06, .9] },
    // The Design Room
    dots: { loop: ['beads', .004, .98] },
    gateway: { pin: 'zoom' },
    archiveChart: { loop: ['cards', .004, .88] },
    split: { pin: 'flap' },
    books: { loop: ['spines', .004, .98] },
    posters: { loop: ['pour', 0, 0], rest: 'plunge' },
    films: { loop: ['projector', .004, .98], pin: 'clap' },
    process: { pin: 'switch', also: ['shade'] },
    wall: { pin: 'tile' },
    // The journal
    'blog-index-sheet': { pin: 'newspaper', at: [[.45, 'page', { down: true }]] },
    'blog-subscribe-sheet': { pin: 'envelope' },
    // Designer
    'bio-story-sheet': { pin: 'metal', at: [[.5, 'metal']] },
    'bio-kit-sheet': { pin: 'tools' },
    'bio-record-sheet': { pin: 'watch' },
    'bio-education-sheet': { pin: 'chalk' },
    'bio-service-sheet': { pin: 'gather' },
    'bio-honors-sheet': { pin: 'medal' },
    'bio-press-sheet': { pin: 'presscams', at: [[.18, 'presscams'], [.34, 'presscams'], [.5, 'presscams']] },
    'bio-world-sheet': { rest: 'kalimba' },
    'bio-proof-sheet': { rest: 'seal' },
    'bio-course-sheet': { pin: 'stamp' },
    'bio-connect-sheet': { pin: 'chime' },
    'bio-docs-sheet': { pin: 'sheets' },
    // Contact
    'ink-drops': { rest: 'plunge' },
    'contact-reach-sheet': { loop: ['sand', .04, .84] },
    'contact-pitch-sheet': { pin: 'letter' },
    sign: { loop: ['pen', .02, .6], rest: 'pen' },
    // Behance
    'behance-sheet': { pin: 'flick' }
  };
  /* A room's first page, heard as the visitor walks in */
  const ROOMS = { portfolio: 'beads', blog: 'newspaper', bio: 'shutter', contact: 'plunge', behance: 'swipe' };
  /* The gallery's tabs: each kind of work is heard as the thing it is */
  const TABS = {
    all: 'cards', logo: 'pencil', official: 'stamp', book: 'book', posters: 'unroll', social: 'pop', events: 'lamp',
    stationery: 'envelope', image: 'shutter', video: 'clap', other: 'tools', certificate: 'seal'
  };
  const WARM = ['switch', 'click', 'page', 'key', 'pop'];

  /* ---------- on and off ---------- */
  /* Turned off, it stays off on every page and in every tab of the visit. Nobody is left in silence for
     good by one press: the next visit has its sound by itself (owner, 2 January 2027). */
  const kept = () => { try { return (localStorage.getItem(KEY) || '').split(' '); } catch (error) { return ['']; } };
  const keep = () => { try { localStorage.setItem(KEY, on ? 'on' : `off ${Date.now()}`); } catch (error) { /* this page only */ } };
  const [word, seen] = kept();
  let on = !(word === 'off' && Date.now() - seen < VISIT);
  const show = () => {
    root.dataset.sound = on ? 'on' : 'off';
    buttons.forEach((button) => button.setAttribute('aria-checked', String(on)));
  };
  show();

  /* ---------- the audio graph, built once the browser may play ---------- */
  let ac = null;
  let bus = null;
  const clips = new Map();    // name -> { buffer, ready }
  const held = new Map();     // loops sounding now
  const around = new Set();   // cards on screen or next to it
  const last = new Map();     // name -> when it was last heard
  let voices = 0;
  let quiet = false;          // an article is read aloud, or a film plays with its sound
  /* a phone's small loudspeaker gives back less of every sound */
  const PHONE = Boolean(window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);
  const FULL = PHONE ? 1.4 : 1;
  const awake = () => Boolean(on && ac && ac.state === 'running');
  const asleep = () => on && !awake();   // it waits for the visitor's first press
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  const build = () => {
    ac = new Context({ latencyHint: 'interactive' });
    bus = ac.createGain();
    bus.gain.value = quiet ? 0 : FULL;
    /* several sounds at once never grow past a comfortable level */
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 10;
    limiter.attack.value = .003;
    limiter.release.value = .18;
    bus.connect(limiter);
    limiter.connect(ac.destination);
    ac.addEventListener?.('statechange', begun);
    share();
  };
  /* Safari: left to itself it keeps sounds like these silent on every iPhone whose silent switch is on.
     They are always on, so they play as a film does; only the button turns them off. */
  const share = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (error) { /* not offered */ }
  };
  let warm = false;
  let waiting = null;   // asked for while the page was still silent: [sound, options, when], no `when` for a card at rest
  function begun() {
    if (!awake()) return;
    retire();
    if (!warm) {
      warm = true;
      WARM.forEach(load);
      around.forEach(prepare);
    }
    /* the press that woke it is heard, and so is the card the visitor is standing on */
    const [name, options, when] = waiting || [];
    waiting = null;
    if (name && !(performance.now() - when > 1500)) cue(name, { ...options, late: 1500 });
  }
  const start = () => {
    if (!on) return;
    try {
      if (!ac) build();
      if (ac.state === 'running') begun();
      else ac.resume()?.then(begun, () => {});
    } catch (error) { /* no audio device: the page stays silent */ }
  };
  /* The files of the first press are here before it: on a phone's line a sound fetched only when it is
     wanted came too late, and the press that woke the page was not heard at all. */
  const files = new Map();    // name -> its bytes, here or on their way
  const fetched = (name) => {
    const known = files.get(name);
    if (known) return known;
    const file = fetch((TAKES[name] || LOOPS[name])[0])
      .then((response) => { if (!response.ok) throw new Error('sound-unavailable'); return response.arrayBuffer(); });
    /* offline for a moment: asked again a little later, not on every frame */
    file.catch(() => { setTimeout(() => files.delete(name), 15000); });
    files.set(name, file);
    return file;
  };
  const load = (name) => {
    const known = clips.get(name);
    if (known) return known;
    const clip = { buffer: null, ready: null };
    clip.ready = fetched(name)
      .then((bytes) => new Promise((done, fail) => { ac.decodeAudioData(bytes, done, fail); }))
      .then((buffer) => { clip.buffer = buffer; });
    clip.ready.catch(() => { setTimeout(() => { clips.delete(name); files.delete(name); }, 15000); });
    clips.set(name, clip);
    return clip;
  };
  /* recordings that a moment close by will need: opened now, or as soon as the page may be heard */
  let early = false;          // the page is on the screen: the first sounds may be fetched
  const ready = (names) => {
    if (awake() || hands) { names.forEach(load); return; }
    WARM.push(...names);
    if (early) names.forEach(fetched);
  };
  const needs = (score) => [score.pin, score.rest, score.loop?.[0], ...(score.at || []).map((mark) => mark[1]), ...(score.also || [])].filter(Boolean);
  const prepare = (score) => needs(score).forEach(load);

  /* ---------- one sound ---------- */
  const play = (name, clip, { n, rate = 1, gain = 1, tuned = false, pan = 0 } = {}) => {
    if (quiet || voices > 13) return;
    if (!awake()) { if (hands) give(name, clip.buffer); return; }
    const takes = TAKES[name][1];
    /* never the same take twice running, and never quite the same twice */
    let take = Number.isInteger(n) ? n % takes.length : Math.floor(Math.random() * takes.length);
    if (!Number.isInteger(n) && takes.length > 1 && take === clip.take) take = (take + 1) % takes.length;
    clip.take = take;
    const source = ac.createBufferSource();
    const level = ac.createGain();
    source.buffer = clip.buffer;
    source.playbackRate.value = rate * (tuned ? 1 : 1 + (Math.random() - .5) * .07);
    level.gain.value = gain * (.86 + Math.random() * .2);
    source.connect(level);
    const side = pan && ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (side) { side.pan.value = clamp(pan, -1, 1); level.connect(side); side.connect(bus); } else level.connect(bus);
    voices += 1;
    source.onended = () => { voices -= 1; level.disconnect(); side?.disconnect(); };
    source.start(0, takes[take][0], takes[take][1]);
  };
  const again = (name, { gap = .06 } = {}) => {
    const now = performance.now();
    if (now - (last.get(name) ?? -9e3) < gap * 1000) return true;
    last.set(name, now);
    return false;
  };
  /* options: n (which take), rate, gain, tuned (the exact pitch), pan (-1 left, 1 right), gap (seconds
     before the same sound may be heard again), late (ms a sound still on its way may arrive after its moment) */
  const cue = (name, options = {}) => {
    if (!awake() && !handy()) { if (on) waiting = [name, options, performance.now()]; return; }
    if (!awake()) waiting = null;
    if (quiet) return;
    if (LOOPS[name]) {
      /* a loop told once, as a card comes into its place: a breath of it */
      const asked = performance.now();
      if (!hold(name, .7, 0, .7)) load(name).ready.then(() => { if (performance.now() - asked < (options.late ?? 280)) hold(name, .7, 0, .7); }, () => {});
      return;
    }
    if (!TAKES[name]) return;
    if (again(name, options)) return;
    const clip = load(name);
    if (clip.buffer) { play(name, clip, options); return; }
    const asked = performance.now();
    clip.ready.then(() => { if (performance.now() - asked < (options.late ?? 280)) play(name, clip, options); }, () => {});
  };

  /* ---------- a sound held while something moves ---------- */
  let sweeper = 0;
  const release = (voice, name) => {
    held.delete(name);
    try { voice.source.stop(); } catch (error) { /* already over */ }
    voice.level.disconnect();
  };
  const sweep = () => {
    held.forEach((voice, name) => { if (ac.currentTime - voice.until > .6) release(voice, name); });
    if (held.size) return;
    clearInterval(sweeper);
    sweeper = 0;
  };
  /* level 0 to 1; without one it follows the pace (card heights a second). It fades by itself a
     moment after the last call, so whatever moves only has to say so on every frame it moves. */
  function hold(name, level, pace = 0, tail = .16) {
    if (!LOOPS[name] || quiet || !(awake() || handy())) return false;
    const goal = clamp(level ?? clamp(Math.abs(pace) / 1.15, 0, 1) ** .55, 0, 1);
    if (!awake()) return grip(name, goal, tail);
    const clip = load(name);
    if (!clip.buffer || goal < .05) return Boolean(clip.buffer);
    const now = ac.currentTime;
    let voice = held.get(name);
    if (!voice) {
      const seconds = LOOPS[name][1];
      const lead = Math.max(0, (clip.buffer.duration - seconds) / 2);
      const source = ac.createBufferSource();
      const gain = ac.createGain();
      source.buffer = clip.buffer;
      source.loop = true;
      source.loopStart = lead;
      source.loopEnd = lead + seconds;
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(bus);
      source.start(0, lead + Math.random() * seconds);
      voice = { source, level: gain, goal: -1, until: 0 };
      held.set(name, voice);
      if (!sweeper) sweeper = setInterval(sweep, 400);
    }
    /* a frame that changes nothing writes nothing */
    if (voice.until - now > .09 && Math.abs(goal - voice.goal) < .04 && tail <= .16) return true;
    voice.goal = goal;
    voice.until = now + tail;
    voice.level.gain.cancelScheduledValues(now);
    voice.level.gain.setTargetAtTime(goal, now, .05);
    voice.level.gain.setTargetAtTime(0, now + tail, .07);
    voice.source.playbackRate.setTargetAtTime(.94 + .13 * goal, now, .12);
    return true;
  }

  /* ---------- an iPhone before its first tap ----------
     Safari opens the graph above only for a tap, but lets an <audio> element start the moment a finger
     is set down, before it knows whether that finger will scroll. So until the tap comes the same
     recordings are played by a few of those, and the tap hands over to the graph. A browser that
     refuses them (Android's wait for the tap) is not asked again. */
  let hands = null;           // the elements a finger has opened; false where they are refused or no longer needed
  let told = false;           // one of them has been heard
  let keeper = 0;
  const busy = new Map();     // an element -> until when it plays
  const cuts = new Map();     // name -> the address of its first take, or of one turn of a loop
  /* one piece of a recording as a file of its own: an iPhone gives an element no volume and no exact end */
  const cut = (channels, rate, from, seconds, gain) => {
    const first = Math.round(from * rate);
    const count = Math.max(1, Math.min(Math.round(seconds * rate), channels[0].length - first));
    const wide = channels.length * 2;
    const view = new DataView(new ArrayBuffer(44 + count * wide));
    const word = (at, text) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
    word(0, 'RIFF'); view.setUint32(4, 36 + count * wide, true); word(8, 'WAVEfmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels.length, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * wide, true); view.setUint16(32, wide, true);
    view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, count * wide, true);
    channels.forEach((data, c) => {
      for (let i = 0; i < count; i += 1) view.setInt16(44 + i * wide + c * 2, clamp(data[first + i] * gain, -1, 1) * 32767, true);
    });
    return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
  };
  const piece = (name, buffer) => {
    if (!cuts.has(name)) {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
      const turn = LOOPS[name]?.[1];
      const [from, seconds] = turn ? [Math.max(0, (buffer.duration - turn) / 2), turn] : TAKES[name][1][0];
      cuts.set(name, cut(channels, buffer.sampleRate, from, seconds, FULL * (turn ? .6 : .9)));
    }
    return cuts.get(name);
  };
  const give = (name, buffer) => {
    const now = performance.now();
    const loop = Boolean(LOOPS[name]);
    const hand = hands.find((one) => !(busy.get(one) > now));
    if (!hand) return null;
    busy.set(hand, loop ? Infinity : now + TAKES[name][1][0][1] * 1000 + 300);
    hand.loop = loop;
    hand.src = piece(name, buffer);
    hand.play()?.catch(() => {});
    told = true;
    return hand;
  };
  /* Whether this moment is theirs: a real tap opens the graph an instant later, and is heard there. */
  const handy = () => Boolean(on && hands && !navigator.userActivation?.isActive);
  const gripped = new Map();  // loops they are holding
  const loosen = (all) => {
    gripped.forEach((grasp, name) => { if (all === true || performance.now() > grasp.until) { grasp.hand.pause(); busy.delete(grasp.hand); gripped.delete(name); } });
    if (gripped.size) return;
    clearInterval(keeper);
    keeper = 0;
  };
  function grip(name, goal, tail) {
    const { buffer } = load(name);
    if (!buffer || goal < .15) return Boolean(buffer);
    let grasp = gripped.get(name);
    if (!grasp) {
      const hand = give(name, buffer);
      if (!hand) return true;
      grasp = { hand };
      gripped.set(name, grasp);
      keeper = keeper || setInterval(loosen, 60);
    }
    grasp.until = performance.now() + Math.max(tail, .2) * 1000;
    return true;
  }
  const offer = () => {
    if (hands !== null || awake() || typeof window.Audio !== 'function') return;
    const silence = cut([new Float32Array(480)], 48000, 0, .01, 0);
    hands = Array.from({ length: 5 }, () => new window.Audio(silence));
    hands.forEach((hand) => hand.play()?.catch((error) => { if (error.name !== 'AbortError') hands = false; }));
    setTimeout(() => { if (hands) [...WARM, ...[...around].flatMap(needs)].forEach(load); }, 30);
    /* a finger that neither taps nor moves a card: what the visitor is standing on is heard */
    setTimeout(() => {
      if (!waiting || !handy()) return;
      const [name, options] = waiting;
      waiting = null;
      cue(name, { ...options, late: 1500 });
    }, 220);
  };
  /* The graph is open, or the sound is off: nothing new is given to them. */
  const retire = () => {
    if (!hands) return;
    loosen(true);
    if (!on) hands.forEach((hand) => hand.pause());
    hands = false;
    told = false;
    setTimeout(() => { cuts.forEach((address) => URL.revokeObjectURL(address)); cuts.clear(); }, 4000);
  };

  /* ---------- the cards ---------- */
  const cards = new WeakMap();
  const cardOf = (sheet, name) => {
    let card = cards.get(sheet);
    if (!card) {
      const own = [...sheet.classList].find((part) => SCORE[part]);
      card = { score: SCORE[sheet.id] || SCORE[own] || SCORE[name] || {}, p: null, rising: false };
      cards.set(sheet, card);
    }
    return card;
  };
  const near = (score, here) => {
    if (!here) { around.delete(score); return; }
    if (around.has(score)) return;
    around.add(score);
    if (awake() || hands) prepare(score);
  };
  /* one frame of a card: { p, pace, active }, or null once it is out of sight */
  const scene = (sheet, name, frame) => {
    const card = cardOf(sheet, name);
    const { score } = card;
    near(score, Boolean(frame));
    if (!frame || !frame.active) {
      card.p = null;
      card.rising = Boolean(frame);
      return;
    }
    const { p, pace } = frame;
    const from = card.p;
    card.p = p;
    if (from === null) {
      if (!awake()) waiting = null;
      if (card.rising && p < .5 && score.pin) cue(score.pin, { gap: .5 });
      card.rising = false;
      return;
    }
    if (p === from) return;
    const [loop, begin, end] = score.loop || [];
    if (loop && p > begin && p < end) hold(loop, undefined, pace);
    const crossed = (score.at || []).filter(([at, , options]) => (from < at && p >= at) || (!options?.down && from >= at && p < at));
    /* thrown past half the card (a jump, a fling): only where it lands is heard */
    (crossed.length > 3 ? crossed.slice(-1) : crossed).forEach(([, sound, options]) => cue(sound, options));
  };
  /* a card with no time of its own, as it comes into its place */
  const arrive = (sheet, name) => {
    const { score } = cardOf(sheet, name);
    const sound = score.rest || score.pin || score.at?.[0][1] || score.loop?.[0];
    if (!sound) return;
    if (awake() || hands) cue(sound, { gap: .5, late: 900 });
    else waiting = [sound, { gap: .5 }];
  };
  d.addEventListener('bq:route', (event) => {
    const sound = ROOMS[event.detail?.room];
    if (sound) cue(sound, { gap: .5, late: 1200 });
  });

  /* ---------- silence for a voice ---------- */
  let reading = false;
  const films = new Set();
  const settle = () => {
    const wanted = reading || films.size > 0;
    if (wanted === quiet) return;
    quiet = wanted;
    bus?.gain.setTargetAtTime(quiet || !on ? 0 : FULL, ac.currentTime, .06);
  };
  const film = ({ target: media }) => {
    if (!(media instanceof HTMLMediaElement)) return;
    if (!media.paused && !media.ended && !media.muted && media.volume > 0) {
      films.add(media);
      /* Asked of the film itself too: closing its window takes it out of the page as it plays, where the
         document no longer hears it stop, and the whole site stayed silent until it was loaded again. */
      ['pause', 'emptied'].forEach((type) => media.addEventListener(type, film));
    } else films.delete(media);
    settle();
  };
  ['play', 'playing', 'pause', 'ended', 'emptied', 'volumechange'].forEach((type) => d.addEventListener(type, film, true));
  const hush = (value) => { reading = Boolean(value); settle(); };

  /* ---------- the visitor's hand ---------- */
  /* The press that wakes the sound may be the button's own: whoever presses it in a silent page
     wants to hear it, so that press confirms the sound instead of turning it off. */
  let waking = false;
  /* Back from a call, Siri or a locked screen, an iPhone may call the sound running while its clock stands
     still. At the next press a clock that has not moved since the last one is given up, and a new one built. */
  let clock = null;
  const stopped = () => {
    const before = clock;
    clock = ac?.state === 'running' ? { ac, at: performance.now(), time: ac.currentTime } : null;
    return Boolean(clock && before?.ac === ac && clock.at - before.at > 500 && clock.time === before.time);
  };
  const renew = () => {
    const old = ac;
    ac = bus = clock = null;
    voices = 0;
    held.clear();
    last.clear();
    old.close?.()?.catch?.(() => {});
  };
  const touched = ({ type }) => {
    const down = type === 'pointerdown' || type === 'keydown';
    if (down && on && stopped()) renew();
    const silent = on && !awake();
    if (down || silent) waking = silent && !told;
    if (silent) start();
    if (silent && type === 'touchstart') offer();
    if (type === 'click') setTimeout(() => { waking = false; });   // once the button itself has heard it
  };
  ['pointerdown', 'touchstart', 'pointerup', 'mousedown', 'touchend', 'keydown', 'click'].forEach((type) => d.addEventListener(type, touched, { capture: true, passive: true }));
  const set = (value) => {
    on = Boolean(value);
    keep();
    if (on) {
      share();
      start();
      bus?.gain.cancelScheduledValues(ac.currentTime);
      bus?.gain.setTargetAtTime(quiet ? 0 : FULL, ac.currentTime, .02);
      cue('switch', { n: 0, late: 1500 });
    } else if (bus) {
      retire();
      bus.gain.setTargetAtTime(0, ac.currentTime, .05);
      setTimeout(() => { if (!on) { held.forEach(release); ac.suspend?.(); share(); } }, 400);
    }
    show();
  };
  buttons.forEach((button) => button.addEventListener('click', () => {
    if (on && waking) { waking = false; ac?.resume?.()?.then(() => cue('switch', { n: 0, late: 1500 }), () => {}); return; }
    set(!on);
  }));
  /* Everything under the hand, wherever it stands: the first line that fits is heard at the press.
     Those of the first line speak for themselves, where the thing they do happens. */
  const TOUCH = [
    ['#soundToggle, #soundToggleM, #rdListen, [data-film-name], .tab[data-filter], .card--photo, .bh-card-link, #lbOverlay button, .bhv-close, .bhv-side, .reader-back, .reader-close, #dash', ''],
    ['#themeToggle, #themeToggleM', 'switch'],
    ['#menuToggle, #railMenu, #mobileMenuClose, #latestClose', 'swipe'],
    ['#railLatest, #railLatestM', 'bell', { gain: .6 }],
    ['#railChat, #railChatM, #chatMin, #socialCurrentBtn, #socialPopBtn, .reader-like, #rdLikeBar', 'pop'],
    ['#langCurrentBtn, #langPopBtn, .lang-opt, .mobile-lang', 'type'],
    ['.share-page-btn, .reader-share, #rdShareBar', 'sent'],
    ['#toTop, .reader-top', 'zoom'],
    ['#loadMoreBtn', 'deal'],
    ['#loadLessBtn, #loadCollapseBtn', 'gather'],
    ['#blogPrev, #blogNext', 'page'],
    ['.reader-more-nav', 'flick'],
    ['[data-reader-size]', 'key'],
    ['[data-recent-filter]', 'tile'],
    ['[data-recent-go], [data-recent-edition], [data-recent-member], [data-recent-step], .film-folio-btn, .index-row', 'photo'],
    ['a[href], button, [role="button"], summary', 'click', { gain: .7 }]
  ];
  const meant = (target) => (target?.closest ? TOUCH.find(([selector]) => target.closest(selector)) : null);
  /* seen on the way down: a control that keeps its press to itself is heard too */
  d.addEventListener('click', (event) => {
    /* a press the page repeats by itself, after fetching what it needs, is still the visitor's */
    const [, sound, options] = ((event.isTrusted || navigator.userActivation?.isActive) && meant(event.target)) || [];
    if (sound) cue(sound, { late: 900, ...options });
  }, true);
  /* a hand coming near fetches what it is about to hear */
  d.addEventListener('pointerover', (event) => {
    if (!awake()) return;
    const sound = TABS[event.target?.closest?.('.tab')?.dataset.filter] || meant(event.target)?.[1];
    if (sound) load(sound);
  }, { passive: true });
  const tab = (kind) => {
    cue(TABS[kind] || 'tile', { late: 900 });
    setTimeout(ready, 700, Object.values(TABS));   // whoever opens one tab opens another
  };
  /* letters typed into a letter, a comment, a question */
  d.addEventListener('input', (event) => {
    if (event.target?.matches?.(':is(#contact, .reader-comment-form, #chatForm, .blog-subscribe-sheet, .footer) :is(input, textarea)')) cue('key', { gap: .035, gain: .7 });
  });

  /* ---------- away and back ---------- */
  d.addEventListener('visibilitychange', () => {
    if (d.hidden && !on && kept()[0] === 'off') keep();   // the visit goes on from here
    if (!ac) return;
    if (d.hidden) { held.forEach(release); loosen(true); ac.suspend?.(); } else if (on) start();
  });
  /* Asked at once, before any touch, on every phone and computer: only the browser knows whether this page
     may be heard already (the visitor or an app has allowed it, or a press on another page of the site led
     here), and it says so by playing. */
  if (on) (window.requestIdleCallback || setTimeout)(start);
  /* What the first press may ask for, as soon as the page is on the screen: on a phone's line its pictures
     take ten seconds more, and nobody waits that long to press. Not at a low priority: these small files
     would stand behind all those pictures, and a press meanwhile would wait with them. */
  setTimeout(() => {
    early = on && !navigator.connection?.saveData;
    if (early) [...WARM, ...[...around].flatMap(needs)].forEach(fetched);
  }, 700);

  window.__bqSound = { cue, hold, scene, arrive, tab, ready, hush, set, awake, asleep };
})();
