import { initLightStream } from './components/light-stream.js';
import { DEMO_PROFILES, formatUzs, mockServer } from './components/mock-server.js?v=5';
import { bindCopyChips, createCopyChipHtml, wireProgressButton, wireStatefulButton } from './components/nexus-controls.js';
import { createEcoTrackMap } from './components/gps-map.js?v=2';
import { mountReceiptPayButton } from './components/receipt-button.js?v=9';

initLightStream(document.getElementById('portalLightCanvas'));

const root = document.getElementById('portalAppRoot');
const PROVIDERS = ['Payme', 'Click', 'Uzum Bank', 'Humo / Uzcard'];

let profile = mockServer.getSession();
let authMode = 'login'; // 'login' | 'register'
let portalMode = 'citizen'; // 'citizen' | 'operator'
let activeTab = 'overview'; // 'overview' | 'gps' | 'payments' | 'reports' | 'profile' | 'dispatch'
let selectedProvider = 'Payme';
let lastTxn = profile?.payments?.[0] || null;
let portalGpsInstance = null;

function downloadReceipt(user, txn) {
  const text = mockServer.buildReceiptText(user, txn);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `EcoTrack-Receipt-${txn.id}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function cleanupMap() {
  if (portalGpsInstance) {
    portalGpsInstance.destroy();
    portalGpsInstance = null;
  }
}

function render() {
  cleanupMap();
  if (!profile) renderAuthScreen();
  else renderAppShell();
}

/* =========================================================
   1. DEDICATED AUTH SCREEN (SIGN IN / CREATE ACCOUNT)
========================================================= */
function renderAuthScreen() {
  const presets = Object.values(DEMO_PROFILES);

  root.innerHTML = `
    <div class="auth-page">
      <header class="auth-topbar">
        <a class="brand" href="index.html" aria-label="EcoTrack home">
          <span class="brand-badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 17c7-1 12-6 15-14-1 9-6 15-13 15-1.5 0-2-.5-2-1Z"/>
              <path d="M6 18c3-4 7-7 12-10"/>
            </svg>
          </span>
          <span>eco<span class="brand-dim">track</span></span>
        </a>
        <a class="back-site-link" href="index.html">← Back to website</a>
      </header>

      <div class="auth-stage">
        <div class="auth-shell">
          <div class="portal-info-card">
            <div class="panel-eyebrow">ECOTRACK CITIZEN PORTAL · DEMO</div>
            <h3>Your household.<br><span class="serif-italic">One unified portal.</span></h3>
            <p>
              Choose a fictional demo household to explore the route, sample waste fees, and missed-pickup reports. Do not enter real personal or payment details.
            </p>
            <div class="portal-feature-list">
              <div class="pf-item">
                <span class="pf-num">01</span>
                <div>
                  <strong>Fictional household profiles</strong>
                  <span>Explore sample service areas and an illustrative truck route.</span>
                </div>
              </div>
              <div class="pf-item">
                <span class="pf-num">02</span>
                <div>
                  <strong>Simulated waste fee checkout</strong>
                  <span>Illustrative payment flow and receipt; no money moves.</span>
                </div>
              </div>
              <div class="pf-item">
                <span class="pf-num">03</span>
                <div>
                  <strong>Simulated neighborhood route &amp; alerts</strong>
                  <span>Explore a simulated route and submit a demo missed-pickup report.</span>
                </div>
              </div>
            </div>
            <div class="portal-disclaimer mono">
              fictional profiles · browser-only demo · no real OneID, payments, or GPS
            </div>
          </div>

          <div class="portal-auth-card">
            <div class="auth-head"><span class="status-pill"><span class="status-dot"></span> browser-only demo</span></div>
            <h4 class="auth-title">Choose a fictional profile</h4>
            <p class="auth-sub">Use a sample profile below. Real identity numbers and personal details are not accepted.</p>
            <div class="preset-wrap">
              <div class="preset-chips">
                ${presets.map((p) => `
                  <button type="button" class="preset-chip" data-preset="${p.demoId}">
                    <span class="mono">${p.demoId}</span>
                    <small>${p.fullName} · ${p.mahalla}</small>
                  </button>`).join('')}
              </div>
            </div>
            <input id="demoIdInput" type="hidden" value="" />
            <button type="button" class="stateful-btn stateful-btn--lime" id="loginSubmitBtn" style="margin-top:16px;"></button>
            <div class="inline-note" id="authErrorNote" style="color:#ff6961;"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const input = root.querySelector('#demoIdInput');
  const errNote = root.querySelector('#authErrorNote');
  const btn = root.querySelector('#loginSubmitBtn');

  root.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.preset;
      root.querySelectorAll('.preset-chip').forEach((item) => item.classList.toggle('active', item === chip));
      errNote.textContent = '';
    });
  });

  wireStatefulButton(btn, {
    idleLabel: 'Enter Demo Portal →',
    loadingLabel: 'Loading sample profile...',
    successLabel: 'Demo Ready',
    errorLabel: 'Choose a profile',
    onAction: async () => {
      errNote.textContent = '';
      try {
        const res = await mockServer.loginWithDemoId(input.value);
        profile = res.profile;
        lastTxn = profile.payments?.[0] || null;
        activeTab = 'overview';
        window.setTimeout(() => render(), 550);
      } catch (err) {
        errNote.textContent = err.message;
        throw err;
      }
    }
  });
}

