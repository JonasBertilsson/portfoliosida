// Gemensamt tema: binder ihop start, om och kontakt med videosektionen.
// - Färgljuset i hela sidan följer klippet som är valt i karusellen
// - Rubriken vrids in, om-texten tänds ord för ord, korten lutar mot musen
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const hero = document.querySelector('.hero');
  const heroContent = document.querySelector('.hero__content');
  const aboutText = document.querySelector('.about__text');
  const facts = document.querySelector('.about__facts');
  const sections = Array.from(document.querySelectorAll('.hero, .project, .about, .contact'));

  /* ---------- Ett gemensamt ljus bakom hela sidan ---------- */
  const work = document.querySelector('.work');
  const stage = document.querySelector('.work__stage');
  const aurora = document.querySelector('.work__aurora');
  const grain = document.querySelector('.work__grain');

  const make = (className) => {
    const el = document.createElement('div');
    el.className = className;
    return el;
  };
  const sky = make('sky');
  const light = make('sky__light');
  const shift = make('sky__shift');
  const glow = make('sky__glow');
  sky.setAttribute('aria-hidden', 'true');
  if (aurora) shift.append(aurora);
  light.append(shift, glow);
  sky.append(light);
  if (grain) sky.append(grain);
  document.body.prepend(sky);

  /* ---------- Samma färger som det valda klippet ---------- */
  if (stage) {
    const syncColors = () => {
      ['--c1', '--c2', '--c3'].forEach((name) => {
        const value = stage.style.getPropertyValue(name);
        if (value) [sky, ...sections].forEach((s) => s.style.setProperty(name, value));
      });
    };
    syncColors();
    new MutationObserver(syncColors).observe(stage, { attributes: true, attributeFilter: ['style'] });
  }
  // Korten ska reagera direkt på musen när de väl har landat
  if (facts) {
    const landed = new MutationObserver(() => {
      if (!facts.classList.contains('is-visible')) return;
      landed.disconnect();
      setTimeout(() => facts.classList.add('is-ready'), 1300);
    });
    landed.observe(facts, { attributes: true, attributeFilter: ['class'] });
  }

  if (reduceMotion) return;

  /* ---------- Dela upp text i ord ---------- */
  function splitWords(root) {
    const words = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (!part.trim()) { frag.append(' '); return; }
        const span = document.createElement('span');
        span.className = 'word';
        span.textContent = part;
        span.style.setProperty('--i', words.length);
        words.push(span);
        frag.append(span);
      });
      node.replaceWith(frag);
    });
    return words;
  }

  const title = document.querySelector('.hero__title');
  if (title) splitWords(title);
  const aboutWords = aboutText ? splitWords(aboutText) : [];

  /* ---------- Scroll ---------- */
  let ticking = false;
  function onFrame() {
    ticking = false;
    const vh = window.innerHeight;

    if (hero && heroContent) {
      const out = clamp((window.scrollY / hero.offsetHeight - 0.15) / 0.6, 0, 1);
      heroContent.style.setProperty('--out', out.toFixed(3));
    }

    if (work) {
      // Hur stor del av skärmen videosektionen täcker, 0 till 1
      const r = work.getBoundingClientRect();
      const cover = clamp((Math.min(r.bottom, vh) - Math.max(r.top, 0)) / vh, 0, 1);
      light.style.setProperty('--strength', (0.62 + cover * 0.38).toFixed(3));
    }
    if (aboutWords.length) {
      // Första ordet tänds när texten kommer in, sista när textens slut nått en bit upp
      const r = aboutText.getBoundingClientRect();
      const progress = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.15), 0, 1);
      const soft = 8; // hur många ord som tonas samtidigt
      aboutWords.forEach((word, i) => {
        const o = clamp((progress * (aboutWords.length + soft) - i) / soft, 0, 1);
        word.style.setProperty('--o', (0.2 + o * 0.8).toFixed(2));
      });
    }
  }
  const requestFrame = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onFrame); }
  };
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', requestFrame);
  onFrame();

  if (!canHover) return;

  /* ---------- Musen ----------
     Skenet glider efter musen, och det stora ljuset rör sig lite åt andra
     hållet så att det känns som djup. Vilar helt när musen är still. */
  const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const pos = { x: target.x, y: target.y };
  let moving = false;
  let last = 0;

  function follow(now) {
    // Samma mjuka tempo oavsett skärmens uppdateringsfrekvens
    const dt = Math.min(now - last, 50);
    last = now;
    const k = 1 - Math.exp(-dt / 260);
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;

    const nx = pos.x / window.innerWidth - 0.5;
    const ny = pos.y / window.innerHeight - 0.5;
    glow.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    shift.style.transform = `translate3d(${(nx * -9).toFixed(2)}%, ${(ny * -9).toFixed(2)}%, 0)`;

    if (Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.5) {
      requestAnimationFrame(follow);
    } else {
      moving = false;
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    target.x = e.clientX;
    target.y = e.clientY;
    glow.classList.add('is-on');
    if (!moving) {
      moving = true;
      last = performance.now();
      requestAnimationFrame(follow);
    }
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => glow.classList.remove('is-on'));
  document.querySelectorAll('.about__facts li, .project__shot').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width - 0.5) * 18).toFixed(1)}deg`);
      card.style.setProperty('--rx', `${(((e.clientY - r.top) / r.height - 0.5) * -14).toFixed(1)}deg`);
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    });
  });
})();
