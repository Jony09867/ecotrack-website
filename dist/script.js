import { COPY } from './i18n.js';
import { initLightStream } from './components/light-stream.js';
import { initGlowButtons } from './components/glow-button.js';
import { initSpotlightCards } from './components/spotlight-card.js';
import { renderBlurText, initCountUps } from './components/blur-text.js';
import { mountBouncingDotTabs } from './components/bouncing-dot-tabs.js';
import { mountStatusCards } from './components/status-cards.js';
import { createEcoTrackMap } from './components/gps-map.js';
import { mockServer } from './components/mock-server.js';

// 1. Entry Lime Ring Preloader
(function runEntryPreloader() {
  const wrap = document.getElementById('entryPreloader');
  const arc = document.getElementById('entryRingArc');
  const count = document.getElementById('entryRingCount');
  if (!wrap || !arc || !count) return;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduce) {
    wrap.classList.add('done');
    return;
  }

  let pct = 0;
  const circum = 251.2;
  const id = window.setInterval(() => {
    pct = Math.min(100, pct + 14);
    arc.style.strokeDashoffset = (circum * (1 - pct / 100)).toFixed(1);
    count.textContent = `${pct}%`;
    if (pct >= 100) {
      window.clearInterval(id);
      setTimeout(() => wrap.classList.add('done'), 140);
    }
  }, 45);
})();

// 2. Initialize Background & Collected Components
initLightStream(document.getElementById('lightStreamCanvas'));
initGlowButtons(document);
initSpotlightCards(document);
initCountUps(document);

const heroTitleEl = document.getElementById('heroBlurTitle');
renderBlurText(heroTitleEl, COPY.en.heroTitle, { italicWord: COPY.en.heroItalic, delayMs: 80 });

// Reveal-on-scroll observer
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);
document.querySelectorAll('.reveal-block').forEach((el) => revealObserver.observe(el));

// Mobile menu
const menuButton = document.getElementById('menuButton');
const mobileNav = document.getElementById('mobileNav');
menuButton?.addEventListener('click', () => {
  const open = mobileNav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});
mobileNav?.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => {
    mobileNav.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
  })
);
document.getElementById('year').textContent = new Date().getFullYear();

// 3. Hero 3D Tilted Window Interactive Parallax + Live Runs Feed
const heroStage = document.getElementById('heroStage');
const tiltedWindow = document.getElementById('tiltedWindow');
heroStage?.addEventListener('pointermove', (e) => {
  const r = heroStage.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width - 0.5;
  const ny = (e.clientY - r.top) / r.height - 0.5;
  tiltedWindow.style.transform = `rotateY(${(-7 + nx * 10).toFixed(2)}deg) rotateX(${(4 - ny * 8).toFixed(2)}deg)`;
});
heroStage?.addEventListener('pointerleave', () => {
  tiltedWindow.style.transform = 'rotateY(-7deg) rotateX(4deg)';
});

const heroRunsList = document.getElementById('heroRunsList');
const RUN_EVENTS = [
  ['DEMO 01', 'Sample route · ETA alert', 'SIM'],
  ['DEMO 02', 'Sample report · recovery closed', 'SIM'],
  ['DEMO 03', 'Sample vehicle location updated', 'SIM'],
  ['DEMO 04', 'Sample priority score updated', 'SIM']
];
let runIdx = 0;
function renderHeroRuns() {
  if (!heroRunsList) return;
  heroRunsList.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const item = RUN_EVENTS[(runIdx + i) % RUN_EVENTS.length];
    const row = document.createElement('div');
    row.className = `run-row${i === 0 ? ' fresh' : ''}`;
    row.innerHTML = `<span>${item[0]}</span><span class="run-dot">${item[1]}</span><span class="run-ms">${item[2]}</span>`;
    heroRunsList.appendChild(row);
  }
}
renderHeroRuns();
window.setInterval(() => {
  runIdx = (runIdx + 1) % RUN_EVENTS.length;
  renderHeroRuns();
}, 2600);

