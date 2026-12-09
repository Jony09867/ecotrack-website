// Relay-style continuous luminous lime light-stream & micro-particle backdrop
export function initLightStream(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let t = 0;

  const particles = Array.from({ length: 46 }, (_, i) => ({
    offset: (i / 46) + Math.random() * 0.02,
    speed: 0.045 + Math.random() * 0.045,
    spread: (Math.random() - 0.5) * 90,
    size: 0.8 + Math.random() * 1.8,
    alpha: 0.25 + Math.random() * 0.6
  }));

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function curvePoint(u, scrollFactor, phase) {
    // Sweeps organically from top-right through hero left-center and down the page
    const x0 = width * 0.68;
    const y0 = -60;
    const x1 = width * 0.24 + Math.sin(phase * 0.4 + scrollFactor) * 45;
    const y1 = height * 0.48;
    const x2 = width * 0.78 + Math.cos(phase * 0.35 + scrollFactor) * 55;
    const y2 = height * 0.78;
    const x3 = width * 0.44;
    const y3 = height + 90;

    const iu = 1 - u;
    const x =
      iu * iu * iu * x0 +
      3 * iu * iu * u * x1 +
      3 * iu * u * u * x2 +
      u * u * u * x3;
    const y =
      iu * iu * iu * y0 +
      3 * iu * iu * u * y1 +
      3 * iu * u * u * y2 +
      u * u * u * y3;
    return { x, y };
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const scrollMax = Math.max(1, document.documentElement.scrollHeight - height);
    const scrollFactor = (window.scrollY / scrollMax) * 2.2;

    // Ambient radial lime nebula
    const focal = curvePoint(0.42, scrollFactor, t);
    const radial = ctx.createRadialGradient(focal.x, focal.y, 10, focal.x, focal.y, Math.max(width, height) * 0.48);
    radial.addColorStop(0, 'rgba(196, 245, 54, 0.22)');
    radial.addColorStop(0.35, 'rgba(132, 204, 22, 0.08)');
    radial.addColorStop(1, 'rgba(3, 4, 4, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);

    // Multi-filament glowing ribbon
    for (let strand = -3; strand <= 3; strand++) {
      ctx.beginPath();
      const steps = 44;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const pt = curvePoint(u, scrollFactor, t);
        const wave = Math.sin(u * 9 - t * 1.4 + strand * 0.7) * (10 + Math.abs(strand) * 9);
        const px = pt.x + strand * 11 + wave;
        const py = pt.y + strand * 4;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const alpha = strand === 0 ? 0.34 : 0.14 - Math.abs(strand) * 0.025;
      ctx.strokeStyle = `rgba(196, 245, 54, ${Math.max(0.03, alpha)})`;
      ctx.lineWidth = strand === 0 ? 2.6 : 1.1;
      ctx.stroke();
    }

    // Flowing micro-particles along the stream
    for (const p of particles) {
      const u = (p.offset + t * p.speed) % 1;
      const pt = curvePoint(u, scrollFactor, t);
      const px = pt.x + p.spread * (0.4 + Math.sin(u * Math.PI));
      const py = pt.y + Math.cos(u * 12 + t) * 10;
      const edgeFade = Math.sin(u * Math.PI);
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 255, 110, ${(p.alpha * edgeFade).toFixed(3)})`;
      ctx.fill();
    }
  }

  function frame() {
    t += 0.014;
    draw();
    raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);

  if (reduce) {
    draw();
  } else {
    raf = requestAnimationFrame(frame);
  }

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
  };
}
