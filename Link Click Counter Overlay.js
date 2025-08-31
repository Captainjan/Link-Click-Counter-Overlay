// ==UserScript==
// @name         Link Click Counter Overlay
// @namespace    link-counter-overlay
// @version      1.0
// @description  Show a big on-screen number that counts link clicks across the web.
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  const KEY = 'linkClicksTotal'; // global total
  const perDomainKey = () => 'linkClicks:' + location.hostname;

  async function gmGet(key, fallback) {
    try { return (await GM_getValue(key, fallback)); } catch { return fallback; }
  }
  async function gmSet(key, val) {
    try { await GM_setValue(key, val); } catch {}
  }

  let totalGlobal = 0;
  let totalDomain = 0;

  function isCountableLink(el) {
    const a = el && el.closest && el.closest('a[href]');
    if (!a) return null;
    const href = (a.getAttribute('href') || '').trim();
    if (!href || href.startsWith('javascript:') || href.startsWith('#')) return null;
    return a;
  }

  function addStyles() {
    const css = `
      #lc_overlay {
        position: fixed; top: 16px; right: 16px; z-index: 2147483647;
        font: bold 64px/1.1 system-ui, Segoe UI, Roboto, Arial, sans-serif;
        padding: 12px 18px; background: rgba(0,0,0,.65); color: #fff;
        border-radius: 18px; box-shadow: 0 8px 30px rgba(0,0,0,.4);
        user-select: none; cursor: move; text-align: center;
      }
      #lc_overlay small { display:block; font-weight:600; font-size:12px; opacity:.85; margin-top:6px }
      #lc_overlay .row { display:flex; gap:8px; margin-top:6px }
      #lc_overlay button {
        font: 12px system-ui, Arial; padding: 4px 8px; border-radius: 10px; border: 0; background: #fff; cursor: pointer;
      }
    `;
    if (typeof GM_addStyle === 'function') GM_addStyle(css);
    else {
      const s = document.createElement('style');
      s.textContent = css;
      document.head.appendChild(s);
    }
  }

  function createOverlay() {
    const box = document.createElement('div');
    box.id = 'lc_overlay';

    const big = document.createElement('div');
    big.id = 'lc_total';
    big.textContent = totalGlobal;

    const sub = document.createElement('small');
    sub.id = 'lc_domain';
    sub.textContent = location.hostname + ': ' + totalDomain;

    const row = document.createElement('div');
    row.className = 'row';
    const reset = document.createElement('button');
    reset.textContent = 'Reset totals';
    const hide = document.createElement('button');
    hide.textContent = 'Hide';
    row.appendChild(reset); row.appendChild(hide);

    box.appendChild(big);
    box.appendChild(sub);
    box.appendChild(row);
    document.body.appendChild(box);

    // Dragging
    const drag = { down:false, x:0, y:0, bx:0, by:0 };
    box.addEventListener('mousedown', e => {
      drag.down = true; drag.x = e.clientX; drag.y = e.clientY;
      const r = box.getBoundingClientRect(); drag.bx = r.left; drag.by = r.top;
      e.preventDefault();
    });
    window.addEventListener('mousemove', e => {
      if (!drag.down) return;
      box.style.left = (drag.bx + (e.clientX - drag.x)) + 'px';
      box.style.top = (drag.by + (e.clientY - drag.y)) + 'px';
      box.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => drag.down = false);

    reset.onclick = async () => {
      totalGlobal = 0; totalDomain = 0;
      await gmSet(KEY, totalGlobal);
      await gmSet(perDomainKey(), totalDomain);
      refresh();
    };
    hide.onclick = () => box.remove();

    function refresh() {
      big.textContent = totalGlobal;
      sub.textContent = location.hostname + ': ' + totalDomain;
    }

    return { refresh };
  }

  function attachCounters(refresh) {
    const inc = async () => {
      totalGlobal += 1; totalDomain += 1;
      await gmSet(KEY, totalGlobal);
      await gmSet(perDomainKey(), totalDomain);
      refresh();
    };

    document.addEventListener('click', e => {
      if (isCountableLink(e.target)) inc();
    }, true);

    document.addEventListener('auxclick', e => {
      if (e.button === 1 && isCountableLink(e.target)) inc(); // middle-click
    }, true);

    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && isCountableLink(document.activeElement)) inc();
    }, true);
  }

  (async function init() {
    addStyles();
    totalGlobal = +await gmGet(KEY, 0) || 0;
    totalDomain = +await gmGet(perDomainKey(), 0) || 0;
    const ui = createOverlay();
    attachCounters(ui.refresh);
  })();
})();
