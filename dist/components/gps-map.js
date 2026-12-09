// Realistic Yandex Go / Mapbox-style Dark GPS Map Engine for EcoTrack (Tashkent, Chilonzor)
// Uses Leaflet + CartoDB Dark Matter retina tiles + OSRM road-snapped route with built-in fallback

const WAYPOINTS = [
  { lat: 41.2756, lng: 69.2054, name: 'Chilonzor Metro · Bunyodkor' },
  { lat: 41.2812, lng: 69.2108, name: 'Bunyodkor Ave' },
  { lat: 41.2869, lng: 69.2162, name: 'Novza Junction' },
  { lat: 41.2914, lng: 69.2116, name: 'Qatortol St' },
  { lat: 41.2943, lng: 69.2062, name: 'Lutfiy St' },
  { lat: 41.2952, lng: 69.2014, name: 'Chilonzor-4 (Your Street)' }
];

// High-resolution fallback road polyline along Bunyodkor -> Qatortol -> Lutfiy -> Chilonzor-4
const FALLBACK_PATH = [
  [41.2756, 69.2054],
  [41.2775, 69.2072],
  [41.2794, 69.2090],
  [41.2812, 69.2108],
  [41.2831, 69.2126],
  [41.2850, 69.2144],
  [41.2869, 69.2162],
  [41.2884, 69.2147],
  [41.2899, 69.2131],
  [41.2914, 69.2116],
  [41.2925, 69.2097],
  [41.2935, 69.2079],
  [41.2943, 69.2062],
  [41.2948, 69.2038],
  [41.2952, 69.2014]
];

function distMeters(a, b) {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function bearingDeg(a, b) {
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + 540) % 360) - 180;
  return (current + diff * alpha + 360) % 360;
}

function buildCumulative(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + distMeters(coords[i - 1], coords[i]));
  }
  return { cum, total: cum[cum.length - 1] || 1 };
}

function samplePath(coords, cum, total, progress) {
  const target = Math.max(0, Math.min(1, progress)) * total;
  let idx = 0;
  while (idx < cum.length - 2 && cum[idx + 1] < target) idx++;
  const segLen = Math.max(0.001, cum[idx + 1] - cum[idx]);
  const t = Math.max(0, Math.min(1, (target - cum[idx]) / segLen));
  const a = coords[idx];
  const b = coords[idx + 1] || a;
  const lat = a[0] + (b[0] - a[0]) * t;
  const lng = a[1] + (b[1] - a[1]) * t;
  const heading = bearingDeg(a, b);
  return { lat, lng, heading, segIndex: idx };
}

// Top-down realistic Yandex-Go style sanitation vehicle SVG (pointing North = 0 deg)
function createTruckSvg() {
  return `
    <div class="yandex-vehicle-wrap">
      <div class="yandex-vehicle-rotator" id="truckRotator">
        <svg viewBox="0 0 64 96" width="32" height="48" class="yandex-truck-svg" aria-hidden="true">
          <defs>
            <radialGradient id="headlightCone" cx="50%" cy="100%" r="90%">
              <stop offset="0%" stop-color="#c4f536" stop-opacity="0.34"/>
              <stop offset="100%" stop-color="#c4f536" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="truckBody" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#1a221c"/>
              <stop offset="50%" stop-color="#2c382f"/>
              <stop offset="100%" stop-color="#171e19"/>
            </linearGradient>
            <linearGradient id="truckCab" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#e9f5d0"/>
              <stop offset="100%" stop-color="#b9d68e"/>
            </linearGradient>
            <filter id="truckShadow" x="-30%" y="-20%" width="160%" height="150%">
              <feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.72"/>
            </filter>
          </defs>
          <!-- Soft forward headlight cone -->
          <polygon points="18,22 46,22 56,2 8,2" fill="url(#headlightCone)"/>
          <g filter="url(#truckShadow)">
            <!-- Wheels -->
            <rect x="13" y="25" width="4" height="11" rx="1.5" fill="#090b0a"/>
            <rect x="47" y="25" width="4" height="11" rx="1.5" fill="#090b0a"/>
            <rect x="13" y="61" width="4" height="13" rx="1.5" fill="#090b0a"/>
            <rect x="47" y="61" width="4" height="13" rx="1.5" fill="#090b0a"/>
            <!-- Side mirrors -->
            <rect x="12" y="28" width="5" height="2.4" rx="1" fill="#8ea393"/>
            <rect x="47" y="28" width="5" height="2.4" rx="1" fill="#8ea393"/>
            <!-- Front cab -->
            <rect x="17" y="19" width="30" height="20" rx="6" fill="url(#truckCab)" stroke="#c4f536" stroke-width="1"/>
            <!-- Windshield -->
            <path d="M20 25 C20 22.5, 44 22.5, 44 25 L42.5 31 C42.5 32, 21.5 32, 21.5 31 Z" fill="#0a0f0c"/>
            <!-- Headlights -->
            <rect x="19" y="18.5" width="6" height="2.2" rx="1" fill="#f7ffe0"/>
            <rect x="39" y="18.5" width="6" height="2.2" rx="1" fill="#f7ffe0"/>
            <!-- Rear compactor body -->
            <rect x="16" y="40" width="32" height="40" rx="4" fill="url(#truckBody)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
            <!-- Compactor roof ribs -->
            <line x1="21" y1="47" x2="43" y2="47" stroke="rgba(255,255,255,0.12)" stroke-width="1.4"/>
            <line x1="21" y1="54" x2="43" y2="54" stroke="rgba(255,255,255,0.12)" stroke-width="1.4"/>
            <line x1="21" y1="61" x2="43" y2="61" stroke="rgba(255,255,255,0.12)" stroke-width="1.4"/>
            <line x1="21" y1="68" x2="43" y2="68" stroke="rgba(255,255,255,0.12)" stroke-width="1.4"/>
            <!-- EcoTrack electric lime telemetry stripe & beacon -->
            <rect x="29.5" y="42" width="5" height="36" rx="2" fill="#c4f536" opacity="0.9"/>
            <circle cx="32" cy="35" r="2.6" fill="#c4f536"/>
            <!-- Taillights -->
            <rect x="18" y="79" width="6" height="2" rx="1" fill="#ff453a"/>
            <rect x="40" y="79" width="6" height="2" rx="1" fill="#ff453a"/>
          </g>
        </svg>
      </div>
      <div class="yandex-truck-pill" id="yandexTruckPill">Truck #04 · 7 min</div>
    </div>
  `;
}

