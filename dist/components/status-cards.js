// Ported from Nexus UI Free Component: StatusCards (Dark Obsidian + Electric Lime)
const LEVELS = ['operational', 'degraded', 'outage', 'maintenance'];

const META = {
  operational: { label: 'Operational', color: '#c4f536', bg: 'rgba(196, 245, 54, 0.14)', fg: '#c4f536' },
  degraded: { label: 'Degraded', color: '#ff9f0a', bg: 'rgba(255, 159, 10, 0.16)', fg: '#ffb340' },
  outage: { label: 'Outage', color: '#ff453a', bg: 'rgba(255, 69, 58, 0.18)', fg: '#ff6961' },
  maintenance: { label: 'Maintenance', color: '#0a84ff', bg: 'rgba(10, 132, 255, 0.2)', fg: '#6cb4ff' }
};

const FACTOR = { operational: 1, degraded: 2.3, outage: 4.1, maintenance: 0.6 };
const PENALTY = { operational: 0, degraded: 0.45, outage: 2.1, maintenance: 0.08 };

const W = 240;
const H = 52;
const POINTS = 24;
const DAYS = 30;

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function linePath(values, base) {
  const top = base * 4.8;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - Math.min(1, v / top) * (H - 10)]);
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return { line: d, last: pts[pts.length - 1] };
}

