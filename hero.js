// Startvideon: spelas i loop med ljud, och kan pausas och tystas.
// Webbläsare stoppar ofta ljud på en sida man inte har klickat på. Då startar
// videon tyst, och ljudet slås på vid besökarens första klick eller tangenttryck.
(() => {
  const video = document.querySelector('.hero__video');
  const playBtn = document.querySelector('[data-hero="play"]');
  const soundBtn = document.querySelector('[data-hero="sound"]');
  if (!video || !playBtn || !soundBtn) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const speaker = 'M4 9v6h4l5 4V5L8 9H4z';
  const icons = {
    play: icon('M7 4.5v15l12-7.5z'),
    pause: icon('M6 5h4v14H6zM14 5h4v14h-4z'),
    on: icon(`${speaker}M16 8.5a5 5 0 0 1 0 7zM16 4.2v2.1a6.5 6.5 0 0 1 0 11.4v2.1a8.5 8.5 0 0 0 0-15.6z`),
    off: icon(`${speaker}M21.5 9.9l-1.4-1.4-2.1 2.1-2.1-2.1-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1z`)
  };

  let wantPlay = !reduceMotion; // vad besökaren har valt
  let wantSound = true;
  let inView = true;

  function set(btn, svg, label, text = '') {
    btn.innerHTML = svg + (text && `<span>${text}</span>`);
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }

  function render() {
    const blocked = wantSound && video.muted;
    set(playBtn, wantPlay ? icons.pause : icons.play, wantPlay ? 'Pausa videon' : 'Spela videon');
    set(soundBtn, video.muted ? icons.off : icons.on, video.muted ? 'Slå på ljudet' : 'Stäng av ljudet',
      blocked ? 'Klicka för ljud' : '');
    soundBtn.classList.toggle('is-waiting', blocked);
  }

  async function sync() {
    if (!wantPlay || !inView || document.hidden) {
      video.pause();
      render();
      return;
    }
    video.muted = !wantSound;
    try {
      await video.play();
    } catch (err) {
      // NotAllowedError = ljudet stoppades. Andra fel beror på att vi själva pausade.
      if (err.name === 'NotAllowedError') {
        if (!video.muted) {
          video.muted = true;
          try { await video.play(); } catch (e) { if (e.name === 'NotAllowedError') wantPlay = false; }
        } else {
          wantPlay = false;
        }
      }
    }
    render();
  }

  const soundIsBlocked = () => wantSound && video.muted;

  playBtn.addEventListener('click', () => { wantPlay = !wantPlay; sync(); });

  soundBtn.addEventListener('click', () => {
    wantSound = video.muted;
    video.muted = !wantSound;
    sync();
  });

  // Klick på videon: slå på ljudet om det är stoppat, annars pausa/spela
  video.addEventListener('click', () => {
    if (!(wantPlay && soundIsBlocked())) wantPlay = !wantPlay;
    sync();
  });

  // Första klicket någonstans på sidan räcker för att få ljud
  function firstTouch(e) {
    if (!soundIsBlocked()) return;
    if (e.target.closest && e.target.closest('a, button, video, .reel')) return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    if (wantPlay && inView) sync();
  }
  document.addEventListener('pointerup', firstTouch);
  document.addEventListener('keydown', firstTouch);

  // Pausa när man scrollar förbi eller byter flik, fortsätt när man kommer tillbaka
  new IntersectionObserver(([entry]) => {
    const now = entry.intersectionRatio >= 0.35;
    if (now === inView) return;
    inView = now;
    sync();
  }, { threshold: [0, 0.35, 0.7] }).observe(video);
  document.addEventListener('visibilitychange', sync);

  // Aldrig ljud från två videor samtidigt
  const clips = document.querySelectorAll('.reel video');
  clips.forEach((clip) => clip.addEventListener('play', () => {
    if (video.paused) return;
    wantPlay = false;
    sync();
  }));
  video.addEventListener('play', () => clips.forEach((clip) => clip.pause()));

  // Tonas bort mjukt när man scrollar ner till klippen
  const hero = document.querySelector('.hero');
  const fade = () => hero.style.setProperty('--gone', Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight / 0.75)).toFixed(3));
  window.addEventListener('scroll', fade, { passive: true });
  fade();

  render();
  sync();
})();