export function createEcoTrackMap(
  containerId,
  { onUpdate, truckLabel = 'Truck #04', destLabel = 'Your Street · Chilonzor-4' } = {}
) {
  const el = document.getElementById(containerId);
  if (!el || typeof window.L === 'undefined') {
    return null;
  }

  const L = window.L;
  const dest = WAYPOINTS[WAYPOINTS.length - 1];

  const map = L.map(el, {
    center: [41.2875, 69.209],
    zoom: 14.5,
    zoomSnap: 0.25,
    zoomControl: false,
    attributionControl: true
  });

  // Keyless OpenStreetMap tiles styled into sleek obsidian dark mode via CSS filter
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(map);

  let coords = FALLBACK_PATH.slice();
  let { cum, total } = buildCumulative(coords);

  // Route layers: dim completed path + glowing electric lime remaining path
  const completedLine = L.polyline([], {
    color: '#4c6352',
    weight: 4,
    opacity: 0.7,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map);

  const remainingGlow = L.polyline(coords, {
    color: '#c4f536',
    weight: 11,
    opacity: 0.2,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map);

  const remainingLine = L.polyline(coords, {
    color: '#c4f536',
    weight: 4,
    opacity: 0.95,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map);

  // Geofence circle around Your Street (Chilonzor-4)
  const geofenceCircle = L.circle([dest.lat, dest.lng], {
    radius: 340,
    color: '#c4f536',
    weight: 1.5,
    dashArray: '5 6',
    fillColor: '#c4f536',
    fillOpacity: 0.08
  }).addTo(map);

  // Intermediate street stop nodes
  const stopMarkers = WAYPOINTS.slice(0, -1).map((wp) =>
    L.circleMarker([wp.lat, wp.lng], {
      radius: 4.5,
      color: '#c4f536',
      weight: 1.5,
      fillColor: '#090d0a',
      fillOpacity: 1
    }).addTo(map)
  );

  // Destination marker (Yandex-style dark callout pill)
  const destIcon = L.divIcon({
    className: 'yandex-dest-icon',
    html: `
      <div class="yandex-dest-wrap">
        <div class="yandex-dest-callout">
          <span class="yandex-dest-dot"></span>
          <span>${destLabel}</span>
        </div>
        <div class="yandex-dest-pin"><span>⌂</span></div>
      </div>
    `,
    iconSize: [180, 56],
    iconAnchor: [90, 44]
  });
  L.marker([dest.lat, dest.lng], { icon: destIcon, interactive: false, zIndexOffset: 200 }).addTo(map);

  // Vehicle marker
  const truckIcon = L.divIcon({
    className: 'yandex-truck-icon',
    html: createTruckSvg(),
    iconSize: [32, 48],
    iconAnchor: [16, 26]
  });
  const truckMarker = L.marker(coords[0], { icon: truckIcon, interactive: false, zIndexOffset: 400 }).addTo(map);

  // Fit bounds nicely below the top HUD bar and above the bottom status bar
  const fitOpts = { paddingTopLeft: [52, 96], paddingBottomRight: [64, 72] };
  map.fitBounds(L.latLngBounds(coords), fitOpts);
  const refreshSize = () => {
    map.invalidateSize();
    map.fitBounds(L.latLngBounds(coords), fitOpts);
  };
  requestAnimationFrame(refreshSize);
  window.setTimeout(refreshSize, 180);

  // Attempt live OSRM road-snap in background so the polyline follows real Tashkent roads 1:1
  (async function fetchRealRoadRoute() {
    try {
      const coordStr = WAYPOINTS.map((w) => `${w.lng},${w.lat}`).join(';');
      const res = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`
      );
      if (!res.ok) return;
      const data = await res.json();
      const geom = data?.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(geom) && geom.length > 8) {
        coords = geom.map(([lng, lat]) => [lat, lng]);
        ({ cum, total } = buildCumulative(coords));
        map.fitBounds(L.latLngBounds(coords), fitOpts);
      }
    } catch {
      // Silently keep built-in Chilonzor road polyline if offline
    }
  })();

  let progress = 0.08; // 0..1
  let autoPlay = true;
  let speedMult = 1;
  let offline = false;
  let displayHeading = bearingDeg(coords[0], coords[1]);
  let lastFrame = performance.now();
  let lastEmit = 0;
  let raf = 0;

  function nearestStreetName(lat, lng) {
    let best = WAYPOINTS[0];
    let bestD = Infinity;
    for (const wp of WAYPOINTS) {
      const d = distMeters([lat, lng], [wp.lat, wp.lng]);
      if (d < bestD) {
        bestD = d;
        best = wp;
      }
    }
    return best.name;
  }

  function renderAtProgress(p, forceEmit = false) {
    const sample = samplePath(coords, cum, total, p);
    displayHeading = lerpAngle(displayHeading, sample.heading, 0.09);

    if (!offline) {
      truckMarker.setLatLng([sample.lat, sample.lng]);
      const rot = document.getElementById('truckRotator');
      if (rot) rot.style.transform = `rotate(${displayHeading.toFixed(1)}deg)`;

      // Update completed vs remaining route polylines
      const donePts = coords.slice(0, sample.segIndex + 1);
      donePts.push([sample.lat, sample.lng]);
      const remPts = [[sample.lat, sample.lng], ...coords.slice(sample.segIndex + 1)];
      completedLine.setLatLngs(donePts);
      remainingGlow.setLatLngs(remPts);
      remainingLine.setLatLngs(remPts);

      // Update stop marker states
      stopMarkers.forEach((m, i) => {
        const threshold = (i + 0.5) / WAYPOINTS.length;
        m.setStyle({
          fillColor: p >= threshold ? '#c4f536' : '#090d0a',
          color: p >= threshold ? '#ecfcc5' : '#c4f536'
        });
      });
    }

    const etaMin = p >= 0.99 ? 0 : Math.max(1, Math.ceil((1 - p) * 8));
    const inGeofence = distMeters([sample.lat, sample.lng], [dest.lat, dest.lng]) <= 680 || etaMin <= 4;
    geofenceCircle.setStyle({
      fillOpacity: inGeofence ? 0.16 : 0.07,
      dashArray: inGeofence ? null : '5 6',
      weight: inGeofence ? 2 : 1.5
    });

    const pill = document.getElementById('yandexTruckPill');
    if (pill && !offline) {
      pill.textContent = etaMin === 0 ? `${truckLabel} · Arrived` : `${truckLabel} · ${etaMin} min`;
    }

    const now = performance.now();
    if (forceEmit || now - lastEmit > 250) {
      lastEmit = now;
      const street = nearestStreetName(sample.lat, sample.lng);
      const stopsCleared = Math.min(WAYPOINTS.length, Math.max(1, Math.ceil(p * WAYPOINTS.length)));
      const speedKmh = etaMin === 0 ? 0 : Math.round(24 + Math.sin(p * 18) * 5);
      onUpdate?.({
        progress: p,
        percent: Math.round(p * 100),
        eta: etaMin,
        street,
        stopsCleared,
        totalStops: WAYPOINTS.length,
        inGeofence,
        lat: sample.lat,
        lng: sample.lng,
        speedKmh
      });
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (autoPlay) {
      // Realistic city pace: ~65s full route at 1x, ~32.5s at 2x
      progress += (dt / 65) * speedMult;
      if (progress >= 1.05) progress = 0.04;
      renderAtProgress(Math.min(1, progress));
    }
    raf = requestAnimationFrame(loop);
  }

  renderAtProgress(progress, true);
  raf = requestAnimationFrame(loop);

  return {
    setAutoPlay(val) {
      autoPlay = val;
    },
    isAutoPlay() {
      return autoPlay;
    },
    setSpeed(mult) {
      speedMult = mult;
    },
    setOffline(val) {
      offline = val;
      if (!offline) renderAtProgress(Math.min(1, progress), true);
    },
    stepForward() {
      progress = progress >= 0.96 ? 0.06 : Math.min(1, progress + 0.16);
      renderAtProgress(progress, true);
      const sample = samplePath(coords, cum, total, Math.min(1, progress));
      if (!map.getBounds().pad(-0.18).contains([sample.lat, sample.lng])) {
        map.panTo([sample.lat, sample.lng], { animate: true, duration: 0.45 });
      }
    },
    zoomIn() {
      map.zoomIn(0.75);
    },
    zoomOut() {
      map.zoomOut(0.75);
    },
    recenter() {
      const sample = samplePath(coords, cum, total, Math.min(1, progress));
      map.flyTo([sample.lat, sample.lng], 15.2, { duration: 0.6 });
    },
    fitRoute() {
      map.fitBounds(L.latLngBounds(coords), { padding: [58, 52] });
    },
    destroy() {
      cancelAnimationFrame(raf);
      map.remove();
    }
  };
}