// 4. Segmented Bars in KPI 2
const segBars = document.getElementById('segBars');
if (segBars) {
  const heights = [36, 48, 42, 60, 74, 65, 86, 94, 78, 92, 100, 88, 70, 56, 44, 34];
  heights.forEach((h, idx) => {
    const bar = document.createElement('div');
    bar.className = `seg-bar${idx >= 4 && idx <= 11 ? ' lit' : ''}`;
    bar.style.height = `${h}%`;
    segBars.appendChild(bar);
  });
}

// 5. Nexus UI StatusCards Mount
mountStatusCards(document.getElementById('statusCardsMount'), [
  { id: 'gps', name: 'GPS Ingestion', note: 'Driver app & existing fleet trackers', status: 'operational' },
  { id: 'eta', name: 'ETA & Geofence Engine', note: '5-minute street arrival predictor', status: 'operational' },
  { id: 'recovery', name: 'Recovery Dispatch', note: 'Miss verification & task routing', status: 'operational' },
  { id: 'push', name: 'Resident Push Gateway', note: 'iOS & Android · Firebase Sync', status: 'operational' }
]);

// 6. Interactive Coordination Studio (OriginKit BouncingDotTabs + Live Simulation)
const panels = [
  document.getElementById('panelResident'),
  document.getElementById('panelOperator'),
  document.getElementById('panelDriver')
];

const tabsCtrl = mountBouncingDotTabs(document.getElementById('bouncingTabsHost'), {
  labels: COPY.en.tabs,
  dotColor: '#c4f536',
  onChange: (idx) => {
    panels.forEach((p, i) => p?.classList.toggle('hidden', i !== idx));
  }
});

let autoPlay = true;
let speedMult = 1;
let offlineMode = false;
let queuedPings = 0;
let reportState = 'none'; // none | open | verified | resolved

const mapVehicleBadge = document.getElementById('mapVehicleBadge');
const mapCoordChip = document.getElementById('mapCoordChip');
const pushToast = document.getElementById('pushToast');
const pushToastText = document.getElementById('pushToastText');
const resEtaVal = document.getElementById('resEtaVal');
const resEtaSub = document.getElementById('resEtaSub');
const syncRingArc = document.getElementById('syncRingArc');
const syncRingPct = document.getElementById('syncRingPct');
const resAlertState = document.getElementById('resAlertState');
const opStopsCleared = document.getElementById('opStopsCleared');
const priorityList = document.getElementById('priorityList');

const resStatusBox = document.getElementById('resStatusBox');
const resReportBadge = document.getElementById('resReportBadge');
const resReportTitle = document.getElementById('resReportTitle');
const resReportDesc = document.getElementById('resReportDesc');
const resInlineNote = document.getElementById('resInlineNote');

const opReportBox = document.getElementById('opReportBox');
const opReportBadge = document.getElementById('opReportBadge');
const opReportTitle = document.getElementById('opReportTitle');
const opReportDesc = document.getElementById('opReportDesc');
const verifyMissBtn = document.getElementById('verifyMissBtn');
const resolveMissBtn = document.getElementById('resolveMissBtn');
const opInlineNote = document.getElementById('opInlineNote');

const drvNextStop = document.getElementById('drvNextStop');
const drvBufferStat = document.getElementById('drvBufferStat');
const drvNetBadge = document.getElementById('drvNetBadge');
const drvSyncTitle = document.getElementById('drvSyncTitle');
const drvSyncDesc = document.getElementById('drvSyncDesc');
const drvInlineNote = document.getElementById('drvInlineNote');

