// Ported from Nexus UI Free Components: StatefulButton, ProgressButton, CopyChip

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore
    }
    ta.remove();
  }
}

export function wireStatefulButton(btn, { idleLabel, loadingLabel = 'Verifying...', successLabel = 'Done', errorLabel = 'Error', onAction }) {
  if (!btn) return;
  let phase = 'idle';
  let resetTimer = 0;

  function render(nextPhase, customError) {
    phase = nextPhase;
    btn.dataset.phase = phase;
    btn.disabled = phase === 'loading';
    if (phase === 'loading') {
      btn.innerHTML = `<span class="sb-shimmer" aria-hidden="true"></span><span class="sb-inner"><span class="sb-spin"></span><span>${loadingLabel}</span></span>`;
    } else if (phase === 'success') {
      btn.innerHTML = `<span class="sb-inner"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 8.4 6.6 11.4 12.8 4.8"/></svg><span>${successLabel}</span></span>`;
    } else if (phase === 'error') {
      btn.innerHTML = `<span class="sb-inner"><span>!</span><span>${customError || errorLabel}</span></span>`;
    } else {
      btn.innerHTML = `<span class="sb-inner"><span>${idleLabel}</span></span>`;
    }
  }

  render('idle');

  btn.addEventListener('click', async () => {
    if (phase === 'loading') return;
    window.clearTimeout(resetTimer);
    render('loading');
    try {
      await onAction?.();
      render('success');
      resetTimer = window.setTimeout(() => render('idle'), 1600);
    } catch (err) {
      render('error', err?.message ? errorLabel : errorLabel);
      resetTimer = window.setTimeout(() => render('idle'), 1800);
    }
  });

  return {
    setIdleLabel(text) {
      idleLabel = text;
      if (phase === 'idle') render('idle');
    },
    reset() {
      window.clearTimeout(resetTimer);
      render('idle');
    }
  };
}

export function wireProgressButton(btn, { label = 'Download receipt', doneLabel = 'Receipt saved', onComplete }) {
  if (!btn) return;
  let stage = 'idle';

  function renderIdle() {
    stage = 'idle';
    btn.dataset.stage = 'idle';
    btn.innerHTML = `
      <span class="pb-fill" style="width:0%"></span>
      <span class="pb-label">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
        <span>${label}</span>
      </span>
    `;
  }

  renderIdle();

  btn.addEventListener('click', () => {
    if (stage === 'loading') return;
    if (stage === 'done') {
      renderIdle();
      return;
    }
    stage = 'loading';
    btn.dataset.stage = 'loading';
    let pct = 0;
    const fill = btn.querySelector('.pb-fill');
    const lbl = btn.querySelector('.pb-label');
    const id = window.setInterval(() => {
      pct = Math.min(100, pct + Math.round(14 + Math.random() * 16));
      if (fill) fill.style.width = `${pct}%`;
      if (lbl) lbl.innerHTML = `<span class="tabular">${pct}%</span>`;
      if (pct >= 100) {
        window.clearInterval(id);
        stage = 'done';
        btn.dataset.stage = 'done';
        if (lbl) {
          lbl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>${doneLabel}</span>`;
        }
        onComplete?.();
        window.setTimeout(() => {
          if (stage === 'done') renderIdle();
        }, 2800);
      }
    }, 85);
  });
}

export function createCopyChipHtml(value, display) {
  return `
    <button type="button" class="copy-chip" data-copy-value="${value}" aria-label="Copy ${value}">
      <span class="copy-chip__tip" aria-hidden="true">Copied</span>
      <span class="copy-chip__val mono">${display || value}</span>
      <span class="copy-chip__icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="8" y="8" width="12" height="12" rx="2.5"></rect>
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path>
        </svg>
      </span>
    </button>
  `;
}

export function bindCopyChips(root = document) {
  root.querySelectorAll('.copy-chip').forEach((chip) => {
    if (chip.dataset.bound === '1') return;
    chip.dataset.bound = '1';
    let timer = 0;
    chip.addEventListener('click', async () => {
      await writeClipboard(chip.dataset.copyValue || '');
      chip.classList.add('copied');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => chip.classList.remove('copied'), 1500);
    });
  });
}
