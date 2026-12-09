// EcoTrack Tactile Thermal Receipt Printer Button
// Stages: idle -> processing -> paid -> printing (stepped thermal feed) -> printed (hover peek) -> tearing -> idle
import { formatUzs } from './mock-server.js?v=5';

function buildBarcodeSvg(seedStr) {
  let bars = '';
  let x = 4;
  for (let i = 0; i < 44; i++) {
    const code = seedStr.charCodeAt(i % seedStr.length) + i * 13;
    const w = (code % 3) + 1;
    if (i % 2 === 0 || code % 5 !== 0) {
      bars += `<rect x="${x}" y="0" width="${w}" height="26" fill="rgba(245,247,244,0.86)"/>`;
    }
    x += w + ((code % 2) + 1.3);
    if (x > 212) break;
  }
  return `<svg viewBox="0 0 218 26" width="100%" height="26" aria-hidden="true">${bars}</svg>`;
}

const LOCK_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
const CHECK_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const TEAR_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h4M10 12h4M16 12h4M6 17l6 4 6-4"/></svg>`;

export function mountReceiptPayButton(
  container,
  { getPaymentDetails, onPay, onTearOff } = {}
) {
  if (!container) return null;

  let stage = 'idle'; // idle | processing | paid | printing | printed | tearing

  container.innerHTML = `
    <div class="rb-stage" data-stage="idle">
      <div class="rb-slot-housing">
        <button type="button" class="rb-btn" id="rbMainBtn">
          <span class="rb-icon" aria-hidden="true">${LOCK_ICON}</span>
          <span class="rb-label">Simulate payment</span>
        </button>
        <div class="rb-printer-slit" aria-hidden="true">
          <span class="rb-slit-glow"></span>
        </div>
      </div>

      <div class="rb-paper-viewport">
        <div class="rb-paper" id="rbPaper" title="Click to tear off receipt"></div>
      </div>
    </div>
  `;

  const stageEl = container.querySelector('.rb-stage');
  const btn = container.querySelector('#rbMainBtn');
  const labelEl = container.querySelector('.rb-label');
  const iconEl = container.querySelector('.rb-icon');
  const paperEl = container.querySelector('#rbPaper');

  function setStage(next) {
    stage = next;
    stageEl.dataset.stage = next;
  }

  function setIdleLabel() {
    const info = getPaymentDetails?.() || { amount: 45000, provider: 'Payme' };
    labelEl.textContent = `Simulate ${formatUzs(info.amount)} · ${info.provider}`;
    iconEl.innerHTML = LOCK_ICON;
  }

  function renderReceiptPaper(profile, txn) {
    paperEl.innerHTML = `
      <div class="rb-perf-line" aria-hidden="true"></div>
      <div class="rb-slot-shadow" aria-hidden="true"></div>
      <div class="rb-paper-inner tabular">
        <div class="rb-paper-brand">
          <strong>ECOTRACK · TASHKENT</strong>
          <span>SAMPLE RECEIPT · NO MONEY MOVED</span>
        </div>
        <div class="rb-paper-meta">
          <span>${txn.date}</span>
          <span>${txn.id}</span>
        </div>
        <div class="rb-divider"></div>
        <div class="rb-row"><span>Demo profile</span><strong>${profile.fullName}</strong></div>
        <div class="rb-row"><span>Account</span><strong>${profile.accountId}</strong></div>
        <div class="rb-row"><span>Operator</span><strong>${profile.operator}</strong></div>
        <div class="rb-row"><span>Example provider</span><strong>${txn.provider}</strong></div>
        <div class="rb-divider"></div>
        <div class="rb-row rb-total"><span>SIMULATED AMOUNT</span><strong>${formatUzs(txn.amount)}</strong></div>
        <div class="rb-row"><span>NEW BALANCE</span><strong>${formatUzs(profile.balance)}</strong></div>
        <div class="rb-barcode">
          ${buildBarcodeSvg(txn.id)}
          <span>SIMULATED · GROUP 25</span>
        </div>
      </div>
      <div class="rb-serrated" aria-hidden="true"></div>
    `;
  }

  function tearOff() {
    if (stage !== 'printed') return;
    setStage('tearing');
    btn.disabled = true;
    labelEl.textContent = 'Receipt saved';
    iconEl.innerHTML = CHECK_ICON;
    window.setTimeout(() => {
      setStage('idle');
      btn.disabled = false;
      paperEl.innerHTML = '';
      setIdleLabel();
      onTearOff?.();
    }, 520);
  }

  btn.addEventListener('click', async () => {
    if (stage === 'printed') {
      tearOff();
      return;
    }
    if (stage !== 'idle') return;

    const info = getPaymentDetails?.() || { amount: 45000, provider: 'Payme' };
    setStage('processing');
    btn.disabled = true;
    iconEl.innerHTML = `<span class="sb-spin"></span>`;
    labelEl.textContent = `Simulating ${info.provider}...`;

    try {
      const result = await onPay?.();
      if (!result) throw new Error('Payment failed');

      // Brief "Paid" confirmation beat before printing
      setStage('paid');
      iconEl.innerHTML = CHECK_ICON;
      labelEl.textContent = 'Demo recorded';

      window.setTimeout(() => {
        renderReceiptPaper(result.profile, result.transaction);
        setStage('printing');
        iconEl.innerHTML = `<span class="sb-spin"></span>`;
        labelEl.textContent = 'Printing receipt...';

        window.setTimeout(() => {
          setStage('printed');
          btn.disabled = false;
          iconEl.innerHTML = TEAR_ICON;
          labelEl.textContent = 'Tear off receipt';
        }, 1150);
      }, 420);
    } catch {
      setStage('idle');
      btn.disabled = false;
      setIdleLabel();
    }
  });

  paperEl.addEventListener('click', () => {
    if (stage === 'printed') tearOff();
  });

  setIdleLabel();

  return {
    refreshLabel: () => {
      if (stage === 'idle') setIdleLabel();
    }
  };
}