function renderPriorityQueue() {
  if (!priorityList) return;
  const rows = [
    { name: 'Chilonzor-4', meta: reportState === 'open' || reportState === 'verified' ? '3 reports · 3d ago' : '0 reports · today', score: reportState === 'open' || reportState === 'verified' ? '94 High' : '18 Low' },
    { name: 'Qatortol Block 7', meta: '2 reports · 2d ago', score: '76 Med' },
    { name: 'Lutfiy Alley 2', meta: '0 reports · 1d ago', score: '32 Normal' }
  ];
  priorityList.innerHTML = rows
    .map(
      (r) => `
      <div class="priority-item">
        <div>
          <strong style="display:block;font-size:12.5px;">${r.name}</strong>
          <span class="mono" style="font-size:10px;color:var(--text-dim);">${r.meta}</span>
        </div>
        <span class="priority-score">${r.score}</span>
      </div>`
    )
    .join('');
}

const gpsMap = createEcoTrackMap('leafletMap', {
  onUpdate: (info) => {
    const circum = 163.36;
    if (!offlineMode) {
      mapVehicleBadge.innerHTML = `<strong>Truck #04</strong> · ${info.street} · ${info.speedKmh} km/h`;
      if (mapCoordChip) {
        mapCoordChip.textContent = `${info.lat.toFixed(4)}°N, ${info.lng.toFixed(4)}°E`;
      }
    } else {
      queuedPings++;
      drvBufferStat.textContent = `${queuedPings} queued`;
    }

    if (info.eta > 0 && info.inGeofence) {
      pushToast.classList.add('visible');
      pushToastText.textContent = `EcoTrack Alert: Truck #04 is ${info.eta} min from Chilonzor-4.`;
      resAlertState.textContent = `Triggered (${info.eta}m)`;
    } else if (info.eta === 0) {
      pushToast.classList.add('visible');
      pushToastText.textContent = 'EcoTrack: Truck #04 has reached Chilonzor-4.';
      resAlertState.textContent = 'Arrived';
    } else {
      pushToast.classList.remove('visible');
      resAlertState.textContent = 'Armed (5 min)';
    }

    resEtaVal.textContent = info.eta === 0 ? 'Arrived' : `${info.eta} min`;
    resEtaSub.textContent = info.eta === 0 ? 'Collecting at Chilonzor-4' : `Passing ${info.street}`;
    syncRingArc.style.strokeDashoffset = (circum * (1 - info.percent / 100)).toFixed(1);
    syncRingPct.textContent = `${info.percent}%`;
    opStopsCleared.textContent = `${info.stopsCleared} / ${info.totalStops} stops`;
    drvNextStop.textContent = info.eta === 0 ? 'Chilonzor-4 (Final stop)' : `${info.street} → Chilonzor-4`;
  }
});

function updateReportUI() {
  resStatusBox.className = 'report-box';
  opReportBox.className = 'report-box';

  if (reportState === 'none') {
    resReportBadge.textContent = 'On schedule';
    resReportTitle.textContent = 'No missed pickups reported';
    resReportDesc.textContent = 'Hold the button below to simulate a location-linked missed pickup report to the operator.';
    opReportBadge.textContent = 'None open';
    opReportTitle.textContent = 'All streets verified';
    opReportDesc.textContent = 'Submit a missed pickup from the Resident view to test verification and recovery dispatch.';
    verifyMissBtn.disabled = true;
    resolveMissBtn.disabled = true;
  } else if (reportState === 'open') {
    resStatusBox.classList.add('open');
    opReportBox.classList.add('open');
    resReportBadge.textContent = 'Submitted';
    resReportTitle.textContent = 'Missed pickup reported (Chilonzor-4)';
    resReportDesc.textContent = 'Waiting for operator verification against GPS route logs.';
    opReportBadge.textContent = 'Needs verification';
    opReportTitle.textContent = 'Chilonzor-4 missed pickup report';
    opReportDesc.textContent = 'Verify whether this stop was genuinely missed vs. delayed or rescheduled.';
    verifyMissBtn.disabled = false;
    resolveMissBtn.disabled = true;
  } else if (reportState === 'verified') {
    resStatusBox.classList.add('verified');
    opReportBox.classList.add('verified');
    resReportBadge.textContent = 'Recovery assigned';
    resReportTitle.textContent = 'Genuine miss verified';
    resReportDesc.textContent = 'Recovery crew dispatched to Chilonzor-4.';
    opReportBadge.textContent = 'Verified miss';
    opReportTitle.textContent = 'Recovery task active · Chilonzor-4';
    opReportDesc.textContent = 'Truck #04 rerouted for follow-up collection.';
    verifyMissBtn.disabled = true;
    resolveMissBtn.disabled = false;
  } else if (reportState === 'resolved') {
    resStatusBox.classList.add('resolved');
    opReportBox.classList.add('resolved');
    resReportBadge.textContent = 'Resolved';
    resReportTitle.textContent = 'Follow-up collection complete';
    resReportDesc.textContent = 'Trash cleared and verified by operator control.';
    opReportBadge.textContent = 'Closed';
    opReportTitle.textContent = 'Recovery resolved · Chilonzor-4';
    opReportDesc.textContent = 'Closed-loop incident archived for SLA metrics.';
    verifyMissBtn.disabled = true;
    resolveMissBtn.disabled = true;
  }
  renderPriorityQueue();
}

