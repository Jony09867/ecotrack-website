// Ported from ReactBits Free Component: SpotlightCard
const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function falloff(color, softness) {
  const soft = clamp(softness, 0, 1);
  const core = (1 - soft) ** 1.5 * 0.85;
  const stop = (alpha, at) =>
    `color-mix(in srgb, ${color} ${(alpha * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`;
  const list = [stop(1, 0)];
  for (let i = 0; i <= 12; i++) {
    const t = core + ((1 - core) * i) / 12;
    const g = (t - core) / (1 - core);
    const smooth = 1 - g * g * (3 - 2 * g);
    const glow = Math.exp(-4.6 * g * g) * (1 - g ** 6);
    list.push(stop(smooth + (glow - smooth) * soft, t));
  }
  return list.join(', ');
}

export function initSpotlightCards(root = document) {
  const cards = root.querySelectorAll('.spotlight-card');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const cleanups = [];

  cards.forEach((card) => {
    const light = document.createElement('span');
    light.className = 'spotlight-card__light';
    light.setAttribute('aria-hidden', 'true');

    const grain = document.createElement('span');
    grain.className = 'spotlight-card__grain';
    grain.style.backgroundImage = NOISE;
    grain.setAttribute('aria-hidden', 'true');

    const border = document.createElement('span');
    border.className = 'spotlight-card__border';
    border.setAttribute('aria-hidden', 'true');

    const edge = document.createElement('span');
    edge.className = 'spotlight-card__edge';
    edge.setAttribute('aria-hidden', 'true');

    card.prepend(grain);
    card.prepend(light);
    card.append(border);
    card.append(edge);

    const color = card.dataset.spotlightColor || '#c4f536';
    const intensity = Number(card.dataset.intensity ?? 0.16);
    const borderGlow = Number(card.dataset.borderGlow ?? 0.65);
    const size = Number(card.dataset.size ?? 240);
    const proximity = Number(card.dataset.proximity ?? 90);
    const fillStops = falloff(color, 0.7);
    const edgeStops = falloff(color, 1);

    const state = { x: 0, y: 0, presence: 0 };
    const pointer = { x: 0, y: 0, active: false };
    let raf = 0;
    let last = 0;
    let visible = true;

    function paint() {
      light.style.background = `radial-gradient(circle ${size}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px, ${fillStops})`;
      edge.style.background = `radial-gradient(circle ${(size * 0.65).toFixed(1)}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px, ${edgeStops})`;
      light.style.opacity = (state.presence * intensity).toFixed(3);
      edge.style.opacity = (state.presence * borderGlow).toFixed(3);
      grain.style.opacity = (state.presence * 0.12).toFixed(3);
    }

    function tick(now) {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const rect = card.getBoundingClientRect();
      let tx = state.x;
      let ty = state.y;
      let target = 0;
      if (pointer.active) {
        tx = pointer.x - rect.left;
        ty = pointer.y - rect.top;
        const gap = Math.hypot(Math.max(0, -tx, tx - rect.width), Math.max(0, -ty, ty - rect.height));
        if (gap === 0) target = 1;
        else if (proximity > 0) target = Math.max(0, 1 - gap / proximity) ** 2;
      }
      if (state.presence < 0.02 && target > 0) {
        state.x = tx;
        state.y = ty;
      }
      const follow = reduce ? 1 : 1 - Math.exp(-dt / 0.08);
      state.x += (tx - state.x) * follow;
      state.y += (ty - state.y) * follow;
      const fade = reduce ? 1 : 1 - Math.exp(-dt / (target > state.presence ? 0.1 : 0.28));
      state.presence += (target - state.presence) * fade;
      if (Math.abs(target - state.presence) < 0.003) state.presence = target;
      paint();
      if (Math.abs(tx - state.x) > 0.2 || Math.abs(ty - state.y) > 0.2 || state.presence !== target) {
        raf = requestAnimationFrame(tick);
      }
    }

    function wake() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }

    const onMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      if (visible) wake();
    };

    const onOut = (e) => {
      if (e.relatedTarget) return;
      pointer.active = false;
      wake();
    };

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && pointer.active) wake();
    });
    io.observe(card);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onOut);

    cleanups.push(() => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerout', onOut);
    });
  });

  return () => cleanups.forEach((fn) => fn());
}