export function mountStatusCards(container, items) {
  if (!container) return () => {};
  container.innerHTML = '';

  const banner = document.createElement('div');
  banner.className = 'status-banner';
  banner.innerHTML = `
    <div class="status-banner-left">
      <span class="status-dot" id="scBannerDot"></span>
      <span id="scBannerText">Interactive status simulation · no live telemetry</span>
    </div>
    <span class="mono" style="font-size:11px;color:var(--text-dim);">Click any status pill to simulate incident</span>
  `;
  container.appendChild(banner);

  const grid = document.createElement('div');
  grid.className = 'status-cards-grid';
  container.appendChild(grid);

  const state = items.map((item, idx) => {
    const r = makeRng((idx + 1) * 9187);
    const base = item.latency ?? 110;
    const series = Array.from({ length: POINTS }, () => base * (0.82 + r() * 0.36));
    const history = Array.from({ length: DAYS - 1 }, () => {
      const v = r();
      return v > 0.99 ? 'outage' : v > 0.96 ? 'degraded' : 'operational';
    });
    return { ...item, status: item.status || 'operational', series, history, r, base };
  });

  function updateBanner() {
    const dot = banner.querySelector('#scBannerDot');
    const txt = banner.querySelector('#scBannerText');
    const outage = state.filter((s) => s.status === 'outage').length;
    const degraded = state.filter((s) => s.status === 'degraded').length;
    const maint = state.filter((s) => s.status === 'maintenance').length;
    if (outage) {
      dot.style.background = META.outage.color;
      dot.style.boxShadow = `0 0 10px ${META.outage.color}`;
      txt.textContent = `Outage affecting ${outage} telemetry ${outage === 1 ? 'service' : 'services'}`;
    } else if (degraded) {
      dot.style.background = META.degraded.color;
      dot.style.boxShadow = `0 0 10px ${META.degraded.color}`;
      txt.textContent = `Degraded latency on ${degraded} ${degraded === 1 ? 'service' : 'services'}`;
    } else if (maint) {
      dot.style.background = META.maintenance.color;
      dot.style.boxShadow = `0 0 10px ${META.maintenance.color}`;
      txt.textContent = `Scheduled sync maintenance on ${maint} ${maint === 1 ? 'service' : 'services'}`;
    } else {
      dot.style.background = META.operational.color;
      dot.style.boxShadow = `0 0 10px ${META.operational.color}`;
      txt.textContent = 'Interactive status simulation · no live telemetry';
    }
  }

  const cardRefs = state.map((item, idx) => {
    const card = document.createElement('article');
    card.className = 'sc-card';
    const gradId = `sc-grad-${idx}`;
    card.innerHTML = `
      <div class="sc-head">
        <div>
          <h4>${item.name}</h4>
          <p>${item.note}</p>
        </div>
        <button type="button" class="sc-pill">
          <span class="sc-pill-dot"></span>
          <span class="sc-pill-label"></span>
        </button>
      </div>
      <div class="sc-metrics">
        <div>
          <div class="sc-uptime tabular"></div>
          <p class="sc-sub">Sample status</p>
        </div>
        <div style="text-align:right">
          <div class="sc-latency tabular"></div>
          <p class="sc-sub">No live data</p>
        </div>
      </div>
      <div class="sc-spark">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#c4f536" stop-opacity="0.28" class="sc-grad-top"/>
              <stop offset="100%" stop-color="#c4f536" stop-opacity="0" class="sc-grad-bot"/>
            </linearGradient>
          </defs>
          <path class="sc-area" fill="url(#${gradId})"/>
          <path class="sc-line" fill="none" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </svg>
      </div>
      <div class="sc-bars"></div>
      <div class="sc-foot">
        <span class="sc-tip">Simulated status</span>
        <span>Illustrative</span>
      </div>
    `;
    grid.appendChild(card);

    const pillBtn = card.querySelector('.sc-pill');
    pillBtn.addEventListener('click', () => {
      const nextIdx = (LEVELS.indexOf(item.status) + 1) % LEVELS.length;
      item.status = LEVELS[nextIdx];
      item.series.push(item.base * FACTOR[item.status] * (0.85 + item.r() * 0.3));
      item.series.shift();
      renderCard(item, card);
      updateBanner();
    });

    const barsWrap = card.querySelector('.sc-bars');
    const tipEl = card.querySelector('.sc-tip');
    for (let d = 0; d < DAYS; d++) {
      const bar = document.createElement('span');
      bar.addEventListener('pointerenter', () => {
        const ago = DAYS - 1 - d;
        const st = d === DAYS - 1 ? item.status : item.history[d];
        tipEl.textContent = `${ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : `${ago}d ago`}, ${META[st].label.toLowerCase()}`;
      });
      bar.addEventListener('pointerleave', () => {
        tipEl.textContent = `Today, ${META[item.status].label.toLowerCase()}`;
      });
      barsWrap.appendChild(bar);
    }

    return card;
  });

  function renderCard(item, card) {
    const meta = META[item.status];
    const pill = card.querySelector('.sc-pill');
    pill.style.background = meta.bg;
    pill.style.color = meta.fg;
    card.querySelector('.sc-pill-dot').style.background = meta.color;
    card.querySelector('.sc-pill-label').textContent = meta.label;

    card.querySelector('.sc-uptime').textContent = 'Demo';
    card.querySelector('.sc-latency').textContent = 'Simulated';

    const { line } = linePath(item.series, item.base);
    card.querySelector('.sc-area').setAttribute('d', `${line}L${W},${H}L0,${H}Z`);
    const lineEl = card.querySelector('.sc-line');
    lineEl.setAttribute('d', line);
    lineEl.setAttribute('stroke', meta.color);
    card.querySelector('.sc-grad-top').setAttribute('stop-color', meta.color);
    card.querySelector('.sc-grad-bot').setAttribute('stop-color', meta.color);

    const bars = card.querySelectorAll('.sc-bars span');
    bars.forEach((b, i) => {
      const st = i === DAYS - 1 ? item.status : item.history[i];
      b.style.background = META[st].color;
    });
    card.querySelector('.sc-tip').textContent = `Today, ${meta.label.toLowerCase()}`;
  }

  state.forEach((item, i) => renderCard(item, cardRefs[i]));
  updateBanner();

  const timer = window.setInterval(() => {
    state.forEach((item, i) => {
      item.series.shift();
      item.series.push(item.base * FACTOR[item.status] * (0.82 + item.r() * 0.36));
      renderCard(item, cardRefs[i]);
    });
  }, 1500);

  return () => window.clearInterval(timer);
}
