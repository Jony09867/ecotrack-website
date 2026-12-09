// Ported from Nexus UI Free Component: GlowButton
export function initGlowButtons(root = document) {
  const buttons = root.querySelectorAll('.glow-btn');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const cleanups = [];

  buttons.forEach((btn) => {
    let angle = -45;
    let orbiting = !reduce && btn.dataset.autoplay === 'true';
    let raf = 0;

    function tick() {
      if (!orbiting) return;
      angle = (angle + 1.1) % 360;
      btn.style.setProperty('--gangle', `${angle.toFixed(1)}deg`);
      raf = requestAnimationFrame(tick);
    }

    if (orbiting) raf = requestAnimationFrame(tick);

    const onMove = (e) => {
      orbiting = false;
      cancelAnimationFrame(raf);
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 50;
      btn.style.setProperty('--gangle', `${deg.toFixed(1)}deg`);
      btn.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      btn.style.setProperty('--gy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      if (!reduce) {
        btn.style.transform = `translate(${(dx * 0.1).toFixed(1)}px, ${(dy * 0.14).toFixed(1)}px)`;
      }
    };

    const onLeave = () => {
      btn.style.transform = '';
    };

    btn.addEventListener('pointermove', onMove);
    btn.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      cancelAnimationFrame(raf);
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
    });
  });

  return () => cleanups.forEach((fn) => fn());
}
