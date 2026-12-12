// ============================================================
//  TIME MACHINE PORTAL — portal.js
//  Tap the swirling portal to travel back in time and flip
//  through classic TV shows on an old-fashioned TV set.
// ============================================================

(function () {
  // --- The TV guide: shows for each decade ---
  // bw: true shows the channel in black & white, like old TVs.
  const DECADES = {
    '1950s': {
      bw: true,
      color: '#555',
      shows: [
        { emoji: '❤️', title: 'I Love Lucy', years: '1951 – 1957',
          fact: 'Lucy and Ricky got into silly trouble every week. The chocolate factory episode is one of the most famous TV scenes ever!' },
        { emoji: '🤠', title: 'The Howdy Doody Show', years: '1947 – 1960',
          fact: 'A freckle-faced puppet cowboy named Howdy Doody, with Buffalo Bob and a live audience of kids called the "Peanut Gallery".' },
        { emoji: '🐭', title: 'The Mickey Mouse Club', years: '1955 – 1959',
          fact: 'Kids called "Mouseketeers" sang, danced and wore mouse-ear hats. M-I-C... K-E-Y... M-O-U-S-E!' },
      ],
    },
    '1960s': {
      bw: false,
      color: '#c2185b',
      shows: [
        { emoji: '🍌', title: 'The Banana Splits Adventure Hour', years: '1968 – 1970',
          fact: 'A goofy rock band of four costumed animal friends — Fleegle, Bingo, Drooper and Snorky — who rode around in little buggies called Banana Buggies. Their famous song: "One banana, two banana, three banana, four... Tra la la, la la la la!"' },
        { emoji: '🦕', title: 'The Flintstones', years: '1960 – 1966',
          fact: 'A modern Stone Age family! Fred yells "Yabba Dabba Doo!" and drives a car powered by his feet.' },
        { emoji: '🚀', title: 'The Jetsons', years: '1962 – 1963',
          fact: 'A family living in the future with flying cars, a robot maid named Rosie, and a dog named Astro.' },
        { emoji: '🏝️', title: "Gilligan's Island", years: '1964 – 1967',
          fact: 'Seven people went on a "three-hour tour" and got stuck on a desert island. They never did get off!' },
        { emoji: '👻', title: 'Scooby-Doo, Where Are You!', years: '1969 – 1970',
          fact: 'A talking Great Dane and his friends solve spooky mysteries in the Mystery Machine van. Scooby Snacks!' },
      ],
    },
    '1970s': {
      bw: false,
      color: '#ef6c00',
      shows: [
        { emoji: '🔤', title: 'Sesame Street', years: '1969 – today',
          fact: 'Big Bird, Elmo, Cookie Monster and friends teach letters and numbers. Still on TV over 50 years later!' },
        { emoji: '📚', title: 'Schoolhouse Rock!', years: '1973 – 1985',
          fact: 'Short cartoon songs that taught math, grammar and history — like "Conjunction Junction, what\'s your function?"' },
        { emoji: '👨‍👩‍👧‍👦', title: 'The Brady Bunch', years: '1969 – 1974',
          fact: 'A big blended family with six kids. Its opening showed everyone in a tic-tac-toe grid of squares.' },
        { emoji: '🍔', title: 'Happy Days', years: '1974 – 1984',
          fact: 'A show set in the 1950s starring the super-cool Fonzie, who could turn on the jukebox with one bump. "Aaaay!"' },
      ],
    },
    '1980s': {
      bw: false,
      color: '#6a1b9a',
      shows: [
        { emoji: '🍄', title: 'The Smurfs', years: '1981 – 1989',
          fact: 'Little blue creatures who live in mushroom houses and hide from the wizard Gargamel.' },
        { emoji: '🐢', title: 'Teenage Mutant Ninja Turtles', years: '1987 – 1996',
          fact: 'Four pizza-loving turtle brothers named after famous artists fight bad guys from the sewers. Cowabunga!' },
        { emoji: '🦆', title: 'DuckTales', years: '1987 – 1990',
          fact: 'Scrooge McDuck and his three nephews go on treasure hunts. "Woo-oo!"' },
        { emoji: '🎀', title: "Pee-wee's Playhouse", years: '1986 – 1990',
          fact: 'A wacky playhouse with a talking chair and a "secret word" — when someone said it, everyone screamed!' },
      ],
    },
    '1990s': {
      bw: false,
      color: '#00838f',
      shows: [
        { emoji: '👶', title: 'Rugrats', years: '1991 – 2004',
          fact: 'Tommy Pickles and his baby friends go on big adventures — all while the grown-ups aren\'t looking.' },
        { emoji: '🦖', title: 'Mighty Morphin Power Rangers', years: '1993 – 1996',
          fact: 'Five teenagers with colorful suits and giant robot dinosaurs called Zords. "It\'s Morphin\' Time!"' },
        { emoji: '⚡', title: 'Pokémon', years: '1998 – today (in the USA)',
          fact: 'Ash and Pikachu travel the world trying to "catch \'em all!"' },
        { emoji: '📖', title: 'Arthur', years: '1996 – 2022',
          fact: 'An aardvark named Arthur, his family and friends. "Having fun isn\'t hard, when you\'ve got a library card!"' },
      ],
    },
  };

  const DECADE_NAMES = Object.keys(DECADES);
  let decade = '1960s';   // the portal drops you in the 60s first — Banana Splits time!
  let channel = 0;
  let staticTimer = null;

  // --- Build the portal button and the time machine overlay ---
  document.body.insertAdjacentHTML('beforeend', `
    <div id="portalLabel">Time Machine Portal</div>
    <button id="portalBtn" aria-label="Open the time machine portal"></button>

    <div id="timeMachine" role="dialog" aria-label="Time machine TV">
      <div id="warp"></div>
      <div id="warpText">Travelling back in time...</div>
      <button id="portalHome">⏩ Back to Today</button>

      <div id="tvSet">
        <div id="tvScreen">
          <canvas id="tvStatic" width="160" height="120"></canvas>
          <div id="showCard">
            <div id="showEmoji"></div>
            <div id="showDecade"></div>
            <div id="showTitle"></div>
            <div id="showYears"></div>
            <div id="showFact"></div>
            <a id="showLink" target="_blank" rel="noopener">▶ Watch clips</a>
          </div>
        </div>

        <div id="tvPanel">
          <div class="panel-title">Pick a decade</div>
          ${DECADE_NAMES.map(d => `<button class="decade-btn" data-decade="${d}">${d}</button>`).join('')}
          <div class="panel-title">Channel</div>
          <div class="tv-knob-row">
            <button class="tv-knob" id="chDown" aria-label="Previous channel">◀</button>
            <button class="tv-knob" id="chUp"   aria-label="Next channel">▶</button>
          </div>
          <div id="channelNum"></div>
        </div>
      </div>
    </div>
  `);

  const $ = id => document.getElementById(id);
  const tm = $('timeMachine');
  const staticCanvas = $('tvStatic');
  const sctx = staticCanvas.getContext('2d');

  // --- TV static "snow" between channels ---
  function drawStatic() {
    const img = sctx.createImageData(staticCanvas.width, staticCanvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);
  }

  function flashStatic(then) {
    clearInterval(staticTimer);
    staticCanvas.classList.add('on');
    staticTimer = setInterval(drawStatic, 40);
    setTimeout(() => {
      then();
      clearInterval(staticTimer);
      staticCanvas.classList.remove('on');
    }, 350);
  }

  // --- Show the current channel on the TV ---
  function showChannel() {
    const d = DECADES[decade];
    const show = d.shows[channel];
    $('showEmoji').textContent  = show.emoji;
    $('showDecade').textContent = `📺 NOW SHOWING — THE ${decade.toUpperCase()}`;
    $('showTitle').textContent  = show.title;
    $('showYears').textContent  = `On TV: ${show.years}`;
    $('showFact').textContent   = show.fact;
    $('showLink').href = 'https://www.youtube.com/results?search_query=' +
      encodeURIComponent(show.title + ' intro');
    $('showCard').style.background =
      `radial-gradient(circle at 50% 40%, ${d.color} 0%, #111 85%)`;
    $('showCard').classList.toggle('bw', d.bw);
    $('channelNum').textContent = `Channel ${channel + 1} of ${d.shows.length}`;
    document.querySelectorAll('.decade-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.decade === decade));
  }

  function tune(newDecade, newChannel) {
    flashStatic(() => {
      decade = newDecade;
      const count = DECADES[decade].shows.length;
      channel = (newChannel + count) % count;
      showChannel();
    });
  }

  // --- Open / close the portal ---
  $('portalBtn').addEventListener('click', () => {
    decade = '1960s';
    channel = 0;          // The Banana Splits!
    showChannel();
    tm.classList.remove('arrived');
    tm.classList.add('open', 'warping');
    setTimeout(() => {
      tm.classList.remove('warping');
      tm.classList.add('arrived');
      flashStatic(() => {});
    }, 1400);
  });

  $('portalHome').addEventListener('click', () => {
    tm.classList.remove('open', 'arrived', 'warping');
  });

  document.addEventListener('keydown', e => {
    if (!tm.classList.contains('open')) return;
    if (e.key === 'Escape')     $('portalHome').click();
    if (e.key === 'ArrowRight') tune(decade, channel + 1);
    if (e.key === 'ArrowLeft')  tune(decade, channel - 1);
  });

  // --- TV controls ---
  $('chUp').addEventListener('click',   () => tune(decade, channel + 1));
  $('chDown').addEventListener('click', () => tune(decade, channel - 1));
  document.querySelectorAll('.decade-btn').forEach(b =>
    b.addEventListener('click', () => tune(b.dataset.decade, 0)));
})();
