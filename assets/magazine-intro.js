(async () => {
  const root = document.documentElement;
  const intro = document.getElementById('mag-intro');
  if (!root.classList.contains('mag-loading')) return;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const loaded = new Set();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const fonts = ['Star Panda Kids', 'Great Vibes', 'LXGW WenKai TC'];
    const downloads = fonts.map(async name => {
      const faces = await document.fonts.load('400 24px "' + name + '"');
      if (faces.length) loaded.add(name);
    });
    const cover = document.querySelector('.cover-portrait img');
    await Promise.race([
      Promise.allSettled([...downloads, cover?.decode?.(), delay(reduced ? 0 : 750)]),
      delay(5500)
    ]);
    if (!root.classList.contains('mag-loading')) return;
    // Freeze the available stack so late downloads cannot resize the book mid-turn.
    const available = [fonts[0], fonts[2]].filter(name => loaded.has(name));
    root.style.setProperty('--zh', [...available.map(name => '"' + name + '"'), 'serif'].join(','));
    if (!loaded.has('Great Vibes')) root.classList.add('mag-fallback');
    if (!reduced) {
      intro.classList.add('unfold');
      await delay(640);
    }
    root.classList.add('mag-reveal');
    await frame();
    window.dispatchEvent(new Event('resize'));
    await frame();
    await frame();
    intro.classList.add('leaving');
    if (!reduced) await delay(440);
  } finally {
    clearTimeout(window.magGuard);
    root.classList.remove('mag-loading', 'mag-reveal');
    intro.remove();
  }
})();