/* =========================================================
   2. FULL-SCREEN PORTAL APP SHELL (SIDEBAR + WORKSPACE)
========================================================= */
function renderAppShell() {
  const p = profile;
  const initials = p.fullName
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const TAB_TITLES = {
    overview: 'Household <span class="serif-italic">overview.</span>',
    gps: 'Live truck <span class="serif-italic">tracking.</span>',
    payments: 'Waste utility <span class="serif-italic">payments.</span>',
    reports: 'Missed pickup <span class="serif-italic">reports.</span>',
    profile: 'Profile &amp; <span class="serif-italic">settings.</span>',
    dispatch: 'Operator <span class="serif-italic">dispatch.</span>'
  };

  const notifications = p.notifications || [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  root.innerHTML = `
    <div class="app-layout">
      <aside class="app-sidebar">
        <div class="sidebar-brand">
          <a class="brand" href="index.html">
            <span class="brand-badge">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 17c7-1 12-6 15-14-1 9-6 15-13 15-1.5 0-2-.5-2-1Z"/>
              </svg>
            </span>
            <span>eco<span class="brand-dim">track</span></span>
          </a>
          <span class="sidebar-pill">${portalMode === 'operator' ? 'OPS' : 'PORTAL'}</span>
        </div>

        <div class="role-switch" role="group" aria-label="Portal role mode">
          <button type="button" class="role-switch-btn ${portalMode === 'citizen' ? 'active' : ''}" data-role-mode="citizen">Citizen</button>
          <button type="button" class="role-switch-btn ${portalMode === 'operator' ? 'active' : ''}" data-role-mode="operator">Operator</button>
        </div>

        <nav class="sidebar-nav" aria-label="Portal navigation">
          ${
            portalMode === 'citizen'
              ? `
            <button type="button" class="snav-btn ${activeTab === 'overview' ? 'active' : ''}" data-tab="overview"><span class="snav-icon">◈</span><span>Overview</span></button>
            <button type="button" class="snav-btn ${activeTab === 'gps' ? 'active' : ''}" data-tab="gps"><span class="snav-icon">◎</span><span>Live Truck GPS</span></button>
            <button type="button" class="snav-btn ${activeTab === 'payments' ? 'active' : ''}" data-tab="payments"><span class="snav-icon">◷</span><span>Waste Payments</span></button>
            <button type="button" class="snav-btn ${activeTab === 'reports' ? 'active' : ''}" data-tab="reports"><span class="snav-icon">⌁</span><span>Missed Reports</span></button>
            <button type="button" class="snav-btn ${activeTab === 'profile' ? 'active' : ''}" data-tab="profile"><span class="snav-icon">⌘</span><span>Profile &amp; Settings</span></button>
          `
              : `
            <button type="button" class="snav-btn ${activeTab === 'dispatch' ? 'active' : ''}" data-tab="dispatch"><span class="snav-icon">⌁</span><span>Dispatch Queue</span></button>
            <button type="button" class="snav-btn ${activeTab === 'gps' ? 'active' : ''}" data-tab="gps"><span class="snav-icon">◎</span><span>Live Fleet GPS</span></button>
          `
          }
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <div class="profile-avatar">${initials}</div>
            <div class="sidebar-user-meta">
              <strong>${p.fullName}</strong>
              <span>${p.accountId}</span>
            </div>
          </div>
          <a class="back-site-link" href="index.html" style="justify-content:center;">← Back to website</a>
          <button type="button" class="btn-outline-dark" id="appSignOutBtn" style="padding:8px 12px;font-size:12px;">Sign out</button>
        </div>
      </aside>

      <div class="app-main">
        <header class="app-topbar">
          <div class="app-topbar-title">
            <h1>${TAB_TITLES[activeTab]}</h1>
            <span class="verified-tag mono">${portalMode === 'operator' ? 'Control Room' : 'Demo profile active'}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="status-pill"><span class="status-dot"></span> ${p.assignedTruck} · ${p.mahalla}</span>
            <div class="notif-wrap">
              <button type="button" class="notif-bell-btn" id="notifBellBtn" aria-label="Notifications">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                ${unreadCount > 0 ? `<span class="notif-badge" id="notifBadge">${unreadCount}</span>` : ''}
              </button>
              <div class="notif-popover" id="notifPopover">
                <div class="notif-head">
                  <span class="panel-eyebrow">notifications</span>
                  <span class="notif-count-pill tabular">${notifications.length} total</span>
                </div>
                <div class="notif-list">
                  ${
                    notifications.length
                      ? notifications
                          .slice(0, 8)
                          .map(
                            (n) => `
                        <div class="notif-item ${n.read ? '' : 'unread'}">
                          <div class="notif-item-top">
                            <strong>${n.title}</strong>
                            <span class="tabular">${n.time.slice(11) || n.time}</span>
                          </div>
                          <p>${n.body}</p>
                        </div>`
                          )
                          .join('')
                      : `<p style="margin:12px 6px;font-size:12.5px;color:var(--text-muted);text-align:center;">No notifications yet. Pay a bill, redeem EcoPoints, or submit a report.</p>`
                  }
                </div>
              </div>
            </div>
          </div>
        </header>

        <main class="app-content" id="appTabBody"></main>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-role-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.roleMode;
      if (next === portalMode) return;
      portalMode = next;
      activeTab = portalMode === 'operator' ? 'dispatch' : 'overview';
      profile = mockServer.getSession() || profile;
      renderAppShell();
    });
  });

  root.querySelectorAll('.snav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      renderAppShell();
    });
  });

  const notifBtn = root.querySelector('#notifBellBtn');
  const notifPop = root.querySelector('#notifPopover');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opened = notifPop.classList.toggle('open');
    if (opened && unreadCount > 0) {
      profile = mockServer.markNotificationsRead(profile.demoId) || profile;
      root.querySelector('#notifBadge')?.remove();
    }
  });
  document.addEventListener(
    'click',
    () => notifPop?.classList.remove('open'),
    { once: true }
  );

  root.querySelector('#appSignOutBtn')?.addEventListener('click', () => {
    mockServer.logout();
    profile = null;
    lastTxn = null;
    portalMode = 'citizen';
    authMode = 'login';
    render();
  });

  const body = root.querySelector('#appTabBody');
  body.classList.toggle('full-bleed', activeTab === 'gps');
  if (activeTab === 'overview') renderOverviewTab(body);
  else if (activeTab === 'gps') renderGpsTab(body);
  else if (activeTab === 'payments') renderPaymentsTab(body);
  else if (activeTab === 'reports') renderReportsTab(body);
  else if (activeTab === 'profile') renderProfileTab(body);
  else if (activeTab === 'dispatch') renderOperatorDispatchTab(body);

  bindCopyChips(root);
}

function renderOverviewTab(body) {
  const p = profile;
  const isDebt = p.balance < 0;
  const canRedeem = (p.ecoPoints || 0) >= 100;
  const redeemPts = (p.ecoPoints || 0) >= 200 ? 200 : 100;
  const redeemUzs = redeemPts === 200 ? 5000 : 2500;

  const weekDays = [
    { d: 'Mon', st: 'done', mark: '✓', sub: '09:28' },
    { d: 'Tue', st: 'off', mark: '—', sub: 'Rest' },
    { d: 'Wed', st: 'done', mark: '✓', sub: '09:34' },
    { d: 'Thu', st: 'off', mark: '—', sub: 'Rest' },
    { d: 'Fri', st: 'next', mark: '●', sub: '09:30' },
    { d: 'Sat', st: 'off', mark: '—', sub: 'Rest' },
    { d: 'Sun', st: 'off', mark: '—', sub: 'Rest' }
  ];

  body.innerHTML = `
    <div class="overview-kpis">
      <div class="ov-card ${isDebt ? 'debt-highlight' : 'highlight'}">
        <span class="ov-label">${isDebt ? 'sample balance due' : 'sample prepaid balance'}</span>
        <div class="ov-val tabular">${formatUzs(p.balance)}</div>
        <div class="ov-sub">Monthly tariff: ${formatUzs(p.monthlyTariff)} (${p.residentsCount} residents)</div>
      </div>
      <div class="ov-card">
        <span class="ov-label">assigned collection route</span>
        <div class="ov-val" style="font-size:24px;">${p.assignedTruck}</div>
        <div class="ov-sub">${p.operator} · ${p.schedule}</div>
      </div>
      <div class="ov-card">
        <span class="ov-label">ecotrack rewards</span>
        <div class="ov-val ov-val--accent tabular">+${p.ecoPoints} pts</div>
        <div class="ov-sub">Redeem points directly toward your waste bill</div>
      </div>
    </div>

    <!-- EcoPoints Cashback Bar -->
    <div class="rewards-bar">
      <div>
        <span class="panel-eyebrow">ecorewards cashback</span>
        <strong style="display:block;font-size:15px;margin-top:4px;">Convert EcoPoints into utility balance credit</strong>
        <span style="font-size:12.5px;color:var(--text-muted);">${canRedeem ? `You have ${p.ecoPoints} pts ready — redeem ${redeemPts} pts for +${formatUzs(redeemUzs)}.` : `Earn ${100 - (p.ecoPoints || 0)} more pts to unlock +2 500 UZS credit.`}</span>
      </div>
      <div style="min-width:230px;">
        <button type="button" class="stateful-btn stateful-btn--lime" id="redeemEcoBtn" ${canRedeem ? '' : 'disabled'}></button>
      </div>
    </div>

    <!-- Weekly Collection Calendar -->
    <div class="history-card">
      <div class="history-head">
        <span class="panel-eyebrow">weekly collection schedule</span>
        <span class="mono" style="font-size:11.5px;color:var(--text-muted);">${p.assignedTruck} · ${p.schedule}</span>
      </div>
      <div class="week-strip">
        ${weekDays
          .map(
            (w) => `
          <div class="day-cell ${w.st}">
            <span class="day-name">${w.d}</span>
            <span class="day-mark">${w.mark}</span>
            <span class="day-sub">${w.sub}</span>
          </div>`
          )
          .join('')}
      </div>
    </div>

    <div class="portal-dash-grid">
      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">household details</span>
          ${createCopyChipHtml(p.accountId, p.accountId)}
        </div>
        <div class="profile-grid" style="grid-template-columns:1fr;">
          <div class="profile-field"><span>fictional address</span><strong>${p.address}, ${p.district}</strong></div>
          <div class="profile-field"><span>demo profile ID</span><strong class="mono">${p.demoId}</strong></div>
        </div>
        <div style="display:flex;gap:10px;margin-top:14px;">
          <button type="button" class="btn-lime-solid" id="goPayBtn">${isDebt ? `Try sample payment · ${formatUzs(Math.abs(p.balance))}` : 'Try sample balance top-up'}</button>
          <button type="button" class="btn-outline-dark" id="goGpsBtn">Open live GPS</button>
        </div>
      </div>

      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">sample transactions</span>
          <span class="mono" style="font-size:11px;color:var(--text-dim);">${p.payments.length} total</span>
        </div>
        <div class="history-list">
          ${
            p.payments.length
              ? p.payments
                  .slice(0, 3)
                  .map(
                    (tx) => `
                  <div class="history-row">
                    <div>
                      <strong>${tx.note}</strong>
                      <span class="mono">${tx.id} · ${tx.date}</span>
                    </div>
                    <div class="history-amt">
                      <strong class="tabular">+${formatUzs(tx.amount)}</strong>
                      <span class="paid-pill mono">${tx.status}</span>
                    </div>
                  </div>`
                  )
                  .join('')
              : `<p style="font-size:13px;color:var(--text-muted);margin:0;">No payments yet. Go to Waste Payments to make your first payment.</p>`
          }
        </div>
      </div>
    </div>
  `;

  const redeemBtn = body.querySelector('#redeemEcoBtn');
  if (redeemBtn) {
    wireStatefulButton(redeemBtn, {
      idleLabel: canRedeem ? `Redeem ${redeemPts} pts → +${formatUzs(redeemUzs)}` : 'Need 100 pts',
      loadingLabel: 'Crediting balance...',
      successLabel: `+${formatUzs(redeemUzs)} Credited`,
      errorLabel: 'Not enough pts',
      onAction: async () => {
        const res = await mockServer.redeemEcoPoints({
          demoId: profile.demoId,
          points: redeemPts,
          uzsValue: redeemUzs
        });
        profile = res.profile;
        window.setTimeout(() => renderAppShell(), 700);
      }
    });
  }

  body.querySelector('#goPayBtn')?.addEventListener('click', () => {
    activeTab = 'payments';
    renderAppShell();
  });
  body.querySelector('#goGpsBtn')?.addEventListener('click', () => {
    activeTab = 'gps';
    renderAppShell();
  });
}

function renderOperatorDispatchTab(body) {
  const reports = mockServer.getAllReports();
  const openCount = reports.filter((r) => r.status !== 'Resolved').length;

  body.innerHTML = `
    <div class="overview-kpis">
      <div class="ov-card highlight">
        <span class="ov-label">active sanitation fleet</span>
        <div class="ov-val tabular">3 trucks</div>
        <div class="ov-sub">Three fictional vehicles in this demo</div>
      </div>
      <div class="ov-card ${openCount > 0 ? 'debt-highlight' : ''}">
        <span class="ov-label">open citizen reports</span>
        <div class="ov-val tabular">${openCount}</div>
        <div class="ov-sub">Stored in this browser only</div>
      </div>
      <div class="ov-card">
        <span class="ov-label">on-time pickup sla</span>
        <div class="ov-val tabular" style="color:var(--lime);">Demo</div>
        <div class="ov-sub">Sample recovery workflow · no live operational data</div>
      </div>
    </div>

    <div class="portal-dash-grid">
      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">incoming missed pickup tickets</span>
          <span class="mono" style="font-size:11px;color:var(--text-dim);">${reports.length} total</span>
        </div>
        <div class="history-list" id="opTicketsList">
          ${reports
            .map(
              (r) => `
            <div class="op-ticket-card status-${r.status}">
              <div class="op-ticket-head">
                <div>
                  <strong style="font-size:14px;">${r.reason} · ${r.mahalla}</strong>
                  <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${r.citizenName} · ${r.address}</div>
                  <div style="font-size:11px;color:var(--text-dim);margin-top:2px;">${r.id} · ${r.date} · ${r.assignedTruck}</div>
                </div>
                <span class="paid-pill">${r.status}</span>
              </div>
              <div class="op-ticket-actions">
                <button type="button" class="op-action-btn" data-op-act="Verified" data-j="${r.demoId}" data-id="${r.id}" ${r.status !== 'Submitted' ? 'disabled' : ''}>1. Verify Miss</button>
                <button type="button" class="op-action-btn" data-op-act="Dispatched" data-j="${r.demoId}" data-id="${r.id}" ${r.status !== 'Verified' ? 'disabled' : ''}>2. Dispatch Recovery</button>
                <button type="button" class="op-action-btn primary" data-op-act="Resolved" data-j="${r.demoId}" data-id="${r.id}" ${r.status === 'Resolved' ? 'disabled' : ''}>3. Mark Resolved</button>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>

      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">street priority engine (2-factor)</span>
          <span style="font-size:11.5px;color:var(--text-dim);">complaints + elapsed days</span>
        </div>
        <div class="priority-list">
          <div class="priority-item">
            <div>
              <strong style="display:block;font-size:13px;">${profile.mahalla}</strong>
              <span style="font-size:11px;color:var(--text-dim);">${openCount} open report(s) · ${profile.assignedTruck}</span>
            </div>
            <span class="priority-score">${openCount > 0 ? '94 Urgent' : '22 Normal'}</span>
          </div>
          <div class="priority-item">
            <div>
              <strong style="display:block;font-size:13px;">Yunusobod 7-mavze</strong>
              <span style="font-size:11px;color:var(--text-dim);">2 reports · 2d since pickup · Truck #11</span>
            </div>
            <span class="priority-score">78 High</span>
          </div>
          <div class="priority-item">
            <div>
              <strong style="display:block;font-size:13px;">Chilonzor 4-mavze</strong>
              <span style="font-size:11px;color:var(--text-dim);">0 reports · collected today · Truck #04</span>
            </div>
            <span class="priority-score">16 Low</span>
          </div>
        </div>
        <button type="button" class="btn-outline-dark" id="opOpenMapBtn" style="margin-top:16px;">Open Live Fleet Map</button>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-op-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'Updating...';
      const updated = await mockServer.updateReportStatus({
        demoId: btn.dataset.j,
        reportId: btn.dataset.id,
        nextStatus: btn.dataset.opAct
      });
      if (updated && updated.demoId === profile.demoId) {
        profile = updated;
      }
      renderAppShell();
    });
  });

  body.querySelector('#opOpenMapBtn')?.addEventListener('click', () => {
    activeTab = 'gps';
    renderAppShell();
  });
}

function renderGpsTab(body) {
  const p = profile;
  body.innerHTML = `
    <div class="portal-map-box">
      <div class="map-hud-top">
        <div class="map-chip">
          <span class="status-dot"></span>
          <span id="pMapBadge"><strong>${p.assignedTruck}</strong> · En route to ${p.mahalla}</span>
        </div>
        <div class="map-controls">
          <button type="button" class="ctrl-btn active" id="pPlayBtn">Pause</button>
          <button type="button" class="ctrl-btn" id="pStepBtn">Step →</button>
        </div>
      </div>
      <div id="portalLeafletMap" class="leaflet-map-host"></div>
      <div class="map-zoom-stack">
        <button type="button" class="zoom-btn" id="pZoomIn">+</button>
        <button type="button" class="zoom-btn" id="pZoomOut">−</button>
        <button type="button" class="zoom-btn" id="pRecenter">◎</button>
      </div>
      <div class="map-hud-bottom">
        <div class="map-chip">
          <span id="pEtaChip">ETA: 6 min</span>
          <span style="opacity:0.4;">·</span>
          <strong>${p.address}</strong>
        </div>
      </div>
    </div>
  `;

  portalGpsInstance = createEcoTrackMap('portalLeafletMap', {
    truckLabel: p.assignedTruck,
    destLabel: `Your Street · ${p.mahalla}`,
    onUpdate: (info) => {
      const badge = document.getElementById('pMapBadge');
      const eta = document.getElementById('pEtaChip');
      if (badge) badge.innerHTML = `<strong>${p.assignedTruck}</strong> · ${info.street} · ${info.speedKmh} km/h`;
      if (eta) eta.textContent = info.eta === 0 ? 'Status: Arrived at your street' : `ETA: ${info.eta} min (${info.percent}%)`;
    }
  });

  let playing = true;
  body.querySelector('#pPlayBtn')?.addEventListener('click', (e) => {
    playing = !playing;
    portalGpsInstance?.setAutoPlay(playing);
    e.currentTarget.textContent = playing ? 'Pause' : 'Play';
    e.currentTarget.classList.toggle('active', playing);
  });
  body.querySelector('#pStepBtn')?.addEventListener('click', () => portalGpsInstance?.stepForward());
  body.querySelector('#pZoomIn')?.addEventListener('click', () => portalGpsInstance?.zoomIn());
  body.querySelector('#pZoomOut')?.addEventListener('click', () => portalGpsInstance?.zoomOut());
  body.querySelector('#pRecenter')?.addEventListener('click', () => portalGpsInstance?.recenter());
}

function renderPaymentsTab(body) {
  const p = profile;
  const isDebt = p.balance < 0;
  const defaultPay = isDebt ? Math.abs(p.balance) : p.monthlyTariff;

  body.innerHTML = `
    <div class="portal-dash-grid">
      <div class="checkout-card">
        <div class="panel-eyebrow">payment simulation · no money moves</div>
        <h4>Simulate a waste <span class="serif-italic">fee payment.</span></h4>
        <p class="auth-sub" style="margin-bottom:14px;">Sample balance for ${p.operator} (${p.accountId}). No real payment is processed.</p>

        <div class="provider-grid">
          ${PROVIDERS.map(
            (prov) => `<button type="button" class="provider-pill ${prov === selectedProvider ? 'active' : ''}" data-provider="${prov}">${prov}</button>`
          ).join('')}
        </div>

        <div class="amount-presets">
          <button type="button" class="amt-chip" data-amt="${p.monthlyTariff}">1 month · ${formatUzs(p.monthlyTariff)}</button>
          ${isDebt ? `<button type="button" class="amt-chip" data-amt="${Math.abs(p.balance)}">Full debt · ${formatUzs(Math.abs(p.balance))}</button>` : ''}
          <button type="button" class="amt-chip" data-amt="${p.monthlyTariff * 3}">3 months · ${formatUzs(p.monthlyTariff * 3)}</button>
        </div>

        <label class="auth-label" for="pPayAmount">
          <span>AMOUNT (UZS)</span>
          <span class="mono" style="color:var(--text-dim);">Demo only · no card details</span>
        </label>
        <input id="pPayAmount" class="auth-input mono" type="number" min="5000" step="1000" value="${defaultPay}" />

        <div id="receiptPayHost"></div>
        <div class="inline-note" id="pPayNote"></div>

        ${
          lastTxn
            ? `
          <div class="receipt-strip">
            <div class="receipt-top">
              <div>
                <span class="mono" style="font-size:10px;color:var(--lime);">SAMPLE DEMO RECEIPT</span>
                <div style="margin-top:6px;">${createCopyChipHtml(lastTxn.id, lastTxn.id)}</div>
              </div>
              <button type="button" class="progress-btn" id="pDownloadReceiptBtn"></button>
            </div>
          </div>`
            : ''
        }
      </div>

      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">demo transaction history</span>
          <span class="mono" id="pBalanceBadge" style="font-size:11px;color:var(--lime);">balance: ${formatUzs(p.balance)}</span>
        </div>
        <div class="history-list" id="pHistoryList">
          ${
            p.payments.length
              ? p.payments
                  .map(
                    (tx) => `
                  <div class="history-row">
                    <div>
                      <strong>${tx.note}</strong>
                      <span class="mono">${tx.id} · ${tx.date} · ${tx.provider}</span>
                    </div>
                    <div class="history-amt">
                      <strong class="tabular">+${formatUzs(tx.amount)}</strong>
                      <span class="paid-pill mono">${tx.status}</span>
                    </div>
                  </div>`
                  )
                  .join('')
              : `<p style="font-size:13px;color:var(--text-muted);margin:0;">No transactions recorded yet.</p>`
          }
        </div>
      </div>
    </div>
  `;

  const amountInput = body.querySelector('#pPayAmount');
  const payNote = body.querySelector('#pPayNote');
  const historyList = body.querySelector('#pHistoryList');
  const balanceBadge = body.querySelector('#pBalanceBadge');

  const receiptCtrl = mountReceiptPayButton(body.querySelector('#receiptPayHost'), {
    getPaymentDetails: () => ({
      amount: Number(amountInput.value) || 0,
      provider: selectedProvider
    }),
    onPay: async () => {
      payNote.textContent = '';
      const amt = Number(amountInput.value);
      try {
        const res = await mockServer.processPayment({
          demoId: profile.demoId,
          amount: amt,
          provider: selectedProvider,
          note: `${selectedProvider} waste utility payment`
        });
        profile = res.profile;
        lastTxn = res.transaction;
        payNote.textContent = `Demo payment of ${formatUzs(amt)} recorded locally. No money moved.`;
        if (balanceBadge) balanceBadge.textContent = `balance: ${formatUzs(profile.balance)}`;
        if (historyList) {
          historyList.innerHTML = profile.payments
            .map(
              (tx) => `
              <div class="history-row">
                <div>
                  <strong>${tx.note}</strong>
                  <span class="mono">${tx.id} · ${tx.date} · ${tx.provider}</span>
                </div>
                <div class="history-amt">
                  <strong class="tabular">+${formatUzs(tx.amount)}</strong>
                  <span class="paid-pill mono">${tx.status}</span>
                </div>
              </div>`
            )
            .join('');
        }
        return res;
      } catch (err) {
        payNote.textContent = err.message;
        throw err;
      }
    },
    onTearOff: () => {
      renderAppShell();
    }
  });

  const syncLabel = () => receiptCtrl?.refreshLabel();
  amountInput.addEventListener('input', syncLabel);

  body.querySelectorAll('.provider-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedProvider = btn.dataset.provider;
      body.querySelectorAll('.provider-pill').forEach((b) => b.classList.toggle('active', b === btn));
      syncLabel();
    });
  });

  body.querySelectorAll('.amt-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      amountInput.value = chip.dataset.amt;
      syncLabel();
    });
  });

  const dlBtn = body.querySelector('#pDownloadReceiptBtn');
  if (dlBtn && lastTxn) {
    wireProgressButton(dlBtn, {
      label: 'Download receipt',
      doneLabel: 'Saved .txt',
      onComplete: () => downloadReceipt(profile, lastTxn)
    });
  }
}

function renderReportsTab(body) {
  const p = profile;
  const reports = p.reports || [];

  body.innerHTML = `
    <div class="portal-dash-grid">
      <div class="checkout-card">
        <div class="panel-eyebrow">location-linked report</div>
        <h4>Report a <span class="serif-italic">missed pickup.</span></h4>
        <p class="auth-sub" style="margin-bottom:14px;">Attaches the fictional address (${p.address}) to a browser-only demo report for ${p.operator}.</p>

        <label class="auth-label" for="rptReason"><span>ISSUE TYPE</span></label>
        <select id="rptReason" class="auth-select" style="margin-bottom:10px;">
          <option value="Truck skipped our street">Truck skipped our street</option>
          <option value="Delayed more than 2 hours">Delayed more than 2 hours</option>
          <option value="Overflowing neighborhood container">Overflowing neighborhood container</option>
        </select>

        <label class="auth-label" for="rptNote"><span>DETAILS (OPTIONAL)</span></label>
        <input id="rptNote" class="auth-input auth-input--sm" type="text" placeholder="e.g. Gate #2 entrance on ${p.mahalla}" />

        <button type="button" class="stateful-btn stateful-btn--lime" id="rptSubmitBtn" style="margin-top:14px;"></button>
      </div>

      <div class="history-card">
        <div class="history-head">
          <span class="panel-eyebrow">your submitted reports</span>
          <span class="mono" style="font-size:11px;color:var(--text-dim);">${reports.length} ${reports.length === 1 ? 'ticket' : 'tickets'}</span>
        </div>
        <div class="history-list">
          ${
            reports.length
              ? reports
                  .map(
                    (r) => `
                  <div class="history-row">
                    <div>
                      <strong>${r.reason}</strong>
                      <span class="mono">${r.id} · ${r.date} · ${r.note}</span>
                    </div>
                    <span class="paid-pill mono">${r.status}</span>
                  </div>`
                  )
                  .join('')
              : `<p style="font-size:13px;color:var(--text-muted);margin:0;">No missed pickup reports submitted for ${p.address}.</p>`
          }
        </div>
      </div>
    </div>
  `;

  wireStatefulButton(body.querySelector('#rptSubmitBtn'), {
    idleLabel: 'Send Report to Operator →',
    loadingLabel: 'Sending location report...',
    successLabel: 'Report Sent',
    errorLabel: 'Failed',
    onAction: async () => {
      const res = await mockServer.submitCitizenReport({
        demoId: profile.demoId,
        reason: body.querySelector('#rptReason').value,
        note: body.querySelector('#rptNote').value
      });
      profile = res.profile;
      window.setTimeout(() => renderAppShell(), 600);
    }
  });
}

function renderProfileTab(body) {
  const p = profile;
  const alertOn = p.alertEnabled !== false;

  body.innerHTML = `
    <div class="history-card">
      <div class="history-head">
        <span class="panel-eyebrow">fictional demo profile</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${createCopyChipHtml(p.demoId, `Demo ID: ${p.demoId}`)}
          ${createCopyChipHtml(p.accountId, p.accountId)}
        </div>
      </div>

      <div class="profile-grid">
        <div class="profile-field"><span>full name</span><strong>${p.fullName}</strong></div>
        <div class="profile-field"><span>date of birth</span><strong class="mono">${p.birthDate}</strong></div>
        <div class="profile-field"><span>phone</span><strong class="mono">${p.phone}</strong></div>
        <div class="profile-field"><span>district &amp; address</span><strong>${p.district}, ${p.address}</strong></div>
        <div class="profile-field"><span>sanitation operator</span><strong>${p.operator}</strong></div>
        <div class="profile-field"><span>schedule &amp; truck</span><strong>${p.assignedTruck} · ${p.schedule}</strong></div>
      </div>

      <div class="toggle-row" style="margin-top:16px;">
        <div>
          <strong style="display:block;font-size:14px;">5-Minute Geofence Push Alerts</strong>
          <span style="font-size:12.5px;color:var(--text-muted);">Notify me automatically when ${p.assignedTruck} approaches ${p.mahalla}.</span>
        </div>
        <button type="button" class="switch-btn ${alertOn ? 'on' : ''}" id="alertSwitchBtn" aria-pressed="${alertOn}"><span></span></button>
      </div>
    </div>
  `;

  body.querySelector('#alertSwitchBtn')?.addEventListener('click', () => {
    profile = mockServer.toggleAlertSetting(profile.demoId, !(profile.alertEnabled !== false));
    renderAppShell();
  });
}

render();
