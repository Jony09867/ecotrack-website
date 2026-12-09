// Ported from ReactBits Free Components: BlurText + CountUp
export function renderBlurText(el, text, { italicWord = '', delayMs = 70, fromColor = '#c4f536' } = {}) {
  if (!el) return;
  el.classList.add('blur-text');
  el.innerHTML = '';

  const targetItalic = italicWord ? italicWord.replace(/[.,!?]/g, '').toLowerCase() : '';
  const words = text.trim().split(/\s+/);
  words.forEach((word, i) => {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'blur-word';
    const piece = document.createElement('span');
    piece.className = 'blur-piece';
    const clean = word.replace(/[.,!?]/g, '').toLowerCase();
    const match = Boolean(targetItalic && clean === targetItalic);
    if (match) {
      piece.classList.add('serif-italic');
    } else if (fromColor) {
      piece.style.color = fromColor;
    }
    piece.style.transitionDelay = `${i * delayMs}ms`;
    piece.textContent = i === words.length - 1 ? word : `${word}\u00A0`;
    wordSpan.appendChild(piece);
    el.appendChild(wordSpan);

    if (!match && fromColor) {
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (el.classList.contains('in')) piece.style.color = '';
        }, i * delayMs + 90);
      });
    }
  });

  const triggerIn = () => {
    el.classList.add('in');
    el.querySelectorAll('.blur-piece').forEach((p, idx) => {
      if (!p.classList.contains('serif-italic')) {
        setTimeout(() => {
          p.style.color = '';
        }, idx * delayMs + 120);
      }
    });
  };

  if (el.dataset.trigger === 'load') {
    setTimeout(triggerIn, 120);
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          triggerIn();
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
  }
}

export function initCountUps(root = document) {
  const els = root.querySelectorAll('[data-countup]');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const animateEl = (el) => {
    const to = Number(el.dataset.to ?? 0);
    const from = Number(el.dataset.from ?? 0);
    const decimals = Number(el.dataset.decimals ?? 0);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const duration = Number(el.dataset.duration ?? 1400);

    const format = (val) => `${prefix}${val.toFixed(decimals)}${suffix}`;

    if (reduce) {
      el.textContent = format(to);
      return;
    }

    const start = performance.now();
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);

    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const current = from + (to - from) * easeOut(p);
      el.textContent = format(current);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = format(to);
    }

    requestAnimationFrame(step);
  };

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateEl(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2 }
  );

  els.forEach((el) => {
    io.observe(el);
    el.addEventListener('pointerenter', () => animateEl(el));
  });

  return () => io.disconnect();
}
