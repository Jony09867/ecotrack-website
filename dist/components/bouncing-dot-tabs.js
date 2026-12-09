// Ported from OriginKit Free Component: BouncingDotTabs
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function mountBouncingDotTabs(
  container,
  { labels = ['Resident', 'Operator', 'Driver'], dotColor = '#c4f536', activeColor = '#ffffff', inactiveColor = '#7b847d', size = 10, onChange } = {}
) {
  if (!container) return () => {};
  container.innerHTML = '';

  const row = document.createElement('div');
  row.style.cssText =
    'position:relative;display:inline-flex;align-items:center;white-space:nowrap;user-select:none;font-size:13.5px;font-weight:700;letter-spacing:-0.01em;';
  container.appendChild(row);

  const dotGap = 7;
  const dotLead = 6;
  const wordGap = 22;
  const slotW = size + dotGap + dotLead;
  const flightMs = 460;
  const landMs = 200;

  const spacers = [];
  const labelEls = [];

  labels.forEach((label, i) => {
    const sp = document.createElement('span');
    sp.style.cssText = `display:inline-block;flex:none;height:1px;margin-left:${i > 0 ? wordGap : 0}px;width:${i === 0 ? slotW : 0}px;`;
    spacers.push(sp);
    row.appendChild(sp);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    btn.style.cssText = `display:inline-block;flex:none;border:0;background:transparent;padding:6px 2px;cursor:pointer;color:${i === 0 ? activeColor : inactiveColor};transition:color 0.2s ease;`;
    labelEls.push(btn);
    row.appendChild(btn);
  });

  const dot = document.createElement('div');
  dot.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;border-radius:50%;background:${dotColor};box-shadow:0 0 12px ${dotColor};pointer-events:none;will-change:transform;transform-origin:50% 50%;`;
  row.appendChild(dot);

  const st = {
    active: 0,
    slots: labels.map((_, i) => (i === 0 ? 1 : 0)),
    slotFrom: labels.map((_, i) => (i === 0 ? 1 : 0)),
    flight: null,
    landT: -1e9,
    dotX: NaN,
    dotY: NaN,
    simT: 0,
    reduced: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  };

  function geomOf(i) {
    const el = labelEls[i];
    return {
      l: el.offsetLeft,
      w: el.offsetWidth,
      mid: el.offsetTop + el.offsetHeight / 2
    };
  }

  function select(i) {
    if (i < 0 || i >= labels.length || i === st.active) return;
    labelEls.forEach((el, idx) => {
      el.style.color = idx === i ? activeColor : inactiveColor;
      el.setAttribute('aria-selected', idx === i ? 'true' : 'false');
    });

    if (st.reduced) {
      st.active = i;
      st.flight = null;
      onChange?.(i);
      return;
    }

    let before = 0;
    for (let j = 0; j <= i; j++) before += (st.slots[j] || 0) * slotW;
    const g = geomOf(i);
    const finalL = g.l - before + slotW;
    const tx = finalL - dotGap - size / 2;
    const x0 = Number.isFinite(st.dotX) ? st.dotX : tx;
    const y0 = Number.isFinite(st.dotY) ? st.dotY : g.mid;
    const dist = Math.abs(tx - x0);
    const h = clamp(dist * 0.22, 14, 34);

    st.slotFrom = st.slots.slice();
    st.flight = { t0: st.simT, x0, y0, h };
    st.active = i;
    onChange?.(i);
  }

  labelEls.forEach((el, i) => {
    el.addEventListener('click', () => select(i));
  });

  let raf = 0;
  let last = -1;

  function tick(now) {
    const dt = last < 0 ? 0 : Math.min(50, now - last);
    last = now;
    st.simT += dt;

    let p = 1;
    if (st.flight) p = clamp((st.simT - st.flight.t0) / flightMs, 0, 1);
    const eS = easeInOutCubic(p);

    for (let j = 0; j < labels.length; j++) {
      const tgt = j === st.active ? 1 : 0;
      st.slots[j] = st.flight ? lerp(st.slotFrom[j] ?? 0, tgt, eS) : tgt;
      spacers[j].style.width = `${(st.slots[j] * slotW).toFixed(2)}px`;
    }

    const ga = geomOf(st.active);
    const tx = ga.l - dotGap - size / 2;
    const ty = ga.mid;
    let x = tx;
    let y = ty;
    let sx = 1;
    let sy = 1;

    if (st.flight && p < 1) {
      x = lerp(st.flight.x0, tx, p);
      y = lerp(st.flight.y0, ty, p) - 4 * st.flight.h * p * (1 - p);
      const k = clamp(Math.min(p, 1 - p) / 0.15, 0, 1) * 0.3;
      sx = 1 - 0.65 * k;
      sy = 1 + k;
    } else {
      if (st.flight) {
        st.flight = null;
        st.landT = st.simT;
      }
      const tl = st.simT - st.landT;
      if (tl >= 0 && tl < landMs) {
        const k = tl / landMs;
        const L = 0.22 * (1 - k) * (1 - k) * Math.cos(k * Math.PI * 1.5);
        sx = 1 + L;
        sy = 1 - L;
      }
    }

    st.dotX = x;
    st.dotY = y;
    const r = size / 2;
    dot.style.transform = `translate(${(x - r).toFixed(2)}px, ${(y - r).toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

    raf = requestAnimationFrame(tick);
  }

  raf = requestAnimationFrame(tick);

  return {
    select,
    setLabels(nextLabels) {
      nextLabels.forEach((lbl, idx) => {
        if (labelEls[idx]) labelEls[idx].textContent = lbl;
      });
    },
    destroy() {
      cancelAnimationFrame(raf);
    }
  };
}