const playToggleBtn = document.getElementById('playToggleBtn');
const speedBtn = document.getElementById('speedBtn');
const stepBtn = document.getElementById('stepBtn');

playToggleBtn?.addEventListener('click', () => {
  autoPlay = !autoPlay;
  gpsMap?.setAutoPlay(autoPlay);
  playToggleBtn.textContent = autoPlay ? 'Pause' : 'Play';
  playToggleBtn.classList.toggle('active', autoPlay);
});

speedBtn?.addEventListener('click', () => {
  speedMult = speedMult === 1 ? 2 : 1;
  gpsMap?.setSpeed(speedMult);
  speedBtn.textContent = `${speedMult}x`;
  speedBtn.classList.toggle('active', speedMult === 2);
});

stepBtn?.addEventListener('click', () => {
  gpsMap?.stepForward();
});

document.getElementById('mapZoomIn')?.addEventListener('click', () => gpsMap?.zoomIn());
document.getElementById('mapZoomOut')?.addEventListener('click', () => gpsMap?.zoomOut());
document.getElementById('mapRecenter')?.addEventListener('click', () => gpsMap?.recenter());

// Hold-or-click report button
const holdBtn = document.getElementById('holdReportBtn');
const holdFill = document.getElementById('holdFill');
let holdTimer = 0;
let holdStart = 0;

function submitMissedReport() {
  reportState = 'open';
  updateReportUI();
  resInlineNote.textContent = 'Report sent! Switch to "Operator control" tab to verify.';
  opInlineNote.textContent = 'New location-linked report received from Chilonzor-4.';
}

holdBtn?.addEventListener('pointerdown', () => {
  holdStart = performance.now();
  holdTimer = window.setInterval(() => {
    const pct = Math.min(100, ((performance.now() - holdStart) / 550) * 100);
    holdFill.style.width = `${pct}%`;
    if (pct >= 100) {
      window.clearInterval(holdTimer);
      holdFill.style.width = '0%';
      submitMissedReport();
    }
  }, 25);
});

['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) =>
  holdBtn?.addEventListener(ev, () => {
    if (holdTimer) {
      window.clearInterval(holdTimer);
      holdTimer = 0;
      if (performance.now() - holdStart < 550 && performance.now() - holdStart > 20) {
        submitMissedReport();
      }
      holdFill.style.width = '0%';
    }
  })
);

verifyMissBtn?.addEventListener('click', () => {
  reportState = 'verified';
  updateReportUI();
  opInlineNote.textContent = 'Verified against GPS logs. Recovery crew assigned.';
  resInlineNote.textContent = 'Operator verified your report and assigned recovery.';
});

resolveMissBtn?.addEventListener('click', () => {
  reportState = 'resolved';
  updateReportUI();
  opInlineNote.textContent = 'Recovery completed and logged.';
  resInlineNote.textContent = 'Collection confirmed resolved!';
});

