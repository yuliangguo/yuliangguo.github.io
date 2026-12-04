(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ── 1. KaTeX Math Rendering ── */
  const renderMath = () => {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true }
        ],
        throwOnError: false
      });
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderMath);
  } else {
    renderMath();
  }
  window.addEventListener('load', renderMath);

  /* ── 2. Side rail: shown once the hero is scrolled past, marks the section in view ── */
  const nav = $('#nav');
  const hero = $('#top');
  const rail = $('#rail');
  const railLinks = $$('#rail a[href^="#"]');
  const railTargets = railLinks.map(a => $(a.getAttribute('href')));
  // each sub-link belongs to the closest top-level link above it
  const railParent = railLinks.map((a, i) => {
    let p = i;
    while (p > 0 && railLinks[p].classList.contains('sub')) p--;
    return p;
  });

  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const pastHero = window.scrollY > (hero ? hero.offsetHeight - 120 : 320);
    if (nav) nav.classList.toggle('solid', pastHero);
    if (rail) rail.classList.toggle('show', pastHero);
    let cur = 0;
    railTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < window.innerHeight * 0.35) cur = i; });
    const top = railParent[cur];
    railLinks.forEach((a, i) => {
      const sub = a.classList.contains('sub');
      a.classList.toggle('on', i === cur || (!sub && i === top));
      if (sub) a.classList.toggle('open', railParent[i] === top);
      if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ── 3. Expandable Disclosures (Algorithm 1, Implementation Notes, Tables) ── */
  $$('.disclosure-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = document.getElementById(btn.dataset.target);
      if (!panel) return;
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.hidden = open;
    });
  });

  /* ── 3b. Overview Video Interactive Chapter Jump Bar ── */
  const ovVid = $('#overviewVideo');
  const ovChapters = $('#overviewChapters');
  if (ovVid && ovChapters) {
    const OV_SECS = [
      { t: 0.0,   label: '0:00 · Overview' },
      { t: 10.8,  label: '0:11 · Problem' },
      { t: 49.1,  label: '0:49 · Flow Flip & Masking' },
      { t: 97.8,  label: '1:38 · Forward & Backward SuGA' },
      { t: 137.6, label: '2:18 · Benchmarks' },
      { t: 185.9, label: '3:06 · Physical Rollouts' },
      { t: 233.3, label: '3:53 · 3-Regime Law' }
    ];
    const btns = OV_SECS.map((sec, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = 'font-size:12.5px;padding:6px 10px';
      b.textContent = sec.label;
      if (idx === 0) b.classList.add('on');
      b.addEventListener('click', () => {
        ovVid.currentTime = sec.t;
        ovVid.play().catch(() => {});
        btns.forEach((el, j) => el.classList.toggle('on', j === idx));
      });
      ovChapters.appendChild(b);
      return b;
    });
    const syncOvChapter = () => {
      const ct = ovVid.currentTime || 0;
      let active = 0;
      OV_SECS.forEach((sec, idx) => { if (ct >= sec.t - 0.15) active = idx; });
      btns.forEach((el, j) => el.classList.toggle('on', j === active));
    };
    ovVid.addEventListener('timeupdate', syncOvChapter);
    ovVid.addEventListener('seeked', syncOvChapter);
  }

  /* ── 4. Physical Robot Synchronized Rollout Player ── */
  const COMP_TABS = [
    {
      id: 'pi05_pens', label: 'π<sub>0.5</sub><sup>†</sup> · Pens',
      note: '<b>π<sub>0.5</sub><sup>†</sup> · Insert Pens:</b> Naive MT collapses to <b>0% SR</b>, whereas SuGA reaches <b>30% SR</b> (vs. 20% ST).'
    },
    {
      id: 'pi05_caps', label: 'π<sub>0.5</sub><sup>†</sup> · Caps',
      note: '<b>π<sub>0.5</sub><sup>†</sup> · Unscrew Caps:</b> Naive MT stalls before wrist rotation (<b>0% SR</b>), whereas SuGA restores unscrewing (<b>50% SR</b>).'
    },
    {
      id: 'pi05_lego', label: 'π<sub>0.5</sub><sup>†</sup> · Lego',
      note: '<b>π<sub>0.5</sub><sup>†</sup> · Sort Lego:</b> Naive MT drops to 60% SR from color confusion, whereas SuGA reaches <b>85% SR</b> (vs. 80% ST).'
    },
    {
      id: 'xr1_pens', label: 'XR-1<sup>†</sup> · Pens',
      note: '<b>XR-1<sup>†</sup> · Insert Pens:</b> Specialist scores <b>0% SR</b>, whereas SuGA reaches <b>15% SR</b> cleanly in 23.1 s (3.5× faster than MT).'
    },
    {
      id: 'xr1_caps', label: 'XR-1<sup>†</sup> · Caps',
      note: '<b>XR-1<sup>†</sup> · Unscrew Caps:</b> Multi-module conflict drops MT to 70% SR, whereas SuGA reaches <b>90% SR</b> (vs. 80% ST).'
    },
    {
      id: 'xr1_lego', label: 'XR-1<sup>†</sup> · Lego',
      note: '<b>XR-1<sup>†</sup> · Sort Lego:</b> SuGA reaches <b>95% SR and 99% progress</b>, surpassing 3× specialists across all tasks.'
    }
  ];

  const fsTabs = $('#fsTabs');
  const fsViews = $('#fsViews');
  const fsRead = $('#fsRead');
  let curTab = COMP_TABS[0];
  let compRate = 1;
  let activeVideo = null;

  function renderComp(autoPlay = false) {
    if (!fsViews) return;
    fsViews.innerHTML = '';
    const holder = document.createElement('div');
    holder.className = 'fs-single';
    const v = document.createElement('video');
    v.src = `comparisons/${curTab.id}_st_vs_mt_vs_suga.mp4?v=20261204a`;
    v.poster = `assets/posters/${curTab.id}.jpg?v=20261204a`;
    v.controls = true;
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.style.cssText = 'display:block;width:100%;aspect-ratio:16/9;background:#fff';
    v.playbackRate = compRate;
    holder.appendChild(v);
    fsViews.appendChild(holder);
    activeVideo = v;
    if (fsRead) fsRead.innerHTML = curTab.note;
    if (autoPlay) {
      v.currentTime = 0;
      v.playbackRate = compRate;
      v.play().catch(() => {});
    }
  }

  if (fsTabs) {
    COMP_TABS.forEach((tab, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = idx === 0 ? 'on' : '';
      b.innerHTML = tab.label;
      b.addEventListener('click', () => {
        curTab = tab;
        $$('button', fsTabs).forEach((el, j) => el.classList.toggle('on', j === idx));
        renderComp(true);
      });
      fsTabs.appendChild(b);
    });
    renderComp(false);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!activeVideo) return;
          if (e.isIntersecting) activeVideo.play().catch(() => {});
          else activeVideo.pause();
        });
      }, { threshold: 0.35 });
      io.observe($('#fs'));
    }
  }

  window.setCompSpeed = rate => {
    compRate = rate;
    if (activeVideo) activeVideo.playbackRate = rate;
    [['#fsSpd05', 0.5], ['#fsSpd1', 1], ['#fsSpd2', 2]].forEach(([sel, r]) => {
      const el = $(sel);
      if (el) el.classList.toggle('on', r === rate);
    });
  };

  window.syncRestartComp = () => {
    if (!activeVideo) return;
    activeVideo.currentTime = 0;
    activeVideo.playbackRate = compRate;
    activeVideo.play().catch(() => {});
  };

  /* ── 5. Reference Quantitative Tables ── */
  function renderTable(host, head, rows, { oursRows = [], sepRows = [] } = {}) {
    if (!host) return;
    host.innerHTML = '<thead><tr>' + head.map(h => `<th>${h}</th>`).join('') + '</tr></thead><tbody>' +
      rows.map((r, i) => {
        const cls = [oursRows.includes(i) ? 'ours' : '', sepRows.includes(i) ? 'sep' : ''].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>` + r.map(cell => {
          if (typeof cell === 'object' && cell !== null) return `<td class="${cell.cls || ''}">${cell.v}</td>`;
          return `<td>${cell}</td>`;
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
  }

  renderTable($('#realTbl'), ['Backbone & policy', 'Checkpoints', 'Lego', 'Pens', 'Caps', 'Average (prog.)'], [
    ['π<sub>0.5</sub><sup>†</sup> · Specialists (ST)', '3× (22.4 GB)', '80.0', '20.0', { v: '95.0', cls: 'best' }, '65.0 (75.7)'],
    ['π<sub>0.5</sub><sup>†</sup> · Naive MT', '1× (7.5 GB)', '60.0', { v: '0.0', cls: 'zero' }, { v: '0.0', cls: 'zero' }, '20.0 (40.0)'],
    ['π<sub>0.5</sub><sup>†</sup> · MT + SuGA (Ours)', '1× (7.6 GB)', { v: '85.0', cls: 'best' }, { v: '30.0', cls: 'best' }, '50.0', { v: '55.0 (67.7)', cls: 'best' }],
    ['XR-1<sup>†</sup> · Specialists (ST)', '3× (33.0 GB)', '90.0', { v: '0.0', cls: 'zero' }, '80.0', '56.7 (69.3)'],
    ['XR-1<sup>†</sup> · Naive MT', '1× (11.0 GB)', '80.0', '15.0', '70.0', '55.0 (67.0)'],
    ['XR-1<sup>†</sup> · MT + SuGA (Ours)', '1× (11.1 GB)', { v: '95.0', cls: 'best' }, { v: '15.0', cls: 'best' }, { v: '90.0', cls: 'best' }, { v: '66.7 (76.3)', cls: 'best' }]
  ], { oursRows: [2, 5], sepRows: [3] });

  renderTable($('#simTbl'), ['Backbone & policy', 'Bottles', 'Sweep', 'Turn mug', 'Plates', 'Hang mug', 'Average'], [
    ['π<sub>0.5</sub> · Specialists (5×)', '88', '52', '34', '76', '31', '56.2'],
    ['π<sub>0.5</sub> · Naive MT', '76', { v: '2', cls: 'zero' }, '36', '41', '30', '37.0'],
    ['π<sub>0.5</sub> · MT + SuGA (Ours)', { v: '91', cls: 'best' }, '4', { v: '53', cls: 'best' }, { v: '52', cls: 'best' }, { v: '34', cls: 'best' }, { v: '46.8', cls: 'best' }],
    ['π<sub>0.5</sub><sup>†</sup> · Specialists (5×)', '86', '55', '50', '83', '40', '62.8'],
    ['π<sub>0.5</sub><sup>†</sup> · Naive MT', { v: '91', cls: 'best' }, { v: '2', cls: 'zero' }, '54', '57', { v: '41', cls: 'best' }, '49.0'],
    ['π<sub>0.5</sub><sup>†</sup> · MT + SuGA (Ours)', '90', { v: '35', cls: 'best' }, { v: '64', cls: 'best' }, { v: '69', cls: 'best' }, '32', { v: '58.0', cls: 'best' }],
    ['ABC-DiT<sup>†</sup> · Specialists (5×)', '90', '15', '55', '75', '40', '55.0'],
    ['ABC-DiT<sup>†</sup> · Naive MT', '80', { v: '0', cls: 'zero' }, '50', '65', { v: '40', cls: 'best' }, '47.0'],
    ['ABC-DiT<sup>†</sup> · MT + SuGA (Ours)', { v: '90', cls: 'best' }, { v: '20', cls: 'best' }, { v: '55', cls: 'best' }, { v: '70', cls: 'best' }, '38', { v: '54.6', cls: 'best' }],
    ['XR-1<sup>†</sup> · Specialists (5×)', '96', '80', '38', '80', '42', '67.2'],
    ['XR-1<sup>†</sup> · Naive MT', '94', '70', '48', { v: '84', cls: 'best' }, { v: '46', cls: 'best' }, '68.4'],
    ['XR-1<sup>†</sup> · MT + SuGA (Ours)', { v: '96', cls: 'best' }, { v: '76', cls: 'best' }, { v: '68', cls: 'best' }, '72', '42', { v: '70.8', cls: 'best' }]
  ], { oursRows: [2, 5, 8, 11], sepRows: [3, 6, 9] });

  renderTable($('#rtTbl'), ['Backbone & policy', 'Added params', 'Clean avg.', 'Randomized avg.', 'Gain vs. MT'], [
    ['π<sub>0.5</sub> · Specialists (5×)', '5× storage', '44.8', '35.0', '−7.6'],
    ['π<sub>0.5</sub> · Naive MT', '0%', '51.2', '42.6', 'reference'],
    ['π<sub>0.5</sub> · MT + SuGA (Forward only)', '0%', { v: '54.4', cls: 'best' }, { v: '51.0', cls: 'best' }, { v: '+8.4', cls: 'best' }],
    ['XR-1 · Specialists (5×)', '5× storage', '62.8', '47.0', '−6.0'],
    ['XR-1 · Naive MT', '0%', '64.0', '53.0', 'reference'],
    ['XR-1 · MT + SuGA (Forward only)', '0%', { v: '73.2', cls: 'best' }, { v: '65.8', cls: 'best' }, { v: '+12.8', cls: 'best' }]
  ], { oursRows: [2, 5], sepRows: [3] });

  /* ── 6. Copy BibTeX ── */
  const copyBtn = $('#copyBibBtn');
  const bibCode = $('#bibCode');
  if (copyBtn && bibCode) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(bibCode.textContent.trim());
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = 'Copy BibTeX';
          copyBtn.classList.remove('copied');
        }, 1800);
      } catch (_) {}
    });
  }
})();
