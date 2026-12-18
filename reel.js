// Videosektion: interaktiv karusell.
// - Vanlig scroll nedåt/uppåt påverkar INTE klippen, den scrollar bara sidan
// - Byt klipp med pilknapparna, prickarna, piltangenterna,
//   eller håll ner musknappen på ett klipp och dra åt vänster/höger
// - Klippet i mitten förstoras och sätter färg på bakgrunden. Inget spelas upp automatiskt.
(() => {
  const work = document.getElementById('work');
  const reel = work && work.querySelector('.reel');
  if (!reel) return;

  const items = Array.from(reel.querySelectorAll('.reel__item'));
  const n = items.length;
  if (!n) return;

  const videos = items.map((item) => item.querySelector('video'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // I helskärm ska karusellen ligga helt still, annars kan den byta/pausa klippet
  const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const pad = (v) => String(v).padStart(2, '0');

  // Färgpaletter (guld är din accentfärg), ett set per klipp
  const palettes = [
    ['#C9A24B', '#5B3DF5', '#E4456E'],
    ['#18C3B0', '#2D6BFF', '#C9A24B'],
    ['#FF5A36', '#C9A24B', '#7A2DF5'],
    ['#E4456E', '#3D5BFF', '#18C3B0']
  ];

  /* ---------- Bygg scenen ---------- */
  const stage = document.createElement('div');
  stage.className = 'work__stage';
  while (work.firstChild) stage.appendChild(work.firstChild);
  work.appendChild(stage);

  const aurora = document.createElement('div');
  aurora.className = 'work__aurora';
  aurora.setAttribute('aria-hidden', 'true');
  const layers = palettes.map((pal) => {
    const layer = document.createElement('div');
    layer.className = 'aurora-layer';
    layer.style.setProperty('--a', pal[0]);
    layer.style.setProperty('--b', pal[1]);
    layer.style.setProperty('--c', pal[2]);
    aurora.appendChild(layer);
    return layer;
  });
  const grain = document.createElement('div');
  grain.className = 'work__grain';
  grain.setAttribute('aria-hidden', 'true');
  stage.prepend(aurora, grain);

  items.forEach((item) => item.classList.remove('reveal'));

  reel.tabIndex = 0;
  reel.setAttribute('role', 'region');
  reel.setAttribute('aria-label', 'Videoklipp, byt med pilarna eller dra i sidled');

  /* ---------- Kontroller ---------- */
  const ui = document.createElement('div');
  ui.className = 'reel-ui';
  ui.innerHTML = `
    <button class="reel-ui__btn" type="button" data-dir="-1" aria-label="Föregående klipp">←</button>
    <div class="reel-ui__mid">
      <span class="reel-ui__count" aria-live="polite"><b>01</b> / ${pad(n)}</span>
      <div class="reel-ui__dots"></div>
    </div>
    <button class="reel-ui__btn" type="button" data-dir="1" aria-label="Nästa klipp">→</button>
  `;
  reel.after(ui);

  const hint = document.createElement('p');
  hint.className = 'reel-ui__hint';
  hint.textContent = 'Använd pilarna, eller håll ner musknappen och dra för att byta klipp';
  ui.after(hint);

  const prevBtn = ui.querySelector('[data-dir="-1"]');
  const nextBtn = ui.querySelector('[data-dir="1"]');
  const countEl = ui.querySelector('.reel-ui__count');
  const dotsEl = ui.querySelector('.reel-ui__dots');

  const dots = items.map((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'reel-ui__dot';
    dot.setAttribute('aria-label', `Visa klipp ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    dotsEl.appendChild(dot);
    return dot;
  });

  prevBtn.addEventListener('click', () => goTo(active - 1));
  nextBtn.addEventListener('click', () => goTo(active + 1));

  /* ---------- Navigering ---------- */
  const centerOf = (i) =>
    items[i].offsetLeft + items[i].offsetWidth / 2 - reel.clientWidth / 2;

  // Egen animation: förutsägbar och krockar inte med webbläsarens "snap"
  let anim = 0;
  function animateTo(left) {
    cancelAnimationFrame(anim);
    const from = reel.scrollLeft;
    const dist = left - from;
    if (reduceMotion || Math.abs(dist) < 1) {
      reel.scrollLeft = left;
      reel.classList.remove('is-animating');
      return;
    }
    reel.classList.add('is-animating');
    const t0 = performance.now();
    const dur = clamp(Math.abs(dist) * 0.9, 380, 850);
    const step = (now) => {
      const t = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 3); // easeOutCubic
      reel.scrollLeft = from + dist * e;
      if (t < 1) {
        anim = requestAnimationFrame(step);
      } else {
        reel.scrollLeft = left;
        reel.classList.remove('is-animating');
        programmatic = false;
      }
    };
    anim = requestAnimationFrame(step);
  }

  // Vilket klipp som är valt avgörs direkt av dina klick, oberoende av hur
  // snabbt sidan hinner ritas. "programmatic" = vi animerar själva, så då
  // låter vi inte scrollpositionen skriva över valet.
  let programmatic = false;
  let progTimer = 0;

  function goTo(index) {
    const i = clamp(index, 0, n - 1);
    programmatic = true;
    clearTimeout(progTimer);
    progTimer = setTimeout(() => { programmatic = false; }, 1400);
    setActive(i);
    animateTo(centerOf(i));
  }

  reel.addEventListener('keydown', (e) => {
    if (e.target !== reel) return; // låt videons egna kontroller använda pilarna
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); goTo(active - 1); }
    if (e.key === 'Home')       { e.preventDefault(); goTo(0); }
    if (e.key === 'End')        { e.preventDefault(); goTo(n - 1); }
  });

  /* ---------- Uppspelning ---------- */
  // Inget startar av sig självt. Byter man klipp pausas de andra,
  // så att inte ljudet från ett klipp fortsätter i bakgrunden.
  let active = -1;

  function pauseOthers() {
    videos.forEach((v, i) => {
      if (v && i !== active && !v.paused) v.pause();
    });
  }

  /* ---------- 3D-effekt + aktivt klipp ---------- */
  let ticking = false;

  function update() {
    ticking = false;
    if (isFullscreen()) return;
    const gap = parseFloat(getComputedStyle(reel).columnGap) || 20;
    const center = reel.scrollLeft + reel.clientWidth / 2;

    let best = 0;
    let bestDist = Infinity;

    items.forEach((item, i) => {
      const w = item.offsetWidth;
      const d = (item.offsetLeft + w / 2 - center) / (w + gap); // 0 = mitten
      const a = Math.min(Math.abs(d), 1);

      const rot = reduceMotion ? 0 : -clamp(d, -1, 1) * 26;
      item.style.setProperty('--rot', `${rot.toFixed(2)}deg`);
      item.style.setProperty('--sc', (1 - a * 0.18).toFixed(3));
      item.style.setProperty('--br', (1 - a * 0.4).toFixed(3));
      item.style.setProperty('--sat', (1 - a * 0.45).toFixed(3));

      if (Math.abs(d) < bestDist) {
        bestDist = Math.abs(d);
        best = i;
      }
    });

    // Dragning, styrplatta och touch styr valet via scrollpositionen
    if (!programmatic) setActive(best);
  }

  function setActive(i) {
    if (i === active) return;
    active = i;
    items.forEach((item, k) => item.classList.toggle('is-active', k === active));
    // Bara klippet i mitten har spelarknappar, så att man inte ser knappar som inte går att klicka på
    videos.forEach((v, k) => { if (v) v.controls = k === active; });
    dots.forEach((dot, k) => dot.setAttribute('aria-current', String(k === active)));
    countEl.innerHTML = `<b>${pad(active + 1)}</b> / ${pad(n)}`;
    prevBtn.disabled = active === 0;
    nextBtn.disabled = active === n - 1;

    const palIndex = active % palettes.length;
    layers.forEach((layer, k) => layer.classList.toggle('is-on', k === palIndex));
    const pal = palettes[palIndex];
    stage.style.setProperty('--c1', pal[0]);
    stage.style.setProperty('--c2', pal[1]);
    stage.style.setProperty('--c3', pal[2]);

    pauseOthers();
  }

  // När scrollen (t.ex. sidosvepning på styrplatta) stannat: landa mitt på närmaste klipp
  let settleTimer = 0;
  reel.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (down || isFullscreen() || reel.classList.contains('is-animating') || active < 0) return;
      if (Math.abs(reel.scrollLeft - centerOf(active)) > 2) animateTo(centerOf(active));
    }, 160);
  }, { passive: true });

  /* ---------- Håll ner musknappen och dra ---------- */
  let down = false;
  let dragged = false;
  let startX = 0;
  let startLeft = 0;
  let startActive = 0;
  let dragThreshold = 5;

  reel.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return; // touch svepar redan själv
    if (isFullscreen()) return;
    // På klippet i mitten funkar dragning överallt utom spelarens knappfält längst ner
    const activeVideo = e.target.closest('.is-active video');
    if (activeVideo) {
      const r = activeVideo.getBoundingClientRect();
      if (e.clientY > r.bottom - 64) return;
    }
    // Små handrörelser under ett klick på videon ska inte räknas som dragning
    dragThreshold = activeVideo ? 24 : 5;
    down = true;
    dragged = false;
    startX = e.clientX;
    startLeft = reel.scrollLeft;
    startActive = active;
  });

  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > dragThreshold) {
      cancelAnimationFrame(anim);
      reel.classList.remove('is-animating');
      programmatic = false;
      dragged = true;
      reel.classList.add('is-dragging');
    }
    if (dragged) reel.scrollLeft = startLeft - dx;
  });

  function endDrag(e) {
    if (!down) return;
    down = false;
    if (!dragged) return;

    reel.classList.remove('is-dragging');
    const dx = e && typeof e.clientX === 'number' ? e.clientX - startX : 0;
    let target = active;
    // Ett kort ryck räcker för att byta klipp
    if (target === startActive && Math.abs(dx) > 40) {
      target = clamp(startActive + (dx < 0 ? 1 : -1), 0, n - 1);
    }
    goTo(target);
    setTimeout(() => { dragged = false; }, 60);
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', () => endDrag(null));

  // Efter en dragning ska släppet inte råka starta/pausa videon
  reel.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // Klick på ett sidoklipp flyttar det till mitten
  reel.addEventListener('click', (e) => {
    if (dragged) return;
    const item = e.target.closest('.reel__item');
    if (!item) return;
    const i = items.indexOf(item);
    if (i !== active) goTo(i);
  });

  /* ---------- Start ---------- */
  function init() {
    if (isFullscreen()) return;
    reel.scrollLeft = centerOf(clamp(active, 0, n - 1));
    update();
  }

  init();
  window.addEventListener('load', init);
  window.addEventListener('resize', init);

  // Tillbaka från helskärm: stanna på samma klipp
  function onFullscreenChange() {
    if (isFullscreen()) {
      down = false;
      dragged = false;
      reel.classList.remove('is-dragging');
    } else {
      goTo(active);
    }
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(init);
})();