document.getElementById('toggleOfflineBtn')?.addEventListener('click', (e) => {
  offlineMode = !offlineMode;
  gpsMap?.setOffline(offlineMode);
  e.currentTarget.textContent = offlineMode ? 'Reconnect & Flush Buffered GPS' : 'Simulate Signal Drop (Offline Fallback)';
  if (offlineMode) {
    drvNetBadge.textContent = 'Offline · Buffering';
    drvNetBadge.style.color = '#ff9f0a';
    drvSyncTitle.textContent = 'Local GPS buffer active';
    drvSyncDesc.textContent = 'Coordinates stored safely on device until cellular signal returns.';
    drvInlineNote.textContent = 'Map paused while coordinates queue locally.';
  } else {
    const flushed = queuedPings;
    queuedPings = 0;
    drvBufferStat.textContent = '0 queued';
    drvNetBadge.textContent = 'Online · Firebase';
    drvNetBadge.style.color = '#c4f536';
    drvSyncTitle.textContent = 'Live encrypted coordinates streaming';
    drvSyncDesc.textContent = 'Every 3s GPS ping updates route ETA without sharing driver or resident personal data.';
    drvInlineNote.textContent = `Reconnected! Flushed ${flushed} buffered GPS points.`;
  }
});

updateReportUI();

// 6.5. Sync Header Portal Button with localStorage Citizen Session
(function syncPortalHeaderButton() {
  const navBtn = document.getElementById('navPortalBtn');
  if (!navBtn) return;
  const session = mockServer.getSession();
  if (session) {
    const shortName = session.fullName.split(' ')[0];
    navBtn.innerHTML = `<span class="status-dot"></span><span>${shortName} · Open Portal</span>`;
    navBtn.classList.add('signed-in');
  }
})();

// 7. Relay Draggable Pilot Meter
const trucksSlider = document.getElementById('trucksSlider');
const mahallasSlider = document.getElementById('mahallasSlider');
const trucksVal = document.getElementById('trucksVal');
const mahallasVal = document.getElementById('mahallasVal');
const meterResidents = document.getElementById('meterResidents');
const meterReduction = document.getElementById('meterReduction');
const meterTier = document.getElementById('meterTier');

function updateMeter() {
  const trucks = Number(trucksSlider?.value || 8);
  const mahallas = Number(mahallasSlider?.value || 12);
  trucksVal.textContent = `${trucks} ${trucks === 1 ? 'truck' : 'trucks'}`;
  mahallasVal.textContent = `${mahallas} ${mahallas === 1 ? 'mahalla' : 'mahallas'}`;
  meterResidents.textContent = 'To measure';
  meterReduction.textContent = 'To measure';
  meterTier.textContent = trucks <= 2 ? 'Free Pilot' : trucks <= 18 ? 'District B2B' : 'City B2G';
}

trucksSlider?.addEventListener('input', updateMeter);
mahallasSlider?.addEventListener('input', updateMeter);
updateMeter();

// 8. Pilot Form
document.getElementById('pilotForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('pilotEmail')?.value?.trim();
  const note = document.getElementById('pilotFormNote');
  if (!email || !note) return;
  note.textContent = `Pilot request ready for ${email} → umidjonegamqulov10@gmail.com`;
  window.location.href = `mailto:umidjonegamqulov10@gmail.com?subject=EcoTrack%20Pilot%20Request&body=Contact%20email:%20${encodeURIComponent(email)}`;
});

// 9. EN / UZ Language Switcher
function applyLanguage(lang) {
  const dict = COPY[lang] || COPY.en;
  document.documentElement.lang = lang;
  document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key.startsWith('nav') && /^nav\d$/.test(key)) {
      el.textContent = dict.nav[Number(key.slice(3))];
    } else if (dict[key]) {
      el.textContent = dict[key];
    }
  });

  renderBlurText(heroTitleEl, dict.heroTitle, { italicWord: dict.heroItalic, delayMs: 70 });
  tabsCtrl.setLabels(dict.tabs);
}

document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});
