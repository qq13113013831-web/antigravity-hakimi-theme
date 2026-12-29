;(() => {
  if (window !== window.top || (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !window.__HAKIMI_PREVIEW_MODE__)) return;

  const STORAGE_KEY = 'hakimi_star_orbit_theme_v5';
  const CLARITY_KEY = 'hakimi_star_orbit_clarity_v63';
  const PERF_KEY = 'hakimi_star_orbit_perf_v1';
  const CLARITY_PRESETS = [
    { value: 0.75, label: '通透 (0.75)' },
    { value: 1.0, label: '均衡 (1.00)' },
    { value: 1.25, label: '高可读 (1.25)' },
  ];
  const ASSET_FILTERS = {
    ribbon: 'drop-shadow(0 0 8px rgba(146, 144, 236, 0.24))',
    pendant: 'drop-shadow(0 0 9px rgba(232, 150, 220, 0.22))',
    hourglass: 'drop-shadow(0 0 7px rgba(232, 150, 220, 0.20))',
    cat: 'drop-shadow(0 0 8px rgba(156, 140, 224, 0.20))',
    lantern: 'drop-shadow(0 0 7px rgba(244, 216, 156, 0.24))',
    hero: 'saturate(1.09) contrast(1.04) drop-shadow(0 0 10px rgba(232, 150, 220, 0.24))',
  };

  const CSS_TEXT = __HK_CSS_JSON__;
  const ASSETS = __HK_ASSETS_JSON__;
  const BG_SVG = __HK_BG_SVG_JSON__;
  const HG_RING_SVG = __HK_HG_RING_SVG_JSON__;
  const HG_ANCHOR_SVG = __HK_HG_ANCHOR_SVG_JSON__;
  const HERO_BACK_SVG = __HK_HERO_BACK_SVG_JSON__;
  const HERO_FRONT_SVG = __HK_HERO_FRONT_SVG_JSON__;
  const BOKEH_HTML = __HK_BOKEH_HTML_JSON__;
  const FRAME_SVG = __HK_FRAME_SVG_JSON__;

  const SKIP_ROLES = new Set(['dialog', 'alertdialog', 'menu', 'menubar', 'listbox', 'tooltip', 'combobox']);
  const HK_OWN_IDS = new Set(['hakimi-theme-stage', 'hakimi-theme-toggle', 'hakimi-file-ctxmenu', 'hakimi-file-toast']);
  const MODAL_SURFACES = new Set(['modal', 'modal-backdrop', 'modal-nav', 'modal-inner', 'modal-card', 'modal-input-wrap']);
  const NON_PROSE_PROTECTED = new Set(['bubble', 'card', 'code', 'composer', 'comment', 'comment-inner', 'queue', 'queue-inner', 'prompt', 'popover', 'sidebar', 'pane', 'chrome', 'page-header', 'modal', 'modal-backdrop', 'modal-nav', 'modal-inner', 'modal-card', 'modal-input-wrap']);
  const PROSE_PROTECTED = new Set(['ai-prose', 'bubble', 'card', 'code', 'composer', 'comment', 'comment-inner', 'queue', 'queue-inner', 'prompt', 'popover', 'sidebar', 'pane', 'chrome', 'page-header', 'modal', 'modal-backdrop', 'modal-nav', 'modal-inner', 'modal-card', 'modal-input-wrap']);
  const BOUND_IFRAMES = new WeakSet();
  const MAX_FROST_PROSE = 8;
  const OBSERVED_PROSE = new WeakSet();
  const visibleProseSet = new Set();
  let proseIO = null;
  let proseFrostRaf = 0;
  let proseFrostDeferred = false;
  let lastProseFrostSyncTs = 0;
  let isAnyScrollingState = false;
  let anyScrollSettleTimer = null;
  let scanDeferredDuringScroll = false;
  let chatScrolledSinceSettle = false;
  let lastConvSwitchTs = 0;
  let currentPerfMode = 'balanced';
  let lastBroadcastKey = '';

  function setAttrIfChanged(el, name, val) {
    if (el.getAttribute(name) !== val) el.setAttribute(name, val);
  }
  function removeAttrIfPresent(el, name) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  }
  function clearMiss(el) {
    removeAttrIfPresent(el, 'data-hk-miss');
  }
  function recordMissAndMaybeClear(el, onClear) {
    const misses = (parseInt(el.getAttribute('data-hk-miss') || '0', 10) || 0) + 1;
    if (misses >= 3) {
      removeAttrIfPresent(el, 'data-hk-miss');
      onClear();
      return true;
    }
    setAttrIfChanged(el, 'data-hk-miss', String(misses));
    return false;
  }

  let stageEl = null;
  let decorFrameEl = null;
  let starsCanvasEl = null;
  let toggleEl = null;
  let toggleLayerRaf = 0;
  let lastToggleCenterX = -1;
  let toggleProbeRange = null;
  let lastStarKey = '';
  let currentClarity = 1.0;
  let lastLayout = {
    chatLeft: 0,
    chatRight: 0,
    chatWidth: 0,
    sidebarRight: 0,
    rightPaneLeft: 0,
    rightOpen: false,
    rightOpenP: 0,
    stage: null,
  };

  // Lightweight geometry anchors refreshed by the heavy scan pass. They let the
  // decor frame follow sidebar/pane animations every rAF without reclassifying DOM.
  const layoutAnchors = {
    sidebarEl: null,
    mainComposerEl: null,
    mainChatColEl: null,
    rightPanes: [],
    dynamicRightPanes: [],
    separators: [],
  };
  let geoTrackToken = 0;
  let geoTrackActive = false;
  let lastGeoEventTs = 0;
  const knownRightPaneEls = new Set();
  let lastKnownSidebarEl = null;
  let lastSidebarWidth = -1;
  let sidebarDirty = true;
  let isPaneAnimating = false;
  let paneAnimEndTimer = null;
  let paneAnimCeilingTimer = null;
  let paneAnimStartTs = 0;
  let paneAnimDeadlineTs = 0;
  let paneAnimPendingScan = false;
  let decorFrameDirty = false;
  let layoutRoRaf = 0;
  let lastLayoutRoDirtyTs = 0;
  let scanHasPotentialModal = true;

  function clampClarity(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 1.0;
    return Math.round(Math.min(1.5, Math.max(0.55, num)) * 100) / 100;
  }

  function isThemeOn() {
    return document.documentElement.classList.contains('hakimi-theme-on');
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawStar4(ctx, x, y, r, col, thin = 0.28) {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (Math.PI / 2) * Math.floor(k / 2) + (k % 2 ? Math.PI / 4 : 0) - Math.PI / 2;
      const rr = (k % 2 === 0) ? r : r * thin;
      const px = x + rr * Math.cos(ang);
      const py = y + rr * Math.sin(ang);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }

  function renderCrispStarfield(stageW, stageH) {
    if (!starsCanvasEl || stageW < 10 || stageH < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const key = stageW + 'x' + stageH + '@' + dpr;
    if (key === lastStarKey) return;
    lastStarKey = key;

    const pw = Math.round(stageW * dpr);
    const ph = Math.round(stageH * dpr);
    starsCanvasEl.width = pw;
    starsCanvasEl.height = ph;

    const ctx = starsCanvasEl.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);

    const W = 1600, H = 1000;
    const scale = Math.max(pw / W, ph / H);
    const offX = (pw - W * scale) * 0.5;
    const offY = (ph - H * scale) * 0.5;

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    // 1. Feather-light 45-deg diamond trellis + radial center erase
    const trCv = document.createElement('canvas');
    trCv.width = pw;
    trCv.height = ph;
    const tctx = trCv.getContext('2d');
    if (tctx) {
      tctx.translate(offX, offY);
      tctx.scale(scale, scale);
      const step = 70;
      tctx.strokeStyle = 'rgba(143, 139, 232, 0.068)';
      tctx.lineWidth = 0.55 / Math.max(1, scale * 0.55);
      tctx.beginPath();
      for (let k = -H; k <= W + H; k += step) {
        tctx.moveTo(k, 0); tctx.lineTo(k + H, H);
        tctx.moveTo(k, 0); tctx.lineTo(k - H, H);
      }
      tctx.stroke();
      tctx.fillStyle = 'rgba(237, 213, 162, 0.13)';
      for (let i = 0; i <= Math.floor(W / step) + 1; i++) {
        for (let j = 0; j <= Math.floor(H / step) + 1; j++) {
          for (const [ox, oy] of [[0, 0], [step / 2, step / 2]]) {
            tctx.beginPath();
            tctx.arc(i * step + ox, j * step + oy, 1.15, 0, Math.PI * 2);
            tctx.fill();
          }
        }
      }
      tctx.globalCompositeOperation = 'destination-out';
      const mg = tctx.createRadialGradient(704, 470, 120, 704, 470, 590);
      mg.addColorStop(0, 'rgba(0,0,0,1)');
      mg.addColorStop(0.42, 'rgba(0,0,0,0.88)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      tctx.fillStyle = mg;
      tctx.fillRect(-200, -200, W + 400, H + 400);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(trCv, 0, 0);
      ctx.restore();
    }

    // 2. 2,600 crisp Milky-Way stardust particles
    const rand = mulberry32(7);
    const gauss = () => {
      const u = Math.max(1e-7, rand()), v = rand();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    };
    const ax = 90, ay = 70, bx = 1351, by = 503;
    const dist = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / dist, uy = (by - ay) / dist;
    const nx = -uy, ny = ux;
    const cols = [[243, 230, 200], [143, 139, 232], [237, 213, 162], [232, 150, 220]];
    const radii = [0.55, 0.65, 0.85, 1.05, 1.4];

    for (let i = 0; i < 2600; i++) {
      const s = Math.pow(rand(), 0.8);
      const off = gauss() * 55 * (0.6 + 0.6 * Math.sin(s * Math.PI));
      const x = ax + ux * dist * s + nx * off;
      const y = ay + uy * dist * s + ny * off;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      if (x > 430 && x < 1170 && y > 110 && y < 860 && rand() < 0.75) continue;
      const r = radii[Math.floor(rand() * radii.length)];
      const c = cols[Math.floor(rand() * cols.length)];
      const al = (60 + rand() * 140) / 255;
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${al.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 260 scattered crisp micro-stars + 22 4-point stars
    const sr = [0.65, 0.85, 1.15];
    for (let i = 0; i < 260; i++) {
      const x = rand() * W, y = rand() * H;
      const r = sr[Math.floor(rand() * sr.length)];
      const al = (75 + rand() * 135) / 255;
      ctx.fillStyle = `rgba(243,230,200,${al.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const starCols = ['rgba(237,213,162,0.88)', 'rgba(243,230,200,0.88)', 'rgba(232,150,220,0.86)'];
    for (let i = 0; i < 22; i++) {
      const x = 40 + rand() * (W - 80);
      const y = 40 + rand() * (H - 80);
      const r = 4.2 + rand() * 5.0;
      drawStar4(ctx, x, y, r, starCols[Math.floor(rand() * starCols.length)], 0.28);
    }

    // 4. Cat-head constellation
    const ox = 195, oy = 152, csc = 0.90;
    const cat = [[0, 60], [8, 0], [45, 38], [95, 38], [132, 0], [140, 60], [125, 110], [70, 135], [15, 110]].map(([x, y]) => [ox + x * csc, oy + y * csc]);
    ctx.strokeStyle = 'rgba(243,230,200,0.47)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    cat.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    for (const [x, y] of cat) drawStar4(ctx, x, y, 7.8, 'rgba(243,230,200,0.95)', 0.28);
    drawStar4(ctx, ox + 48 * csc, oy + 78 * csc, 4.2, 'rgba(237,213,162,0.92)', 0.28);
    drawStar4(ctx, ox + 92 * csc, oy + 78 * csc, 4.2, 'rgba(237,213,162,0.92)', 0.28);

    // 5. Relocated crescent moon + twin companion stars
    const mc = document.createElement('canvas');
    mc.width = 120;
    mc.height = 120;
    const mctx = mc.getContext('2d');
    if (mctx) {
      mctx.fillStyle = 'rgba(243,230,200,0.88)';
      mctx.beginPath(); mctx.arc(60, 60, 22, 0, Math.PI * 2); mctx.fill();
      mctx.globalCompositeOperation = 'destination-out';
      mctx.beginPath(); mctx.arc(70, 50, 19, 0, Math.PI * 2); mctx.fill();
      ctx.drawImage(mc, 1150 - 60, 150 - 60);
    }
    drawStar4(ctx, 1134, 124, 6.2, 'rgba(237,213,162,0.92)', 0.28);
    drawStar4(ctx, 1168, 174, 4.0, 'rgba(232,150,220,0.88)', 0.28);

    ctx.restore();
  }

  async function paintCutoutCanvas(canvas, asset, filterStr) {
    if (!canvas || !asset || !asset.b64) return;
    canvas.width = asset.w;
    canvas.height = asset.h;
    try {
      const bin = atob(asset.b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, asset.w, asset.h);
        if (filterStr && 'filter' in ctx) ctx.filter = filterStr;
        ctx.drawImage(bmp, 0, 0);
        if ('filter' in ctx) ctx.filter = 'none';
      }
      if (typeof bmp.close === 'function') bmp.close();
    } catch (e) {
      console.warn('[hakimi-theme] canvas paint failed:', e);
    }
  }

  /* --------------------------------------------------------------------------
   * Runtime Software-Raster Probe (Fallback Leg 2) & Drag/Resize Suspension (Leg 3)
   * -------------------------------------------------------------------------- */
  function probeGlassCapability() {
    let software = false;
    try {
      const cv = document.createElement('canvas');
      const gl = cv.getContext('webgl2') || cv.getContext('webgl') || cv.getContext('experimental-webgl');
      if (!gl) {
        software = true;
      } else {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          if (/swiftshader|llvmpipe|software|microsoft basic render/i.test(renderer)) {
            software = true;
          }
        }
      }
    } catch (_) {
      software = true;
    }
    if (software) {
      document.documentElement.setAttribute('data-glass-fallback', '1');
      if (document.body) document.body.setAttribute('data-glass-fallback', '1');
    } else {
      document.documentElement.removeAttribute('data-glass-fallback');
      if (document.body) document.body.removeAttribute('data-glass-fallback');
    }
  }

  function setupResizeSuspension() {
    let winResizeTimer = null;
    let pointerResizing = false;
    let lastResizeTs = 0;
    // Real viewport delta guard: layout-only resize events (scrollbar, capture,
    // observer-driven reflow) must NEVER flash the frosted glass off.
    let lastWinW = window.innerWidth || 0;
    let lastWinH = window.innerHeight || 0;

    const enterResizing = () => {
      document.documentElement.setAttribute('data-resizing', '1');
    };
    const leaveResizing = () => {
      if (!pointerResizing && !winResizeTimer) {
        document.documentElement.removeAttribute('data-resizing');
      }
    };

    window.addEventListener('pointerdown', (ev) => {
      const t = ev.target;
      if (!t || !(t instanceof Element)) return;
      const cur = getComputedStyle(t).cursor || '';
      const isHandle = /resize/i.test(cur) ||
        t.hasAttribute('data-panel-resize-handle-id') ||
        t.getAttribute('role') === 'separator';
      if (isHandle) {
        pointerResizing = true;
        enterResizing();
      }
    }, true);

    const endPointerResize = () => {
      if (!pointerResizing) return;
      pointerResizing = false;
      leaveResizing();
      scheduleScan();
    };
    window.addEventListener('pointerup', endPointerResize, true);
    window.addEventListener('pointercancel', endPointerResize, true);
    window.addEventListener('blur', endPointerResize);

    // Require consecutive resize events within 180ms (active window drag) so a single
    // startup/scrollbar/capture resize never falsely flashes frosted glass off.
    window.addEventListener('resize', () => {
      const winW = window.innerWidth || 0;
      const winH = window.innerHeight || 0;
      if (Math.abs(winW - lastWinW) < 2 && Math.abs(winH - lastWinH) < 2) {
        // No real viewport change -> layout-only resize event: do nothing at all.
        return;
      }
      lastWinW = winW;
      lastWinH = winH;
      scheduleToggleLayerSync();
      const now = Date.now();
      const isActiveDrag = (now - lastResizeTs) < 180;
      lastResizeTs = now;
      if (isActiveDrag) {
        enterResizing();
        if (winResizeTimer) clearTimeout(winResizeTimer);
        winResizeTimer = setTimeout(() => {
          winResizeTimer = null;
          leaveResizing();
          scheduleScan();
        }, 160);
      } else {
        scheduleScan();
      }
    }, { passive: true });
  }

  /* --------------------------------------------------------------------------
   * Cross-Iframe Theme State Broadcast (Syncs Right-Pane Plugins e.g. Tracker)
   * -------------------------------------------------------------------------- */
  function broadcastThemeState(targetWin) {
    const active = isThemeOn();
    const payload = {
      type: 'hakimi-theme-state',
      active,
      clarity: currentClarity,
    };
    if (targetWin && typeof targetWin.postMessage === 'function') {
      try { targetWin.postMessage(payload, '*'); } catch (_) {}
      return;
    }
    const key = (active ? '1' : '0') + ':' + currentClarity;
    const stateChanged = key !== lastBroadcastKey;
    lastBroadcastKey = key;
    const frames = document.querySelectorAll('iframe');
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      let newlyBound = false;
      if (!BOUND_IFRAMES.has(f)) {
        BOUND_IFRAMES.add(f);
        newlyBound = true;
        f.addEventListener('load', () => {
          try { if (f.contentWindow) f.contentWindow.postMessage({ type: 'hakimi-theme-state', active: isThemeOn(), clarity: currentClarity }, '*'); } catch (_) {}
        });
      }
      if (!stateChanged && !newlyBound) continue;
      try {
        if (f.contentWindow) f.contentWindow.postMessage(payload, '*');
      } catch (_) {}
    }
  }

  window.addEventListener('message', (ev) => {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'hakimi-theme-query') {
      broadcastThemeState(ev.source || null);
    }
  });

  /* --------------------------------------------------------------------------
   * Color & DOM Classification Helpers
   * -------------------------------------------------------------------------- */
  function parseDarkOpaqueBg(bgStr) {
    if (!bgStr || bgStr === 'transparent' || bgStr === 'rgba(0, 0, 0, 0)') return false;
    const m = bgStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return false;
    const r = +m[1], g = +m[2], b = +m[3], a = m[4] === undefined ? 1 : +m[4];
    return a > 0.72 && r < 58 && g < 58 && b < 68 && (b - r < 14);
  }

  function hasRingBoxShadow(st) {
    if (!st || !st.boxShadow || st.boxShadow === 'none') return false;
    const layers = st.boxShadow.split(/,(?![^(]*\))/);
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i].trim();
      if (!layer) continue;
      const m = layer.match(/(rgba?\([^)]+\))\s+[-\d.]+(?:px)?\s+[-\d.]+(?:px)?\s+(?:0(?:px)?)\s+([\d.]+)px/i);
      if (m && parseFloat(m[2]) >= 0.5 && getBgAlpha(m[1]) > 0.02) return true;
    }
    return false;
  }

  function hasBoxRim(st) {
    if (!st) return false;
    if (hasVisibleBorder(st)) return true;
    if (
      parseFloat(st.borderLeftWidth) >= 0.5 &&
      st.borderLeftStyle !== 'none' &&
      getBgAlpha(st.borderLeftColor) > 0.01
    ) {
      return true;
    }
    if (hasRingBoxShadow(st)) return true;
    if (st.outlineStyle && st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 0.5 && getBgAlpha(st.outlineColor) > 0.02) {
      return true;
    }
    return false;
  }

  let lastSidebarScrollTs = 0;
  let sbScrollSettleTimer = null;
  let lastSidebarClickedRow = null;
  let lastSidebarClickTs = 0;

  function isSidebarScrolling() {
    return lastSidebarScrollTs > 0 && (performance.now() - lastSidebarScrollTs) < 150;
  }

  function isAnyScrolling() {
    return isAnyScrollingState;
  }

  function isRecentConvSwitch() {
    return lastConvSwitchTs > 0 && (performance.now() - lastConvSwitchTs) < 300;
  }

  function clearGlobalScrollState() {
    if (anyScrollSettleTimer) {
      clearTimeout(anyScrollSettleTimer);
      anyScrollSettleTimer = null;
    }
    isAnyScrollingState = false;
    chatScrolledSinceSettle = false;
    removeAttrIfPresent(document.documentElement, 'data-hk-scrolling');
  }

  function isSidebarLinkCurrentRoute(el) {
    if (!el || el.nodeType !== 1 || el.tagName !== 'A') return false;
    const href = el.getAttribute('href');
    if (!href || href === '/' || href.startsWith('#')) return false;
    try {
      const cur = decodeURIComponent(window.location.pathname || '');
      const target = decodeURIComponent(new URL(href, window.location.origin).pathname || '');
      return Boolean(target && cur && cur === target);
    } catch {
      return (window.location.pathname || '') === href;
    }
  }

  function isPluginSidebarItem(el) {
    if (!el || el.nodeType !== 1) return false;
    const tid = el.getAttribute('data-testid') || '';
    if (tid === 'plugin-sidebar-mcp-app-item' || tid.startsWith('plugin-sidebar-')) return true;
    const entryKey = el.getAttribute('data-entry-key') || '';
    if (entryKey.startsWith('mcp-app/')) return true;
    return Boolean(el.closest && el.closest('[class*="group/plugin-row"]'));
  }

  function getSidebarRowSig(el) {
    if (!el || el.nodeType !== 1) return '';
    const ds = el.getAttribute('data-state') || '';
    const activeDs = (ds === 'active' || ds === 'checked') ? ds : '';
    return (
      elementClassName(el) + '|' +
      (el.getAttribute('style') || '') + '|' +
      (el.getAttribute('aria-selected') || '') + '|' +
      (el.getAttribute('aria-current') || '') + '|' +
      (el.getAttribute('data-active') || '') + '|' +
      (el.getAttribute('data-selected') || '') + '|' +
      (el.getAttribute('data-current') || '') + '|' +
      activeDs + '|' +
      (isSidebarLinkCurrentRoute(el) ? '1' : '0')
    );
  }

  function isSidebarNewChatButton(el, sidebarTop, elRect) {
    if (!el || el.nodeType !== 1) return false;
    if (elRect && typeof sidebarTop === 'number' && (elRect.top - sidebarTop) > 160) return false;
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 48) return false;
    return /(?:新建对话|新对话|新建会话|\bnew\s+(?:chat|conversation|thread)\b)/i.test(txt);
  }

  function getSidebarGroupContainer(el, sidebarEl) {
    let p = el ? el.parentElement : null;
    for (let depth = 0; depth < 2 && p && p !== sidebarEl; depth++) {
      if (p.children && p.children.length === 1 && p.parentElement && p.parentElement !== sidebarEl) {
        p = p.parentElement;
      } else {
        break;
      }
    }
    return p;
  }

  function isRecentlyClickedSidebarRow(el) {
    return Boolean(
      lastSidebarClickedRow &&
      (Date.now() - lastSidebarClickTs) < 1500 &&
      (el === lastSidebarClickedRow || el.contains(lastSidebarClickedRow))
    );
  }

  function planSidebarRowActions(rowEl, rowRect, claimedActs, timeMarkedSet) {
    if (!rowEl || rowEl.nodeType !== 1 || !rowEl.isConnected) return null;
    if (rowEl.closest && rowEl.closest('[data-hk-surface="sidebar-sticky"]')) return null;
    const sr = rowRect || rowEl.getBoundingClientRect();
    if (!sr || sr.width < 110 || sr.height < 18 || sr.height > 68) return null;

    const candidates = rowEl.querySelectorAll('div, span, nav');
    let actEl = null;
    let actRect = null;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c || c === rowEl) continue;
      if (claimedActs && claimedActs.has(c)) continue;
      if (c.matches('button, a, svg')) continue;
      const btns = c.querySelectorAll('button, [role="button"], svg');
      if (btns.length < 2) continue;
      if ((c.textContent || '').trim().length > 20) continue;
      const cr = c.getBoundingClientRect();
      if (!cr || cr.width < 32 || cr.width > sr.width * 0.65 || cr.height < 16 || cr.height > sr.height + 6) continue;
      if (cr.right < sr.right - 22 || cr.left <= sr.left + sr.width * 0.32) continue;
      const alreadyAct = c.getAttribute('data-hk-sb-actions') === '1';
      const cst = getComputedStyle(c);
      const isOverlayPos = cst.position === 'absolute' || cst.position === 'fixed' || cst.position === 'sticky';
      const parentPos = c.parentElement && c.parentElement !== rowEl ? getComputedStyle(c.parentElement).position : '';
      const parentIsOverlay = parentPos === 'absolute' || parentPos === 'fixed' || parentPos === 'sticky';
      const hasDarkLayer =
        !alreadyAct && (
          parseDarkOpaqueBg(cst.backgroundColor) ||
          parseSubtleDarkBg(cst.backgroundColor) ||
          getBgAlpha(cst.backgroundColor) >= 0.12 ||
          isDarkGradientFade(cst.backgroundImage) ||
          (cst.backgroundImage && cst.backgroundImage !== 'none' && cst.backgroundImage.includes('gradient'))
        );
      let childDark = false;
      if (!alreadyAct && !isOverlayPos && !parentIsOverlay && !hasDarkLayer) {
        const sub = c.querySelectorAll('div, span');
        for (let s = 0; s < sub.length && s < 6; s++) {
          const sst = getComputedStyle(sub[s]);
          if (
            parseDarkOpaqueBg(sst.backgroundColor) ||
            parseSubtleDarkBg(sst.backgroundColor) ||
            getBgAlpha(sst.backgroundColor) >= 0.12 ||
            isDarkGradientFade(sst.backgroundImage) ||
            (sst.backgroundImage && sst.backgroundImage !== 'none' && sst.backgroundImage.includes('gradient'))
          ) {
            childDark = true;
            break;
          }
        }
      }
      if (!alreadyAct && !isOverlayPos && !parentIsOverlay && !hasDarkLayer && !childDark) continue;
      actEl = c;
      actRect = cr;
      break;
    }

    if (!actEl || !actRect) {
      if (rowEl.hasAttribute('data-hk-sb-has-actions') || rowEl.hasAttribute('data-hk-sb-act-static')) {
        return { kind: 'clear', rowEl };
      }
      return null;
    }

    if (claimedActs) claimedActs.add(actEl);

    // --- READ PASS (all layout/computed-style reads before any DOM writes) ---
    let markPrevSib = false;
    const prevSib = actEl.previousElementSibling;
    if (prevSib && prevSib !== rowEl && !prevSib.matches('button, a')) {
      const psr = prevSib.getBoundingClientRect();
      const psSt = getComputedStyle(prevSib);
      if (
        psr &&
        psr.width > 0 &&
        psr.width <= 64 &&
        psr.right <= actRect.left + 12 &&
        (isDarkGradientFade(psSt.backgroundImage) || (psSt.backgroundImage && psSt.backgroundImage.includes('gradient')) || parseDarkOpaqueBg(psSt.backgroundColor) || parseSubtleDarkBg(psSt.backgroundColor))
      ) {
        markPrevSib = true;
      }
    }

    const actSt = getComputedStyle(actEl);
    const isRowHovered = rowEl.matches(':hover');
    const isActInteractive =
      actEl.matches(':focus-within') ||
      Boolean(actEl.querySelector('[data-state="open"], [aria-expanded="true"]'));
    let shouldSetStatic = null;
    if (!isRowHovered && !isActInteractive && !isSidebarScrolling()) {
      const actCls = elementClassName(actEl);
      const hasHoverRevealCls = /(?:^|\s)(?:opacity-0|invisible|hidden|(?:group-)?hover:|focus-within:|peer-hover:)/.test(actCls);
      const hasRunningAnim = Boolean(
        typeof actEl.getAnimations === 'function' &&
        actEl.getAnimations().some((a) => a && a.playState === 'running')
      );
      const actOpacity = parseFloat(actSt.opacity);
      const actVisibleAtRest =
        !hasHoverRevealCls &&
        !hasRunningAnim &&
        actSt.display !== 'none' &&
        actSt.visibility !== 'hidden' &&
        Number.isFinite(actOpacity) &&
        actOpacity >= 0.95;
      shouldSetStatic = actVisibleAtRest;
    }

    // Locate left edge of first actual icon trigger inside actEl so label fades cleanly before the icons
    let iconLeft = Infinity;
    const triggers = actEl.querySelectorAll('button, [role="button"], a, svg');
    for (let i = 0; i < triggers.length; i++) {
      const tr = triggers[i].getBoundingClientRect();
      if (tr && tr.width > 0 && tr.height > 0 && tr.left >= actRect.left - 2 && tr.left < iconLeft) {
        iconLeft = tr.left;
      }
    }
    if (!Number.isFinite(iconLeft)) iconLeft = actRect.left;

    const textEls = rowEl.querySelectorAll('div, span, p, a, button');
    const markedLabels = new Set();
    const labelUpdates = [];
    const markedHides = new Set();
    for (let i = 0; i < textEls.length; i++) {
      const te = textEls[i];
      if (te === actEl || actEl.contains(te) || te.contains(actEl)) continue;
      if (te.closest('[data-hk-sb-actions="1"]')) continue;
      if (te.querySelector('svg') && (te.textContent || '').trim().length === 0) continue;
      const r = te.getBoundingClientRect();
      if (!r || r.width < 8 || r.height < 10) continue;
      // Avoid double-masking child inside an already-marked label wrapper
      let hasMarkedAnc = false;
      for (const ml of markedLabels) {
        if (ml.contains(te)) { hasMarkedAnc = true; break; }
      }
      if (hasMarkedAnc) continue;

      if (te.getAttribute('data-hk-sb-time') === '1' || (timeMarkedSet && timeMarkedSet.has(te))) continue;
      if (r.left >= iconLeft - 24) {
        markedHides.add(te);
      } else if (r.right > iconLeft - 14) {
        const fadeEndPx = Math.max(8, Math.round(iconLeft - r.left - 4));
        const fadeStartPx = Math.max(0, fadeEndPx - 18);
        labelUpdates.push({ te, fadeStart: fadeStartPx + 'px', fadeEnd: fadeEndPx + 'px' });
        markedLabels.add(te);
      }
    }

    return {
      kind: 'apply',
      rowEl,
      actEl,
      prevSib: markPrevSib ? prevSib : null,
      shouldSetStatic,
      markedLabels,
      labelUpdates,
      markedHides,
    };
  }

  function applySidebarRowActions(plan) {
    if (!plan || !plan.rowEl || !plan.rowEl.isConnected) return;
    const rowEl = plan.rowEl;
    if (plan.kind === 'clear') {
      removeAttrIfPresent(rowEl, 'data-hk-sb-has-actions');
      removeAttrIfPresent(rowEl, 'data-hk-sb-act-static');
      const oldActs = rowEl.querySelectorAll('[data-hk-sb-actions]');
      for (let i = 0; i < oldActs.length; i++) {
        if (!oldActs[i].closest('[data-hk-sb-has-actions="1"]')) {
          removeAttrIfPresent(oldActs[i], 'data-hk-sb-actions');
        }
      }
      const oldLbls = rowEl.querySelectorAll('[data-hk-sb-label]');
      for (let i = 0; i < oldLbls.length; i++) {
        if (!oldLbls[i].closest('[data-hk-sb-has-actions="1"]')) {
          if (oldLbls[i].style.getPropertyValue('--hk-sb-fade-start')) oldLbls[i].style.removeProperty('--hk-sb-fade-start');
          if (oldLbls[i].style.getPropertyValue('--hk-sb-fade-end')) oldLbls[i].style.removeProperty('--hk-sb-fade-end');
          removeAttrIfPresent(oldLbls[i], 'data-hk-sb-label');
        }
      }
      const oldHides = rowEl.querySelectorAll('[data-hk-sb-hide-on-hover]');
      for (let i = 0; i < oldHides.length; i++) {
        if (!oldHides[i].closest('[data-hk-sb-has-actions="1"]')) {
          removeAttrIfPresent(oldHides[i], 'data-hk-sb-hide-on-hover');
        }
      }
      return;
    }

    const { actEl, prevSib, shouldSetStatic, markedLabels, labelUpdates, markedHides } = plan;
    setAttrIfChanged(rowEl, 'data-hk-sb-has-actions', '1');
    if (shouldSetStatic === true) setAttrIfChanged(rowEl, 'data-hk-sb-act-static', '1');
    else if (shouldSetStatic === false) removeAttrIfPresent(rowEl, 'data-hk-sb-act-static');

    setAttrIfChanged(actEl, 'data-hk-sb-actions', '1');
    if (prevSib) setAttrIfChanged(prevSib, 'data-hk-sb-actions', '1');
    const actSubs = actEl.querySelectorAll('div, span');
    for (let i = 0; i < actSubs.length; i++) {
      const sub = actSubs[i];
      if (!sub.closest('button, a')) setAttrIfChanged(sub, 'data-hk-sb-actions', '1');
    }

    for (const te of markedHides) {
      setAttrIfChanged(te, 'data-hk-sb-hide-on-hover', '1');
    }
    for (let i = 0; i < labelUpdates.length; i++) {
      const u = labelUpdates[i];
      // Stamp data-hk-sb-label BEFORE mutating inline style so MO filters our own style write.
      setAttrIfChanged(u.te, 'data-hk-sb-label', '1');
      if (u.te.style.getPropertyValue('--hk-sb-fade-start') !== u.fadeStart) {
        u.te.style.setProperty('--hk-sb-fade-start', u.fadeStart);
      }
      if (u.te.style.getPropertyValue('--hk-sb-fade-end') !== u.fadeEnd) {
        u.te.style.setProperty('--hk-sb-fade-end', u.fadeEnd);
      }
    }

    const oldLbls = rowEl.querySelectorAll('[data-hk-sb-label]');
    for (let i = 0; i < oldLbls.length; i++) {
      if (!markedLabels.has(oldLbls[i])) {
        // Clear inline vars BEFORE removing data-hk-sb-label so MO filters our own style write.
        if (oldLbls[i].style.getPropertyValue('--hk-sb-fade-start')) oldLbls[i].style.removeProperty('--hk-sb-fade-start');
        if (oldLbls[i].style.getPropertyValue('--hk-sb-fade-end')) oldLbls[i].style.removeProperty('--hk-sb-fade-end');
        removeAttrIfPresent(oldLbls[i], 'data-hk-sb-label');
      }
    }
    const oldHides = rowEl.querySelectorAll('[data-hk-sb-hide-on-hover]');
    for (let i = 0; i < oldHides.length; i++) {
      if (!markedHides.has(oldHides[i])) removeAttrIfPresent(oldHides[i], 'data-hk-sb-hide-on-hover');
    }
  }

  function tagSidebarRowActions(rowEl, rowRect, claimedActs, timeMarkedSet) {
    const plan = planSidebarRowActions(rowEl, rowRect, claimedActs, timeMarkedSet);
    if (plan) applySidebarRowActions(plan);
  }

  const SB_TIME_RE = /^(?:\d+\s*(?:s|sec|m|min|h|hr|d|w|wk|mo|y|yr|秒|分|分钟|小时|天|周|月|年)|刚刚|刚才|今天|昨天|前天|just\s*now|today|yesterday|\d{1,2}:\d{2})$/i;

  function planSidebarTimeLabels(rowEl, rowRect, globalMarked) {
    if (!rowEl || rowEl.nodeType !== 1 || !rowEl.isConnected) return null;
    if (rowEl.closest && rowEl.closest('[data-hk-surface="sidebar-sticky"]')) return null;
    const sr = rowRect || rowEl.getBoundingClientRect();
    if (!sr || sr.width < 110 || sr.height < 18 || sr.height > 68) return null;

    const nodes = rowEl.querySelectorAll('span, div, time, p, small');
    const marked = new Set();
    const toAdd = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (!el || el === rowEl || el.children.length > 0) continue;
      if (el.closest('[data-hk-sb-actions="1"]')) continue;
      const btnAnc = el.closest('button, a');
      if (btnAnc && btnAnc !== rowEl && rowEl.contains(btnAnc)) continue;
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 18) continue;

      const isAlready = el.getAttribute('data-hk-sb-time') === '1';
      if (isAlready && SB_TIME_RE.test(txt)) {
        marked.add(el);
        if (globalMarked) globalMarked.add(el);
        continue;
      }

      const r = el.getBoundingClientRect();
      if (!r || r.width <= 0 || r.height <= 0 || r.width > 96) continue;
      const onRightEdge = r.left >= sr.left + sr.width * 0.55 && r.right >= sr.right - 44;
      if (!onRightEdge) continue;
      if (SB_TIME_RE.test(txt)) {
        toAdd.push(el);
        marked.add(el);
        if (globalMarked) globalMarked.add(el);
      }
    }

    const toRemove = [];
    const prevTimes = rowEl.querySelectorAll('[data-hk-sb-time="1"]');
    for (let i = 0; i < prevTimes.length; i++) {
      if (!marked.has(prevTimes[i]) && !SB_TIME_RE.test((prevTimes[i].textContent || '').trim())) {
        toRemove.push(prevTimes[i]);
      }
    }
    return { toAdd, toRemove, marked };
  }

  function applySidebarTimeLabels(plan) {
    if (!plan) return;
    for (let i = 0; i < plan.toAdd.length; i++) {
      setAttrIfChanged(plan.toAdd[i], 'data-hk-sb-time', '1');
    }
    for (let i = 0; i < plan.toRemove.length; i++) {
      removeAttrIfPresent(plan.toRemove[i], 'data-hk-sb-time');
    }
  }

  function tagSidebarTimeLabels(rowEl, rowRect) {
    const plan = planSidebarTimeLabels(rowEl, rowRect);
    if (plan) applySidebarTimeLabels(plan);
    return plan ? plan.marked : null;
  }

  function tagSidebarRows(sidebarEl) {
    if (!sidebarEl || !sidebarEl.isConnected) return;
    const sNodes = sidebarEl.querySelectorAll('div, button, a, li, section, header');

    // Zero-strip pre-check: only clear an existing sidebar-active / sidebar-row attribute
    // when its native class/inline-style/active-attr signature actually changed (e.g. selection switch)
    // or a hover-click-promoted row is no longer hovered.
    // During steady-state scrolling/hovering, ZERO attributes are stripped before reads.
    const verifiedFreshActive = new Set();
    const verifiedFreshRow = new Set();
    for (let i = 0; i < sNodes.length; i++) {
      const se = sNodes[i];
      const ps = se.getAttribute('data-hk-surface');
      if (ps === 'sidebar-active') {
        const curSig = getSidebarRowSig(se);
        const explicitNow =
          !isSidebarNewChatButton(se) &&
          (
            se.getAttribute('aria-selected') === 'true' ||
            se.getAttribute('aria-current') === 'page' ||
            se.getAttribute('aria-current') === 'true' ||
            se.getAttribute('aria-current') === 'location' ||
            se.getAttribute('data-active') === 'true' ||
            se.getAttribute('data-selected') === 'true' ||
            se.getAttribute('data-current') === 'true' ||
            se.getAttribute('data-state') === 'active' ||
            se.getAttribute('data-state') === 'checked' ||
            (isPluginSidebarItem(se) && isSidebarLinkCurrentRoute(se))
          );
        const needsHoverClickCheck = Boolean(se.__hkActiveFromHoverClick && !(se.matches && se.matches(':hover')));
        if (!explicitNow && (se.__hkNativeActiveSig !== curSig || needsHoverClickCheck)) {
          se.removeAttribute('data-hk-surface');
          verifiedFreshActive.add(se);
        }
      } else if (ps === 'sidebar-row') {
        const curSig = getSidebarRowSig(se);
        if (se.__hkNativeRowSig !== curSig) {
          se.removeAttribute('data-hk-surface');
          verifiedFreshRow.add(se);
        }
      }
    }

    // ==================== PHASE 1: READ-ONLY PASS (ZERO DOM WRITES) ====================
    const sidebarRect = sidebarEl.getBoundingClientRect();
    const sidebarTop = sidebarRect ? sidebarRect.top : 0;
    const stickySet = new Set();
    const staleSticky = [];
    const rowMeta = [];

    for (let i = 0; i < sNodes.length; i++) {
      const se = sNodes[i];
      const curSurf = se.getAttribute('data-hk-surface');
      if (curSurf === 'sidebar' || curSurf === 'sidebar-inner') continue;

      const sr = se.getBoundingClientRect();
      if (sr.height < 18 || sr.height > 120 || sr.width < 40) {
        if (curSurf === 'sidebar-sticky') {
          const cst = getComputedStyle(se);
          const isStillSticky = cst.position === 'sticky' || /(?:^|\s)sticky(?:\s|$)/.test(elementClassName(se));
          if (!isStillSticky) staleSticky.push(se);
        }
        continue;
      }

      const sst = getComputedStyle(se);
      const clsStr = elementClassName(se);
      const isSticky = sst.position === 'sticky' || /(?:^|\s)sticky(?:\s|$)/.test(clsStr);

      let insideSticky = false;
      for (const stEl of stickySet) {
        if (stEl.contains(se)) { insideSticky = true; break; }
      }

      if (isSticky && sr.width >= 110 && !insideSticky) {
        stickySet.add(se);
        continue;
      }
      if (curSurf === 'sidebar-sticky' && !isSticky) {
        staleSticky.push(se);
      }
      if (insideSticky) continue;
      if (sr.height > 72) continue;

      const isHovered = Boolean(se.matches && se.matches(':hover'));
      const wasActive = verifiedFreshActive.has(se);
      const wasRow = verifiedFreshRow.has(se);
      const allowHoverProbe = !isHovered || wasActive || isRecentlyClickedSidebarRow(se);
      const rad = parseFloat(sst.borderRadius) || 0;
      const bgAlpha = getBgAlpha(sst.backgroundColor);
      const hasGradientBg = Boolean(sst.backgroundImage && sst.backgroundImage !== 'none' && sst.backgroundImage.includes('gradient'));
      const hasPillBg = bgAlpha >= 0.03 || hasGradientBg;
      const rim = hasBoxRim(sst);
      const hasFormInput = Boolean(se.querySelector('input, textarea'));
      const role = se.getAttribute('role') || '';
      const isAccordionHeader = se.hasAttribute('aria-expanded');
      const keptActive = curSurf === 'sidebar-active';
      const keptRow = curSurf === 'sidebar-row';

      const isNewChatBtn = isSidebarNewChatButton(se, sidebarTop, sr);
      const isPluginItem = isPluginSidebarItem(se);
      const explicitActive =
        !isNewChatBtn &&
        role !== 'tab' &&
        role !== 'switch' &&
        !hasFormInput &&
        (
          se.getAttribute('aria-selected') === 'true' ||
          se.getAttribute('aria-current') === 'page' ||
          se.getAttribute('aria-current') === 'true' ||
          se.getAttribute('aria-current') === 'location' ||
          se.getAttribute('data-active') === 'true' ||
          se.getAttribute('data-selected') === 'true' ||
          se.getAttribute('data-current') === 'true' ||
          se.getAttribute('data-state') === 'active' ||
          se.getAttribute('data-state') === 'checked' ||
          (isPluginItem && isSidebarLinkCurrentRoute(se))
        );

      const groupParent = getSidebarGroupContainer(se, sidebarEl);
      const classSig = clsStr.replace(/\s+/g, ' ').trim();

      const heuristicCandidate =
        !hasFormInput &&
        !isAccordionHeader &&
        !isNewChatBtn &&
        !isPluginItem &&
        role !== 'tab' &&
        role !== 'switch' &&
        sr.height <= 64 &&
        sr.width >= 110 &&
        (
          keptActive ||
          (
            allowHoverProbe &&
            rad >= 5 &&
            rim &&
            (hasPillBg || Boolean(groupParent && groupParent.children.length >= 2))
          )
        );

      const isStaticDarkRow =
        keptRow ||
        ((!isHovered || wasRow) && !keptActive && parseDarkOpaqueBg(sst.backgroundColor));

      rowMeta.push({
        se,
        sr,
        sst,
        groupParent,
        classSig,
        bgAlpha,
        rim,
        hasPillBg,
        isHovered,
        isAccordionHeader,
        explicitActive,
        heuristicCandidate,
        keptActive,
        wasActive,
        wasRow,
        isStaticDarkRow,
      });
    }

    // If a sibling newly became active while an old keptActive/wasActive row exists,
    // prefer the newly active sibling (explicit or freshly matched).
    const parentHasNewActive = new Set();
    for (let i = 0; i < rowMeta.length; i++) {
      const m = rowMeta[i];
      if (!m.keptActive && !m.wasActive && (m.explicitActive || m.heuristicCandidate) && m.groupParent) {
        parentHasNewActive.add(m.groupParent);
      }
    }

    // Reject heuristic false positives where >= 2 sibling rows in the same list container
    // OR >= 2 non-explicit rows anywhere in the sidebar share the exact same native class signature
    // (e.g., plugin entry cards wrapped in nested containers, or workspace group cards).
    const parentRimCounts = new Map();
    const classSigCounts = new Map();
    for (let i = 0; i < rowMeta.length; i++) {
      const m = rowMeta[i];
      if (!m.heuristicCandidate || m.explicitActive) continue;
      if (m.groupParent) {
        parentRimCounts.set(m.groupParent, (parentRimCounts.get(m.groupParent) || 0) + 1);
      }
      if (m.classSig) {
        classSigCounts.set(m.classSig, (classSigCounts.get(m.classSig) || 0) + 1);
      }
    }

    const activeCandidates = [];
    for (let i = 0; i < rowMeta.length; i++) {
      const m = rowMeta[i];
      if (m.explicitActive) {
        activeCandidates.push(m);
      } else if (m.heuristicCandidate) {
        if ((m.keptActive || m.wasActive) && m.groupParent && parentHasNewActive.has(m.groupParent)) {
          continue;
        }
        if (m.classSig && (classSigCounts.get(m.classSig) || 0) >= 2) {
          continue;
        }
        const sibRims = m.groupParent ? (parentRimCounts.get(m.groupParent) || 0) : 0;
        if (sibRims <= 1) {
          activeCandidates.push(m);
        } else if (m.hasPillBg) {
          let sibFillCount = 0;
          for (let j = 0; j < rowMeta.length; j++) {
            const o = rowMeta[j];
            if (o.groupParent === m.groupParent && o.hasPillBg && (!o.isHovered || o.keptActive || o.wasActive || isRecentlyClickedSidebarRow(o.se))) {
              sibFillCount++;
            }
          }
          if (sibFillCount <= 1) activeCandidates.push(m);
        }
      }
    }

    // Deduplicate nested active candidates (never mark both parent and child active).
    const activeSet = new Set();
    for (let i = 0; i < activeCandidates.length; i++) {
      const c = activeCandidates[i];
      let shadowed = false;
      for (let j = 0; j < activeCandidates.length; j++) {
        if (i === j) continue;
        const o = activeCandidates[j];
        if (c.se.contains(o.se) || o.se.contains(c.se)) {
          if (o.explicitActive && !c.explicitActive) {
            shadowed = true;
            break;
          }
          if (o.explicitActive === c.explicitActive && o.se.contains(c.se)) {
            shadowed = true;
            break;
          }
        }
      }
      if (!shadowed) activeSet.add(c.se);
    }

    // Plan all time-label and row-action updates in Phase 1 (pure reads, zero writes).
    const timeMarkedAll = new Set();
    const timePlans = [];
    for (let i = 0; i < rowMeta.length; i++) {
      const m = rowMeta[i];
      if (!m.isAccordionHeader && m.sr.height <= 68 && m.sr.width >= 110) {
        const tp = planSidebarTimeLabels(m.se, m.sr, timeMarkedAll);
        if (tp) timePlans.push(tp);
      }
    }
    const claimedActs = new WeakSet();
    const actionPlans = [];
    for (let i = rowMeta.length - 1; i >= 0; i--) {
      const m = rowMeta[i];
      if (!m.isAccordionHeader && m.sr.height <= 68 && m.sr.width >= 110) {
        if (m.se.querySelector('button, [role="button"], svg') || m.se.hasAttribute('data-hk-sb-has-actions') || m.se.hasAttribute('data-hk-sb-act-static')) {
          const ap = planSidebarRowActions(m.se, m.sr, claimedActs, timeMarkedAll);
          if (ap) actionPlans.push(ap);
        }
      }
    }

    // ==================== PHASE 2: WRITE-ONLY PASS (ZERO LAYOUT READS) ====================
    for (let i = 0; i < staleSticky.length; i++) {
      removeAttrIfPresent(staleSticky[i], 'data-hk-surface');
    }
    stickySet.forEach((stEl) => {
      setAttrIfChanged(stEl, 'data-hk-surface', 'sidebar-sticky');
      removeAttrIfPresent(stEl, 'data-hk-sb-has-actions');
      removeAttrIfPresent(stEl, 'data-hk-sb-act-static');
    });

    for (let i = 0; i < rowMeta.length; i++) {
      const m = rowMeta[i];
      if (activeSet.has(m.se)) {
        setAttrIfChanged(m.se, 'data-hk-surface', 'sidebar-active');
        m.se.__hkNativeActiveSig = getSidebarRowSig(m.se);
        const fromHoverClick = Boolean(m.isHovered && !m.explicitActive && !m.keptActive && !m.wasActive);
        if (fromHoverClick) {
          m.se.__hkActiveFromHoverClick = true;
          if (!m.se.__hkHoverLeaveBound) {
            m.se.__hkHoverLeaveBound = true;
            m.se.addEventListener('mouseleave', () => {
              m.se.__hkHoverLeaveBound = false;
              const sb = m.se.closest ? m.se.closest('[data-hk-surface="sidebar"]') : null;
              if (sb && sb.isConnected) scheduleSidebarResync(sb);
            }, { once: true, passive: true });
          }
        } else if (!m.isHovered || m.explicitActive) {
          delete m.se.__hkActiveFromHoverClick;
        }
        removeAttrIfPresent(m.se, 'data-hk-active-cls');
      } else if (m.isStaticDarkRow) {
        setAttrIfChanged(m.se, 'data-hk-surface', 'sidebar-row');
        m.se.__hkNativeRowSig = getSidebarRowSig(m.se);
        delete m.se.__hkActiveFromHoverClick;
        removeAttrIfPresent(m.se, 'data-hk-active-cls');
      } else {
        const ps = m.se.getAttribute('data-hk-surface');
        if (ps === 'sidebar-active' || ps === 'sidebar-row') {
          removeAttrIfPresent(m.se, 'data-hk-surface');
        }
        if (verifiedFreshActive.has(m.se) || verifiedFreshRow.has(m.se) || ps === 'sidebar-active' || ps === 'sidebar-row') {
          delete m.se.__hkNativeActiveSig;
          delete m.se.__hkNativeRowSig;
          delete m.se.__hkActiveFromHoverClick;
          removeAttrIfPresent(m.se, 'data-hk-active-cls');
        }
      }
    }

    for (let i = 0; i < timePlans.length; i++) {
      applySidebarTimeLabels(timePlans[i]);
    }
    for (let i = 0; i < actionPlans.length; i++) {
      applySidebarRowActions(actionPlans[i]);
    }
  }

  const pendingSidebarResyncs = new Set();
  let sbResyncRaf = 0;
  function scheduleSidebarResync(sb) {
    if (!sb || !sb.isConnected) return;
    pendingSidebarResyncs.add(sb);
    // Defer resyncs during active sidebar scrolling; the post-scroll settle timer flushes once.
    if (isSidebarScrolling()) return;
    if (sbResyncRaf) return;
    sbResyncRaf = requestAnimationFrame(() => {
      sbResyncRaf = 0;
      if (!isThemeOn()) {
        pendingSidebarResyncs.clear();
        return;
      }
      if (isSidebarScrolling()) return;
      const list = Array.from(pendingSidebarResyncs);
      pendingSidebarResyncs.clear();
      for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].isConnected) tagSidebarRows(list[i]);
      }
    });
  }
  // Matches outer dark spread shadows (e.g. Electron's `rgb(17, 17, 20) 0px 0px 0px 20px`
  // inset-shell frame around browser-hole containers) that bleed up over the page-header.
  function hasDarkSpreadBoxShadow(shadowStr) {
    if (!shadowStr || shadowStr === 'none') return false;
    const layers = shadowStr.split(/,(?![^(]*\))/);
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      if (!layer || /\binset\b/i.test(layer)) continue;
      const m = layer.match(/(rgba?\([^)]+\))\s+[-\d.]+(?:px)?\s+[-\d.]+(?:px)?\s+[-\d.]+(?:px)?\s+([\d.]+)px/i);
      if (m && parseFloat(m[2]) >= 4 && parseDarkOpaqueBg(m[1])) return true;
    }
    return false;
  }

  function isDarkGradientFade(bgImg) {
    if (!bgImg || bgImg === 'none' || !bgImg.includes('gradient')) return false;
    return /rgba?\(\s*[0-5]?\d[\s,]+\s*[0-5]?\d[\s,]+\s*[0-6]?\d\s*[,/)]/.test(bgImg);
  }

  function isScrollableY(st) {
    return st.overflowY === 'auto' || st.overflowY === 'scroll';
  }

  function isInsideOverlay(el) {
    let cur = el;
    while (cur && cur !== document.body) {
      const role = cur.getAttribute && cur.getAttribute('role');
      if (role && SKIP_ROLES.has(role)) return true;
      if (cur.getAttribute && cur.getAttribute('aria-modal') === 'true') return true;
      if (cur.hasAttribute && (
        cur.hasAttribute('data-radix-popper-content-wrapper') ||
        cur.hasAttribute('data-radix-portal') ||
        cur.hasAttribute('data-floating-ui-portal')
      )) return true;
      if (cur.parentElement === document.body && !HK_OWN_IDS.has(cur.id)) {
        if (cur.getAttribute('data-hk-surface') === 'pane' || isPanelLikeElement(cur) || knownRightPaneEls.has(cur)) {
          cur = cur.parentElement;
          continue;
        }
        const pos = getComputedStyle(cur).position;
        if (pos === 'fixed') {
          const r = cur.getBoundingClientRect();
          const vw = window.innerWidth || 1920;
          const vh = window.innerHeight || 1080;
          if (r.height >= vh * 0.40 && r.left >= vw - 2) {
            cur = cur.parentElement;
            continue;
          }
          return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function isTransparentClickAwayBackdrop(el, st, r, vw, vh) {
    if (!el || el.nodeType !== 1 || !st || !r) return false;
    if (el.hasAttribute('data-hk-app-root') || el.id === 'root' || el.id === 'app' || HK_OWN_IDS.has(el.id)) return false;
    return (
      st.position === 'fixed' &&
      r.width >= vw * 0.85 &&
      r.height >= vh * 0.85 &&
      getBgAlpha(st.backgroundColor) < 0.15 &&
      !hasVisibleBorder(st)
    );
  }

  function isLargeModalRect(r, vw, vh) {
    if (!r) return false;
    return (
      r.width > 680 ||
      r.height > Math.min(760, Math.round(vh * 0.88)) ||
      (r.width >= vw * 0.55 && r.height >= vh * 0.55)
    );
  }

  function isFullscreenModal(el, vw, vh) {
    let cur = el;
    while (cur && cur !== document.body) {
      const role = cur.getAttribute && cur.getAttribute('role');
      const isAriaModal = cur.getAttribute && cur.getAttribute('aria-modal') === 'true';
      // alertdialog is ALWAYS modal; aria-modal/dialog only when the box is actually large.
      if (role === 'alertdialog') return true;
      if (role === 'dialog' || isAriaModal) {
        // Compact modal popovers/drawers (e.g. 概览 at ~320x400px with aria-modal="true")
        // are floating popovers, NOT fullscreen modals!
        if (isLargeModalRect(cur.getBoundingClientRect(), vw, vh)) return true;
      }
      if (cur.parentElement === document.body && !HK_OWN_IDS.has(cur.id)) {
        if (cur.hasAttribute('data-hk-app-root') || cur.id === 'root' || cur.id === 'app') {
          cur = cur.parentElement;
          continue;
        }
        const st = getComputedStyle(cur);
        if (st.position === 'fixed') {
          const r = cur.getBoundingClientRect();
          if (isTransparentClickAwayBackdrop(cur, st, r, vw, vh)) {
            // Transparent full-screen click-away host for dropdowns/popovers — NOT a fullscreen modal!
            cur = cur.parentElement;
            continue;
          }
          // Lightly dimmed (< 0.45 alpha) click-away backdrop that hosts a compact floating
          // popover must also stay a popover host; opaque large modals remain fullscreen.
          if (getBgAlpha(st.backgroundColor) < 0.45 && hasCompactFloatingDescendant(cur, vw, vh)) {
            cur = cur.parentElement;
            continue;
          }
          if (r.width >= vw * 0.5 && r.height >= vh * 0.5) return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function hasCompactFloatingDescendant(host, vw, vh) {
    if (!host || host.nodeType !== 1 || !host.querySelectorAll) return false;
    const maxH = Math.min(760, Math.round(vh * 0.88));
    const candidates = host.querySelectorAll(
      '[data-hk-surface="popover"], [data-hk-surface="popover-inner"], [aria-modal="true"], [role="dialog"], [role="menu"], [role="listbox"], div, section'
    );
    const lim = Math.min(candidates.length, 120);
    for (let i = 0; i < lim; i++) {
      const c = candidates[i];
      if (!c || c === host || isPortalWrapperOnly(c)) continue;
      const cr = c.getBoundingClientRect();
      if (cr.width < 160 || cr.width > 680 || cr.height < 120 || cr.height > maxH) continue;
      const surf = c.getAttribute('data-hk-surface');
      if (
        surf === 'popover' ||
        surf === 'popover-inner' ||
        c.getAttribute('aria-modal') === 'true' ||
        c.getAttribute('role') === 'dialog' ||
        hasOverviewContent(c)
      ) {
        return true;
      }
      const cst = getComputedStyle(c);
      if (parseDarkOpaqueBg(cst.backgroundColor) || hasVisibleBorder(cst)) return true;
    }
    return false;
  }

  function isCodeBlockLike(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'PRE') return true;
    // Reject prose / message containers that merely contain a nested code block
    if (
      el.matches('[class*="prose"], [class*="markdown"], article, [data-role], [data-message-author]') ||
      Boolean(el.querySelector('p, ul, ol, h1, h2, h3, h4, blockquote, table'))
    ) {
      return false;
    }
    const cls = typeof el.className === 'string' ? el.className : '';
    if (/\b(shiki|hljs|code-block|codeblock|prism|diff-view|monaco-editor)\b/i.test(cls)) return true;
    // Wrapper div that directly hosts a <pre> (e.g. code header + <pre> body)
    if (el.querySelector(':scope > pre') || (el.children.length <= 3 && el.querySelector(':scope > div > pre'))) {
      if (!el.querySelector('textarea, [contenteditable="true"], iframe, webview')) return true;
    }
    return false;
  }

  function hasProtectedSurfaceAncestor(el, includeAiProse = true, allowChatPane = false) {
    const setRef = includeAiProse ? PROSE_PROTECTED : NON_PROSE_PROTECTED;
    let cur = el.parentElement;
    while (cur && cur !== document.body) {
      const s = cur.getAttribute && cur.getAttribute('data-hk-surface');
      if (s && setRef.has(s)) {
        if (allowChatPane && s === 'pane' && cur.getAttribute('data-hk-chat-pane') === '1') {
          cur = cur.parentElement;
          continue;
        }
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function containsMultipleMessageGroups(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.matches('[class*="prose"], [class*="markdown"], article, [data-role="user"], [data-message-author="user"], [data-role="assistant"], [data-message-author="assistant"]')) {
      return false;
    }
    if (el.querySelectorAll('[data-hk-surface="bubble"], [data-hk-surface="ai-prose"]').length >= 2) {
      return true;
    }
    let container = el;
    for (let hop = 0; hop < 2 && container.children.length === 1; hop++) {
      container = container.children[0];
    }
    if (container.children.length < 2) return false;
    let msgChildCount = 0;
    for (let i = 0; i < container.children.length; i++) {
      const ch = container.children[i];
      if (
        ch.matches('[data-hk-surface="bubble"], [data-hk-surface="ai-prose"], article, [class*="prose"], [class*="markdown"]') ||
        Boolean(ch.querySelector('p, pre, [data-hk-surface="bubble"], [data-hk-surface="ai-prose"]'))
      ) {
        msgChildCount++;
        if (msgChildCount >= 2) return true;
      }
    }
    return false;
  }

  function ensurePositionedForBefore(el, st) {
    // NEVER set position: relative when element is already fixed/absolute/sticky,
    // including when an inline transition switches a previously static element to fixed/absolute!
    const inlinePos = el && el.style ? el.style.position : '';
    if (inlinePos === 'fixed' || inlinePos === 'absolute' || inlinePos === 'sticky') {
      removeAttrIfPresent(el, 'data-hk-pos-rel');
    } else if (st.position === 'static') {
      setAttrIfChanged(el, 'data-hk-pos-rel', '1');
    } else if (st.position !== 'relative') {
      removeAttrIfPresent(el, 'data-hk-pos-rel');
    }
    // Only establish z-index: 0 when element has z-index: auto; NEVER clobber numeric z-index!
    if (st.zIndex === 'auto') {
      setAttrIfChanged(el, 'data-hk-z0', '1');
    } else if (st.zIndex !== '0') {
      removeAttrIfPresent(el, 'data-hk-z0');
    }
  }

  function markAppRoot(vw, vh) {
    if (!document.body) return;
    const kids = document.body.children;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      if (HK_OWN_IDS.has(k.id)) continue;
      const role = k.getAttribute && k.getAttribute('role');
      const isPortal = (role && SKIP_ROLES.has(role)) ||
        k.getAttribute('aria-modal') === 'true' ||
        k.hasAttribute('data-radix-portal') ||
        k.hasAttribute('data-radix-popper-content-wrapper') ||
        k.hasAttribute('data-floating-ui-portal');
      const st = getComputedStyle(k);
      if (isPortal || st.position === 'fixed' || st.position === 'absolute') {
        if (k.hasAttribute('data-hk-app-root')) k.removeAttribute('data-hk-app-root');
        continue;
      }
      const r = k.getBoundingClientRect();
      if (k.id === 'root' || k.id === 'app' || (r.width >= vw * 0.7 && r.height >= vh * 0.7)) {
        if (k.getAttribute('data-hk-app-root') !== '1') k.setAttribute('data-hk-app-root', '1');
      }
    }
    ensureToggleDomOrder(toggleEl || document.getElementById('hakimi-theme-toggle'));
  }

  /* --------------------------------------------------------------------------
   * Toggle Pill Bottom-Most Layering & Zero-Obstruction Yield
   * Keeps #hakimi-theme-toggle immediately after [data-hk-app-root="1"] at
   * z-index: 1 (natively below every body portal), and sinks it physically
   * below #root (data-hk-behind="1" -> z-index: 0 / -1, pointer-events: none)
   * whenever any native button, tab, icon, text, popover or modal overlaps it.
   * -------------------------------------------------------------------------- */
  const TOGGLE_OBSTRUCT_SURFACES = new Set([
    'popover', 'modal', 'modal-backdrop', 'comment', 'prompt', 'queue', 'composer', 'chrome-btn',
  ]);
  const TOGGLE_PASS_SURFACES = new Set([
    'chrome', 'pane', 'pane-inner', 'sidebar', 'sidebar-inner', 'page-header', 'stage', 'fade',
  ]);
  const TOGGLE_OBSTRUCT_ROLES = new Set([
    'dialog', 'alertdialog', 'menu', 'menubar', 'listbox', 'tooltip',
    'button', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio',
    'option', 'link', 'checkbox', 'switch', 'radio', 'combobox',
    'searchbox', 'textbox', 'slider',
  ]);
  const TOGGLE_OBSTRUCT_TAGS = new Set([
    'BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY', 'IFRAME', 'WEBVIEW',
  ]);

  function ensureToggleDomOrder(btn) {
    if (!btn || !document.body) return;
    const appRoot =
      document.querySelector('[data-hk-app-root="1"]') ||
      document.getElementById('root') ||
      document.getElementById('app');
    if (appRoot && appRoot.parentElement === document.body) {
      if (appRoot.nextElementSibling !== btn && document.activeElement !== btn) {
        appRoot.after(btn);
      }
    } else if (!btn.isConnected) {
      document.body.append(btn);
    }
  }

  function isElementObstructingToggle(el, btnRect, vw) {
    if (!el || el.nodeType !== 1) return false;
    if (el === document.body || el === document.documentElement) return false;
    if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || (stageEl && stageEl.contains(el))) return false;
    if (el.hasAttribute('data-hk-app-root') || el.id === 'root' || el.id === 'app') return false;

    const bh = el.getAttribute('data-browser-hole');
    if (bh !== null && bh !== '' && bh !== 'false') return true;

    const st = getComputedStyle(el);
    if (!st || st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) < 0.05) return false;

    const surf = el.getAttribute('data-hk-surface');
    if (surf && TOGGLE_OBSTRUCT_SURFACES.has(surf)) return true;

    const role = el.getAttribute('role');
    if (el.getAttribute('aria-modal') === 'true' || (role && TOGGLE_OBSTRUCT_ROLES.has(role))) return true;

    const tag = el.tagName;
    if (TOGGLE_OBSTRUCT_TAGS.has(tag) || el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
      return true;
    }

    const er = el.getBoundingClientRect();
    if (er.width < 1 || er.height < 1) return false;

    if (el.getAttribute('draggable') === 'true' && er.width <= 420 && er.height <= 80) return true;
    const ti = el.getAttribute('tabindex');
    if (ti !== null && ti !== '-1' && er.width <= 420 && er.height <= 80) return true;

    if (surf && TOGGLE_PASS_SURFACES.has(surf)) return false;

    if (st.cursor === 'pointer' && st.pointerEvents !== 'none' && er.width <= Math.min(480, vw * 0.45) && er.height <= 80) {
      return true;
    }

    if ((tag === 'SVG' || tag === 'IMG' || tag === 'VIDEO' || tag === 'CANVAS') && er.width <= 120 && er.height <= 64) {
      return true;
    }
    if (er.width <= 52 && er.height <= 52 && er.top <= 64 && el.querySelector && el.querySelector('svg, img')) {
      return true;
    }

    // Compact visible tab pill/chip (e.g. active file tab with cursor:default and no ARIA role)
    if (er.width >= 18 && er.width <= 360 && er.height >= 16 && er.height <= 46 && er.top <= 64) {
      const hasBg = getBgAlpha(st.backgroundColor) >= 0.04;
      const hasRadius = (parseFloat(st.borderRadius) || 0) >= 4;
      const hasTopBorder = hasVisibleBorder(st);
      const hasAllBorder =
        hasTopBorder &&
        parseFloat(st.borderBottomWidth) >= 0.5 &&
        parseFloat(st.borderLeftWidth) >= 0.5 &&
        parseFloat(st.borderRightWidth) >= 0.5;
      if (
        (hasBg || hasAllBorder || (hasRadius && hasTopBorder)) &&
        el.querySelectorAll &&
        el.querySelectorAll('button, [role="tab"], [role="button"]').length <= 1 &&
        (Boolean(el.querySelector('svg, img')) || Boolean(el.textContent && el.textContent.trim().length > 0))
      ) {
        return true;
      }
    }

    // Direct rendered text glyphs overlapping #hakimi-theme-toggle (exact Range bounds, no flex-1 whitespace false positives)
    if (el.childNodes && el.childNodes.length > 0 && typeof document.createRange === 'function') {
      for (let ci = 0; ci < el.childNodes.length; ci++) {
        const cn = el.childNodes[ci];
        if (!cn || cn.nodeType !== 3 || !cn.nodeValue || !/\S/.test(cn.nodeValue)) continue;
        try {
          if (!toggleProbeRange) toggleProbeRange = document.createRange();
          toggleProbeRange.selectNodeContents(cn);
          const tr = toggleProbeRange.getBoundingClientRect();
          if (
            tr.width >= 1 &&
            tr.height >= 1 &&
            tr.right >= btnRect.left - 3 &&
            tr.left <= btnRect.right + 3 &&
            tr.bottom >= btnRect.top - 3 &&
            tr.top <= btnRect.bottom + 3
          ) {
            return true;
          }
        } catch (_) {}
      }
    }
    return false;
  }

  function syncToggleLayer() {
    const btn = toggleEl && toggleEl.isConnected ? toggleEl : document.getElementById('hakimi-theme-toggle');
    if (!btn || typeof document.elementsFromPoint !== 'function') return false;
    toggleEl = btn;
    const r = btn.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    lastToggleCenterX = cx;

    const clampX = (x) => Math.max(1, Math.min(vw - 2, x));
    const clampY = (y) => Math.max(1, Math.min(vh - 2, y));
    const probes = [
      [cx, cy],
      [r.left + 2, cy],
      [r.right - 2, cy],
      [r.left + r.width * 0.25, cy],
      [r.left + r.width * 0.75, cy],
      [r.left - 2, r.top + 3],
      [r.right + 2, r.top + 3],
      [cx, r.top + 2],
      [cx, r.bottom - 2],
      [r.left + r.width * 0.16, r.top + 5],
      [r.left + r.width * 0.38, r.bottom - 5],
      [r.left + r.width * 0.62, r.top + 5],
      [r.left + r.width * 0.84, r.bottom - 5],
    ];

    const checked = new Set();
    let obstructed = false;
    for (let pi = 0; pi < probes.length && !obstructed; pi++) {
      const px = clampX(probes[pi][0]);
      const py = clampY(probes[pi][1]);
      let stack = null;
      try { stack = document.elementsFromPoint(px, py); } catch (_) { stack = null; }
      if (!stack || stack.length === 0) continue;
      for (let si = 0; si < stack.length; si++) {
        const el = stack[si];
        if (!el || el === btn || checked.has(el)) continue;
        checked.add(el);
        if (isElementObstructingToggle(el, r, vw)) {
          obstructed = true;
          break;
        }
      }
    }

    if (obstructed) setAttrIfChanged(btn, 'data-hk-behind', '1');
    else removeAttrIfPresent(btn, 'data-hk-behind');
    return obstructed;
  }

  function scheduleToggleLayerSync() {
    if (toggleLayerRaf) return;
    if (typeof requestAnimationFrame !== 'function') {
      syncToggleLayer();
      return;
    }
    toggleLayerRaf = requestAnimationFrame(() => {
      toggleLayerRaf = 0;
      syncToggleLayer();
    });
  }

  function scheduleProseFrostSync() {
    if (proseFrostRaf) return;
    const scrolling = isAnyScrolling();
    if (scrolling && (performance.now() - lastProseFrostSyncTs) < 80) {
      proseFrostDeferred = true;
      return;
    }
    proseFrostRaf = requestAnimationFrame(() => {
      proseFrostRaf = 0;
      if (isAnyScrolling() && (performance.now() - lastProseFrostSyncTs) < 80) {
        proseFrostDeferred = true;
        return;
      }
      syncProseFrostCap();
    });
  }

  function ensureProseObserver() {
    if (proseIO || typeof IntersectionObserver === 'undefined') return proseIO;
    proseIO = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          if (entry.isIntersecting) visibleProseSet.add(entry.target);
          else visibleProseSet.delete(entry.target);
        }
        scheduleProseFrostSync();
      },
      { root: null, rootMargin: '360px 0px', threshold: [0, 0.05] }
    );
    return proseIO;
  }

  function syncProseFrostCap() {
    if (!document.body || !isThemeOn()) return;
    lastProseFrostSyncTs = performance.now();
    proseFrostDeferred = false;
    const vh = window.innerHeight || 1080;
    const allProse = Array.from(document.body.querySelectorAll('[data-hk-surface="ai-prose"]'));
    const io = ensureProseObserver();
    const onScreen = [];
    const nearBuffer = [];
    const clearInPane = [];
    const megaAdd = [];
    const megaRemove = [];
    const megaHeightLimit = Math.max(1600, Math.round(vh * 1.8));

    const mainComp = getCachedMainComposerEl();
    let compTopLimit = vh;
    if (mainComp && mainComp.isConnected) {
      const cr = mainComp.getBoundingClientRect();
      if (cr.height > 20 && cr.top > 120 && cr.top < vh) {
        compTopLimit = cr.top + 8;
      }
    }

    const scrollerRectCache = new Map();
    const getClipWindow = (el) => {
      let top = 0;
      let bottom = vh;
      let cur = el.parentElement;
      for (let d = 0; d < 12 && cur && cur !== document.body; d++, cur = cur.parentElement) {
        let cached = scrollerRectCache.get(cur);
        if (cached === undefined) {
          const cst = getComputedStyle(cur);
          if (isScrollableY(cst)) {
            const sr = cur.getBoundingClientRect();
            cached = sr.height > 40 ? { top: sr.top, bottom: sr.bottom } : null;
          } else {
            cached = null;
          }
          scrollerRectCache.set(cur, cached);
        }
        if (cached) {
          top = Math.max(0, cached.top);
          bottom = Math.min(vh, cached.bottom);
          break;
        }
      }
      if (compTopLimit > top + 80) {
        bottom = Math.min(bottom, compTopLimit);
      }
      return { top, bottom };
    };

    // Phase 1: Batch ALL DOM/geometry reads (zero interleaved writes)
    for (let i = 0; i < allProse.length; i++) {
      const el = allProse[i];
      if (el.closest('[data-hk-surface="pane"]')) {
        if (el.hasAttribute('data-hk-frost')) clearInPane.push(el);
        continue;
      }
      if (io && !OBSERVED_PROSE.has(el)) {
        OBSERVED_PROSE.add(el);
        io.observe(el);
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.height > megaHeightLimit) {
        if (el.getAttribute('data-hk-prose-mega') !== '1') megaAdd.push(el);
        continue;
      }
      if (el.hasAttribute('data-hk-prose-mega')) megaRemove.push(el);
      const clip = getClipWindow(el);
      if (r.bottom > clip.top && r.top < clip.bottom) {
        onScreen.push({ el, bottom: r.bottom });
      } else if (r.bottom > clip.top - 360 && r.top < clip.bottom + 360) {
        const dist = r.top >= clip.bottom ? (r.top - clip.bottom) : (clip.top - r.bottom);
        nearBuffer.push({ el, dist });
      }
    }

    // Prioritize actually visible cards inside the chat scroller (bottom-most first),
    // then fill remaining slots with nearest ±360px pre-frosted buffer cards (<= MAX_FROST_PROSE).
    onScreen.sort((a, b) => b.bottom - a.bottom);
    nearBuffer.sort((a, b) => a.dist - b.dist);

    const chosen = new Set();
    for (let i = 0; i < onScreen.length && chosen.size < MAX_FROST_PROSE; i++) {
      chosen.add(onScreen[i].el);
    }
    for (let i = 0; i < nearBuffer.length && chosen.size < MAX_FROST_PROSE; i++) {
      chosen.add(nearBuffer[i].el);
    }

    // Collect style reads ONLY for newly frosted cards before writing
    const newFrostStyles = [];
    for (let i = 0; i < allProse.length; i++) {
      const el = allProse[i];
      if (chosen.has(el) && el.getAttribute('data-hk-frost') !== '1') {
        newFrostStyles.push({ el, st: getComputedStyle(el) });
      }
    }

    // Phase 2: Batch ALL DOM writes
    for (let i = 0; i < megaAdd.length; i++) {
      setAttrIfChanged(megaAdd[i], 'data-hk-prose-mega', '1');
    }
    for (let i = 0; i < megaRemove.length; i++) {
      removeAttrIfPresent(megaRemove[i], 'data-hk-prose-mega');
    }
    for (let i = 0; i < clearInPane.length; i++) {
      removeAttrIfPresent(clearInPane[i], 'data-hk-frost');
    }
    for (let i = 0; i < newFrostStyles.length; i++) {
      ensurePositionedForBefore(newFrostStyles[i].el, newFrostStyles[i].st);
      setAttrIfChanged(newFrostStyles[i].el, 'data-hk-frost', '1');
    }
    for (let i = 0; i < allProse.length; i++) {
      const el = allProse[i];
      if (!chosen.has(el)) {
        removeAttrIfPresent(el, 'data-hk-frost');
      }
    }
  }

  const OVERLAY_FAST_SEL = '[role="menu"], [role="menubar"], [role="listbox"], [role="combobox"], [role="tooltip"], [role="dialog"], [aria-modal="true"], [data-radix-menu-content], [data-radix-popper-content-wrapper], [data-radix-portal], [data-floating-ui-portal]';

  function isPortalWrapperOnly(el) {
    return Boolean(el && el.hasAttribute && (
      el.hasAttribute('data-radix-portal') ||
      el.hasAttribute('data-radix-popper-content-wrapper') ||
      el.hasAttribute('data-floating-ui-portal')
    ));
  }

  function isFloatingSubmenu(el, st, rect) {
    if (!el || el.nodeType !== 1 || isPortalWrapperOnly(el)) return false;
    if (
      el.matches &&
      el.matches('[role="menu"], [role="listbox"], [role="dialog"], [data-radix-menu-content], [data-radix-popper-content-wrapper] > *, [data-floating-ui-portal] > *')
    ) {
      return true;
    }
    const isPositionedFloat = Boolean(st && (st.position === 'fixed' || st.position === 'absolute'));
    if (isPositionedFloat && rect && rect.width >= 96 && rect.height >= 40) {
      return el.getAttribute('data-hk-surface') === 'popover' || parseDarkOpaqueBg(st.backgroundColor);
    }
    return false;
  }

  function getBgAlpha(bg) {
    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') return 0;
    const m = bg.match(/rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*([\d.]+))?\)/);
    if (!m) return 0;
    return m[1] === undefined ? 1 : parseFloat(m[1]);
  }

  function hasVisibleBorder(st) {
    if (!st) return false;
    return (
      parseFloat(st.borderTopWidth) >= 0.5 &&
      st.borderTopStyle !== 'none' &&
      getBgAlpha(st.borderTopColor) > 0.01
    );
  }

  function hasVisibleInputOrFrame(el) {
    if (!el || el.nodeType !== 1 || !el.querySelector) return false;
    const nodes = el.querySelectorAll('textarea, [contenteditable="true"], iframe, webview');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.classList && node.classList.contains('xterm-helper-textarea')) continue;
      const ns = getComputedStyle(node);
      if (ns.display === 'none' || ns.visibility === 'hidden' || parseFloat(ns.opacity) === 0) continue;
      const nr = node.getBoundingClientRect();
      // Ignore 0x0 / 1x1 / sr-only helper textareas & hidden frames.
      if (nr.width < 30 || nr.height < 16) continue;
      return true;
    }
    return false;
  }

  function hasOverviewContent(el) {
    if (!el || !el.textContent) return false;
    const txt = el.textContent;
    const hasOverview = txt.includes('概览') || /overview/i.test(txt);
    if (!hasOverview) return false;
    if (txt.includes('审查') || /review/i.test(txt) || txt.includes('插件') || /plugins?/i.test(txt)) {
      return true;
    }
    let auxHits = 0;
    if (txt.includes('文件') || /\bfiles?\b/i.test(txt)) auxHits++;
    if (txt.includes('终端') || /\bterminal\b/i.test(txt)) auxHits++;
    if (txt.includes('浏览器') || /\bbrowser\b/i.test(txt)) auxHits++;
    return auxHits >= 2;
  }

  function hasElevatedPositionedAncestor(el) {
    let cur = el ? el.parentElement : null;
    for (let d = 0; d < 6 && cur && cur !== document.body; d++, cur = cur.parentElement) {
      const isAppRoot = cur.hasAttribute('data-hk-app-root') || cur.id === 'root' || cur.id === 'app';
      const cst = getComputedStyle(cur);
      if (cst.position === 'fixed') return true;
      if (cst.position === 'absolute') {
        const z = parseInt(cst.zIndex, 10);
        if (Number.isFinite(z) && z > 0) return true;
        if (cur.parentElement && getComputedStyle(cur.parentElement).pointerEvents === 'none') return true;
      }
      if (isAppRoot) break;
    }
    return false;
  }

  function isCompactOverviewSurface(el, st, rect, allowZeroOpacity) {
    if (!el || el.nodeType !== 1 || !rect) return false;
    if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || (stageEl && stageEl.contains(el))) return false;
    if (el.hasAttribute('data-hk-app-root') || el.id === 'root' || el.id === 'app') return false;
    if (layoutAnchors.mainChatColEl && (el === layoutAnchors.mainChatColEl || el.contains(layoutAnchors.mainChatColEl))) {
      return false;
    }
    if (el.matches && el.matches('[data-role="user"], [data-message-author="user"], [data-role="assistant"], [data-message-author="assistant"], article, [class*="prose"], [class*="markdown"]')) {
      return false;
    }
    if (rect.width < 160 || rect.width > 680 || rect.height < 120 || rect.height > 760) return false;
    const selfSurf = el.getAttribute('data-hk-surface');
    if (
      MODAL_SURFACES.has(selfSurf) ||
      selfSurf === 'popover-inner' ||
      selfSurf === 'pane' ||
      selfSurf === 'sidebar' ||
      selfSurf === 'ai-prose' ||
      selfSurf === 'prompt' ||
      selfSurf === 'queue' ||
      selfSurf === 'queue-inner' ||
      selfSurf === 'composer' ||
      selfSurf === 'comment' ||
      selfSurf === 'comment-inner' ||
      selfSurf === 'chrome' ||
      selfSurf === 'page-header' ||
      selfSurf === 'code'
    ) {
      return false;
    }
    if (!st) st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || (!allowZeroOpacity && parseFloat(st.opacity) === 0)) return false;
    // Check ancestors (NOT self) so a floating Overview card mistakenly tagged `stage`/`bubble`/`card` can still self-heal.
    if (
      el.parentElement &&
      el.parentElement.closest &&
      el.parentElement.closest('[data-hk-surface="popover"], [data-hk-surface="pane"], [data-hk-surface="sidebar"], [data-hk-surface="ai-prose"], [data-hk-surface="card"], [data-hk-surface="bubble"], [data-hk-surface="prompt"]')
    ) {
      return false;
    }
    if (hasChatComposerDescendant(el)) return false;
    const isFloatingContext =
      st.position === 'fixed' ||
      st.position === 'absolute' ||
      isInsideOverlay(el) ||
      hasFloatingPortalAncestor(el) ||
      hasElevatedPositionedAncestor(el);
    if (!isFloatingContext) return false;
    const hasStageBoxHint = selfSurf === 'stage' && (hasVisibleBorder(st) || (parseFloat(st.borderRadius) || 0) >= 6);
    if (selfSurf !== 'popover' && !hasStageBoxHint && !parseDarkOpaqueBg(st.backgroundColor) && !hasVisibleBorder(st)) return false;
    return hasOverviewContent(el);
  }

  function tagPopoverInner(el, popRect) {
    if (!el || el.nodeType !== 1 || !el.children) return;
    const pr = popRect || el.getBoundingClientRect();
    if (!pr || pr.width < 96 || pr.height < 28) return;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i];
      if (!child || (child.tagName !== 'DIV' && child.tagName !== 'SECTION')) continue;
      const prev = child.getAttribute('data-hk-surface');
      // Preserve nested floating submenus (e.g. 插件 -> Swarm) as their own popover surface.
      if (prev === 'popover') continue;
      if (child.matches('button, a, input, textarea, select, [role="menu"], [role="listbox"], [role="menuitem"]')) {
        if (prev === 'popover-inner') removeAttrIfPresent(child, 'data-hk-surface');
        continue;
      }
      const cst = getComputedStyle(child);
      const cr = child.getBoundingClientRect();
      const covers =
        cr.width >= pr.width * 0.65 &&
        cr.height >= pr.height * 0.65;
      const isSub = isFloatingSubmenu(child, cst, cr);
      // Keep an existing tag idempotently: CSS intentionally makes it transparent, so the
      // next scan must NOT mistake that transparent computed bg for "no longer qualifying"
      // (which would alternate opaque/transparent on every scan).
      const keepInner = prev === 'popover-inner' && covers && !isSub;
      if ((covers && !isSub && parseDarkOpaqueBg(cst.backgroundColor)) || keepInner) {
        setAttrIfChanged(child, 'data-hk-surface', 'popover-inner');
      } else if (prev === 'popover-inner') {
        removeAttrIfPresent(child, 'data-hk-surface');
      }
    }
  }

  const POPOVER_ROW_NATIVE_LUM = new WeakMap();

  function getEffectiveTextLum(el, st) {
    const cs = st || getComputedStyle(el);
    const m = (cs.color || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return 180;
    const r = parseInt(m[1], 10);
    const g = parseInt(m[2], 10);
    const b = parseInt(m[3], 10);
    const ca = m[4] === undefined ? 1 : parseFloat(m[4]);
    const op = parseFloat(cs.opacity);
    const eff = (Number.isFinite(ca) ? ca : 1) * (Number.isFinite(op) ? op : 1);
    return (0.299 * r + 0.587 * g + 0.114 * b) * eff;
  }

  function isChevronRightSvg(svg) {
    if (!svg) return false;
    const cls = typeof svg.className === 'string'
      ? svg.className
      : (svg.getAttribute && svg.getAttribute('class')) || '';
    if (/chevron/i.test(cls)) return true;
    if (svg.querySelector && svg.querySelector('circle')) return false;
    const nodes = svg.querySelectorAll ? svg.querySelectorAll('path, polyline') : [];
    if (nodes.length !== 1) return false;
    const raw = (nodes[0].getAttribute('d') || nodes[0].getAttribute('points') || '').trim();
    return /^[mM]\s*9[\s,]+18/.test(raw) || /^9[\s,]+18[\s,]+15[\s,]+12[\s,]+9[\s,]+6$/.test(raw);
  }

  function isBadgeOrInfoSvg(svg, rowNode) {
    if (!svg) return false;
    if (svg.querySelector && svg.querySelector('circle')) return true;
    const cls = typeof svg.className === 'string'
      ? svg.className
      : (svg.getAttribute && svg.getAttribute('class')) || '';
    const aria = (svg.getAttribute && (svg.getAttribute('aria-label') || svg.getAttribute('title'))) || '';
    if (/(?:info|help|alert|question|sparkle|star|badge|tooltip)/i.test(cls + ' ' + aria)) return true;
    const badgeRe = /^(?:新|new|即将下线|leaving soon|重要提示|notice|beta|preview|pro|ultra)$/i;
    let cur = svg.parentElement;
    for (let d = 0; d < 3 && cur && cur !== rowNode; d++, cur = cur.parentElement) {
      const pCls = elementClassName(cur);
      if (/rounded-full/i.test(pCls)) return true;
      const pSt = getComputedStyle(cur);
      if (parseFloat(pSt.borderTopLeftRadius) >= 100 || (pSt.borderRadius && pSt.borderRadius.includes('999'))) return true;
      const txt = (cur.textContent || '').trim();
      if (txt && txt.length <= 16 && badgeRe.test(txt)) return true;
    }
    return false;
  }

  function isCheckmarkSvg(svg) {
    if (!svg || isChevronRightSvg(svg)) return false;
    const cls = typeof svg.className === 'string'
      ? svg.className
      : (svg.getAttribute && svg.getAttribute('class')) || '';
    if (svg.querySelector && svg.querySelector('circle')) return false;
    if (/\b(check|tick)\b|lucide-check/i.test(cls)) return true;
    const nodes = svg.querySelectorAll ? svg.querySelectorAll('path, polyline') : [];
    if (nodes.length !== 1) return false;
    const raw = (nodes[0].getAttribute('d') || nodes[0].getAttribute('points') || '').trim();
    if (!raw || /[aA]/.test(raw)) return false;
    return (
      /^[mM]\s*20[\s,]+6[\s,lL]+9[\s,]+17/.test(raw) ||
      /^[mM]\s*5[\s,]+1[23][\s,lL]+/.test(raw) ||
      /^[mM]\s*4[\s,]+12[\s,lL]+/.test(raw) ||
      /^[mM]\s*3(?:\.5)?[\s,]+8(?:\.5)?[\s,lL]+/.test(raw) ||
      /^[mM]\s*13\.5[\s,]+4\.5[\s,lL]+/.test(raw) ||
      /^[mM]\s*16\.707[\s,]+5\.293/.test(raw) ||
      /^[mM]\s*13\.854[\s,]+3\.646/.test(raw) ||
      /^20[\s,]+6[\s,]+9[\s,]+17[\s,]+4[\s,]+12$/.test(raw)
    );
  }

  function collectPopoverRows(el, pr) {
    const minRowW = Math.max(120, Math.round(pr.width * 0.55));
    const ownsNode = (node) => {
      const p = node.closest('[data-hk-surface="popover"]');
      return !p || p === el;
    };
    const isRowRect = (r) => r && r.width >= minRowW && r.height >= 22 && r.height <= 58;

    const rawCandidates = [];
    const semNodes = el.querySelectorAll(
      '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="radio"], button, a, [tabindex="0"], [tabindex="-1"]'
    );
    for (let i = 0; i < semNodes.length; i++) {
      const n = semNodes[i];
      if (!ownsNode(n) || n.getAttribute('role') === 'switch') continue;
      if (n.closest('[role="switch"]')) continue;
      const r = n.getBoundingClientRect();
      if (!isRowRect(r)) continue;
      if ((n.textContent || '').trim().length < 2) continue;
      rawCandidates.push({ node: n, rect: r, st: getComputedStyle(n) });
    }

    if (rawCandidates.length < 2 && el.getAttribute('aria-modal') !== 'true') {
      const hasPointerHint = Boolean(el.querySelector('[class*="cursor-pointer"], [style*="cursor"]'));
      if (hasPointerHint) {
        const divNodes = el.querySelectorAll('div, li');
        for (let i = 0; i < divNodes.length; i++) {
          const n = divNodes[i];
          if (!ownsNode(n)) continue;
          if (n.getAttribute('data-hk-surface') === 'popover-inner') continue;
          const r = n.getBoundingClientRect();
          if (!isRowRect(r)) continue;
          const st = getComputedStyle(n);
          if (st.cursor !== 'pointer') continue;
          if ((n.textContent || '').trim().length < 2) continue;
          rawCandidates.push({ node: n, rect: r, st });
        }
      }
    }

    // Keep leaf-most rows (never a container wrapping >= 2 other candidate rows).
    const rows = [];
    for (let i = 0; i < rawCandidates.length; i++) {
      const cand = rawCandidates[i];
      let wrapsOther = false;
      for (let j = 0; j < rawCandidates.length; j++) {
        if (i !== j && cand.node.contains(rawCandidates[j].node)) {
          wrapsOther = true;
          break;
        }
      }
      if (!wrapsOther) rows.push(cand);
    }
    return rows;
  }

  function tagPopoverItems(el, popRect) {
    if (!el || el.nodeType !== 1) return;
    if (el.getAttribute('data-hk-tooltip') === '1' || el.getAttribute('role') === 'tooltip') return;
    if (!el.querySelector('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="radio"], button, a, [tabindex="0"], [tabindex="-1"], [class*="cursor-pointer"], [style*="cursor"]')) {
      return;
    }
    const pr = popRect || el.getBoundingClientRect();
    if (!pr || pr.width < 120 || pr.height < 48) return;
    if (isTooltipSurface(el, pr)) return;

    const rows = collectPopoverRows(el, pr);
    if (rows.length < 2) return;

    const isOverviewActionPanel = Boolean(
      (el.classList && el.classList.contains('animate-overview-panel')) ||
      hasOverviewContent(el)
    );

    const meta = [];
    const globalSvgSigCounts = new Map();
    const rightSvgSigCounts = new Map();
    let hasAnyStrongExplicit = false;
    let hasAnyDataActive = false;
    let hasAnyCheckSvg = false;
    let lightWeightCount = 0;
    let boldWeightCount = 0;
    let dimLumCount = 0;
    let brightLumCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const svgs = rows[i].node.querySelectorAll('svg');
      const rowSeen = new Set();
      for (let s = 0; s < svgs.length; s++) {
        const svg = svgs[s];
        if (isChevronRightSvg(svg)) continue;
        const sig = (svg.innerHTML || '').trim().slice(0, 120);
        if (!sig || rowSeen.has(sig)) continue;
        rowSeen.add(sig);
        globalSvgSigCounts.set(sig, (globalSvgSigCounts.get(sig) || 0) + 1);
      }
    }

    for (let i = 0; i < rows.length; i++) {
      const { node, rect, st } = rows[i];
      const strongExplicitSel = Boolean(
        node.getAttribute('aria-selected') === 'true' ||
        node.getAttribute('aria-checked') === 'true' ||
        node.getAttribute('aria-current') === 'true' ||
        node.getAttribute('data-selected') === 'true' ||
        node.getAttribute('data-state') === 'checked' ||
        node.querySelector('[aria-selected="true"]:not([role="switch"]), [aria-checked="true"]:not([role="switch"]), [data-state="checked"]:not([role="switch"])')
      );
      const dataActiveSel = node.getAttribute('data-active') === 'true';
      if (strongExplicitSel) hasAnyStrongExplicit = true;
      if (dataActiveSel) hasAnyDataActive = true;

      let checkSvg = null;
      let rightOtherSvg = null;
      let rightOtherSig = '';
      let bestRightX = -Infinity;
      const svgs = node.querySelectorAll('svg');
      for (let s = 0; s < svgs.length; s++) {
        const svg = svgs[s];
        if (!checkSvg && isCheckmarkSvg(svg)) {
          checkSvg = svg;
          continue;
        }
        if (isBadgeOrInfoSvg(svg, node)) continue;
        const sr = svg.getBoundingClientRect();
        if (sr.width > 0 && sr.right >= rect.right - 28 && sr.right > bestRightX) {
          const isChev = isChevronRightSvg(svg);
          const sig = isChev ? '__CHEVRON__' : (svg.innerHTML || '').trim().slice(0, 120);
          bestRightX = sr.right;
          rightOtherSvg = svg;
          rightOtherSig = sig;
        }
      }
      if (checkSvg) hasAnyCheckSvg = true;
      if (rightOtherSig) {
        rightSvgSigCounts.set(rightOtherSig, (rightSvgSigCounts.get(rightOtherSig) || 0) + 1);
      }

      let maxWeight = parseInt(st.fontWeight, 10) || 400;
      let nativeLum = POPOVER_ROW_NATIVE_LUM.get(node);
      if (!strongExplicitSel && !checkSvg) {
        const textSpans = node.querySelectorAll('span, div, p, strong');
        for (let t = 0; t < textSpans.length && t < 8; t++) {
          const ts = textSpans[t];
          const txt = (ts.textContent || '').trim();
          if (txt.length < 3) continue;
          const tcs = getComputedStyle(ts);
          if (parseFloat(tcs.fontSize) < 11.5) continue;
          const w = parseInt(tcs.fontWeight, 10) || 400;
          if (w > maxWeight) maxWeight = w;
        }
        if (nativeLum === undefined && !node.hasAttribute('data-hk-popover-row')) {
          let primaryEl = node;
          for (let t = 0; t < textSpans.length && t < 6; t++) {
            const ts = textSpans[t];
            if ((ts.textContent || '').trim().length >= 3) {
              const tcs = getComputedStyle(ts);
              if (parseFloat(tcs.fontSize) >= 11.5) {
                primaryEl = ts;
                break;
              }
            }
          }
          nativeLum = getEffectiveTextLum(primaryEl);
          POPOVER_ROW_NATIVE_LUM.set(node, nativeLum);
        }
      }
      if (maxWeight <= 500) lightWeightCount++;
      else if (maxWeight >= 600) boldWeightCount++;
      if (nativeLum !== undefined) {
        if (nativeLum <= 205) dimLumCount++;
        else if (nativeLum >= 225) brightLumCount++;
      }

      meta.push({
        node,
        strongExplicitSel,
        dataActiveSel,
        checkSvg,
        rightOtherSvg,
        rightOtherSig,
        maxWeight,
        nativeLum: nativeLum === undefined ? 0 : nativeLum,
        svgs,
      });
    }

    // Fallback SVG checkmark inference: if >= 2 siblings share chevron/right icon and 1 row has a unique non-chevron right SVG
    if (!isOverviewActionPanel && !hasAnyStrongExplicit && !hasAnyCheckSvg) {
      const hasSharedSiblingIcon = Array.from(rightSvgSigCounts.values()).some((cnt) => cnt >= 2);
      if (hasSharedSiblingIcon) {
        for (let i = 0; i < meta.length; i++) {
          const m = meta[i];
          if (
            m.rightOtherSvg &&
            m.rightOtherSig !== '__CHEVRON__' &&
            rightSvgSigCounts.get(m.rightOtherSig) === 1 &&
            (globalSvgSigCounts.get(m.rightOtherSig) || 0) === 1
          ) {
            m.checkSvg = m.rightOtherSvg;
            hasAnyCheckSvg = true;
          }
        }
      }
    }

    // Heuristic weight / luminance selection only applies to single-select lists
    // (exactly 1 highlighted row among >= 2 muted/regular siblings) and NEVER to
    // multi-section action drawers such as Overview (where 5+ action buttons are bright
    // alongside 2+ muted section toggles like 子智能体 / 后台任务).
    const hasAnyWeightHighlight =
      !isOverviewActionPanel &&
      !hasAnyStrongExplicit &&
      !hasAnyCheckSvg &&
      lightWeightCount >= 2 &&
      boldWeightCount === 1;
    const hasAnyLumHighlight =
      !isOverviewActionPanel &&
      !hasAnyStrongExplicit &&
      !hasAnyCheckSvg &&
      !hasAnyDataActive &&
      !hasAnyWeightHighlight &&
      dimLumCount >= 2 &&
      brightLumCount === 1;

    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      let isSelected = false;
      if (hasAnyStrongExplicit) {
        isSelected = m.strongExplicitSel;
      } else if (hasAnyCheckSvg) {
        isSelected = Boolean(m.checkSvg);
      } else if (!isOverviewActionPanel && hasAnyDataActive) {
        isSelected = m.dataActiveSel;
      } else if (hasAnyWeightHighlight) {
        isSelected = m.maxWeight >= 600;
      } else if (hasAnyLumHighlight) {
        isSelected = m.nativeLum >= 225;
      }

      if (
        isSelected &&
        !m.checkSvg &&
        m.rightOtherSvg &&
        m.rightOtherSig !== '__CHEVRON__' &&
        (globalSvgSigCounts.get(m.rightOtherSig) || 0) === 1
      ) {
        m.checkSvg = m.rightOtherSvg;
      }

      setAttrIfChanged(m.node, 'data-hk-popover-row', isSelected ? 'selected' : 'item');
      for (let s = 0; s < m.svgs.length; s++) {
        const svg = m.svgs[s];
        if (isSelected && m.checkSvg && svg === m.checkSvg) {
          setAttrIfChanged(svg, 'data-hk-check', '1');
        } else {
          removeAttrIfPresent(svg, 'data-hk-check');
        }
      }
    }
  }

  function stampPopoverSurface(el, st, rect) {
    setAttrIfChanged(el, 'data-hk-surface', 'popover');
    removeAttrIfPresent(el, 'data-hk-latest');
    removeAttrIfPresent(el, 'data-hk-pad');
    removeAttrIfPresent(el, 'data-hk-frost');
    removeAttrIfPresent(el, 'data-hk-prose-mega');
    knownRightPaneEls.delete(el);
    clearMiss(el);
    ensurePositionedForBefore(el, st || getComputedStyle(el));
    const staleInner = el.querySelectorAll(
      '[data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="card"], [data-hk-surface="stage"]'
    );
    for (let i = 0; i < staleInner.length; i++) {
      const sub = staleInner[i];
      const ownerPop = sub.closest('[data-hk-surface="popover"]');
      if (ownerPop && ownerPop !== el) continue;
      removeAttrIfPresent(sub, 'data-hk-surface');
      removeAttrIfPresent(sub, 'data-hk-frost');
      removeAttrIfPresent(sub, 'data-hk-prose-mega');
      removeAttrIfPresent(sub, 'data-hk-pad');
      removeAttrIfPresent(sub, 'data-hk-pos-rel');
      removeAttrIfPresent(sub, 'data-hk-z0');
      removeAttrIfPresent(sub, 'data-hk-latest');
      clearMiss(sub);
      visibleProseSet.delete(sub);
      if (proseIO) { try { proseIO.unobserve(sub); } catch (_) {} }
    }
    tagPopoverInner(el, rect);
    tagPopoverItems(el, rect);
  }

  function hasFloatingPortalAncestor(el) {
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    const maxWrapH = Math.min(760, Math.round(vh * 0.88));
    let cur = el ? el.parentElement : null;
    // Walk deeper through portal/overlay wrappers (6 levels), but never past the app root.
    for (let d = 0; d < 6 && cur && cur !== document.body; d++, cur = cur.parentElement) {
      if (isPortalWrapperOnly(cur)) return true;
      const isAppRoot = cur.hasAttribute('data-hk-app-root') || cur.id === 'root' || cur.id === 'app';
      const cst = getComputedStyle(cur);
      const isPositioned = cst.position === 'fixed' || cst.position === 'absolute';
      if (isPositioned) {
        const wr = cur.getBoundingClientRect();
        if (isTransparentClickAwayBackdrop(cur, cst, wr, vw, vh)) return true;
        const isTransparentWrap = getBgAlpha(cst.backgroundColor) < 0.05 && !hasVisibleBorder(cst);
        const isCompactFloatWrap =
          (wr.width === 0 && wr.height === 0) ||
          (wr.width <= 680 && wr.height <= maxWrapH);
        if (isCompactFloatWrap && (isTransparentWrap || cur.parentElement === document.body)) {
          return true;
        }
        // A compact fixed/absolute overlay wrapper inside #root still hosts floating cards;
        // catch the card directly instead of stopping dead at the app root.
        if (
          isCompactFloatWrap &&
          !isAppRoot &&
          (getBgAlpha(cst.backgroundColor) < 0.45 || hasCompactFloatingDescendant(cur, vw, vh))
        ) {
          return true;
        }
      }
      if (isAppRoot) break;
    }
    return false;
  }

  function isFloatingHoverCardOrTooltip(el, st, rect, sidebarRight) {
    if (!el || el.nodeType !== 1 || isPortalWrapperOnly(el)) return false;
    if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || (stageEl && stageEl.contains(el))) return false;
    if (el.matches && el.matches('button, a, input, textarea, select, pre, code')) return false;
    if (isCodeBlockLike(el)) return false;

    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    // Semantic Overview fallback BEFORE bubble/card early-return so a floating 概览/Overview
    // panel that was ever misclassified as bubble/card still recovers to popover cleanly.
    if (isCompactOverviewSurface(el, st, rect)) return true;

    const selfSurf = el.getAttribute('data-hk-surface');
    if (
      MODAL_SURFACES.has(selfSurf) ||
      selfSurf === 'composer' ||
      selfSurf === 'comment' ||
      selfSurf === 'comment-inner' ||
      selfSurf === 'queue' ||
      selfSurf === 'queue-inner' ||
      selfSurf === 'prompt' ||
      selfSurf === 'chrome' ||
      selfSurf === 'page-header' ||
      selfSurf === 'pane' ||
      selfSurf === 'sidebar' ||
      selfSurf === 'code' ||
      selfSurf === 'ai-prose' ||
      selfSurf === 'bubble'
    ) {
      return false;
    }

    if (isFullscreenModal(el, vw, vh)) return false;
    if (isTransparentClickAwayBackdrop(el, st, rect, vw, vh)) return false;
    if (el.closest('[data-hk-surface="composer"], [data-hk-surface="comment"], [data-hk-surface="queue"], [data-hk-surface="prompt"], [data-hk-surface="chrome"], [data-hk-surface="code"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"]')) {
      return false;
    }
    if (hasVisibleInputOrFrame(el)) return false;

    const sbRight = typeof sidebarRight === 'number' ? sidebarRight : (lastLayout.sidebarRight || 0);
    const inSidebarAnc = Boolean(el.closest('[data-hk-surface="sidebar"]'));
    if (inSidebarAnc && (!rect || rect.left < Math.max(120, sbRight - 16))) return false;

    const isPositionedFloat = Boolean(st && (st.position === 'fixed' || st.position === 'absolute'));
    const inOverlay = isInsideOverlay(el) || hasFloatingPortalAncestor(el);
    if (!isPositionedFloat && !inOverlay) return false;

    const maxFloatH = Math.min(760, Math.round(vh * 0.88));
    if (!rect || rect.width < 100 || rect.width > 680 || rect.height < 36 || rect.height > maxFloatH) return false;

    const rad = parseFloat(st.borderRadius) || 0;
    const bgAlpha = getBgAlpha(st.backgroundColor);
    const hasNativeBlur =
      (st.backdropFilter && st.backdropFilter !== 'none') ||
      (st.webkitBackdropFilter && st.webkitBackdropFilter !== 'none');
    const hasVisualBox =
      rad >= 6 &&
      (parseDarkOpaqueBg(st.backgroundColor) || hasVisibleBorder(st) || bgAlpha >= 0.05 || hasNativeBlur);
    if (!hasVisualBox) return false;

    const txt = (el.textContent || '').trim();
    return txt.length >= 2;
  }

  function shouldStampTooltipFlag(el, rect) {
    if (isTooltipSurface(el, rect)) return true;
    if (el.matches && el.matches('[role="menu"], [role="menubar"], [role="listbox"], [role="combobox"], [role="dialog"], [data-radix-menu-content]')) return false;
    if (el.parentElement && el.parentElement.closest('[data-hk-surface="popover"]')) return false;
    if (rect && rect.height > 240) return false;
    return !Boolean(el.querySelector && el.querySelector('[role="menuitem"], [role="option"], button, a, input'));
  }

  function isOverlayCandidateNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (HK_OWN_IDS.has(node.id) || node.id === 'stability-result' || node.id === 'root' || node.id === 'app' || node.hasAttribute('data-hk-app-root') || (stageEl && stageEl.contains(node))) return false;
    if (node.matches && node.matches(OVERLAY_FAST_SEL)) return true;
    // Never classify virtualized position:absolute sidebar rows or action strips as overlays.
    if (node.closest && node.closest('[data-hk-surface="sidebar"]') && !(node.querySelector && node.querySelector(OVERLAY_FAST_SEL))) {
      return false;
    }
    if (isInsideOverlay(node) || hasFloatingPortalAncestor(node)) return true;
    if (node.querySelector && node.querySelector(OVERLAY_FAST_SEL)) return true;
    if (node.parentElement === document.body) return true;
    if (node.parentElement && node.parentElement.parentElement === document.body) return true;
    const st = getComputedStyle(node);
    if (st.position === 'fixed' || st.position === 'absolute') return true;
    const fc = node.firstElementChild;
    if (fc && fc.nodeType === 1) {
      const fst = getComputedStyle(fc);
      if (fst.position === 'fixed' || fst.position === 'absolute') return true;
      const gc = fc.firstElementChild;
      if (gc && gc.nodeType === 1) {
        const gst = getComputedStyle(gc);
        if (gst.position === 'fixed' || gst.position === 'absolute') return true;
      }
    }
    return false;
  }

  function isTooltipSurface(el, rect) {
    if (!el || el.nodeType !== 1 || isPortalWrapperOnly(el)) return false;
    const selfTooltip = el.getAttribute && el.getAttribute('role') === 'tooltip';
    const isPortalChild = Boolean(el.parentElement && isPortalWrapperOnly(el.parentElement));
    const wrapsTooltip = isPortalChild && Boolean(el.querySelector && el.querySelector('[role="tooltip"]'));
    if (!selfTooltip && !wrapsTooltip) return false;
    // Ignore tiny 1x1 visually-hidden Radix sr-only [role="tooltip"] spans once measured
    if (rect && (rect.width > 0 || rect.height > 0) && (rect.width < 40 || rect.height < 18)) return false;
    return true;
  }

  const MODAL_SEMANTIC_COLOR_RE = /(?:^|[\s:!])(?:bg|border|ring|outline|fill|stroke|text|from|via|to)-(?:blue|sky|cyan|indigo|violet|purple|emerald|green|teal|amber|yellow|orange|red|rose|pink|primary|accent|destructive|warning|success|error)(?:$|[\s/-]|\d)/i;
  const MODAL_INTERACTIVE_SEL = 'button, input, select, textarea, a, [role="switch"], [role="combobox"], [role="slider"], [role="tab"], [role="radio"], [role="checkbox"]';
  const MODAL_NESTED_POPUP_SEL = '[role="menu"], [role="listbox"], [role="tooltip"], [data-radix-menu-content], [data-radix-popper-content-wrapper]';

  function parseRgbColor(str) {
    if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') return null;
    const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return {
      r: parseInt(m[1], 10),
      g: parseInt(m[2], 10),
      b: parseInt(m[3], 10),
      a: m[4] === undefined ? 1 : parseFloat(m[4]),
    };
  }

  function parseInlineCssColor(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const s = raw.trim();
    if (!s || s === 'transparent' || s === 'inherit' || s === 'initial' || s === 'none') return null;
    const rgb = parseRgbColor(s);
    if (rgb) return rgb;
    const hm = s.match(/#([0-9a-f]{3,8})\b/i);
    if (hm) {
      const h = hm[1];
      if (h.length === 3 || h.length === 4) {
        return {
          r: parseInt(h[0] + h[0], 16),
          g: parseInt(h[1] + h[1], 16),
          b: parseInt(h[2] + h[2], 16),
          a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
        };
      }
      if (h.length === 6 || h.length === 8) {
        return {
          r: parseInt(h.slice(0, 2), 16),
          g: parseInt(h.slice(2, 4), 16),
          b: parseInt(h.slice(4, 6), 16),
          a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
        };
      }
    }
    return null;
  }

  function isNeutralRgb(rgb) {
    if (!rgb) return true;
    return (Math.max(rgb.r, rgb.g, rgb.b) - Math.min(rgb.r, rgb.g, rgb.b)) < 16;
  }

  function isNeutralDarkBg(bgStr) {
    const rgb = parseRgbColor(bgStr);
    if (!rgb || rgb.a < 0.04) return true;
    const mx = Math.max(rgb.r, rgb.g, rgb.b);
    const mn = Math.min(rgb.r, rgb.g, rgb.b);
    return (mx - mn) < 16 && mx <= 68;
  }

  function isNeutralBorder(st) {
    if (!st) return false;
    const sides = [st.borderTopColor, st.borderRightColor, st.borderBottomColor, st.borderLeftColor];
    for (let i = 0; i < sides.length; i++) {
      const rgb = parseRgbColor(sides[i]);
      if (rgb && rgb.a > 0.02 && !isNeutralRgb(rgb)) return false;
    }
    return true;
  }

  function hasSemanticColorClass(el) {
    if (!el) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    if (!cls) return false;
    return MODAL_SEMANTIC_COLOR_RE.test(cls);
  }

  function hasSemanticInlineColor(el) {
    if (!el || !el.style) return false;
    const bg = parseInlineCssColor(el.style.backgroundColor || el.style.background);
    if (bg && bg.a > 0.03 && !isNeutralRgb(bg)) return true;
    const bd = parseInlineCssColor(el.style.borderColor || el.style.borderTopColor || el.style.border);
    if (bd && bd.a > 0.02 && !isNeutralRgb(bd)) return true;
    return false;
  }

  function isExplicitSelectedControl(el) {
    if (!el || !el.getAttribute) return false;
    const ds = el.getAttribute('data-state');
    return Boolean(
      el.getAttribute('aria-selected') === 'true' ||
      el.getAttribute('aria-pressed') === 'true' ||
      el.getAttribute('aria-checked') === 'true' ||
      el.getAttribute('aria-current') === 'page' ||
      el.getAttribute('aria-current') === 'true' ||
      el.getAttribute('aria-current') === 'location' ||
      el.getAttribute('data-selected') === 'true' ||
      el.getAttribute('data-active') === 'true' ||
      el.getAttribute('data-current') === 'true' ||
      ds === 'active' ||
      ds === 'checked' ||
      ds === 'on'
    );
  }

  function hasVisibleEmbeddedFrame(el) {
    if (!el || el.nodeType !== 1 || !el.querySelectorAll) return false;
    const frames = el.querySelectorAll('iframe, webview');
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const fs = getComputedStyle(f);
      if (fs.display === 'none' || fs.visibility === 'hidden' || parseFloat(fs.opacity) === 0) continue;
      const fr = f.getBoundingClientRect();
      if (fr.width >= 30 && fr.height >= 16) return true;
    }
    return false;
  }

  function hasFullSizeMediaCanvas(el, modalRect) {
    if (!el || !modalRect || !el.querySelectorAll) return false;
    const media = el.querySelectorAll('video, canvas');
    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      const ms = getComputedStyle(m);
      if (ms.display === 'none' || ms.visibility === 'hidden' || parseFloat(ms.opacity) === 0) continue;
      const mr = m.getBoundingClientRect();
      if (mr.width >= modalRect.width * 0.55 && mr.height >= modalRect.height * 0.55) return true;
    }
    return false;
  }

  function isEffectivelyHiddenForModal(el, st) {
    if (!el || !st || st.display === 'none' || st.visibility === 'hidden') return true;
    if (el.hidden || el.getAttribute('data-state') === 'closed' || el.getAttribute('aria-hidden') === 'true') {
      return true;
    }
    const op = parseFloat(st.opacity);
    if (op === 0) {
      // Allow opening / enter-animating modals (e.g. fade-in-0, data-state="open", Framer Motion
      // initial opacity:0) to be stamped synchronously at Frame 0 BEFORE Chromium paints.
      const ds = el.getAttribute('data-state');
      if (ds === 'open' || ds === 'delayed-open' || ds === 'instant-open') return false;
      const hasRunningAnim = Boolean(
        typeof el.getAnimations === 'function' &&
        el.getAnimations().some((a) => a && a.playState === 'running')
      );
      if (hasRunningAnim) return false;
      if (st.pointerEvents === 'none') return true;
      return false;
    }
    return false;
  }

  function isModalBackdropCandidate(el, st, r, vw, vh) {
    if (!el || el.nodeType !== 1 || !st || !r) return false;
    if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || el.id === 'root' || el.id === 'app' || el.hasAttribute('data-hk-app-root')) return false;
    if (stageEl && (el === stageEl || stageEl.contains(el))) return false;
    if (isEffectivelyHiddenForModal(el, st)) return false;
    if (st.position !== 'fixed') return false;
    if (r.width < vw * 0.85 || r.height < vh * 0.85) return false;
    const surf = el.getAttribute('data-hk-surface');
    const alpha = getBgAlpha(st.backgroundColor);
    const hasBlur =
      (st.backdropFilter && st.backdropFilter !== 'none') ||
      (st.webkitBackdropFilter && st.webkitBackdropFilter !== 'none');
    // NEVER tag a transparent click-away backdrop (< 0.15 alpha without blur) as modal-backdrop
    if (surf === 'modal-backdrop') return alpha >= 0.15 || hasBlur;
    return alpha >= 0.15 || hasBlur;
  }

  function findModalNavEl(modalEl, modalRect) {
    if (!modalEl || !modalRect || !modalEl.querySelectorAll) return null;
    const maxNavW = Math.min(360, modalRect.width * 0.42);
    const minNavH = modalRect.height * 0.65;
    const candidates = modalEl.querySelectorAll('nav, aside, div, section');
    let best = null;
    let bestScore = -1;
    const lim = Math.min(candidates.length, 160);
    for (let i = 0; i < lim; i++) {
      const c = candidates[i];
      if (!c || c === modalEl) continue;
      if (c.closest && c.closest('[data-hk-surface="popover"]')) continue;
      const cr = c.getBoundingClientRect();
      if (cr.width < 140 || cr.width > maxNavW || cr.height < minNavH) continue;
      if (cr.left > modalRect.left + 24) continue;
      if (cr.right >= modalRect.right - 240) continue;
      const cst = getComputedStyle(c);
      if (cst.display === 'none' || cst.visibility === 'hidden') continue;
      // Prefer outermost matching rail on the left edge
      if (best && best.contains(c)) continue;
      const navBtns = c.querySelectorAll('button, a, [role="tab"], [role="listitem"], [role="option"], [role="menuitem"]');
      const hasSearch = Boolean(c.querySelector('input[type="search"], input[type="text"], input:not([type])'));
      if (navBtns.length < 2 && !hasSearch) continue;
      let score = 0;
      if (c.tagName === 'NAV' || c.tagName === 'ASIDE') score += 6;
      if (c.parentElement === modalEl) score += 4;
      if (c.getAttribute('data-hk-surface') === 'modal-nav') score += 3;
      if (hasSearch) score += 2;
      if (navBtns.length >= 3) score += 2;
      if (!best || c.contains(best) || score > bestScore) {
        best = c;
        bestScore = score;
      }
    }
    return best;
  }

  function hasRightModalBody(modalEl, modalRect, navEl) {
    if (!modalEl || !modalRect || !navEl) return false;
    const nr = navEl.getBoundingClientRect();
    const nodes = modalEl.querySelectorAll('div, main, section, article');
    const lim = Math.min(nodes.length, 120);
    for (let i = 0; i < lim; i++) {
      const n = nodes[i];
      if (!n || n === modalEl || n === navEl || navEl.contains(n) || n.contains(navEl)) continue;
      const r = n.getBoundingClientRect();
      if (r.left >= nr.right - 12 && r.width >= modalRect.width * 0.45 && r.height >= modalRect.height * 0.65) {
        return true;
      }
    }
    return false;
  }

  function isSettingsModalCandidate(el, vw, vh, knownBackdrop, hasDialogAnc) {
    if (!el || el.nodeType !== 1 || isPortalWrapperOnly(el)) return null;
    if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || el.id === 'root' || el.id === 'app' || el.hasAttribute('data-hk-app-root')) return null;
    if (stageEl && (el === stageEl || stageEl.contains(el))) return null;
    if (el.querySelector && el.querySelector('[data-hk-app-root="1"], [data-hk-surface="sidebar"]')) return null;

    const role = el.getAttribute('role') || '';
    if (role === 'alertdialog' || (el.closest && el.closest('[role="alertdialog"]'))) return null;

    const r = el.getBoundingClientRect();
    const minW = Math.min(540, vw * 0.55);
    const minH = Math.min(400, vh * 0.48);
    if (r.width < minW || r.height < minH) return null;

    const st = getComputedStyle(el);
    if (isEffectivelyHiddenForModal(el, st)) return null;
    // Reject full-screen backdrop wrappers themselves (handled separately as backdropEl)
    if (st.position === 'fixed' && r.width >= vw * 0.96 && r.height >= vh * 0.96) return null;

    if (isCompactOverviewSurface(el, st, r)) return null;
    if (hasVisibleEmbeddedFrame(el)) return null;
    if (hasFullSizeMediaCanvas(el, r)) return null;

    const isExplicitDialog =
      role === 'dialog' ||
      el.getAttribute('aria-modal') === 'true' ||
      Boolean(hasDialogAnc);
    const inOverlay = isExplicitDialog || isInsideOverlay(el) || st.position === 'fixed' || Boolean(knownBackdrop);
    if (!inOverlay) return null;

    const navEl = findModalNavEl(el, r);
    const isTwoPane = Boolean(navEl && hasRightModalBody(el, r, navEl));
    const ctrlCount = el.querySelectorAll ? el.querySelectorAll(MODAL_INTERACTIVE_SEL).length : 0;

    if (isTwoPane && ctrlCount >= 4) {
      return { modalEl: el, navEl, modalRect: r, modalSt: st };
    }

    const curSurf = el.getAttribute('data-hk-surface');
    const hasModalVisual =
      curSurf === 'modal' ||
      parseDarkOpaqueBg(st.backgroundColor) ||
      parseSubtleDarkBg(st.backgroundColor) ||
      hasVisibleBorder(st) ||
      isTwoPane;
    if (isExplicitDialog && isLargeModalRect(r, vw, vh) && hasModalVisual && ctrlCount >= 2) {
      return { modalEl: el, navEl, modalRect: r, modalSt: st };
    }
    return null;
  }

  function findSiblingModalBackdrop(modalEl, vw, vh) {
    if (!modalEl || !document.body) return null;
    // 1. Check immediate siblings (e.g. inside a Radix/Floating-UI portal wrapper)
    const parent = modalEl.parentElement;
    if (parent && parent !== document.body) {
      for (let i = 0; i < parent.children.length; i++) {
        const sib = parent.children[i];
        if (!sib || sib === modalEl) continue;
        const sr = sib.getBoundingClientRect();
        if (sr.width < vw * 0.85 || sr.height < vh * 0.85) continue;
        const sst = getComputedStyle(sib);
        if (isModalBackdropCandidate(sib, sst, sr, vw, vh)) return sib;
      }
    }
    // 2. Check top-level body sibling right before modalEl's top portal ancestor
    let topAnc = modalEl;
    while (topAnc.parentElement && topAnc.parentElement !== document.body) topAnc = topAnc.parentElement;
    const prevSib = topAnc.previousElementSibling;
    if (prevSib && prevSib !== modalEl) {
      const pr = prevSib.getBoundingClientRect();
      if (pr.width >= vw * 0.85 && pr.height >= vh * 0.85) {
        const pst = getComputedStyle(prevSib);
        if (isModalBackdropCandidate(prevSib, pst, pr, vw, vh)) return prevSib;
      }
    }
    const bodyKids = document.body.children;
    for (let i = bodyKids.length - 1; i >= 0; i--) {
      const k = bodyKids[i];
      if (!k || k === topAnc || k === modalEl) continue;
      if (HK_OWN_IDS.has(k.id) || k.id === 'root' || k.id === 'app' || k.hasAttribute('data-hk-app-root')) continue;
      const kr = k.getBoundingClientRect();
      if (kr.width < vw * 0.85 || kr.height < vh * 0.85) continue;
      const kst = getComputedStyle(k);
      if (isModalBackdropCandidate(k, kst, kr, vw, vh)) return k;
    }
    return null;
  }

  function findWrappingModalBackdrop(modalEl, vw, vh) {
    let cur = modalEl ? modalEl.parentElement : null;
    for (let d = 0; d < 6 && cur && cur !== document.body; d++, cur = cur.parentElement) {
      const cr = cur.getBoundingClientRect();
      if (cr.width < vw * 0.85 || cr.height < vh * 0.85) continue;
      const cst = getComputedStyle(cur);
      if (isModalBackdropCandidate(cur, cst, cr, vw, vh)) return cur;
    }
    return null;
  }

  function findSettingsModalInSubtree(rootNode, vw, vh) {
    if (!rootNode || rootNode.nodeType !== 1 || !rootNode.isConnected) return null;
    if (HK_OWN_IDS.has(rootNode.id) || rootNode.id === 'stability-result' || rootNode.id === 'root' || rootNode.id === 'app' || rootNode.hasAttribute('data-hk-app-root')) return null;
    if (stageEl && (rootNode === stageEl || stageEl.contains(rootNode))) return null;

    const minW = Math.min(540, vw * 0.55);
    const minH = Math.min(400, vh * 0.48);
    const isPortalWrap = isPortalWrapperOnly(rootNode);
    const rootRect = rootNode.getBoundingClientRect();

    // Fast short-circuit for compact non-portal popups/drawers (e.g. 340x400 Overview, compact menus/tooltips)
    // so we never call getComputedStyle() or walk 40 children on them — UNLESS they wrap a fixed dialog descendant.
    const hasDialogDesc = Boolean(
      rootNode.children &&
      rootNode.children.length > 0 &&
      rootNode.querySelector &&
      rootNode.querySelector('[role="dialog"], [aria-modal="true"]')
    );
    if (!isPortalWrap && !hasDialogDesc && rootRect.width > 0 && rootRect.height > 0 && (rootRect.width < minW || rootRect.height < minH)) {
      return null;
    }

    const rootSt = getComputedStyle(rootNode);
    const rootIsBackdrop = isModalBackdropCandidate(rootNode, rootSt, rootRect, vw, vh);
    const rootHasDialogAttr =
      rootNode.getAttribute('role') === 'dialog' ||
      rootNode.getAttribute('aria-modal') === 'true';

    // Direct match when rootNode itself is the modal dialog shell (not a full-screen backdrop)
    if (!rootIsBackdrop) {
      const direct = isSettingsModalCandidate(rootNode, vw, vh, null, false);
      if (direct) {
        const backdropEl = findWrappingModalBackdrop(rootNode, vw, vh) || findSiblingModalBackdrop(rootNode, vw, vh);
        return { modalEl: direct.modalEl, backdropEl, navEl: direct.navEl, modalRect: direct.modalRect, modalSt: direct.modalSt };
      }
    }

    // Priority 1: Explicit [role="dialog"] / [aria-modal="true"] descendants
    if (rootNode.querySelectorAll) {
      const dialogs = rootNode.querySelectorAll('[role="dialog"], [aria-modal="true"]');
      for (let i = 0; i < dialogs.length; i++) {
        const d = dialogs[i];
        const dr = d.getBoundingClientRect();
        if (dr.width < minW || dr.height < minH) continue;
        const dst = getComputedStyle(d);
        // If [role="dialog"] sits on a full-screen wrapper, descend inside it instead!
        if (isModalBackdropCandidate(d, dst, dr, vw, vh)) {
          const inner = findCenteredShellInBackdrop(d, dr, vw, vh, true);
          if (inner) return { modalEl: inner.modalEl, backdropEl: d, navEl: inner.navEl, modalRect: inner.modalRect, modalSt: inner.modalSt };
          continue;
        }
        const cand = isSettingsModalCandidate(d, vw, vh, rootIsBackdrop ? rootNode : null, false);
        if (cand) {
          const backdropEl = findWrappingModalBackdrop(d, vw, vh) || (rootIsBackdrop ? rootNode : findSiblingModalBackdrop(d, vw, vh));
          return { modalEl: cand.modalEl, backdropEl, navEl: cand.navEl, modalRect: cand.modalRect, modalSt: cand.modalSt };
        }
      }
    }

    // Priority 2: Pattern B wrapping backdrop (even when role="dialog" sits on the wrapper or is omitted)
    if (rootIsBackdrop) {
      const inner = findCenteredShellInBackdrop(rootNode, rootRect, vw, vh, rootHasDialogAttr);
      if (inner) return { modalEl: inner.modalEl, backdropEl: rootNode, navEl: inner.navEl, modalRect: inner.modalRect, modalSt: inner.modalSt };
    }

    // Priority 3: Portal / host wrapper (Radix, Floating-UI, custom body/depth-2 portal, or large/0x0 wrapper)
    // containing a wrapping backdrop or centered two-pane shell
    if (
      isPortalWrap ||
      rootNode.parentElement === document.body ||
      (rootNode.parentElement && rootNode.parentElement.parentElement === document.body) ||
      rootRect.width === 0 ||
      rootRect.height === 0 ||
      (rootRect.width >= minW && rootRect.height >= minH)
    ) {
      const children = rootNode.querySelectorAll ? rootNode.querySelectorAll('div, section') : [];
      const lim = Math.min(children.length, 40);
      let foundBackdrop = rootIsBackdrop ? rootNode : null;
      for (let i = 0; i < lim; i++) {
        const ch = children[i];
        const cr = ch.getBoundingClientRect();
        if (cr.width < minW || cr.height < minH) continue;
        const cst = getComputedStyle(ch);
        if (!foundBackdrop && isModalBackdropCandidate(ch, cst, cr, vw, vh)) {
          foundBackdrop = ch;
          const inner = findCenteredShellInBackdrop(ch, cr, vw, vh, ch.getAttribute('role') === 'dialog' || ch.getAttribute('aria-modal') === 'true');
          if (inner) return { modalEl: inner.modalEl, backdropEl: ch, navEl: inner.navEl, modalRect: inner.modalRect, modalSt: inner.modalSt };
          continue;
        }
        const cand = isSettingsModalCandidate(ch, vw, vh, foundBackdrop, false);
        if (cand) {
          const backdropEl = findWrappingModalBackdrop(ch, vw, vh) || foundBackdrop || findSiblingModalBackdrop(ch, vw, vh);
          return { modalEl: cand.modalEl, backdropEl, navEl: cand.navEl, modalRect: cand.modalRect, modalSt: cand.modalSt };
        }
      }
    }

    return null;
  }

  function findCenteredShellInBackdrop(backdropEl, backdropRect, vw, vh, hasDialogAnc) {
    if (!backdropEl || !backdropEl.querySelectorAll) return null;
    const minW = Math.min(540, vw * 0.55);
    const minH = Math.min(400, vh * 0.48);
    const nodes = backdropEl.querySelectorAll('div, section');
    const lim = Math.min(nodes.length, 48);
    for (let i = 0; i < lim; i++) {
      const c = nodes[i];
      if (!c || c === backdropEl || isPortalWrapperOnly(c)) continue;
      const cr = c.getBoundingClientRect();
      if (cr.width < minW || cr.height < minH) continue;
      // Must be strictly inset inside the full-screen backdrop
      if (cr.width >= backdropRect.width - 16 && cr.height >= backdropRect.height - 16) continue;
      const cand = isSettingsModalCandidate(c, vw, vh, backdropEl, hasDialogAnc);
      if (cand) return cand;
    }
    return null;
  }

  function isPotentialUnmeasuredModal(node) {
    if (!node || node.nodeType !== 1 || !node.isConnected) return false;
    if (node.matches && node.matches('[role="menu"], [role="listbox"], [role="tooltip"], [data-radix-menu-content]')) return false;
    const r = node.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      if (node.matches && node.matches('[role="dialog"], [aria-modal="true"]')) return true;
      if (node.querySelector && node.querySelector('[role="dialog"], [aria-modal="true"]')) return true;
    }
    return false;
  }

  function planModalNavItems(modalNav, liveInputWraps) {
    const plan = { updates: [], removals: [] };
    if (!modalNav || modalNav.nodeType !== 1 || !modalNav.isConnected) return plan;
    const nr = modalNav.getBoundingClientRect();
    if (!nr || nr.width < 120 || nr.height < 120) return plan;

    const minW = Math.max(80, Math.round(nr.width * 0.55));
    const raw = [];
    const nodes = modalNav.querySelectorAll('button, a, [role="tab"], [role="listitem"], [role="option"], [role="menuitem"], [tabindex="0"], div[class*="cursor-pointer"]');
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || n === modalNav) continue;
      if (liveInputWraps && liveInputWraps.has(n)) continue;
      if (n.closest && n.closest('[data-hk-surface="modal-input-wrap"], [data-hk-surface="popover"]')) continue;
      if (n.querySelector && n.querySelector('input, textarea, select')) continue;
      const txt = (n.textContent || '').trim();
      if (txt.length < 1 || txt.length > 64) continue;
      const r = n.getBoundingClientRect();
      if (!r || r.width < minW || r.height < 22 || r.height > 56) continue;
      raw.push({ node: n, rect: r });
    }

    // Keep leaf-most nav rows
    const rows = [];
    for (let i = 0; i < raw.length; i++) {
      let wrapsOther = false;
      for (let j = 0; j < raw.length; j++) {
        if (i !== j && raw[i].node.contains(raw[j].node)) {
          wrapsOther = true;
          break;
        }
      }
      if (!wrapsOther) rows.push(raw[i]);
    }

    const rowSet = new Set(rows.map((r) => r.node));
    const prevTagged = modalNav.querySelectorAll('[data-hk-modal-nav]');
    for (let i = 0; i < prevTagged.length; i++) {
      if (!rowSet.has(prevTagged[i])) plan.removals.push(prevTagged[i]);
    }
    if (rows.length === 0) return plan;

    const STATIC_BG_CLASS_RE = /(?:^|\s)bg-(?!transparent\b|none\b|opacity-\b)[\w/[\].-]+/;
    function hasStaticBgClass(el) {
      const cls = el && typeof el.className === 'string' ? el.className : '';
      return Boolean(cls && STATIC_BG_CLASS_RE.test(cls));
    }

    let hasAnyExplicit = false;
    let staticBgCount = 0;
    const meta = [];
    for (let i = 0; i < rows.length; i++) {
      const node = rows[i].node;
      const explicit = isExplicitSelectedControl(node);
      const staticBg = hasStaticBgClass(node);
      if (explicit) hasAnyExplicit = true;
      if (staticBg) staticBgCount++;
      meta.push({
        node,
        explicit,
        staticBg,
        prev: node.getAttribute('data-hk-modal-nav'),
        isHovered: Boolean(node.matches && node.matches(':hover')),
        isFilled: false,
      });
    }

    // Fallback computed check only when neither explicit ARIA nor a unique static Tailwind bg-* class exists.
    let nonHoverFilledCount = 0;
    let totalFilledCount = 0;
    if (!hasAnyExplicit && staticBgCount !== 1) {
      for (let i = 0; i < meta.length; i++) {
        const m = meta[i];
        const st = getComputedStyle(m.node);
        const isFilled = getBgAlpha(st.backgroundColor) >= 0.06 || hasBoxRim(st);
        m.isFilled = isFilled;
        if (isFilled) {
          totalFilledCount++;
          if (!m.isHovered) nonHoverFilledCount++;
        }
      }
    }

    let chosenActive = null;
    if (hasAnyExplicit) {
      // handled per-node below
    } else if (staticBgCount === 1) {
      for (let i = 0; i < meta.length; i++) {
        if (meta[i].staticBg) { chosenActive = meta[i].node; break; }
      }
    } else if (lastClickedModalNav && rowSet.has(lastClickedModalNav)) {
      const clickedMeta = meta.find((m) => m.node === lastClickedModalNav);
      if (clickedMeta && (clickedMeta.staticBg || clickedMeta.isFilled)) {
        chosenActive = lastClickedModalNav;
      }
    }
    if (!hasAnyExplicit && !chosenActive) {
      if (totalFilledCount === 1) {
        const only = meta.find((m) => m.isFilled);
        if (only) chosenActive = only.node;
      } else if (nonHoverFilledCount === 1) {
        const onlyNonHover = meta.find((m) => m.isFilled && !m.isHovered);
        if (onlyNonHover) chosenActive = onlyNonHover.node;
      } else if (totalFilledCount > 1) {
        // Prefer a newly-filled item over the stale previous active item during instant switch
        const newlyFilled = meta.find((m) => m.isFilled && m.prev !== 'active');
        if (newlyFilled) chosenActive = newlyFilled.node;
        else {
          const prevAct = meta.find((m) => m.prev === 'active' && m.isFilled);
          if (prevAct) chosenActive = prevAct.node;
        }
      }
    }

    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      const isActive = hasAnyExplicit ? m.explicit : (m.node === chosenActive);
      plan.updates.push({ node: m.node, val: isActive ? 'active' : 'item' });
    }
    return plan;
  }

  let lastClickedModalNav = null;
  let lastClickedModalSegBtn = null;

  function planModalSegmentedControls(modalEl, modalNav) {
    const plan = { tracks: new Set(), updates: [], removals: [] };
    if (!modalEl || !modalEl.querySelectorAll) return plan;

    const STATIC_BG_CLASS_RE = /(?:^|\s)bg-(?!transparent\b|none\b|opacity-\b)[\w/[\].-]+/;
    const hasStaticBg = (el) => {
      const cls = el && typeof el.className === 'string' ? el.className : '';
      return Boolean(cls && STATIC_BG_CLASS_RE.test(cls));
    };

    const allBtns = modalEl.querySelectorAll('button, [role="radio"], [role="tab"]');
    const candidateSet = new Set();
    for (let i = 0; i < allBtns.length; i++) {
      const b = allBtns[i];
      if (!b || (modalNav && modalNav.contains(b))) continue;
      const p = b.parentElement;
      if (!p || p === modalEl || p === modalNav || candidateSet.has(p)) continue;
      const kLen = p.children ? p.children.length : 0;
      if (kLen >= 2 && kLen <= 6) candidateSet.add(p);
    }
    const candidates = Array.from(candidateSet);
    const seenBtns = new Set();
    const lim = candidates.length;

    for (let i = 0; i < lim; i++) {
      const box = candidates[i];
      if (!box || box === modalEl || box === modalNav) continue;
      if (modalNav && modalNav.contains(box)) continue;
      if (box.closest && box.closest('[data-hk-surface="popover"]')) continue;
      const kids = box.children;
      if (!kids || kids.length < 2 || kids.length > 6) continue;

      const btns = [];
      let nonBtnCount = 0;
      let badChild = false;
      for (let k = 0; k < kids.length; k++) {
        const ch = kids[k];
        if (!ch || ch.nodeType !== 1) { badChild = true; break; }
        if (ch.matches && ch.matches('button, [role="radio"], [role="tab"]')) {
          btns.push(ch);
        } else if (
          (ch.tagName === 'DIV' || ch.tagName === 'SPAN') &&
          (ch.textContent || '').trim().length === 0 &&
          nonBtnCount < 1
        ) {
          nonBtnCount++;
        } else {
          badChild = true;
          break;
        }
      }
      if (badChild || btns.length < 2) continue;
      if (btns.some((b) => seenBtns.has(b))) continue;

      const br = box.getBoundingClientRect();
      if (!br || br.width < 56 || br.width > 460 || br.height < 22 || br.height > 48) continue;

      // Verify single-row horizontal segmented pill geometry
      const bRects = [];
      let singleRow = true;
      for (let k = 0; k < btns.length; k++) {
        const r = btns[k].getBoundingClientRect();
        if (!r || r.width < 18 || r.height < 18 || r.height > 44) { singleRow = false; break; }
        if (k > 0 && Math.abs(r.top - bRects[0].top) > 8) { singleRow = false; break; }
        bRects.push(r);
      }
      if (!singleRow) continue;

      const bst = getComputedStyle(box);
      const boxRad = parseFloat(bst.borderRadius) || 0;
      const isExplicitGroup = box.getAttribute('role') === 'radiogroup' || box.getAttribute('role') === 'tablist';
      const hasTrackLook =
        box.getAttribute('data-hk-modal-seg') === 'track' ||
        isExplicitGroup ||
        (boxRad >= 6 && (getBgAlpha(bst.backgroundColor) >= 0.08 || hasVisibleBorder(bst)));
      if (!hasTrackLook) continue;

      // Determine which single option is active (explicit ARIA -> static bg class -> computed fill/rim)
      let hasExplicit = false;
      let staticCount = 0;
      const bMeta = [];
      for (let k = 0; k < btns.length; k++) {
        const b = btns[k];
        const explicit = isExplicitSelectedControl(b);
        const sbg = hasStaticBg(b);
        if (explicit) hasExplicit = true;
        if (sbg) staticCount++;
        bMeta.push({
          btn: b,
          explicit,
          sbg,
          prev: b.getAttribute('data-hk-modal-seg'),
          isHovered: Boolean(b.matches && b.matches(':hover')),
          alpha: 0,
          rimmed: false,
        });
      }

      let activeBtn = null;
      if (hasExplicit) {
        const hit = bMeta.find((m) => m.explicit);
        if (hit) activeBtn = hit.btn;
      } else if (staticCount === 1) {
        const hit = bMeta.find((m) => m.sbg);
        if (hit) activeBtn = hit.btn;
      } else {
        let bestScore = 0;
        let bestBtn = null;
        let filledN = 0;
        for (let k = 0; k < bMeta.length; k++) {
          const m = bMeta[k];
          const st = getComputedStyle(m.btn);
          const a = getBgAlpha(st.backgroundColor);
          const rim = hasBoxRim(st);
          m.alpha = a;
          m.rimmed = rim;
          const score = (rim ? 0.5 : 0) + a;
          if (a >= 0.06 || rim) filledN++;
          if (score > bestScore && (!m.isHovered || filledN <= 1)) {
            bestScore = score;
            bestBtn = m.btn;
          }
        }
        if (lastClickedModalSegBtn && btns.includes(lastClickedModalSegBtn)) {
          activeBtn = lastClickedModalSegBtn;
        }
        if (!activeBtn && bestBtn && bestScore >= 0.08) activeBtn = bestBtn;
      }
      if (!activeBtn) continue;

      // Preserve already-vivid semantic colored segmented controls (e.g. bright blue active pills)
      const activeIsSemantic = hasSemanticColorClass(activeBtn) || hasSemanticInlineColor(activeBtn);
      plan.tracks.add(box);
      for (let k = 0; k < btns.length; k++) {
        const b = btns[k];
        seenBtns.add(b);
        if (b === activeBtn) {
          plan.updates.push({ node: b, val: activeIsSemantic ? 'active-semantic' : 'active' });
        } else {
          plan.updates.push({ node: b, val: 'inactive' });
        }
      }
    }

    const liveSet = new Set(plan.tracks);
    for (let i = 0; i < plan.updates.length; i++) liveSet.add(plan.updates[i].node);
    const prevSegs = modalEl.querySelectorAll('[data-hk-modal-seg]');
    for (let i = 0; i < prevSegs.length; i++) {
      if (!liveSet.has(prevSegs[i])) plan.removals.push(prevSegs[i]);
    }
    return plan;
  }

  function syncModalSubsurfaces(modalEl, backdropEl, precomputed) {
    if (!modalEl || modalEl.nodeType !== 1 || !modalEl.isConnected) return;

    // ==================== PHASE 1: READ-ONLY PASS (ZERO DOM WRITES) ====================
    const modalRect = (precomputed && precomputed.modalRect) || modalEl.getBoundingClientRect();
    if (!modalRect || modalRect.width < 200 || modalRect.height < 200) return;
    const modalSt = (precomputed && precomputed.modalSt) || getComputedStyle(modalEl);

    // 1. Left navigation rail (reuse precomputed navEl when available)
    const modalNav = (precomputed && precomputed.navEl !== undefined)
      ? precomputed.navEl
      : findModalNavEl(modalEl, modalRect);
    const oldNavs = modalEl.querySelectorAll('[data-hk-surface="modal-nav"]');
    const staleNavs = [];
    for (let i = 0; i < oldNavs.length; i++) {
      if (oldNavs[i] !== modalNav) staleNavs.push(oldNavs[i]);
    }

    // 2. Transparent input pill wrappers (e.g. "搜索设置" search bar)
    const liveInputWraps = new Set();
    const inputs = modalEl.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      const tp = (inp.getAttribute('type') || 'text').toLowerCase();
      if (tp === 'range' || tp === 'checkbox' || tp === 'radio' || tp === 'color' || tp === 'hidden' || tp === 'file') continue;
      if (inp.closest && inp.closest('[data-hk-surface="popover"]')) continue;
      const isTrans = inp.classList.contains('bg-transparent') || getBgAlpha(getComputedStyle(inp).backgroundColor) < 0.04;
      if (!isTrans) continue;
      let wrap = inp.parentElement;
      for (let up = 0; up < 2 && wrap && wrap !== modalEl && wrap !== modalNav; up++, wrap = wrap.parentElement) {
        if (wrap.tagName !== 'DIV' && wrap.tagName !== 'LABEL' && wrap.tagName !== 'FORM') continue;
        const wr = wrap.getBoundingClientRect();
        if (wr.width < 80 || wr.height < 22 || wr.height > 54) continue;
        if (wrap.querySelectorAll('input, textarea, select').length > 1) continue;
        const wPrev = wrap.getAttribute('data-hk-surface');
        let looksLikePill = wPrev === 'modal-input-wrap';
        if (!looksLikePill) {
          const wst = getComputedStyle(wrap);
          looksLikePill =
            hasVisibleBorder(wst) ||
            parseDarkOpaqueBg(wst.backgroundColor) ||
            parseSubtleDarkBg(wst.backgroundColor) ||
            (parseFloat(wst.borderRadius) || 0) >= 4;
        }
        if (looksLikePill) {
          liveInputWraps.add(wrap);
          break;
        }
      }
    }
    const prevWraps = modalEl.querySelectorAll('[data-hk-surface="modal-input-wrap"]');
    const staleWraps = [];
    for (let i = 0; i < prevWraps.length; i++) {
      if (!liveInputWraps.has(prevWraps[i])) staleWraps.push(prevWraps[i]);
    }

    // 3. Nav items & segmented controls plan
    const navPlan = modalNav ? planModalNavItems(modalNav, liveInputWraps) : { updates: [], removals: [] };
    const segPlan = planModalSegmentedControls(modalEl, modalNav);

    // 4. Section / layout cards (modal-card) & opaque dark wrappers (modal-inner)
    const nodes = modalEl.querySelectorAll('div, section, aside, main, article, header, footer, form, button');
    const chosenCards = new Set();
    const chosenInners = new Set();
    const clearSurfs = [];
    const maxCardH = modalRect.height * 0.78;
    const lim = Math.min(nodes.length, 480);

    for (let i = 0; i < lim; i++) {
      const el = nodes[i];
      if (!el || el === modalEl || el === modalNav || liveInputWraps.has(el)) continue;
      if (el.closest && el.closest('[data-hk-surface="popover"], [role="menu"], [role="listbox"], [role="tooltip"], [role="switch"], [role="slider"], [role="tablist"], [role="radiogroup"]')) {
        continue;
      }
      if (el.matches && el.matches('input, textarea, select, [role="switch"], [role="combobox"], [role="listbox"], [role="menu"], [role="tablist"], [role="radiogroup"], [role="slider"]')) {
        const ps = el.getAttribute('data-hk-surface');
        if (ps === 'modal-card' || ps === 'modal-inner') clearSurfs.push(el);
        continue;
      }

      const prev = el.getAttribute('data-hk-surface');
      if (prev && prev !== 'modal-card' && prev !== 'modal-inner') continue;

      const isBtn = el.tagName === 'BUTTON';
      const inNav = Boolean(modalNav && modalNav.contains(el));
      if (isBtn && inNav) {
        if (prev === 'modal-card') clearSurfs.push(el);
        continue;
      }

      const r = el.getBoundingClientRect();
      if (!r || r.width < 20 || r.height < 16) continue;
      if (isBtn && (r.width < 180 || r.height < 64 || r.height > maxCardH)) {
        if (prev === 'modal-card') clearSurfs.push(el);
        continue;
      }

      let nestedInCard = false;
      for (const c of chosenCards) {
        if (c.contains(el)) { nestedInCard = true; break; }
      }
      if (nestedInCard && !prev) continue;

      const isSelectedOrSemantic =
        isExplicitSelectedControl(el) ||
        hasSemanticColorClass(el) ||
        hasSemanticInlineColor(el);
      if (isSelectedOrSemantic) {
        if (prev === 'modal-card' || prev === 'modal-inner') clearSurfs.push(el);
        continue;
      }

      // Skip small non-card/non-inner layout containers without calling getComputedStyle
      if (!prev && r.width < 140) continue;
      if (!prev && r.height < 36) continue;

      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;

      const rad = parseFloat(st.borderRadius) || 0;
      const cardGeomOk =
        !inNav &&
        !nestedInCard &&
        r.width >= 180 &&
        r.height >= 64 &&
        r.height <= maxCardH &&
        rad >= 6 &&
        hasVisibleBorder(st) &&
        !isScrollableY(st);

      if (cardGeomOk) {
        const keepCard = prev === 'modal-card';
        const freshCard =
          !keepCard &&
          isNeutralDarkBg(st.backgroundColor) &&
          isNeutralBorder(st) &&
          (parseDarkOpaqueBg(st.backgroundColor) || parseSubtleDarkBg(st.backgroundColor) || getBgAlpha(st.backgroundColor) >= 0.04 || hasVisibleBorder(st));
        if (keepCard || freshCard) {
          chosenCards.add(el);
          continue;
        }
      } else if (prev === 'modal-card') {
        clearSurfs.push(el);
      }

      if (isBtn) continue;

      if (nestedInCard) {
        if (prev === 'modal-inner') clearSurfs.push(el);
        continue;
      }
      if (r.height < 56 && el.querySelectorAll && el.querySelectorAll('button, [role="radio"], [role="tab"]').length >= 2) {
        if (prev === 'modal-inner') clearSurfs.push(el);
        continue;
      }

      // (b) modal-inner check: transparent pass-through for opaque dark scroll/flex wrappers & header/footer strips
      const isRoundedCardShape = rad >= 6 && hasVisibleBorder(st) && r.width >= 180 && r.height >= 64 && r.height <= maxCardH && !isScrollableY(st);
      const keepInner = prev === 'modal-inner' && !isRoundedCardShape;
      const freshInner =
        !keepInner &&
        !isRoundedCardShape &&
        r.width >= 140 &&
        r.height >= 36 &&
        parseDarkOpaqueBg(st.backgroundColor);

      if (keepInner || freshInner) {
        chosenInners.add(el);
      } else if (prev === 'modal-inner') {
        clearSurfs.push(el);
      }
    }

    // ==================== PHASE 2: WRITE-ONLY PASS (ZERO LAYOUT READS) ====================
    if (backdropEl && backdropEl !== modalEl && backdropEl.isConnected) {
      setAttrIfChanged(backdropEl, 'data-hk-surface', 'modal-backdrop');
    }
    setAttrIfChanged(modalEl, 'data-hk-surface', 'modal');
    ensurePositionedForBefore(modalEl, modalSt);

    for (let i = 0; i < staleNavs.length; i++) {
      removeAttrIfPresent(staleNavs[i], 'data-hk-surface');
      const oldItems = staleNavs[i].querySelectorAll('[data-hk-modal-nav]');
      for (let k = 0; k < oldItems.length; k++) removeAttrIfPresent(oldItems[k], 'data-hk-modal-nav');
    }
    if (modalNav) {
      setAttrIfChanged(modalNav, 'data-hk-surface', 'modal-nav');
    }

    liveInputWraps.forEach((w) => setAttrIfChanged(w, 'data-hk-surface', 'modal-input-wrap'));
    for (let i = 0; i < staleWraps.length; i++) {
      removeAttrIfPresent(staleWraps[i], 'data-hk-surface');
    }

    for (let i = 0; i < navPlan.removals.length; i++) {
      removeAttrIfPresent(navPlan.removals[i], 'data-hk-modal-nav');
    }
    for (let i = 0; i < navPlan.updates.length; i++) {
      setAttrIfChanged(navPlan.updates[i].node, 'data-hk-modal-nav', navPlan.updates[i].val);
    }

    for (let i = 0; i < segPlan.removals.length; i++) {
      removeAttrIfPresent(segPlan.removals[i], 'data-hk-modal-seg');
    }
    segPlan.tracks.forEach((tr) => setAttrIfChanged(tr, 'data-hk-modal-seg', 'track'));
    for (let i = 0; i < segPlan.updates.length; i++) {
      setAttrIfChanged(segPlan.updates[i].node, 'data-hk-modal-seg', segPlan.updates[i].val);
    }

    for (let i = 0; i < clearSurfs.length; i++) {
      removeAttrIfPresent(clearSurfs[i], 'data-hk-surface');
    }
    chosenCards.forEach((c) => setAttrIfChanged(c, 'data-hk-surface', 'modal-card'));
    chosenInners.forEach((n) => setAttrIfChanged(n, 'data-hk-surface', 'modal-inner'));
  }

  function stampSettingsModal(modalEl, backdropEl, precomputed) {
    if (!modalEl || modalEl.nodeType !== 1 || !modalEl.isConnected) return;
    syncModalSubsurfaces(modalEl, backdropEl, precomputed);
  }

  function clearStaleModalSurface(modalEl) {
    if (!modalEl || modalEl.nodeType !== 1) return;
    removeAttrIfPresent(modalEl, 'data-hk-surface');
    removeAttrIfPresent(modalEl, 'data-hk-pos-rel');
    removeAttrIfPresent(modalEl, 'data-hk-z0');
    const subs = modalEl.querySelectorAll('[data-hk-surface="modal-nav"], [data-hk-surface="modal-inner"], [data-hk-surface="modal-card"], [data-hk-surface="modal-input-wrap"]');
    for (let i = 0; i < subs.length; i++) removeAttrIfPresent(subs[i], 'data-hk-surface');
    const navItems = modalEl.querySelectorAll('[data-hk-modal-nav]');
    for (let i = 0; i < navItems.length; i++) removeAttrIfPresent(navItems[i], 'data-hk-modal-nav');
    const segItems = modalEl.querySelectorAll('[data-hk-modal-seg]');
    for (let i = 0; i < segItems.length; i++) removeAttrIfPresent(segItems[i], 'data-hk-modal-seg');
  }

  function detectAndTagSettingsModals(vw, vh) {
    if (!document.body || !isThemeOn()) return;
    const roots = [];
    const seenRoots = new Set();
    const addRoot = (el) => {
      if (!el || el.nodeType !== 1 || seenRoots.has(el)) return;
      if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || el.id === 'root' || el.id === 'app' || el.hasAttribute('data-hk-app-root')) return;
      if (stageEl && (el === stageEl || stageEl.contains(el))) return;
      seenRoots.add(el);
      roots.push(el);
    };

    const bodyKids = document.body.children;
    for (let i = 0; i < bodyKids.length; i++) addRoot(bodyKids[i]);
    const dialogs = document.body.querySelectorAll('[role="dialog"], [aria-modal="true"]');
    for (let i = 0; i < dialogs.length; i++) addRoot(dialogs[i]);

    const liveModals = new Set();
    const liveBackdrops = new Set();
    for (let i = 0; i < roots.length; i++) {
      if (liveModals.has(roots[i])) continue;
      const match = findSettingsModalInSubtree(roots[i], vw, vh);
      if (match && match.modalEl && !liveModals.has(match.modalEl)) {
        liveModals.add(match.modalEl);
        if (match.backdropEl) liveBackdrops.add(match.backdropEl);
        stampSettingsModal(match.modalEl, match.backdropEl, match);
      }
    }

    const prevModals = document.body.querySelectorAll('[data-hk-surface="modal"]');
    for (let i = 0; i < prevModals.length; i++) {
      if (!liveModals.has(prevModals[i])) clearStaleModalSurface(prevModals[i]);
    }
    const prevBackdrops = document.body.querySelectorAll('[data-hk-surface="modal-backdrop"]');
    for (let i = 0; i < prevBackdrops.length; i++) {
      if (!liveBackdrops.has(prevBackdrops[i])) removeAttrIfPresent(prevBackdrops[i], 'data-hk-surface');
    }
  }

  function classifyOverlaySubtree(rootNode, fromRaf) {
    if (!isThemeOn() || !rootNode || rootNode.nodeType !== 1 || !rootNode.isConnected) return;
    if (HK_OWN_IDS.has(rootNode.id) || rootNode.id === 'stability-result' || (stageEl && stageEl.contains(rootNode))) return;

    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;

    // 0ms microtask path for Settings / large modals BEFORE isFullscreenModal bailout
    const settingsMatch = findSettingsModalInSubtree(rootNode, vw, vh);
    if (settingsMatch) {
      stampSettingsModal(settingsMatch.modalEl, settingsMatch.backdropEl, settingsMatch);
      return;
    }
    if (!fromRaf && isPotentialUnmeasuredModal(rootNode)) {
      requestAnimationFrame(() => classifyOverlaySubtree(rootNode, true));
      return;
    }

    // Inline review / Markdown comment cards mounted via a portal get dedicated opaque
    // `comment` surface (NEVER `popover` or `composer`).
    const overlayCommentInputs = [];
    if (rootNode.matches && rootNode.matches('textarea, [contenteditable="true"]')) {
      overlayCommentInputs.push(rootNode);
    }
    if (rootNode.querySelectorAll) {
      const foundCI = rootNode.querySelectorAll('textarea, [contenteditable="true"]');
      for (let i = 0; i < foundCI.length; i++) overlayCommentInputs.push(foundCI[i]);
    }
    let stampedOverlayComment = false;
    for (let i = 0; i < overlayCommentInputs.length; i++) {
      const cCard = findInlineCommentCard(overlayCommentInputs[i], vw, vh);
      if (cCard) {
        stampCommentCard(cCard);
        stampedOverlayComment = true;
      }
    }
    if (stampedOverlayComment) return;

    const isPopupInsideModal = Boolean(
      rootNode.closest &&
      rootNode.closest('[data-hk-surface="modal"]') &&
      (
        (rootNode.matches && rootNode.matches(MODAL_NESTED_POPUP_SEL)) ||
        (rootNode.querySelector && rootNode.querySelector(MODAL_NESTED_POPUP_SEL))
      )
    );
    if (!isPopupInsideModal && isFullscreenModal(rootNode, vw, vh)) return;

    const list = [rootNode];
    if (rootNode.querySelectorAll) {
      const desc = rootNode.querySelectorAll('div, section, ul, nav, menu, [role="tooltip"]');
      const lim = Math.min(desc.length, 60);
      for (let i = 0; i < lim; i++) list.push(desc[i]);
    }

    let sawUnmeasured = false;
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (!el || HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || (stageEl && stageEl.contains(el))) continue;
      if (el.getAttribute && el.getAttribute('contenteditable') === 'true') continue;
      if (isPortalWrapperOnly(el)) continue;
      if (!isPopupInsideModal && isFullscreenModal(el, vw, vh)) continue;
      if (isPopupInsideModal && !(
        (el.matches && el.matches('[role="menu"], [role="listbox"], [role="tooltip"], [data-radix-menu-content]')) ||
        (el.parentElement && isPortalWrapperOnly(el.parentElement))
      )) continue;

      const curSurf = el.getAttribute('data-hk-surface');
      const st = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (isTransparentClickAwayBackdrop(el, st, rect, vw, vh)) continue;
      const overviewLike = isCompactOverviewSurface(el, st, rect, true);
      const inOverlay = isInsideOverlay(el);
      const floatingHover = isFloatingHoverCardOrTooltip(el, st, rect, lastLayout.sidebarRight || 0);
      if (!inOverlay && !floatingHover && !overviewLike) {
        if (rect.width === 0 || rect.height === 0) sawUnmeasured = true;
        continue;
      }

      const hasPopoverAncestor = Boolean(el.parentElement && el.parentElement.closest('[data-hk-surface="popover"]'));
      const floatingSub = isFloatingSubmenu(el, st, rect);

      // Skip normal in-flow inner rows/cards inside a popover (anti-nested-glass),
      // while ALLOWING floating secondary submenus (e.g. "用量" / thinking-level menus)!
      if (hasPopoverAncestor && !floatingSub) continue;

      // Semantic Overview fallback: ALWAYS popover + transparent inner body cleanup.
      if (overviewLike) {
        stampPopoverSurface(el, st, rect);
        continue;
      }

      const isTooltip = isTooltipSurface(el, rect);
      const isPortalChild = Boolean(el.parentElement && isPortalWrapperOnly(el.parentElement));
      const isDialogLike = Boolean(el.matches && el.matches('[role="dialog"], [aria-modal="true"]'));
      const isDark = curSurf === 'popover' || parseDarkOpaqueBg(st.backgroundColor) || ((isPortalChild || isDialogLike) && parseSubtleDarkBg(st.backgroundColor));

      if (rect.width === 0 || rect.height === 0) {
        sawUnmeasured = true;
        const isSemanticPopup = isTooltip || floatingSub ||
          (el.matches && el.matches('[role="menu"], [role="listbox"], [role="tooltip"], [data-radix-menu-content]')) ||
          isPortalChild;
        if ((isTooltip || isDark) && isSemanticPopup) {
          stampPopoverSurface(el, st, rect);
          if (isTooltip) setAttrIfChanged(el, 'data-hk-tooltip', '1');
        }
        continue;
      }

      if (isTooltip && rect.width >= 60 && rect.height >= 24) {
        stampPopoverSurface(el, st, rect);
        setAttrIfChanged(el, 'data-hk-tooltip', '1');
        continue;
      }

      if (floatingHover) {
        stampPopoverSurface(el, st, rect);
        if (shouldStampTooltipFlag(el, rect)) setAttrIfChanged(el, 'data-hk-tooltip', '1');
        continue;
      }

      if (isDark && ((isPortalChild && rect.width >= 60 && rect.height >= 24) || (rect.width >= 96 && rect.height >= 28))) {
        stampPopoverSurface(el, st, rect);
      }
    }

    if (sawUnmeasured && !fromRaf) {
      requestAnimationFrame(() => classifyOverlaySubtree(rootNode, true));
    }
  }

  function parseSubtleDarkBg(bg) {
    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') return false;
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return false;
    const r = +m[1], g = +m[2], b = +m[3], a = m[4] === undefined ? 1 : +m[4];
    if (a < 0.08) return false;
    return Math.max(r, g, b) <= 68;
  }

  const PROMPT_BTN_RE = /^(提交|跳过|请求重试|附带备注拒绝|仅本次允许|始终允许|允许|拒绝|submit|skip|ask to retry|deny with note|allow(?:\s+(?:once|this time))?|deny|reject)(?:\s|$)/i;
  const PROMPT_SEMANTIC_RE = /是否允许|仅本次允许|始终允许|当前对话中允许|告诉智能体|选择一个或多个选项|其他回答|其他（请写出你的答案）|请写出你的答案|允许本次下载|权限审批|Allow read access|Allow write access|Allow the browser agent|Yes,\s*allow|always allow|tell the agent|Select one or more options|Other answer|Other\s*\(write your own\)|Write your own|Type your own|Permission approval/i;
  const PROMPT_POS_BTN_RE = /^(提交|允许|运行|确认|submit|allow|run|confirm)(?:\s|$)/i;
  const PROMPT_NEG_BTN_RE = /^(跳过|拒绝|取消|skip|deny|reject|cancel)(?:\s|$)/i;
  const TAKEOVER_PROMPT_SEL = '.agy-takeover-frame, .agy-takeover-card';

  function isTakeoverPromptEl(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.matches && el.matches(TAKEOVER_PROMPT_SEL)) return true;
    return Boolean(el.closest && el.closest(TAKEOVER_PROMPT_SEL));
  }

  function normalizeBtnLabel(el) {
    return (el && el.textContent ? el.textContent : '')
      .replace(/[↵⏎↩]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasPromptChoiceControls(el) {
    if (!el || !el.querySelectorAll) return false;
    const ariaChoices = el.querySelectorAll('[role="radio"], [role="checkbox"], [role="option"], input[type="radio"], input[type="checkbox"]');
    if (ariaChoices.length >= 2) return true;
    const rows = el.querySelectorAll('button, [role="button"], [tabindex], li, label, div');
    let has1 = false;
    let has2 = false;
    const lim = Math.min(rows.length, 90);
    for (let i = 0; i < lim; i++) {
      const r = rows[i];
      if (!r || r.closest('pre, code')) continue;
      const rr = r.getBoundingClientRect();
      if (rr.height < 18 || rr.height > 480 || rr.width < 120) continue;
      const t = normalizeBtnLabel(r);
      if (t.length < 3 || t.length > 8000) continue;
      if (/^1(?:$|\s|[.)、]|[^\d])/.test(t)) has1 = true;
      else if (/^2(?:$|\s|[.)、]|[^\d])/.test(t)) has2 = true;
      if (has1 && has2) return true;
    }
    return false;
  }

  function hasDualDecisionButtons(el) {
    if (!el || !el.querySelectorAll) return false;
    const btns = el.querySelectorAll('button, [role="button"]');
    let hasPos = false;
    let hasNeg = false;
    for (let i = 0; i < btns.length; i++) {
      const lbl = normalizeBtnLabel(btns[i]);
      if (!lbl || lbl.length > 28) continue;
      if (PROMPT_POS_BTN_RE.test(lbl)) hasPos = true;
      if (PROMPT_NEG_BTN_RE.test(lbl)) hasNeg = true;
      if (hasPos && hasNeg) break;
    }
    if (!hasPos || !hasNeg) return false;
    const txt = (el.textContent || '').slice(0, 400);
    return Boolean(el.querySelector('pre, code')) || /[?？]|是否允许|Allow\s|Confirm|确认/.test(txt);
  }

  function isPromptEvidence(el) {
    if (!el) return false;
    const txt = el.textContent || '';
    if (PROMPT_SEMANTIC_RE.test(txt)) return true;
    if (hasPromptChoiceControls(el)) return true;
    return hasDualDecisionButtons(el);
  }

  function hasPromptHeaderOrCmd(el) {
    if (!el) return false;
    if (el.querySelector('pre, code, h1, h2, h3, h4')) return true;
    return /是否允许|Allow\s|Confirm|确认|[?？]/.test((el.textContent || '').slice(0, 280));
  }

  function hasExternalChatProse(cur, basePrompt) {
    if (!cur || !cur.querySelectorAll) return false;
    const proseNodes = cur.querySelectorAll('[data-hk-surface="ai-prose"]');
    for (let i = 0; i < proseNodes.length; i++) {
      const pn = proseNodes[i];
      if (!pn) continue;
      if (pn.matches('article, [data-role="assistant"], [data-message-author="assistant"]')) return true;
      const pr = pn.getBoundingClientRect();
      if (pr.height > 260) return true;
      if (pn.querySelector('pre, table')) return true;
      if (pn.querySelectorAll('p').length >= 3) return true;
      if (basePrompt && !basePrompt.contains(pn)) {
        const txtLen = ((pn.textContent || '').trim()).length;
        if (pr.height > 96 || txtLen > 140) return true;
      }
    }
    return false;
  }

  function isPromptStopBoundary(cur, st, rect, vw, vh, maxW, maxH, basePrompt) {
    if (!cur || cur === document.body || cur === document.documentElement) return true;
    if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) return true;
    if (cur.tagName === 'MAIN' || cur.hasAttribute('data-hk-app-root')) return true;
    const surf = cur.getAttribute('data-hk-surface');
    if (MODAL_SURFACES.has(surf) || surf === 'sidebar' || surf === 'pane' || surf === 'chrome' || surf === 'page-header' || surf === 'popover' || surf === 'code' || surf === 'comment' || surf === 'comment-inner') {
      return true;
    }
    if (isFullscreenModal(cur, vw, vh)) return true;
    if (rect.width > maxW || rect.height > maxH) return true;
    if (isScrollableY(st) && rect.height > vh * 0.86) return true;
    if (cur.querySelector('[data-hk-surface="bubble"], article, [data-role="user"], [data-role="assistant"], [data-message-author]')) return true;
    if (hasExternalChatProse(cur, basePrompt)) return true;
    return false;
  }

  function isFooterPromptBtn(el) {
    if (!el || !el.matches || !el.matches('button, [role="button"]')) return false;
    const lbl = normalizeBtnLabel(el);
    if (!lbl || lbl.length > 28) return false;
    if (/^[1-9](?:$|\s|[.)、]|[^\d])/.test(lbl)) return false;
    return PROMPT_BTN_RE.test(lbl);
  }

  function promptRowOwnerScore(cand) {
    const n = cand.node;
    const st = cand.st;
    let score = 0;
    if (n.matches('[role="radio"], [role="checkbox"], [role="option"], [role="menuitemradio"], [role="menuitemcheckbox"]')) score += 6;
    if (n.matches('button, label, li, [tabindex]')) score += 4;
    if (getBgAlpha(st.backgroundColor) >= 0.03 || hasVisibleBorder(st) || (parseFloat(st.borderRadius) || 0) >= 6) score += 3;
    if (st.cursor === 'pointer') score += 2;
    if (n.tagName === 'SPAN') score -= 4;
    return score;
  }

  function collectPromptRows(pEl) {
    if (!pEl || pEl.nodeType !== 1) return [];
    const pr = pEl.getBoundingClientRect();
    if (!pr || pr.width < 180 || pr.height < 64) return [];
    const minRowW = Math.max(140, Math.round(pr.width * 0.42));

    const nodes = pEl.querySelectorAll(
      '[role="radio"], [role="checkbox"], [role="option"], [role="menuitemradio"], [role="menuitemcheckbox"], [tabindex], button, [role="button"], li, label, div'
    );
    const raw = [];
    const maxRowH = Math.max(480, Math.round(pr.height * 0.85));
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || n === pEl || n.getAttribute('role') === 'switch') continue;
      if (n.closest('[role="switch"], pre, code, [data-hk-surface="code"]')) continue;
      if (n.matches('pre, code, textarea, input, svg')) continue;
      if (n.closest('[data-hk-surface="prompt"]') !== pEl) continue;
      if (isFooterPromptBtn(n)) continue;
      if (n.querySelector('pre')) continue;

      const btns = n.querySelectorAll('button, [role="button"]');
      let wrapsFooterBtn = false;
      for (let b = 0; b < btns.length; b++) {
        if (isFooterPromptBtn(btns[b])) {
          wrapsFooterBtn = true;
          break;
        }
      }
      if (wrapsFooterBtn) continue;

      const r = n.getBoundingClientRect();
      if (!r || r.width < minRowW || r.height < 22 || r.height > maxRowH) continue;

      const isSem = n.matches('[role="radio"], [role="checkbox"], [role="option"], [role="menuitemradio"], [role="menuitemcheckbox"]');
      const norm = normalizeBtnLabel(n);
      const isNum = /^[1-9](?:$|\s|[.)、]|[^\d])/.test(norm) && norm.length >= 2 && norm.length <= 8000;
      if (!isSem && !isNum) continue;

      raw.push({ node: n, rect: r, st: getComputedStyle(n), norm });
    }

    // Drop multi-row containers first, then resolve single-row ancestor/descendant wrappers.
    const nonContainers = [];
    for (let i = 0; i < raw.length; i++) {
      const cand = raw[i];
      const childTexts = new Set();
      let childCount = 0;
      for (let j = 0; j < raw.length; j++) {
        if (i !== j && cand.node.contains(raw[j].node)) {
          childCount++;
          childTexts.add(raw[j].norm);
          if (childTexts.size >= 2) break;
        }
      }
      if (childCount >= 2 && childTexts.size >= 2) continue;
      nonContainers.push(cand);
    }

    const chosen = [];
    for (let i = 0; i < nonContainers.length; i++) {
      const cand = nonContainers[i];
      const candScore = promptRowOwnerScore(cand);
      let shadowed = false;
      for (let j = 0; j < nonContainers.length; j++) {
        if (i === j) continue;
        const other = nonContainers[j];
        if (cand.node.contains(other.node) || other.node.contains(cand.node)) {
          const otherScore = promptRowOwnerScore(other);
          if (otherScore > candScore) {
            shadowed = true;
            break;
          }
          if (otherScore === candScore && other.node.contains(cand.node)) {
            shadowed = true;
            break;
          }
        }
      }
      if (!shadowed) chosen.push(cand);
    }
    return chosen;
  }

  function findPromptNumberBadge(rowNode) {
    if (!rowNode || !rowNode.querySelectorAll) return null;
    const els = rowNode.querySelectorAll('span, kbd, div');
    for (let i = 0; i < els.length && i < 12; i++) {
      const el = els[i];
      if (!el || el.closest('input, textarea, pre, code')) continue;
      if (el.children.length > 1) continue;
      const txt = (el.textContent || '').trim();
      if (!/^[1-9]$/.test(txt)) continue;
      const r = el.getBoundingClientRect();
      if (r && r.width > 0 && r.width <= 42 && r.height > 0 && r.height <= 38) {
        return el;
      }
    }
    return null;
  }

  const PROMPT_INTERACTION_STATE = new WeakMap();
  const PROMPT_CLICK_GRACE_MS = 1800;
  const PROMPT_KEY_NAV_GRACE_MS = 450;
  const PROMPT_STATIC_BG_RE = /(?:^|\s)bg-(?!transparent\b|none\b|opacity-\b)[\w/[\].-]+/;
  const PROMPT_HOVER_CLASS_RE = /(?:^|\s)(?:group-)?hover:/;

  function recordPromptClick(pEl, targetEl) {
    if (!pEl || pEl.nodeType !== 1) return;
    let hitRow = targetEl && targetEl.closest ? targetEl.closest('[data-hk-prompt-row]') : null;
    if (hitRow && hitRow.closest('[data-hk-surface="prompt"]') !== pEl) hitRow = null;
    if (!hitRow && targetEl && targetEl.nodeType === 1) {
      const rows = collectPromptRows(pEl);
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].node === targetEl || rows[i].node.contains(targetEl)) {
          hitRow = rows[i].node;
          break;
        }
      }
    }
    const prev = PROMPT_INTERACTION_STATE.get(pEl) || { lastClickedRow: null, lastClickTs: 0, lastKeyTs: 0 };
    PROMPT_INTERACTION_STATE.set(pEl, {
      lastClickedRow: hitRow || null,
      lastClickTs: hitRow ? Date.now() : 0,
      lastKeyTs: prev.lastKeyTs || 0,
    });
  }

  function recordPromptKeyNav(pEl) {
    if (!pEl || pEl.nodeType !== 1) return;
    const prev = PROMPT_INTERACTION_STATE.get(pEl) || { lastClickedRow: null, lastClickTs: 0, lastKeyTs: 0 };
    PROMPT_INTERACTION_STATE.set(pEl, {
      lastClickedRow: prev.lastClickedRow || null,
      lastClickTs: prev.lastClickTs || 0,
      lastKeyTs: Date.now(),
    });
  }

  function hasPromptStaticBg(node) {
    if (!node || node.nodeType !== 1) return false;
    const cls = elementClassName(node);
    if (cls && PROMPT_STATIC_BG_RE.test(cls)) return true;
    const inlineBg = node.style ? (node.style.backgroundColor || node.style.background || '') : '';
    if (inlineBg) {
      const low = inlineBg.trim().toLowerCase();
      if (low && low !== 'transparent' && low !== 'none' && low !== 'rgba(0, 0, 0, 0)') return true;
    }
    return false;
  }

  function clearPromptRowAttrs(root) {
    if (!root || !root.querySelectorAll) return;
    const prevRows = root.querySelectorAll('[data-hk-prompt-row]');
    for (let i = 0; i < prevRows.length; i++) removeAttrIfPresent(prevRows[i], 'data-hk-prompt-row');
    const prevBadges = root.querySelectorAll('[data-hk-prompt-badge]');
    for (let i = 0; i < prevBadges.length; i++) removeAttrIfPresent(prevBadges[i], 'data-hk-prompt-badge');
  }

  function tagPromptRows(pEl, opts) {
    if (!pEl || pEl.nodeType !== 1 || !pEl.isConnected) return;
    const rows = collectPromptRows(pEl);
    if (rows.length < 2) {
      clearPromptRowAttrs(pEl);
      return;
    }

    const rowSet = new Set(rows.map((r) => r.node));
    const prevRows = pEl.querySelectorAll('[data-hk-prompt-row]');
    for (let i = 0; i < prevRows.length; i++) {
      if (!rowSet.has(prevRows[i])) removeAttrIfPresent(prevRows[i], 'data-hk-prompt-row');
    }

    const now = Date.now();
    const pState = PROMPT_INTERACTION_STATE.get(pEl);
    const recentKeyNav = Boolean(
      (opts && opts.fromKeyNav) ||
      (pState && (now - pState.lastKeyTs) < PROMPT_KEY_NAV_GRACE_MS)
    );

    // Snapshot previous selected state & live hover state BEFORE clearing our row attribute.
    const prevSelStates = new Array(rows.length);
    const hoverStates = new Array(rows.length);
    let hoveredCount = 0;
    for (let i = 0; i < rows.length; i++) {
      const n = rows[i].node;
      prevSelStates[i] = n.getAttribute('data-hk-prompt-row') === 'selected';
      const hov = Boolean(n.matches && n.matches(':hover'));
      hoverStates[i] = hov;
      if (hov) hoveredCount++;
      removeAttrIfPresent(n, 'data-hk-prompt-row');
    }
    const useNonHoverBaseline = hoveredCount < rows.length;

    const activeEl = document.activeElement;
    const meta = [];
    let hasAnyHardExplicit = false;
    let hasAnySoftExplicit = false;
    let hasAnyCheckSvg = false;
    let hasAnyKeyFocus = false;
    let eligibleCount = 0;
    let staticBgEligibleCount = 0;
    let staticBgEligibleFalse = 0;
    let staticBgAllFalse = 0;
    let maxBgAlpha = 0;
    let minBgAlpha = 1;
    let borderCount = 0;
    let borderEligibleFalse = 0;
    let borderAllFalse = 0;
    let shadowCount = 0;
    let shadowEligibleFalse = 0;
    let shadowAllFalse = 0;
    let lightWeightCount = 0;
    let minWeight = 900;
    let maxWeightAll = 0;
    let dimLumCount = 0;
    let minLum = 255;
    let maxLum = 0;

    for (let i = 0; i < rows.length; i++) {
      const node = rows[i].node;
      const st = getComputedStyle(node);
      const isHovered = hoverStates[i];
      const prevSelected = prevSelStates[i];
      const isClickedRow = Boolean(
        pState &&
        pState.lastClickedRow &&
        (node === pState.lastClickedRow || node.contains(pState.lastClickedRow)) &&
        (now - pState.lastClickTs) < PROMPT_CLICK_GRACE_MS
      );
      // Pure hover guard: a hovered row without prior selection, user click, or keyboard nav
      // must NEVER be promoted to "selected" by hover styles or roving-highlight attributes.
      const allowSoftSelect = !isHovered || prevSelected || isClickedRow || recentKeyNav;

      const hardExplicitSel = Boolean(
        node.getAttribute('aria-checked') === 'true' ||
        node.getAttribute('aria-current') === 'true' ||
        node.getAttribute('data-selected') === 'true' ||
        node.getAttribute('data-state') === 'checked' ||
        node.querySelector('[aria-checked="true"]:not([role="switch"]), [data-state="checked"]:not([role="switch"]), input:checked')
      );
      if (hardExplicitSel) hasAnyHardExplicit = true;

      // Note: data-highlighted is intentionally excluded (it denotes hover/focus highlight, not selection).
      const rawSoftExplicitSel = Boolean(
        node.getAttribute('aria-selected') === 'true' ||
        node.getAttribute('data-active') === 'true' ||
        node.querySelector('[aria-selected="true"]:not([role="switch"])')
      );
      const softExplicitSel = allowSoftSelect && rawSoftExplicitSel;
      if (softExplicitSel) hasAnySoftExplicit = true;

      let checkSvg = null;
      const svgs = node.querySelectorAll('svg');
      for (let s = 0; s < svgs.length; s++) {
        if (isCheckmarkSvg(svgs[s])) {
          checkSvg = svgs[s];
          break;
        }
      }
      if (checkSvg) hasAnyCheckSvg = true;

      const cls = elementClassName(node);
      const hasStaticBg = hasPromptStaticBg(node);
      const isPureCssHoverOnly = isHovered && !hasStaticBg && PROMPT_HOVER_CLASS_RE.test(cls);
      const eligibleForVisualPeak = allowSoftSelect && !isPureCssHoverOnly;
      const includeInBaseline = !useNonHoverBaseline || !isHovered;

      if (eligibleForVisualPeak) eligibleCount++;
      if (!hasStaticBg) staticBgAllFalse++;
      if (eligibleForVisualPeak) {
        if (hasStaticBg) staticBgEligibleCount++;
        else staticBgEligibleFalse++;
      }

      const badge = findPromptNumberBadge(node);
      const nativeBgAlpha = getBgAlpha(st.backgroundColor);
      const nativeBorder = hasBoxRim(st);
      const nativeShadow = Boolean(st.boxShadow && st.boxShadow !== 'none');
      if (!nativeBorder) borderAllFalse++;
      if (!nativeShadow) shadowAllFalse++;
      if (eligibleForVisualPeak) {
        if (nativeBgAlpha > maxBgAlpha) maxBgAlpha = nativeBgAlpha;
        if (nativeBorder) borderCount++;
        else borderEligibleFalse++;
        if (nativeShadow) shadowCount++;
        else shadowEligibleFalse++;
      }
      if (includeInBaseline && nativeBgAlpha < minBgAlpha) minBgAlpha = nativeBgAlpha;

      let rowWeight = parseInt(st.fontWeight, 10) || 400;
      let primaryEl = node;
      const textSpans = node.querySelectorAll('span, div, p, strong, label');
      for (let t = 0; t < textSpans.length && t < 10; t++) {
        const ts = textSpans[t];
        if (ts === badge || (badge && badge.contains(ts))) continue;
        if (ts.closest('input, textarea, pre, code')) continue;
        const txt = (ts.textContent || '').trim();
        if (txt.length < 2) continue;
        const tcs = getComputedStyle(ts);
        if (parseFloat(tcs.fontSize) < 11.5) continue;
        const w = parseInt(tcs.fontWeight, 10) || 400;
        if (w > rowWeight) rowWeight = w;
        if (primaryEl === node) primaryEl = ts;
      }
      const nativeLum = getEffectiveTextLum(primaryEl);
      if (includeInBaseline) {
        if (rowWeight <= 500) lightWeightCount++;
        if (rowWeight < minWeight) minWeight = rowWeight;
        if (nativeLum <= 205) dimLumCount++;
        if (nativeLum < minLum) minLum = nativeLum;
      }
      if (eligibleForVisualPeak) {
        if (rowWeight > maxWeightAll) maxWeightAll = rowWeight;
        if (nativeLum > maxLum) maxLum = nativeLum;
      }

      const hasFocus = Boolean(activeEl && (node === activeEl || node.contains(activeEl)));
      if (recentKeyNav && hasFocus) hasAnyKeyFocus = true;

      meta.push({
        node,
        badge,
        hardExplicitSel,
        softExplicitSel,
        checkSvg,
        hasStaticBg,
        eligibleForVisualPeak,
        nativeBgAlpha,
        nativeBorder,
        nativeShadow,
        rowWeight,
        nativeLum,
        hasFocus,
      });
    }

    const hasDistinctStaticBg =
      staticBgEligibleCount > 0 &&
      (eligibleCount >= 2 ? staticBgEligibleFalse > 0 : staticBgAllFalse > 0);
    const hasDistinctBg = maxBgAlpha >= 0.03 && (maxBgAlpha - minBgAlpha) >= 0.025;
    const hasDistinctBorder =
      borderCount > 0 &&
      (eligibleCount >= 2 ? borderEligibleFalse > 0 : borderAllFalse > 0);
    const hasDistinctShadow =
      shadowCount > 0 &&
      (eligibleCount >= 2 ? shadowEligibleFalse > 0 : shadowAllFalse > 0);
    const hasDistinctWeight = (lightWeightCount >= 2 && maxWeightAll >= 600) || (maxWeightAll - minWeight >= 150);
    const hasDistinctLum = dimLumCount >= 2 && (maxLum - minLum) >= 25 && maxLum >= 215;

    const chosenBadges = new Set();
    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      let isSelected = false;
      if (hasAnyHardExplicit) {
        isSelected = m.hardExplicitSel;
      } else if (hasAnyCheckSvg) {
        isSelected = Boolean(m.checkSvg);
      } else if (hasAnySoftExplicit) {
        isSelected = m.softExplicitSel;
      } else if (hasDistinctStaticBg) {
        isSelected = m.eligibleForVisualPeak && m.hasStaticBg;
      } else if (hasDistinctBg) {
        isSelected = m.eligibleForVisualPeak && m.nativeBgAlpha >= maxBgAlpha - 0.015 && m.nativeBgAlpha >= 0.03;
      } else if (hasDistinctBorder) {
        isSelected = m.eligibleForVisualPeak && m.nativeBorder;
      } else if (hasDistinctShadow) {
        isSelected = m.eligibleForVisualPeak && m.nativeShadow;
      } else if (hasDistinctWeight) {
        isSelected = m.eligibleForVisualPeak && m.rowWeight >= Math.max(550, minWeight + 150);
      } else if (hasDistinctLum) {
        isSelected = m.eligibleForVisualPeak && m.nativeLum >= maxLum - 12;
      } else if (hasAnyKeyFocus) {
        isSelected = m.hasFocus;
      }

      setAttrIfChanged(m.node, 'data-hk-prompt-row', isSelected ? 'selected' : 'item');
      if (m.badge) {
        chosenBadges.add(m.badge);
        setAttrIfChanged(m.badge, 'data-hk-prompt-badge', '1');
      }
    }

    const allBadges = pEl.querySelectorAll('[data-hk-prompt-badge]');
    for (let i = 0; i < allBadges.length; i++) {
      if (!chosenBadges.has(allBadges[i])) removeAttrIfPresent(allBadges[i], 'data-hk-prompt-badge');
    }
  }

  const QUEUE_SEMANTIC_RE = /排队消息|Queued\s+Messages?|将在当前智能体停止后发送|智能体完成当前工作后发送|将在后台工作完成后发送|Sends after agent finishes|Sends after background work finishes|Collapse queued messages|Expand queued messages|折叠排队消息|展开排队消息/i;

  function isQueueStopBoundary(cur, st, rect, vw, vh) {
    if (!cur || cur === document.body || cur === document.documentElement) return true;
    if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) return true;
    if (cur.tagName === 'MAIN' || cur.hasAttribute('data-hk-app-root')) return true;
    const surf = cur.getAttribute('data-hk-surface');
    if (
      MODAL_SURFACES.has(surf) ||
      surf === 'sidebar' || surf === 'pane' || surf === 'chrome' ||
      surf === 'page-header' || surf === 'popover' || surf === 'composer' || surf === 'prompt' ||
      surf === 'comment' || surf === 'comment-inner'
    ) {
      return true;
    }
    if (isFullscreenModal(cur, vw, vh)) return true;
    if (rect.width > 1060 || rect.height > 440) return true;
    if (cur.querySelector('[data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], textarea:not(.xterm-helper-textarea), [contenteditable="true"]')) {
      return true;
    }
    return false;
  }

  function tagQueueInner(qEl, qRect) {
    if (!qEl || qEl.nodeType !== 1 || !qEl.querySelectorAll) return;
    const qr = qRect || qEl.getBoundingClientRect();
    if (!qr || qr.width < 160 || qr.height < 24) return;
    const nodes = qEl.querySelectorAll('div, section, ul');
    for (let i = 0; i < nodes.length; i++) {
      const child = nodes[i];
      if (!child || child === qEl) continue;
      if (child.matches('button, a, input, textarea, select, pre, code, img, svg')) continue;
      const prev = child.getAttribute('data-hk-surface');
      if (prev && prev !== 'queue-inner') continue;
      const cr = child.getBoundingClientRect();
      if (!cr || cr.width < qr.width * 0.45 || cr.height < 18) {
        if (prev === 'queue-inner') removeAttrIfPresent(child, 'data-hk-surface');
        continue;
      }
      const cst = getComputedStyle(child);
      const isDarkInner = parseDarkOpaqueBg(cst.backgroundColor) || parseSubtleDarkBg(cst.backgroundColor) || getBgAlpha(cst.backgroundColor) >= 0.12;
      const keepInner = prev === 'queue-inner';
      if (isDarkInner || keepInner) {
        setAttrIfChanged(child, 'data-hk-surface', 'queue-inner');
      }
    }
  }

  function detectAndTagQueues(vw, vh, sidebarEl, detectedComposers) {
    const anchors = [];
    const pushAnchor = (el) => {
      if (el && el.nodeType === 1 && !anchors.includes(el)) anchors.push(el);
    };

    if (document.body) {
      const testIdNodes = document.body.querySelectorAll('[data-testid="queued-decorators"], [aria-label*="queued" i], [aria-label*="排队"]');
      for (let i = 0; i < testIdNodes.length; i++) pushAnchor(testIdNodes[i]);
    }

    const compEls = [];
    if (Array.isArray(detectedComposers)) {
      for (let cIdx = 0; cIdx < detectedComposers.length; cIdx++) {
        if (detectedComposers[cIdx] && detectedComposers[cIdx].el) compEls.push(detectedComposers[cIdx].el);
      }
    } else if (document.body) {
      const taggedComps = document.body.querySelectorAll('[data-hk-surface="composer"]');
      for (let cIdx = 0; cIdx < taggedComps.length; cIdx++) compEls.push(taggedComps[cIdx]);
    }
    for (let cIdx = 0; cIdx < compEls.length; cIdx++) {
      const compEl = compEls[cIdx];
      if (!compEl) continue;
      let dock = compEl.parentElement;
      for (let up = 0; up < 3 && dock && dock !== document.body; up++, dock = dock.parentElement) {
        if (dock.tagName === 'MAIN' || dock.hasAttribute('data-hk-app-root')) break;
        const dr = dock.getBoundingClientRect();
        if (dr.width > 1120 || dr.height > vh * 0.72) break;
        const kids = dock.querySelectorAll('div, section, span, p, button, h3, h4');
        const lim = Math.min(kids.length, 80);
        for (let k = 0; k < lim; k++) {
          const kn = kids[k];
          if (kn.closest('[data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"]')) continue;
          const kt = (kn.textContent || '').trim();
          if (kt.length >= 4 && kt.length <= 260 && QUEUE_SEMANTIC_RE.test(kt)) {
            pushAnchor(kn);
            break;
          }
        }
      }
    }

    const candidates = [];
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      if (!a || HK_OWN_IDS.has(a.id) || (stageEl && stageEl.contains(a))) continue;
      if (sidebarEl && sidebarEl.contains(a)) continue;
      if (isInsideOverlay(a)) continue;

      let chosen = null;
      let cur = a;
      for (let depth = 0; depth < 6 && cur; depth++, cur = cur.parentElement) {
        const cst = getComputedStyle(cur);
        const cr = cur.getBoundingClientRect();
        if (isQueueStopBoundary(cur, cst, cr, vw, vh)) break;
        if (cr.width < 200 || cr.height < 28) continue;
        const hasVisualCard =
          hasVisibleBorder(cst) ||
          hasRingBoxShadow(cst) ||
          (parseFloat(cst.borderRadius) || 0) >= 6 ||
          parseDarkOpaqueBg(cst.backgroundColor) ||
          parseSubtleDarkBg(cst.backgroundColor) ||
          getBgAlpha(cst.backgroundColor) >= 0.06;
        const hasQueueEvidence =
          QUEUE_SEMANTIC_RE.test(cur.textContent || '') ||
          Boolean(cur.querySelector('[data-testid="queued-decorators"], [aria-label*="queued" i], [aria-label*="排队"]'));
        if (hasVisualCard && hasQueueEvidence) {
          chosen = cur;
        }
      }
      if (chosen && !candidates.includes(chosen)) candidates.push(chosen);
    }

    const queueRoots = candidates.filter((el) => !candidates.some((other) => other !== el && other.contains(el)));

    const prevQueues = document.body ? document.body.querySelectorAll('[data-hk-surface="queue"]') : [];
    for (let i = 0; i < prevQueues.length; i++) {
      const qe = prevQueues[i];
      if (!queueRoots.includes(qe)) {
        const inners = qe.querySelectorAll('[data-hk-surface="queue-inner"]');
        for (let j = 0; j < inners.length; j++) removeAttrIfPresent(inners[j], 'data-hk-surface');
        removeAttrIfPresent(qe, 'data-hk-surface');
        removeAttrIfPresent(qe, 'data-hk-pos-rel');
        removeAttrIfPresent(qe, 'data-hk-z0');
      }
    }

    for (let i = 0; i < queueRoots.length; i++) {
      const qEl = queueRoots[i];
      const qst = getComputedStyle(qEl);
      const innerTagged = qEl.querySelectorAll('[data-hk-surface="card"], [data-hk-surface="bubble"], [data-hk-surface="stage"], [data-hk-surface="composer"], [data-hk-surface="ai-prose"]');
      for (let j = 0; j < innerTagged.length; j++) {
        const sub = innerTagged[j];
        removeAttrIfPresent(sub, 'data-hk-surface');
        removeAttrIfPresent(sub, 'data-hk-frost');
        removeAttrIfPresent(sub, 'data-hk-pad');
        removeAttrIfPresent(sub, 'data-hk-pos-rel');
        removeAttrIfPresent(sub, 'data-hk-z0');
      }
      setAttrIfChanged(qEl, 'data-hk-surface', 'queue');
      ensurePositionedForBefore(qEl, qst);
      clearMiss(qEl);
      tagQueueInner(qEl, qEl.getBoundingClientRect());
    }

    if (queueRoots.length > 0) sanitizeChatGlassAncestors();
  }

  function detectAndTagPrompts(vw, vh, sidebarEl, chatWidth) {
    const maxH = Math.max(820, Math.round(vh * 0.90));
    const maxW = Math.min(1060, Math.max(chatWidth + 32, 700));
    const btns = document.body ? document.body.querySelectorAll('button, [role="button"]') : [];
    const candidates = [];

    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      if (!btn || HK_OWN_IDS.has(btn.id) || (stageEl && stageEl.contains(btn))) continue;
      if (sidebarEl && sidebarEl.contains(btn)) continue;
      if (isInsideOverlay(btn)) continue;
      if (btn.closest && btn.closest('[data-hk-surface="comment"]')) continue;
      const paneAnc = btn.closest('[data-hk-surface="pane"]');
      if (paneAnc && paneAnc.getAttribute('data-hk-chat-pane') !== '1') continue;

      const lbl = normalizeBtnLabel(btn);
      if (!lbl || lbl.length > 28 || !PROMPT_BTN_RE.test(lbl)) continue;

      const br = btn.getBoundingClientRect();
      if (br.width < 16 || br.height < 14) continue;

      let basePrompt = null;
      let cur = btn.parentElement;
      for (let depth = 0; depth < 8 && cur; depth++, cur = cur.parentElement) {
        const cst = getComputedStyle(cur);
        const cr = cur.getBoundingClientRect();
        if (isPromptStopBoundary(cur, cst, cr, vw, vh, maxW, maxH, null)) break;
        if (cr.width >= 220 && cr.height >= 72 && isPromptEvidence(cur)) {
          basePrompt = cur;
          break;
        }
      }
      if (!basePrompt) continue;

      let chosen = basePrompt;
      let chosenRect = basePrompt.getBoundingClientRect();
      const baseHasHeader = hasPromptHeaderOrCmd(basePrompt);
      let parent = basePrompt.parentElement;
      for (let up = 0; up < 3 && parent; up++, parent = parent.parentElement) {
        const pst = getComputedStyle(parent);
        const pr = parent.getBoundingClientRect();
        if (isPromptStopBoundary(parent, pst, pr, vw, vh, maxW, maxH, chosen)) break;
        const sepComposer = parent.querySelector('[data-hk-surface="composer"]');
        if (sepComposer && !chosen.contains(sepComposer)) break;

        const isTightVisualWrap =
          parent.children.length === 1 &&
          pr.height <= chosenRect.height + 36 &&
          pr.width <= chosenRect.width + 36 &&
          (hasVisibleBorder(pst) || parseFloat(pst.borderRadius) >= 8 || parseDarkOpaqueBg(pst.backgroundColor));
        const addsMissingHeader =
          !baseHasHeader &&
          pr.height <= chosenRect.height + 420 &&
          hasPromptHeaderOrCmd(parent);
        const isCardHeaderWrap =
          parent.children.length >= 2 &&
          parent.children.length <= 3 &&
          pr.width <= chosenRect.width + 40 &&
          pr.height > chosenRect.height + 16 &&
          pr.height <= chosenRect.height + 160 &&
          (hasVisibleBorder(pst) || parseFloat(pst.borderRadius) >= 8 || parseDarkOpaqueBg(pst.backgroundColor));

        if (isTightVisualWrap || addsMissingHeader || isCardHeaderWrap) {
          chosen = parent;
          chosenRect = pr;
          if (hasPromptHeaderOrCmd(chosen) && !isTightVisualWrap && !isCardHeaderWrap) break;
        } else {
          break;
        }
      }

      if (!candidates.includes(chosen)) candidates.push(chosen);
    }

    const promptRoots = candidates.filter((el) => !candidates.some((other) => other !== el && other.contains(el)));

    // Clean up stale prompt tags when user submits/skips and prompt unmounts or morphs back
    const prevPrompts = document.body ? document.body.querySelectorAll('[data-hk-surface="prompt"]') : [];
    for (let i = 0; i < prevPrompts.length; i++) {
      const pe = prevPrompts[i];
      if (!promptRoots.includes(pe)) {
        clearPromptRowAttrs(pe);
        removeAttrIfPresent(pe, 'data-hk-surface');
        removeAttrIfPresent(pe, 'data-hk-pad');
        removeAttrIfPresent(pe, 'data-hk-pos-rel');
        removeAttrIfPresent(pe, 'data-hk-z0');
      }
    }

    for (let i = 0; i < promptRoots.length; i++) {
      const pEl = promptRoots[i];
      const pst = getComputedStyle(pEl);
      // Prevent nested glass on descendants (e.g. option 4 textarea wrapper previously tagged composer)
      const innerTagged = pEl.querySelectorAll('[data-hk-surface="composer"], [data-hk-surface="card"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="stage"]');
      for (let j = 0; j < innerTagged.length; j++) {
        const sub = innerTagged[j];
        removeAttrIfPresent(sub, 'data-hk-surface');
        removeAttrIfPresent(sub, 'data-hk-frost');
        removeAttrIfPresent(sub, 'data-hk-prose-mega');
        removeAttrIfPresent(sub, 'data-hk-pad');
        removeAttrIfPresent(sub, 'data-hk-pos-rel');
        removeAttrIfPresent(sub, 'data-hk-z0');
      }
      const innerTableWraps = pEl.querySelectorAll('[data-hk-table-wrap]');
      for (let j = 0; j < innerTableWraps.length; j++) {
        removeAttrIfPresent(innerTableWraps[j], 'data-hk-table-wrap');
      }
      setAttrIfChanged(pEl, 'data-hk-surface', 'prompt');
      ensurePositionedForBefore(pEl, pst);
      clearMiss(pEl);
      if (pEl.getAttribute('data-hk-pad') !== '1' && (parseFloat(pst.paddingLeft) < 10 || parseFloat(pst.paddingTop) < 8)) {
        setAttrIfChanged(pEl, 'data-hk-pad', '1');
      }
      tagPromptRows(pEl);
    }
    if (promptRoots.length > 0) sanitizeChatGlassAncestors();
  }

  const INLINE_COMMENT_PLACEHOLDER_RE =
    /留下评论|写下评论|添加评[论注]|添加注[释解]|添加批注|输入评论|输入注[释解]|输入批注|添加回复|输入回复|回复评论|编辑评论|leave\s+a?\s*comment|add\s+a?\s*(?:review\s+)?comment|write\s+a?\s*(?:comment|reply)|add\s+a?\s*(?:note|reply|annotation)|enter\s+a?\s*comment/i;
  const INLINE_COMMENT_STRONG_SUBMIT_RE =
    /^(?:添加注释|添加批注|添加评论|发表评论|提交评论|保存评论|保存注释|保存批注|add\s+(?:review\s+)?comment|post\s+comment|save\s+comment|submit\s+comment|add\s+note|add\s+annotation)(?:\s|$)/i;
  const INLINE_COMMENT_SOFT_SUBMIT_RE =
    /^(?:评论|回复|保存|comment|reply|save)(?:\s|$)/i;
  const INLINE_COMMENT_CANCEL_RE =
    /^(?:取消|cancel)(?:\s|$)/i;
  const CODE_EDITOR_SKIP_SEL = '.monaco-editor, .cm-editor, .CodeMirror';

  function isCodeEditorInput(inp) {
    if (!inp || inp.nodeType !== 1) return false;
    if (inp.classList && inp.classList.contains('xterm-helper-textarea')) return true;
    return Boolean(inp.closest && inp.closest(CODE_EDITOR_SKIP_SEL));
  }

  function isInsidePointerEventsNone(el) {
    let cur = el ? el.parentElement : null;
    for (let d = 0; d < 6 && cur && cur !== document.body; d++, cur = cur.parentElement) {
      if (cur.getAttribute('data-hk-app-root') === '1') break;
      if (getComputedStyle(cur).pointerEvents === 'none') return true;
    }
    return false;
  }

  function hasViewerPaneHeaderTabs(el) {
    if (!el || el.nodeType !== 1 || !el.querySelectorAll) return false;
    const elRect = el.getBoundingClientRect();
    if (!elRect || elRect.width < 120 || elRect.height < 40) return false;
    const topBandBottom = elRect.top + 120;
    const tabs = el.querySelectorAll('button, [role="tab"]');
    const previewTops = [];
    const rawTops = [];
    const lim = Math.min(tabs.length, 40);
    for (let i = 0; i < lim; i++) {
      const t = tabs[i];
      const lbl = normalizeBtnLabel(t);
      if (!lbl || lbl.length > 24) continue;
      const isPrev = /^(?:预览|preview)$/i.test(lbl);
      const isRaw = !isPrev && /^(?:原始数据|源码|源代码|raw|source|diff|code)$/i.test(lbl);
      if (!isPrev && !isRaw) continue;
      const br = t.getBoundingClientRect();
      if (!br || br.width < 12 || br.height < 12 || br.top > topBandBottom) continue;
      if (isPrev) previewTops.push(br.top);
      else rawTops.push(br.top);
      for (let pi = 0; pi < previewTops.length; pi++) {
        for (let ri = 0; ri < rawTops.length; ri++) {
          if (Math.abs(previewTops[pi] - rawTops[ri]) <= 32) return true;
        }
      }
    }
    return false;
  }

  function isInsideViewerPaneContext(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest && el.closest('[data-hk-surface="composer"]')) return false;
    const mainChatColEl = layoutAnchors.mainChatColEl;
    if (mainChatColEl && (el === mainChatColEl || mainChatColEl.contains(el))) return false;
    const pane = el.closest ? el.closest('[data-hk-surface="pane"]') : null;
    if (pane) {
      if (pane.getAttribute('data-hk-chat-pane') === '1') return false;
      if (hasViewerPaneHeaderTabs(pane)) return true;
      if (pane.querySelector(CODE_EDITOR_SKIP_SEL + ', [class*="diff-view"], .markdown-body, [class*="prose"]')) return true;
      return false;
    }
    const sbEl = layoutAnchors.sidebarEl;
    let cur = el.parentElement;
    for (let d = 0; d < 10 && cur && cur !== document.body; d++, cur = cur.parentElement) {
      if (cur.getAttribute('data-hk-app-root') === '1' || cur.tagName === 'MAIN') break;
      if (cur.hasAttribute('data-panel-group')) break;
      if (sbEl && cur.contains(sbEl)) break;
      if (mainChatColEl && cur.contains(mainChatColEl)) break;
      const childPane = cur.querySelector ? cur.querySelector('[data-hk-surface="pane"]') : null;
      if (childPane && !childPane.contains(el)) break;
      const r = cur.getBoundingClientRect();
      if (r.width >= 260 && r.height >= 260 && hasViewerPaneHeaderTabs(cur)) return true;
      if (cur.hasAttribute('data-panel') || cur.hasAttribute('data-panel-id')) break;
    }
    return false;
  }

  function isCommentStopBoundary(cur, st, rect, vw, vh) {
    if (!cur || cur === document.body || cur === document.documentElement) return true;
    if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) return true;
    if (cur.tagName === 'MAIN' || cur.tagName === 'ASIDE' || cur.hasAttribute('data-hk-app-root')) return true;
    if (cur.hasAttribute('data-panel') || cur.hasAttribute('data-panel-id')) return true;
    const surf = cur.getAttribute('data-hk-surface');
    if (
      MODAL_SURFACES.has(surf) ||
      surf === 'sidebar' || surf === 'pane' || surf === 'pane-inner' ||
      surf === 'chrome' || surf === 'page-header' || surf === 'prompt' ||
      surf === 'queue' || surf === 'ai-prose' || surf === 'bubble'
    ) {
      return true;
    }
    if (isFullscreenModal(cur, vw, vh)) return true;
    if (rect.width > 780 || rect.height > 460) return true;
    if (isScrollableY(st) && rect.height > 320) return true;
    if (cur.matches && cur.matches('[class*="prose"], .markdown-body')) return true;
    if (cur.querySelector && cur.querySelector('h1, h2, table, [class*="prose"], .markdown-body')) return true;
    return false;
  }

  function findInlineCommentCard(inp, vw, vh) {
    if (!inp || inp.nodeType !== 1 || !inp.isConnected) return null;
    if (HK_OWN_IDS.has(inp.id) || (stageEl && stageEl.contains(inp))) return null;
    if (isCodeEditorInput(inp)) return null;
    if (isFullscreenModal(inp, vw, vh)) return null;
    if (inp.closest && inp.closest('[aria-modal="true"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="prompt"], [data-hk-surface="sidebar"], [data-hk-surface="page-header"], [data-testid="builtin-browser-pane"]')) {
      return null;
    }
    const ir = inp.getBoundingClientRect();
    if (!ir || ir.width < 30 || ir.height < 16) return null;

    const ph =
      (inp.getAttribute('placeholder') || '') + ' ' +
      (inp.getAttribute('aria-label') || '') + ' ' +
      (inp.getAttribute('data-placeholder') || '');
    const hasPlaceholderMatch = INLINE_COMMENT_PLACEHOLDER_RE.test(ph);
    const inViewerContext = isInsideViewerPaneContext(inp);
    const inDialog = Boolean(inp.closest && inp.closest('[role="dialog"]'));
    const paneAnc = inp.closest ? inp.closest('[data-hk-surface="pane"]') : null;
    const paneRect = paneAnc ? paneAnc.getBoundingClientRect() : null;

    let lcaCard = null;
    let lcaRect = null;
    let firstVisualBox = null;
    let firstVisualRect = null;
    let matchedSignal = hasPlaceholderMatch;

    let cur = inp.parentElement;
    for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
      const cr = cur.getBoundingClientRect();
      const cst = getComputedStyle(cur);
      if (isCommentStopBoundary(cur, cst, cr, vw, vh)) break;

      const hasBox =
        cur.getAttribute('data-hk-surface') === 'comment' ||
        hasVisibleBorder(cst) ||
        (parseFloat(cst.borderRadius) || 0) >= 6 ||
        parseDarkOpaqueBg(cst.backgroundColor) ||
        parseSubtleDarkBg(cst.backgroundColor) ||
        (cst.boxShadow && cst.boxShadow !== 'none');

      if (!firstVisualBox && hasBox && cr.width >= 160 && cr.height >= 48) {
        firstVisualBox = cur;
        firstVisualRect = cr;
      }

      const btns = cur.querySelectorAll('button, [role="button"]');
      let hasStrongSubmit = false;
      let hasSoftSubmit = false;
      let hasCancel = false;
      const bLim = Math.min(btns.length, 16);
      for (let b = 0; b < bLim; b++) {
        const lbl = normalizeBtnLabel(btns[b]);
        if (!lbl || lbl.length > 28) continue;
        if (INLINE_COMMENT_STRONG_SUBMIT_RE.test(lbl)) hasStrongSubmit = true;
        if (INLINE_COMMENT_SOFT_SUBMIT_RE.test(lbl)) hasSoftSubmit = true;
        if (INLINE_COMMENT_CANCEL_RE.test(lbl)) hasCancel = true;
      }

      const isFloatingMidPane = Boolean(
        (cst.position === 'absolute' || cst.position === 'fixed') &&
        paneRect &&
        cr.bottom < paneRect.bottom - 90
      );
      const hasActionPair =
        hasStrongSubmit ||
        (!inDialog && hasCancel && hasSoftSubmit) ||
        (hasCancel && (inViewerContext || (!inDialog && isFloatingMidPane) || hasPlaceholderMatch));

      if (hasActionPair) {
        matchedSignal = true;
        lcaCard = cur;
        lcaRect = cr;
        break;
      }
    }

    if (!matchedSignal) return null;

    let chosen = lcaCard || firstVisualBox;
    let chosenRect = lcaRect || firstVisualRect;
    if (!chosen) return null;

    let parent = chosen.parentElement;
    for (let up = 0; up < 2 && parent && parent !== document.body; up++, parent = parent.parentElement) {
      const pr = parent.getBoundingClientRect();
      const pst = getComputedStyle(parent);
      if (isCommentStopBoundary(parent, pst, pr, vw, vh)) break;
      const tight =
        pr.width <= chosenRect.width + 36 &&
        pr.height <= chosenRect.height + 48 &&
        (
          parent.children.length === 1 ||
          hasVisibleBorder(pst) ||
          (parseFloat(pst.borderRadius) || 0) >= 6 ||
          parseDarkOpaqueBg(pst.backgroundColor) ||
          (pst.boxShadow && pst.boxShadow !== 'none')
        );
      if (!tight) break;
      const parentHasVisual =
        parent.getAttribute('data-hk-surface') === 'comment' ||
        hasVisibleBorder(pst) ||
        (parseFloat(pst.borderRadius) || 0) >= 6 ||
        parseDarkOpaqueBg(pst.backgroundColor) ||
        (pst.boxShadow && pst.boxShadow !== 'none');
      if (parentHasVisual) {
        chosen = parent;
        chosenRect = pr;
      } else {
        break;
      }
    }

    if (chosenRect.width < 160 || chosenRect.height < 48) return null;
    return chosen;
  }

  function tagCommentInner(cardEl) {
    if (!cardEl || cardEl.nodeType !== 1 || !cardEl.querySelectorAll) return;
    const nodes = cardEl.querySelectorAll('div, form, section');
    const lim = Math.min(nodes.length, 48);
    for (let i = 0; i < lim; i++) {
      const child = nodes[i];
      if (!child || child === cardEl) continue;
      if (child.matches('button, [role="button"], a, input, textarea, select, pre, code, img, svg, [contenteditable="true"], [role="textbox"]')) continue;
      if (child.closest && child.closest('button, [role="button"], a, pre, code')) continue;
      const prev = child.getAttribute('data-hk-surface');
      if (prev && prev !== 'comment-inner') continue;
      const cst = getComputedStyle(child);
      if (prev === 'comment-inner' || parseDarkOpaqueBg(cst.backgroundColor)) {
        setAttrIfChanged(child, 'data-hk-surface', 'comment-inner');
      }
    }
  }

  function stampCommentCard(cardEl) {
    if (!cardEl || cardEl.nodeType !== 1 || !cardEl.isConnected) return;
    removeAttrIfPresent(cardEl, 'data-hk-pos-rel');
    removeAttrIfPresent(cardEl, 'data-hk-z0');
    removeAttrIfPresent(cardEl, 'data-hk-composer-wrap');
    removeAttrIfPresent(cardEl, 'data-hk-tooltip');
    setAttrIfChanged(cardEl, 'data-hk-surface', 'comment');
    clearMiss(cardEl);
    const staleInner = cardEl.querySelectorAll('[data-hk-surface="composer"], [data-hk-surface="popover"], [data-hk-surface="popover-inner"], [data-hk-surface="stage"], [data-hk-surface="card"], [data-hk-surface="bubble"], [data-hk-surface="ai-prose"], [data-hk-composer-wrap]');
    for (let i = 0; i < staleInner.length; i++) {
      const sub = staleInner[i];
      const s = sub.getAttribute('data-hk-surface');
      if (s && s !== 'comment-inner') removeAttrIfPresent(sub, 'data-hk-surface');
      removeAttrIfPresent(sub, 'data-hk-pos-rel');
      removeAttrIfPresent(sub, 'data-hk-z0');
      removeAttrIfPresent(sub, 'data-hk-frost');
      removeAttrIfPresent(sub, 'data-hk-pad');
      removeAttrIfPresent(sub, 'data-hk-composer-wrap');
    }
    tagCommentInner(cardEl);
  }

  function hasChatComposerDescendant(el) {
    if (!el || el.nodeType !== 1 || !el.querySelector) return false;
    if (isTakeoverPromptEl(el)) return false;
    if (el.querySelector('[data-hk-surface="composer"], [data-hk-surface="queue"], [data-hk-surface="prompt"]')) {
      return true;
    }
    const rawInputs = el.querySelectorAll('textarea, [contenteditable="true"]');
    for (let i = 0; i < rawInputs.length; i++) {
      const inp = rawInputs[i];
      if (isCodeEditorInput(inp)) continue;
      if (inp.closest && inp.closest('[data-hk-surface="comment"], [data-hk-surface="popover"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-testid="builtin-browser-pane"], [data-hk-surface="prompt"], ' + TAKEOVER_PROMPT_SEL)) {
        continue;
      }
      return true;
    }
    return false;
  }

  function hasTopSearchInput(el, topChromeBottom) {
    const topInp = el.querySelector('input[type="text"], input[type="search"], input[type="url"], input:not([type])');
    if (!topInp) return false;
    const ir = topInp.getBoundingClientRect();
    return ir.width >= 80 && ir.height >= 20 && ir.height <= 64 && ir.top <= topChromeBottom + 160;
  }

  function elementClassName(el) {
    if (!el) return '';
    if (typeof el.className === 'string') return el.className;
    return el.className && el.className.baseVal ? el.className.baseVal : '';
  }

  function isPanelLikeElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'ASIDE') return true;
    if (el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id')) return true;
    const surf = el.getAttribute('data-hk-surface');
    if (surf === 'pane' || surf === 'pane-inner' || surf === 'sidebar' || surf === 'sidebar-inner') return true;
    const cls = elementClassName(el);
    return /(?:^|[\s_-])(sidebar|side-bar|pane|panel|drawer|inspector|subagent|right-rail|right-panel)(?:$|[\s_-])/i.test(cls);
  }

  // Immediate layout wrappers are observed for rect.left shifts as well as width
  // changes. Keep this bounded: pane decorations never need to walk the whole tree.
  function collectLayoutParents(el, maxDepth) {
    const parents = [];
    let cur = el ? el.parentElement : null;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < maxDepth) {
      if (!HK_OWN_IDS.has(cur.id) && !(stageEl && stageEl.contains(cur))) parents.push(cur);
      cur = cur.parentElement;
      depth++;
    }
    return parents;
  }

  // Animating `overflow: hidden/clip` wrappers can be much narrower than a fixed
  // width inner pane. Cache the clip chain so the rAF geometry pass stays cheap.
  function collectClipAncestors(el) {
    const clips = [];
    let cur = el ? el.parentElement : null;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 10) {
      const st = getComputedStyle(cur);
      if (
        st.overflowX === 'hidden' || st.overflowX === 'clip' ||
        st.overflowY === 'hidden' || st.overflowY === 'clip'
      ) {
        clips.push(cur);
      }
      cur = cur.parentElement;
      depth++;
    }
    return clips;
  }

  function makeRightPaneEntry(el) {
    return {
      el,
      clipChain: collectClipAncestors(el),
      wrappers: collectLayoutParents(el, 2),
    };
  }

  function getPaneVisibleLeft(el, clipChain, vw) {
    if (!el || !el.isConnected) return vw;
    const r = el.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) return vw;
    let left = r.left;
    let right = r.right;
    let top = r.top;
    let bottom = r.bottom;
    if (clipChain) {
      for (let i = 0; i < clipChain.length; i++) {
        const clipEl = clipChain[i];
        if (!clipEl || !clipEl.isConnected) continue;
        const cr = clipEl.getBoundingClientRect();
        if (cr.width <= 0 || cr.height <= 0) return vw;
        if (cr.left > left) left = cr.left;
        if (cr.right < right) right = cr.right;
        if (cr.top > top) top = cr.top;
        if (cr.bottom < bottom) bottom = cr.bottom;
        if (right - left < 0.5 || bottom - top < 0.5) return vw;
      }
    }
    if (left >= vw - 0.5 || right <= 0) return vw;
    return left < 0 ? 0 : left;
  }

  function resolveMainChatCol(mainComposerEl, sidebarRight, rightPaneLeft, vw, vh) {
    if (!mainComposerEl || !mainComposerEl.isConnected) return null;
    const hasSideAnchor = sidebarRight > 0 || rightPaneLeft < vw - 1;
    const maxRight = rightPaneLeft < vw - 1 ? rightPaneLeft + 64 : vw;
    const sbEl = layoutAnchors.sidebarEl || (lastKnownSidebarEl && lastKnownSidebarEl.isConnected ? lastKnownSidebarEl : null);
    let cur = mainComposerEl;
    let best = null;
    for (let depth = 0; depth < 14 && cur && cur !== document.body && cur !== document.documentElement; depth++, cur = cur.parentElement) {
      if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) break;
      if (cur.getAttribute('data-hk-app-root') === '1' || cur.id === 'root' || cur.id === 'app' || cur.hasAttribute('data-panel-group')) break;
      if (sbEl && sbEl.isConnected && cur.contains(sbEl)) break;
      if (cur.querySelector && cur.querySelector('[data-hk-surface="chrome"]')) break;
      const r = cur.getBoundingClientRect();
      if (hasSideAnchor && r.width > vw * 0.9) break;
      if (!hasSideAnchor && r.width > vw + 2) break;
      if (rightPaneLeft < vw - 1 && r.right > rightPaneLeft + 64) break;
      if (
        r.height >= vh * 0.45 &&
        r.width >= 240 &&
        r.left >= sidebarRight - 24 &&
        r.right <= maxRight + 64
      ) {
        best = cur;
      }
    }
    return best;
  }

  function isLargeLayoutMutationTarget(el, vh) {
    if (!el || el.nodeType !== 1) return false;
    const r = el.getBoundingClientRect();
    if (r.height >= vh * 0.35 && r.width >= 80) return true;
    if (isPanelLikeElement(el) && r.height >= vh * 0.18) return true;
    // Layout-sized wrapper immediately around a panel marker (e.g. an animating
    // clip shell with width: 0 during the closed state).
    if (r.height >= vh * 0.30 && r.width >= 40) {
      let p = el.parentElement;
      for (let depth = 0; depth < 2 && p; depth++, p = p.parentElement) {
        if (isPanelLikeElement(p)) return true;
      }
    }
    return false;
  }

  function isLayoutSizedTransitionTarget(el, vh) {
    if (!el || el.nodeType !== 1) return false;
    const r = el.getBoundingClientRect();
    if (r.height >= vh * 0.30 && r.width >= 80) return true;
    const vw = window.innerWidth || 1920;
    if (r.height >= vh * 0.35 && r.right >= vw - 40 && r.left >= vw * 0.25) return true;
    return isPanelLikeElement(el) && (r.height >= vh * 0.18 || r.width >= 160);
  }

  const LAYOUT_TRANSITION_PROPS = new Set([
    'all', 'width', 'min-width', 'max-width', 'flex-basis', 'flex-grow', 'flex',
    'transform', 'left', 'right', 'margin-left', 'margin-right', 'grid-template-columns',
  ]);

  function isCenterChatContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    const surf = el.getAttribute('data-hk-surface');
    if (
      surf === 'stage' || surf === 'ai-prose' || surf === 'bubble' ||
      surf === 'composer' || surf === 'card' || surf === 'queue' || surf === 'prompt'
    ) {
      return true;
    }
    const mainChatColEl = layoutAnchors.mainChatColEl;
    if (mainChatColEl && mainChatColEl.isConnected) {
      if (el === mainChatColEl || el.contains(mainChatColEl)) return true;
      if (mainChatColEl.contains(el)) {
        const pos = getComputedStyle(el).position;
        if (pos !== 'fixed' && !(pos === 'absolute' && (el.tagName === 'ASIDE' || el.hasAttribute('data-panel') || hasViewerPaneHeaderTabs(el)))) {
          return true;
        }
      }
    }
    const mainComposerEl = getCachedMainComposerEl();
    if (mainComposerEl && (el === mainComposerEl || el.contains(mainComposerEl))) return true;
    return false;
  }

  function isVerifiedMaximizedChatPane(el, st, curSurf, mainComposerEl) {
    if (!el || !st || st.pointerEvents === 'none') return false;
    if (el.getAttribute('data-hk-app-root') === '1' || el.id === 'root' || el.id === 'app') return false;
    if (mainComposerEl && (el === mainComposerEl || el.contains(mainComposerEl) || mainComposerEl.contains(el))) {
      return false;
    }
    const mainChatColEl = layoutAnchors.mainChatColEl;
    if (
      mainChatColEl &&
      mainChatColEl.isConnected &&
      (el === mainChatColEl || el.contains(mainChatColEl) || (mainChatColEl.contains(el) && st.position !== 'fixed'))
    ) {
      return false;
    }
    const hasOwnChatIdentity = el.getAttribute('data-hk-chat-pane') === '1' || hasChatComposerDescendant(el);
    if (!hasOwnChatIdentity) return false;

    // Path 1: In-place maximize of a pane already verified as a right-side pane.
    if (curSurf === 'pane' || knownRightPaneEls.has(el)) return true;

    // Path 2: Freshly mounted / reparented dark-opaque maximized side-chat overlay
    // physically covering a distinct, visibly rendered center main chat composer.
    if (mainComposerEl && mainComposerEl.isConnected && parseDarkOpaqueBg(st.backgroundColor)) {
      const compRect = mainComposerEl.getBoundingClientRect();
      if (compRect.width >= 100 && compRect.height >= 32) {
        const elRect = el.getBoundingClientRect();
        if (
          elRect.bottom > compRect.top + 40 &&
          elRect.top <= compRect.bottom &&
          elRect.left <= compRect.right &&
          elRect.right >= compRect.left
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function hasMaximizedPaneIdentity(el, st, curSurf, mainComposerEl, hasEmbeddedFrame) {
    if (!el || !st) return false;
    // HARD GUARD: a pointer-events:none overlay layer (e.g. z-20 floating portal host
    // painted ABOVE a z-10 maximized right pane) must NEVER be classified as a pane!
    if (st.pointerEvents === 'none') return false;
    if (el.getAttribute('data-hk-app-root') === '1' || el.id === 'root' || el.id === 'app') return false;
    if (mainComposerEl && (el === mainComposerEl || el.contains(mainComposerEl))) return false;
    const hasViewerTabs = hasViewerPaneHeaderTabs(el);
    const mainChatColEl = layoutAnchors.mainChatColEl;
    if (
      mainChatColEl &&
      mainChatColEl.isConnected &&
      mainChatColEl.contains(el) &&
      st.position !== 'fixed' &&
      !hasViewerTabs
    ) {
      return false;
    }
    // Reject a swapped center message-feed container stacked ABOVE a persistent bottom composer
    if (mainComposerEl && mainComposerEl.isConnected && !hasViewerTabs) {
      const compRect = mainComposerEl.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      if (compRect.height > 0 && elRect.bottom <= compRect.top + 40) return false;
    }
    const isVerifiedMaxChat = isVerifiedMaximizedChatPane(el, st, curSurf, mainComposerEl);
    // Never classify a center chat column / feed panel as a maximized right pane even if
    // it carries [data-panel] while mainComposerEl/mainChatColEl are temporarily unset!
    if (!isVerifiedMaxChat) {
      if (el.querySelector && el.querySelector('[data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="queue"], [data-role="assistant"], [data-role="user"]')) {
        return false;
      }
      if (!mainComposerEl && !hasViewerTabs && hasChatComposerDescendant(el)) {
        return false;
      }
    }
    // DOUBLE GUARD: a maximized pane must carry a real visible dark surface background
    // (or already be tagged `pane`) — never a transparent rgba(0,0,0,0) layout/overlay wrapper.
    const hasVisibleDarkBg =
      curSurf === 'pane' ||
      parseDarkOpaqueBg(st.backgroundColor) ||
      parseSubtleDarkBg(st.backgroundColor);
    if (!hasVisibleDarkBg) return false;

    if (curSurf === 'pane' || isVerifiedMaxChat) return true;
    if (el.tagName === 'ASIDE' || el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id')) return true;
    if (hasEmbeddedFrame || Boolean(el.querySelector('[data-testid="builtin-browser-pane"]'))) return true;
    // Freshly mounted maximized file / Markdown / code / diff viewer pane
    if (
      parseDarkOpaqueBg(st.backgroundColor) &&
      (hasViewerTabs || Boolean(el.querySelector('[data-hk-surface="comment"], ' + CODE_EDITOR_SKIP_SEL)))
    ) return true;
    // Freshly mounted maximized right pane (e.g. Antigravity's bg-[var(--shell-canvas)]):
    // dark opaque right-docked workspace sibling that does NOT contain the underlying main chat composer/prompt.
    const mainPromptEl = !mainComposerEl ? document.querySelector('[data-hk-surface="prompt"]') : null;
    if (mainPromptEl && (el === mainPromptEl || el.contains(mainPromptEl))) return false;
    if ((Boolean(mainComposerEl) || Boolean(mainPromptEl)) && parseDarkOpaqueBg(st.backgroundColor)) return true;
    return false;
  }

  function isRightPaneCandidate(el, vw, vh) {
    if (!el || !el.isConnected) return false;
    if (el.getAttribute('data-hk-app-root') === '1') return false;
    if (isTakeoverPromptEl(el)) return false;
    const sidebarEl = layoutAnchors.sidebarEl;
    if (el === sidebarEl || (sidebarEl && sidebarEl.contains(el))) return false;
    if (isCenterChatContainer(el)) return false;
    const surf = el.getAttribute('data-hk-surface');
    if (
      MODAL_SURFACES.has(surf) ||
      surf === 'stage' || surf === 'sidebar' || surf === 'sidebar-inner' ||
      surf === 'chrome' || surf === 'composer' || surf === 'comment' || surf === 'comment-inner' || surf === 'prompt' ||
      surf === 'ai-prose' || surf === 'bubble' || surf === 'card' ||
      surf === 'page-header' || surf === 'popover'
    ) return false;
    if (el.closest && el.closest('[data-hk-surface="modal"], [data-hk-surface="modal-backdrop"]')) return false;
    const st = getComputedStyle(el);
    if (st.pointerEvents === 'none') return false;
    const panelLike = isPanelLikeElement(el);
    const r = el.getBoundingClientRect();
    if (r.height < vh * 0.35) return false;
    const sbRight = lastLayout.sidebarRight || 0;
    const minSideLeft = sbRight > 0 ? Math.max(0, sbRight - 8) : 0;
    const minRightLeft = Math.max(vw * 0.28, sbRight + 220);
    const mainComposerEl = getCachedMainComposerEl();
    const isMaxGeom =
      r.right >= vw - 24 &&
      r.left >= minSideLeft &&
      r.width >= 180 &&
      (r.width > vw * 0.72 || (sbRight > 0 && r.left <= sbRight + 60));
    const isVerifiedMaxChat = isMaxGeom && isVerifiedMaximizedChatPane(el, st, surf, mainComposerEl);
    // Never capture a wrapper around center chat content unless it is an explicit
    // panel-like split pane (subagent / side-chat docked right of the main composer).
    const hasChatDesc = Boolean(
      el.querySelector('[data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="queue"], [data-role="assistant"], [data-role="user"]')
    );
    if (!panelLike && !isVerifiedMaxChat && hasChatDesc) return false;
    const hasViewerTabs = hasViewerPaneHeaderTabs(el);
    const hasComposerDesc = !hasViewerTabs && hasChatComposerDescendant(el);
    // Never misclassify a freshly mounted full-width / left-aligned center chat panel
    // (when right sidebar is closed, even with [data-panel] or .chat-panel) as a right pane.
    if (!isVerifiedMaxChat && (hasChatDesc || hasComposerDesc) && (r.left < minRightLeft || r.width > vw * 0.65)) {
      return false;
    }
    const stackedAboveMainComposer = Boolean(
      mainComposerEl &&
      mainComposerEl.isConnected &&
      !hasViewerTabs &&
      (() => {
        const cr = mainComposerEl.getBoundingClientRect();
        return cr.height > 0 && r.bottom <= cr.top + 40;
      })()
    );
    if (stackedAboveMainComposer && r.left < minRightLeft) return false;
    const hasFrame = Boolean(el.querySelector('iframe, webview'));
    const hasVisibleDarkBg =
      surf === 'pane' ||
      parseDarkOpaqueBg(st.backgroundColor) ||
      parseSubtleDarkBg(st.backgroundColor);
    const isMaximizedDocked =
      ((!hasChatDesc && !hasComposerDesc) || isVerifiedMaxChat) &&
      !stackedAboveMainComposer &&
      r.right >= vw - 24 &&
      r.left >= minSideLeft &&
      r.width >= 180 &&
      hasVisibleDarkBg &&
      (
        isVerifiedMaxChat ||
        surf === 'pane' ||
        panelLike ||
        hasFrame ||
        hasViewerTabs ||
        Boolean(el.querySelector('[data-hk-surface="comment"], ' + CODE_EDITOR_SKIP_SEL))
      );
    if (!isMaximizedDocked && r.left < minRightLeft) return false;
    if (r.width < 80) {
      return panelLike && r.left >= minRightLeft && r.right >= vw - 40;
    }
    return (
      isMaximizedDocked ||
      panelLike ||
      surf === 'pane' ||
      hasFrame ||
      (r.right >= vw - 24 && r.width <= vw * 0.62)
    );
  }

  function hasLayoutTransition(st) {
    if (!st) return false;
    const durRaw = st.transitionDuration || '';
    if (!durRaw || durRaw === '0s') return false;
    const durs = durRaw.split(',');
    const props = (st.transitionProperty || 'all').split(',');
    for (let i = 0; i < props.length; i++) {
      const prop = (props[i] || '').trim().toLowerCase();
      if (!LAYOUT_TRANSITION_PROPS.has(prop)) continue;
      const rawDur = (durs[i % durs.length] || '').trim().toLowerCase();
      const num = parseFloat(rawDur);
      if (!Number.isFinite(num)) continue;
      const sec = rawDur.endsWith('ms') ? num / 1000 : num;
      if (sec > 0.02) return true;
    }
    return false;
  }

  function hasLayoutAnimation(st) {
    if (!st) return false;
    const nameRaw = st.animationName || '';
    if (!nameRaw || nameRaw === 'none') return false;
    const durRaw = st.animationDuration || '';
    if (!durRaw || durRaw === '0s') return false;
    const durs = durRaw.split(',');
    for (let i = 0; i < durs.length; i++) {
      const v = parseFloat(durs[i]);
      if (Number.isFinite(v) && v > 0.02) return true;
    }
    return false;
  }

  function hasLayoutMotion(st) {
    return hasLayoutTransition(st) || hasLayoutAnimation(st);
  }

  function recordKnownRightPane(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return;
    knownRightPaneEls.add(el);
    if (knownRightPaneEls.size > 6) {
      for (const old of knownRightPaneEls) {
        if (!old || !old.isConnected) {
          knownRightPaneEls.delete(old);
        } else if (knownRightPaneEls.size > 6) {
          knownRightPaneEls.delete(old);
          break;
        }
      }
    }
  }

  function enterPaneAnim(settleMs) {
    if (!isThemeOn()) return;
    const now = performance.now();
    if (!isPaneAnimating) {
      isPaneAnimating = true;
      paneAnimStartTs = now;
      paneAnimDeadlineTs = 0;
      setAttrIfChanged(document.documentElement, 'data-hk-pane-anim', '1');
    }
    const delay = Math.min(480, Math.max(80, Number(settleMs) || 220));
    const maxDeadline = paneAnimStartTs + 560;
    const targetDeadline = Math.min(maxDeadline, now + delay);
    if (!paneAnimEndTimer || targetDeadline > paneAnimDeadlineTs) {
      if (paneAnimEndTimer) clearTimeout(paneAnimEndTimer);
      paneAnimDeadlineTs = targetDeadline;
      paneAnimEndTimer = setTimeout(() => {
        paneAnimEndTimer = null;
        paneAnimDeadlineTs = 0;
        leavePaneAnim(true);
      }, Math.max(16, Math.round(targetDeadline - now)));
    }
    if (!paneAnimCeilingTimer) {
      paneAnimCeilingTimer = setTimeout(() => {
        paneAnimCeilingTimer = null;
        leavePaneAnim(true);
      }, 560);
    }
  }

  function leavePaneAnim(runFinalSync) {
    if (paneAnimEndTimer) {
      clearTimeout(paneAnimEndTimer);
      paneAnimEndTimer = null;
    }
    if (paneAnimCeilingTimer) {
      clearTimeout(paneAnimCeilingTimer);
      paneAnimCeilingTimer = null;
    }
    paneAnimStartTs = 0;
    paneAnimDeadlineTs = 0;
    const wasAnim = isPaneAnimating;
    isPaneAnimating = false;
    removeAttrIfPresent(document.documentElement, 'data-hk-pane-anim');
    if (wasAnim || runFinalSync) {
      syncDecorFrameGeometry(true);
    }
    if (paneAnimPendingScan || (wasAnim && runFinalSync)) {
      paneAnimPendingScan = false;
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      requestAnimationFrame(scanAndLayout);
    }
  }

  function getCachedMainComposerEl() {
    const comp = document.querySelector('[data-hk-surface="composer"]');
    if (!comp) return null;
    if (comp.closest && comp.closest('[data-hk-surface="pane"], aside')) return null;
    return comp;
  }

  function stampRightPaneFast(paneEl, paneRect, st, vw, vh, extraInnerEl) {
    if (!paneEl || paneEl.nodeType !== 1 || !paneEl.isConnected) return false;
    const prevSurf = paneEl.getAttribute('data-hk-surface');
    setAttrIfChanged(paneEl, 'data-hk-surface', 'pane');
    if (prevSurf !== 'pane') {
      paneEl.__hkNewlyStamped = true;
    }
    ensurePositionedForBefore(paneEl, st);

    const hasFrame = Boolean(paneEl.querySelector('iframe, webview'));
    if (hasFrame) setAttrIfChanged(paneEl, 'data-hk-has-iframe', '1');
    else removeAttrIfPresent(paneEl, 'data-hk-has-iframe');

    const hasChatComp = Boolean(paneEl.querySelector('[data-hk-surface="composer"]'));
    if (hasChatComp) setAttrIfChanged(paneEl, 'data-hk-chat-pane', '1');
    else removeAttrIfPresent(paneEl, 'data-hk-chat-pane');

    const sbEl = layoutAnchors.sidebarEl;
    const sbRight = lastLayout.sidebarRight || (sbEl && sbEl.isConnected ? Math.round(sbEl.getBoundingClientRect().right) : 0);
    const isMax =
      paneRect.right >= vw - 24 &&
      (paneRect.width >= vw * 0.70 || (sbRight > 0 && paneRect.left <= sbRight + 60));
    if (isMax) setAttrIfChanged(paneEl, 'data-hk-pane-max', '1');
    else removeAttrIfPresent(paneEl, 'data-hk-pane-max');

    recordKnownRightPane(paneEl);
    registerGeometryCandidate(paneEl, true);

    // Batch-read inner dark opaque wrappers so Frame 0 never shows a solid black interior
    // even while the outer pane shell is narrow mid-slide (e.g. width: 10px -> 420px).
    const pNodes = paneEl.querySelectorAll('div, section, main, aside');
    const lim = Math.min(pNodes.length, 140);
    const minInnerW = paneRect.width >= 160 ? 160 : Math.max(1, paneRect.width * 0.65);
    const innerToTag = [];
    const skipInnerSurfs = new Set(['pane-inner', 'composer', 'comment', 'comment-inner', 'page-header', 'popover', 'code']);
    for (let i = 0; i < lim; i++) {
      const pn = pNodes[i];
      const pnSurf = pn.getAttribute('data-hk-surface');
      if (skipInnerSurfs.has(pnSurf)) continue;
      if (pn.closest && pn.closest('[data-hk-surface="comment"]')) continue;
      const pr = pn.getBoundingClientRect();
      if (pr.height < vh * 0.35 || (pr.width < minInnerW && pr.width < 160)) continue;
      const pst = getComputedStyle(pn);
      if (parseDarkOpaqueBg(pst.backgroundColor)) {
        innerToTag.push(pn);
      }
    }
    if (
      extraInnerEl &&
      extraInnerEl !== paneEl &&
      extraInnerEl.isConnected &&
      !skipInnerSurfs.has(extraInnerEl.getAttribute('data-hk-surface')) &&
      !(extraInnerEl.closest && extraInnerEl.closest('[data-hk-surface="comment"]')) &&
      !innerToTag.includes(extraInnerEl) &&
      parseDarkOpaqueBg(getComputedStyle(extraInnerEl).backgroundColor)
    ) {
      innerToTag.push(extraInnerEl);
    }
    for (let i = 0; i < innerToTag.length; i++) {
      setAttrIfChanged(innerToTag[i], 'data-hk-surface', 'pane-inner');
    }
    if (hasFrame) {
      const frames = paneEl.querySelectorAll('iframe, webview');
      for (let i = 0; i < frames.length; i++) {
        if (frames[i].getAttribute('allowtransparency') !== 'true') {
          frames[i].setAttribute('allowtransparency', 'true');
        }
      }
    }
    return prevSurf !== 'pane' || innerToTag.length > 0;
  }

  function promoteFastRightPane(hitEl, hitRect, hitSt, minRightLeft, vw, vh, mainComposerEl, mainChatColEl, sbEl) {
    let outerEl = hitEl;
    let outerRect = hitRect;
    let outerSt = hitSt;
    let parent = outerEl ? outerEl.parentElement : null;
    for (let depth = 0; depth < 3 && parent && parent !== document.body && parent !== document.documentElement; depth++, parent = parent.parentElement) {
      if (HK_OWN_IDS.has(parent.id) || (stageEl && stageEl.contains(parent))) break;
      if (parent.getAttribute('data-hk-app-root') === '1' || parent.id === 'root' || parent.id === 'app' || parent.hasAttribute('data-panel-group')) break;
      if (sbEl && (parent === sbEl || parent.contains(sbEl))) break;
      if (mainComposerEl && (parent === mainComposerEl || parent.contains(mainComposerEl))) break;
      if (mainChatColEl && (parent === mainChatColEl || parent.contains(mainChatColEl))) break;
      const pst = getComputedStyle(parent);
      if (pst.pointerEvents === 'none') break;
      const pr = parent.getBoundingClientRect();
      if (
        pr.left >= minRightLeft &&
        pr.right >= vw - 24 &&
        pr.width >= 160 &&
        pr.width <= vw * 0.72 &&
        pr.height >= vh * 0.40
      ) {
        outerEl = parent;
        outerRect = pr;
        outerSt = pst;
      } else {
        break;
      }
    }
    return { el: outerEl, rect: outerRect, st: outerSt };
  }

  // Synchronous 0ms Frame-0 right-pane classifier (called in MO & transitionrun BEFORE
  // isOverlayCandidateNode so newly mounted or animating right panes NEVER flash native black
  // and NEVER waste ms inside classifyOverlaySubtree).
  function fastClassifyRightPane(root, vw, vh, fromTransition) {
    if (!isThemeOn() || !stageEl || !root || root.nodeType !== 1 || !root.isConnected) return null;
    if (HK_OWN_IDS.has(root.id) || root.id === 'stability-result' || stageEl.contains(root)) return null;
    if (root.getAttribute('data-hk-app-root') === '1' || root.id === 'root' || root.id === 'app') return null;
    // HARD GUARD: never hijack Radix portals, popovers, menus, tooltips, or compact/full dialogs!
    if (
      isInsideOverlay(root) ||
      hasFloatingPortalAncestor(root) ||
      isPortalWrapperOnly(root) ||
      (root.matches && root.matches(OVERLAY_FAST_SEL))
    ) return null;

    const sbEl = layoutAnchors.sidebarEl || lastKnownSidebarEl;
    if (sbEl && (root === sbEl || sbEl.contains(root))) return null;
    const mainChatColEl = layoutAnchors.mainChatColEl;
    if (mainChatColEl && (root === mainChatColEl || root.contains(mainChatColEl))) return null;
    if (root.closest && root.closest('[data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="popover"], [data-hk-surface="comment"], [data-hk-surface="sidebar"]')) {
      return null;
    }

    const mainComposerEl = getCachedMainComposerEl();
    if (mainComposerEl && (root === mainComposerEl || root.contains(mainComposerEl))) return null;

    const sbRight = lastLayout.sidebarRight || (layoutAnchors.sidebarEl && layoutAnchors.sidebarEl.isConnected ? Math.round(layoutAnchors.sidebarEl.getBoundingClientRect().right) : 0);
    const minSideLeft = sbRight > 0 ? Math.max(0, sbRight - 8) : 0;
    const minRightLeft = Math.max(vw * 0.25, sbRight + 220);
    const topChromeBottom = typeof lastLayout.topChromeBottom === 'number' ? lastLayout.topChromeBottom : 34;
    let visited = 0;
    const MAX_VISIT = 40;

    const tryCandidate = (el, depth) => {
      if (visited >= MAX_VISIT) return null;
      visited++;
      if (!el || el.nodeType !== 1 || !el.isConnected) return null;
      if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || stageEl.contains(el)) return null;
      if (el.getAttribute('data-hk-app-root') === '1' || el.id === 'root' || el.id === 'app') return null;
      if (isTakeoverPromptEl(el)) return null;
      if (
        isInsideOverlay(el) ||
        hasFloatingPortalAncestor(el) ||
        isPortalWrapperOnly(el) ||
        (el.matches && el.matches(OVERLAY_FAST_SEL))
      ) return null;
      if (mainComposerEl && (el === mainComposerEl || el.contains(mainComposerEl))) return null;
      if (mainChatColEl && (el === mainChatColEl || el.contains(mainChatColEl))) return null;

      const curSurf = el.getAttribute('data-hk-surface');
      if (
        MODAL_SURFACES.has(curSurf) ||
        curSurf === 'stage' || curSurf === 'sidebar' || curSurf === 'sidebar-inner' ||
        curSurf === 'chrome' || curSurf === 'composer' || curSurf === 'comment' || curSurf === 'comment-inner' ||
        curSurf === 'prompt' || curSurf === 'queue' || curSurf === 'ai-prose' || curSurf === 'bubble' ||
        curSurf === 'card' || curSurf === 'page-header' || curSurf === 'popover'
      ) return null;

      // Clear stale data-hk-pos-rel before measuring if the host transitioned to fixed/absolute/sticky.
      if (
        el.hasAttribute('data-hk-pos-rel') &&
        el.style &&
        (el.style.position === 'fixed' || el.style.position === 'absolute' || el.style.position === 'sticky')
      ) {
        removeAttrIfPresent(el, 'data-hk-pos-rel');
      }

      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.pointerEvents === 'none') return null;
      if (isFullscreenModal(el, vw, vh)) return null;

      const panelLike = el.tagName === 'ASIDE' || el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id');
      if (
        mainChatColEl &&
        mainChatColEl.isConnected &&
        mainChatColEl.contains(el) &&
        st.position !== 'fixed' &&
        !panelLike &&
        !hasViewerPaneHeaderTabs(el)
      ) {
        return null;
      }

      const r = el.getBoundingClientRect();
      if (r.height < vh * 0.40) return null;
      if (isCompactOverviewSurface(el, st, r, true)) return null;

      const isKnown = knownRightPaneEls.has(el);
      // Direct document.body fixed overlays lacking explicit panel/known identity are floating popovers/drawers, not panes.
      if (el.parentElement === document.body && st.position === 'fixed' && !isKnown && !panelLike) return null;
      const hasDarkBg = curSurf === 'pane' || parseDarkOpaqueBg(st.backgroundColor) || parseSubtleDarkBg(st.backgroundColor);
      const hasFrame = Boolean(el.querySelector('iframe, webview'));
      const hasTrans = fromTransition || hasLayoutMotion(st);

      const isRightEdge = r.right >= vw - 24 || (r.left >= vw - 40 && r.left <= vw + 2 && (panelLike || isKnown || hasTrans));
      const isMaximized =
        r.right >= vw - 24 &&
        r.left >= minSideLeft &&
        r.width >= 180 &&
        (r.width > vw * 0.72 || (sbRight > 0 && r.left <= sbRight + 60));
      const isVerifiedMaxChat = isMaximized && isVerifiedMaximizedChatPane(el, st, curSurf, mainComposerEl);

      // Protect center chat containers unless explicit split/panel identity holds.
      const hasChatDescendant = Boolean(
        el.querySelector('[data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="queue"], [data-role="assistant"], [data-role="user"]')
      );
      if (!panelLike && !isKnown && !hasFrame && curSurf !== 'pane' && !isVerifiedMaxChat && hasChatDescendant) {
        return null;
      }

      if (isMaximized) {
        if (!isVerifiedMaxChat && (hasChatDescendant || (!mainComposerEl && !hasViewerPaneHeaderTabs(el) && hasChatComposerDescendant(el)))) {
          return null;
        }
        if (hasMaximizedPaneIdentity(el, st, curSurf, mainComposerEl, hasFrame)) {
          stampRightPaneFast(el, r, st, vw, vh);
          return el;
        }
      } else if (isRightEdge && r.left >= minRightLeft) {
        // Normal or mid-slide right-docked pane (supports width >= 1 OR starting transition from width:0 / translateX(100%)!)
        const hasVisibleLeftBorder =
          r.width >= 160 &&
          parseFloat(st.borderLeftWidth) >= 1 &&
          st.borderLeftColor !== 'rgba(0, 0, 0, 0)' &&
          st.borderLeftColor !== 'transparent';
        const hasSearchTop = r.width >= 160 && hasTopSearchInput(el, topChromeBottom);
        const startingOpenAnim =
          hasTrans &&
          hasDarkBg &&
          (
            fromTransition ||
            isKnown ||
            panelLike ||
            (el.style && parseFloat(el.style.width) >= 160) ||
            (el.style && parseFloat(el.style.flexBasis) >= 160) ||
            /(?:^|\s)(?:open|expanded|show|w-\[|w-80|w-96)/.test(elementClassName(el))
          );
        const activeWidthOrAnim = r.width >= 1 || startingOpenAnim;
        if (
          activeWidthOrAnim &&
          (
            hasDarkBg ||
            (panelLike && (r.width >= 1 || fromTransition)) ||
            isKnown ||
            hasFrame ||
            hasVisibleLeftBorder ||
            hasSearchTop
          )
        ) {
          // If this is a transparent wrapper around an opaque pane (e.g. freshOuter -> freshPane),
          // descend into its large opaque child instead of tagging the transparent shell.
          if (!hasDarkBg && !panelLike && !hasFrame && !hasVisibleLeftBorder && !hasSearchTop && depth < 6) {
            const kids = el.children;
            for (let k = 0; k < kids.length && k < 6; k++) {
              const hit = tryCandidate(kids[k], depth + 1);
              if (hit) return hit;
            }
          }
          if (hasDarkBg || panelLike || hasFrame || isKnown || hasVisibleLeftBorder || hasSearchTop) {
            const outer = (!panelLike && r.width >= 160)
              ? promoteFastRightPane(el, r, st, minRightLeft, vw, vh, mainComposerEl, mainChatColEl, sbEl)
              : { el, rect: r, st };
            stampRightPaneFast(outer.el, outer.rect, outer.st, vw, vh, el);
            return outer.el;
          }
        }
      }

      // Transparent outer layout wrapper (like mock-fresh-max-outer or multi-level right-edge shells)
      if (!hasDarkBg && depth < 6 && r.height >= vh * 0.40 && (r.right >= vw - 24 || (r.left >= vw - 40 && r.left <= vw + 2))) {
        const kids = el.children;
        for (let k = 0; k < kids.length && k < 6; k++) {
          const hit = tryCandidate(kids[k], depth + 1);
          if (hit) return hit;
        }
      }
      return null;
    };

    return tryCandidate(root, 0);
  }

  function syncKnownRightPanesFast(vw, vh) {
    if (!isThemeOn() || !stageEl || knownRightPaneEls.size === 0) return false;
    let hitAny = false;
    for (const el of knownRightPaneEls) {
      if (!el || !el.isConnected) {
        knownRightPaneEls.delete(el);
        continue;
      }
      if (el.getAttribute('data-hk-surface') === 'pane') continue;
      if (fastClassifyRightPane(el, vw, vh, false)) hitAny = true;
    }
    return hitAny;
  }

  function registerGeometryCandidate(el, skipCandidateCheck) {
    if (!el || el.nodeType !== 1 || !isThemeOn() || !stageEl) return;
    if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return;
    if (!skipCandidateCheck) {
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      if (!isRightPaneCandidate(el, vw, vh)) return;
    }
    const list = layoutAnchors.dynamicRightPanes;
    for (let i = 0; i < list.length; i++) {
      if (list[i].el === el) {
        list[i].clipChain = collectClipAncestors(el);
        return;
      }
    }
    if (list.length >= 3) list.shift();
    list.push(makeRightPaneEntry(el));
  }

  function computeRightOpenProgress(vw, nextRight, rightOpen) {
    if (!rightOpen) return 0;
    const openW = Math.max(0, vw - nextRight);
    const refW = Math.min(460, Math.max(260, vw * 0.22));
    return Math.round(Math.min(1, openW / refW) * 1000) / 1000;
  }

  function discoverSlidingRightPaneFromChatCol(vw, vh) {
    if (!isThemeOn() || !stageEl) return false;
    if (layoutAnchors.rightPanes.length > 0 || layoutAnchors.dynamicRightPanes.length > 0) return false;
    const sbEl = layoutAnchors.sidebarEl || (lastKnownSidebarEl && lastKnownSidebarEl.isConnected ? lastKnownSidebarEl : null);
    const chatCol = layoutAnchors.mainChatColEl;
    const seen = new Set();
    const candidates = [];
    const pushCand = (el) => {
      if (!el || el.nodeType !== 1 || !el.isConnected || seen.has(el)) return;
      if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return;
      if (sbEl && (el === sbEl || sbEl.contains(el))) return;
      if (chatCol && (el === chatCol || el.contains(chatCol))) return;
      seen.add(el);
      candidates.push(el);
    };
    for (const kp of knownRightPaneEls) pushCand(kp);
    let anc = chatCol && chatCol.isConnected ? chatCol.parentElement : null;
    for (let depth = 0; depth < 5 && anc && anc !== document.body && anc !== document.documentElement; depth++, anc = anc.parentElement) {
      if (anc.getAttribute('data-hk-app-root') === '1' || anc.id === 'root' || anc.id === 'app') {
        const kids = anc.children;
        for (let i = 0; i < kids.length; i++) pushCand(kids[i]);
        break;
      }
      const kids = anc.children;
      for (let i = 0; i < kids.length; i++) pushCand(kids[i]);
    }
    const scanCandidates = (list) => {
      let hit = false;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const r = c.getBoundingClientRect();
        if (r.height >= vh * 0.35 && (r.right >= vw - 40 || (r.left >= vw - 40 && r.left <= vw + 2)) && r.left >= vw * 0.25) {
          if (fastClassifyRightPane(c, vw, vh, true)) {
            hit = true;
          } else {
            registerGeometryCandidate(c, true);
            hit = true;
          }
        }
      }
      return hit;
    };
    if (scanCandidates(candidates)) return true;
    const extraPanels = document.querySelectorAll('[data-panel], [data-panel-id], aside');
    const fallbackList = [];
    for (let i = 0; i < extraPanels.length; i++) {
      const ep = extraPanels[i];
      if (seen.has(ep)) continue;
      if (HK_OWN_IDS.has(ep.id) || stageEl.contains(ep)) continue;
      if (sbEl && (ep === sbEl || sbEl.contains(ep))) continue;
      if (chatCol && (ep === chatCol || ep.contains(chatCol))) continue;
      seen.add(ep);
      fallbackList.push(ep);
    }
    return scanCandidates(fallbackList);
  }

  /* --------------------------------------------------------------------------
   * Electron Three-Layer Native Browser-Hole Cutout Sync (z=0 WebContentsView)
   *   When a subagent drives the built-in browser or an overlay demotes the
   *   native browser WebContentsView to z=0, Electron makes hubWcv transparent
   *   and exposes the browser through active [data-browser-hole] placeholders.
   *   We punch exact evenodd clip-path cutouts in #hakimi-theme-stage and
   *   pane::before, make html/body and direct hole ancestors transparent, and
   *   track geometry changes via a lightweight dedicated ResizeObserver.
   * -------------------------------------------------------------------------- */
  const ACTIVE_BROWSER_HOLE_SEL = '[data-browser-hole]:not([data-browser-hole="false"]):not([data-browser-hole=""])';
  let hasActiveBrowserHole = false;
  let lastStageHoleClip = '';
  const trackedHolePanes = new Set();
  const trackedHoleAncestors = new Set();
  let holeRO = null;
  let holeROTargets = new Set();
  let holeRORaf = 0;

  function buildHoleClipPath(containerRect, holeRects) {
    if (!containerRect || containerRect.width < 1 || containerRect.height < 1 || !holeRects || holeRects.length === 0) {
      return '';
    }
    const cw = Math.ceil(containerRect.width);
    const ch = Math.ceil(containerRect.height);
    const parts = [];
    for (let i = 0; i < holeRects.length; i++) {
      const hr = holeRects[i];
      const x1 = Math.max(0, Math.floor(hr.left - containerRect.left));
      const y1 = Math.max(0, Math.floor(hr.top - containerRect.top));
      const x2 = Math.min(cw, Math.ceil(hr.right - containerRect.left));
      const y2 = Math.min(ch, Math.ceil(hr.bottom - containerRect.top));
      if (x2 - x1 < 2 || y2 - y1 < 2) continue;
      if (x1 <= 0 && y1 <= 0 && x2 >= cw && y2 >= ch) {
        return 'polygon(0 0, 0 0, 0 0)';
      }
      parts.push(
        x1 + 'px ' + y1 + 'px, ' +
        x2 + 'px ' + y1 + 'px, ' +
        x2 + 'px ' + y2 + 'px, ' +
        x1 + 'px ' + y2 + 'px, ' +
        x1 + 'px ' + y1 + 'px, 0 0'
      );
    }
    if (parts.length === 0) return '';
    return 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' + parts.join(', ') + ')';
  }

  function updateHoleResizeObserver(nextTargets) {
    if (typeof ResizeObserver !== 'function') return;
    if (!nextTargets || nextTargets.size === 0) {
      if (holeRO && holeROTargets.size > 0) {
        holeROTargets.forEach((el) => {
          try { holeRO.unobserve(el); } catch (_) {}
        });
        holeROTargets.clear();
      }
      return;
    }
    if (!holeRO) {
      holeRO = new ResizeObserver(() => {
        if (!isThemeOn() || !hasActiveBrowserHole) return;
        if (holeRORaf) return;
        holeRORaf = requestAnimationFrame(() => {
          holeRORaf = 0;
          syncBrowserHoleCutouts();
        });
      });
    }
    holeROTargets.forEach((el) => {
      if (!nextTargets.has(el)) {
        try { holeRO.unobserve(el); } catch (_) {}
      }
    });
    nextTargets.forEach((el) => {
      if (!holeROTargets.has(el)) {
        try { holeRO.observe(el); } catch (_) {}
      }
    });
    holeROTargets = nextTargets;
  }

  function clearBrowserHoleCutouts() {
    if (!hasActiveBrowserHole && !lastStageHoleClip && trackedHolePanes.size === 0 && trackedHoleAncestors.size === 0) {
      return;
    }
    hasActiveBrowserHole = false;
    removeAttrIfPresent(document.documentElement, 'data-hk-browser-hole');
    if (stageEl && lastStageHoleClip) {
      stageEl.style.removeProperty('--hk-stage-hole-clip');
    }
    lastStageHoleClip = '';
    trackedHolePanes.forEach((pane) => {
      if (pane && pane.isConnected) {
        removeAttrIfPresent(pane, 'data-hk-has-browser-hole');
        if (pane.style.getPropertyValue('--hk-pane-hole-clip')) {
          pane.style.removeProperty('--hk-pane-hole-clip');
        }
      }
    });
    trackedHolePanes.clear();
    trackedHoleAncestors.forEach((anc) => {
      if (anc && anc.isConnected) removeAttrIfPresent(anc, 'data-hk-hole-ancestor');
    });
    trackedHoleAncestors.clear();
    updateHoleResizeObserver(null);
  }

  function syncBrowserHoleCutouts() {
    if (!isThemeOn() || !stageEl) {
      if (hasActiveBrowserHole) clearBrowserHoleCutouts();
      return;
    }
    const rawHoles = document.querySelectorAll(ACTIVE_BROWSER_HOLE_SEL);
    if (!rawHoles || rawHoles.length === 0) {
      if (hasActiveBrowserHole) clearBrowserHoleCutouts();
      return;
    }
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    const activeHoles = [];
    const activeRects = [];
    for (let i = 0; i < rawHoles.length; i++) {
      const el = rawHoles[i];
      if (!el || !el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (!r || r.width < 2 || r.height < 2) continue;
      if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      activeHoles.push(el);
      activeRects.push(r);
    }
    if (activeHoles.length === 0) {
      if (hasActiveBrowserHole) clearBrowserHoleCutouts();
      return;
    }

    hasActiveBrowserHole = true;
    setAttrIfChanged(document.documentElement, 'data-hk-browser-hole', '1');

    const stageRect = stageEl.getBoundingClientRect();
    const nextStageClip = buildHoleClipPath(stageRect, activeRects);
    if (nextStageClip !== lastStageHoleClip) {
      lastStageHoleClip = nextStageClip;
      if (nextStageClip) stageEl.style.setProperty('--hk-stage-hole-clip', nextStageClip);
      else stageEl.style.removeProperty('--hk-stage-hole-clip');
    }

    const paneToHoleRects = new Map();
    const nextAncestors = new Set();
    const nextROTargets = new Set();
    for (let i = 0; i < activeHoles.length; i++) {
      const hole = activeHoles[i];
      const hr = activeRects[i];
      nextROTargets.add(hole);
      const pane = hole.closest ? hole.closest('[data-hk-surface="pane"]') : null;
      if (pane) {
        nextROTargets.add(pane);
        let list = paneToHoleRects.get(pane);
        if (!list) {
          list = [];
          paneToHoleRects.set(pane, list);
        }
        list.push(hr);
      }
      let cur = hole.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (cur !== pane && cur !== stageEl && !HK_OWN_IDS.has(cur.id)) {
          nextAncestors.add(cur);
        }
        cur = cur.parentElement;
      }
    }

    trackedHolePanes.forEach((oldPane) => {
      if (!paneToHoleRects.has(oldPane)) {
        if (oldPane && oldPane.isConnected) {
          removeAttrIfPresent(oldPane, 'data-hk-has-browser-hole');
          if (oldPane.style.getPropertyValue('--hk-pane-hole-clip')) {
            oldPane.style.removeProperty('--hk-pane-hole-clip');
          }
        }
        trackedHolePanes.delete(oldPane);
      }
    });
    paneToHoleRects.forEach((rects, pane) => {
      setAttrIfChanged(pane, 'data-hk-has-browser-hole', '1');
      const clip = buildHoleClipPath(pane.getBoundingClientRect(), rects);
      if (clip) {
        if (pane.style.getPropertyValue('--hk-pane-hole-clip') !== clip) {
          pane.style.setProperty('--hk-pane-hole-clip', clip);
        }
      } else if (pane.style.getPropertyValue('--hk-pane-hole-clip')) {
        pane.style.removeProperty('--hk-pane-hole-clip');
      }
      trackedHolePanes.add(pane);
    });

    trackedHoleAncestors.forEach((oldAnc) => {
      if (!nextAncestors.has(oldAnc)) {
        if (oldAnc && oldAnc.isConnected) removeAttrIfPresent(oldAnc, 'data-hk-hole-ancestor');
        trackedHoleAncestors.delete(oldAnc);
      }
    });
    nextAncestors.forEach((anc) => {
      setAttrIfChanged(anc, 'data-hk-hole-ancestor', '1');
      trackedHoleAncestors.add(anc);
    });

    updateHoleResizeObserver(nextROTargets);
  }

  // O(1) background geometry sync: anchor rect reads + live CSS variable writes on every rAF
  // frame so the decor frame & hero track opening right panes smoothly in exact pixel lockstep.
  function syncDecorFrameGeometry(force) {
    if (!isThemeOn() || !stageEl || !decorFrameEl) return false;
    syncBrowserHoleCutouts();
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;

    let chatLeft = 0;
    const sidebarEl = layoutAnchors.sidebarEl || (lastKnownSidebarEl && lastKnownSidebarEl.isConnected ? lastKnownSidebarEl : null);
    if (sidebarEl && sidebarEl.isConnected) {
      const sr = sidebarEl.getBoundingClientRect();
      if (sr.width >= 1 && sr.height >= 1) chatLeft = sr.right;
      else if (sidebarEl === layoutAnchors.sidebarEl) layoutAnchors.sidebarEl = null;
    }
    if (chatLeft < 0) chatLeft = 0;

    let rightPaneLeft = vw;
    const roots = layoutAnchors.rightPanes;
    for (let i = 0; i < roots.length; i++) {
      const entry = roots[i];
      if (!entry || !entry.el || !entry.el.isConnected) continue;
      const left = getPaneVisibleLeft(entry.el, entry.clipChain, vw);
      if (left < rightPaneLeft) rightPaneLeft = left;
    }
    const dynamicRoots = layoutAnchors.dynamicRightPanes;
    let dynWrite = 0;
    for (let i = 0; i < dynamicRoots.length; i++) {
      const entry = dynamicRoots[i];
      if (!entry || !entry.el || !entry.el.isConnected) continue;
      dynamicRoots[dynWrite++] = entry;
      const left = getPaneVisibleLeft(entry.el, entry.clipChain, vw);
      if (left < rightPaneLeft) rightPaneLeft = left;
    }
    dynamicRoots.length = dynWrite;

    let separatorRightX = null;
    const seps = layoutAnchors.separators;
    for (let i = 0; i < seps.length; i++) {
      const sep = seps[i];
      if (!sep || !sep.isConnected) continue;
      const sr = sep.getBoundingClientRect();
      if (sr.width >= 1 && sr.width <= 20 && sr.height >= vh * 0.40 && sr.left < rightPaneLeft) {
        rightPaneLeft = sr.left;
        if (separatorRightX === null || sr.left < separatorRightX) separatorRightX = sr.left;
      }
    }
    if (rightPaneLeft < 0) rightPaneLeft = 0;

    const nextLeft = Math.round(chatLeft);
    const nextRight = Math.round(rightPaneLeft);
    const nextWidth = Math.max(240, nextRight - nextLeft);
    const rightOpen = nextRight < vw - 1;
    const nextRightOpenP = computeRightOpenProgress(vw, nextRight, rightOpen);
    const nextSep = separatorRightX === null ? null : Math.round(separatorRightX);
    const sameLayout =
      nextLeft === lastLayout.chatLeft &&
      nextRight === lastLayout.rightPaneLeft &&
      nextWidth === lastLayout.chatWidth &&
      rightOpen === Boolean(lastLayout.rightOpen) &&
      nextRightOpenP === (lastLayout.rightOpenP ?? 0) &&
      nextSep === (lastLayout.separatorRightX ?? null);
    if (sameLayout && !(force && decorFrameDirty)) {
      return false;
    }

    lastLayout.chatLeft = nextLeft;
    lastLayout.chatRight = nextRight;
    lastLayout.chatWidth = nextWidth;
    lastLayout.sidebarRight = nextLeft;
    lastLayout.rightPaneLeft = nextRight;
    lastLayout.rightOpen = rightOpen;
    lastLayout.rightOpenP = nextRightOpenP;
    lastLayout.separatorRightX = nextSep;

    decorFrameDirty = false;
    decorFrameEl.style.setProperty('--hk-chat-left', nextLeft + 'px');
    decorFrameEl.style.setProperty('--hk-chat-width', nextWidth + 'px');
    decorFrameEl.style.setProperty('--hk-right-open-p', String(nextRightOpenP));
    if (rightOpen) setAttrIfChanged(stageEl, 'data-hk-right-open', '1');
    else removeAttrIfPresent(stageEl, 'data-hk-right-open');
    syncToggleLayer();
    return true;
  }

  // Bounded rAF settle loop for CSS width/flex/transform transitions. It stops
  // after ~480ms or several stable frames, then settles decor geometry and runs
  // one final classification scan cleanly AFTER animation completes.
  function startGeometryTrack(durationMs, initialMoved, minHoldMs) {
    if (!isThemeOn() || !stageEl) return;
    if (typeof requestAnimationFrame !== 'function') {
      const movedSync = Boolean(initialMoved) || syncDecorFrameGeometry(true);
      if (movedSync) scheduleScan();
      return;
    }
    const token = ++geoTrackToken;
    geoTrackActive = true;
    const startedAt = performance.now();
    const duration = Math.min(600, Math.max(120, Number(durationMs) || 480));
    const settleMin = minHoldMs !== undefined ? Math.max(60, Math.min(200, Number(minHoldMs) || 140)) : 140;
    const reqStable = settleMin < 140 ? 3 : 4;
    const deadline = startedAt + duration;
    let stableFrames = 0;
    let lastKey = '';
    let moved = Boolean(initialMoved);
    let moveCount = initialMoved ? 1 : 0;
    const step = () => {
      if (token !== geoTrackToken) return;
      if (syncDecorFrameGeometry(false)) {
        moved = true;
        moveCount++;
        if (moveCount >= 2 && !isPaneAnimating && !document.documentElement.hasAttribute('data-resizing')) {
          enterPaneAnim(200);
          paneAnimPendingScan = true;
        }
      }
      const key = lastLayout.chatLeft + ':' + lastLayout.rightPaneLeft + ':' +
        lastLayout.chatWidth + ':' + (lastLayout.rightOpen ? 1 : 0);
      if (key === lastKey) stableFrames++;
      else {
        stableFrames = 0;
        lastKey = key;
      }
      const now = performance.now();
      if (now >= deadline || (stableFrames >= reqStable && now - startedAt >= settleMin)) {
        geoTrackActive = false;
        if (isPaneAnimating) {
          if (moved) paneAnimPendingScan = true;
          leavePaneAnim(moved);
        } else {
          if (syncDecorFrameGeometry(true)) moved = true;
          if (moved) scheduleScan();
        }
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let layoutRO = null;
  let roTargets = new Set();
  function syncLayoutObserver(targets) {
    if (typeof ResizeObserver !== 'function') return;
    if (!layoutRO) {
      layoutRO = new ResizeObserver((entries) => {
        let dirty = false;
        let hasAnimatedTarget = false;
        let maxDeltaW = 0;
        for (let i = 0; i < entries.length; i++) {
          const ent = entries[i];
          const target = ent.target;
          if (!target || !target.isConnected) continue;
          const rect = target.getBoundingClientRect();
          const w = Math.round(rect.width);
          const l = Math.round(rect.left);
          const prevW = target.__hkLastW;
          const prevL = target.__hkLastL;
          target.__hkLastW = w;
          target.__hkLastL = l;
          if (prevW !== undefined) {
            const dw = Math.abs(w - prevW);
            const dl = Math.abs(l - prevL);
            if (dw >= 1 || dl >= 1) {
              dirty = true;
              if (dw > maxDeltaW) maxDeltaW = dw;
              if (!hasAnimatedTarget && hasLayoutMotion(getComputedStyle(target))) {
                hasAnimatedTarget = true;
              }
            }
          }
        }
        if (dirty && isThemeOn()) {
          const vw = window.innerWidth || 1920;
          const vh = window.innerHeight || 1080;
          const discoveredPane = discoverSlidingRightPaneFromChatCol(vw, vh);
          const now = performance.now();
          const isConsecutiveFrame = (now - lastLayoutRoDirtyTs) < 180;
          lastLayoutRoDirtyTs = now;
          const isMajorPaneJump = maxDeltaW >= 80;
          // Only enter programmatic pane-anim suspension for genuine multi-frame / CSS-transition
          // slides — never on a single discrete jump (e.g. display:none toggle or grid reflow).
          if ((isPaneAnimating || isConsecutiveFrame || hasAnimatedTarget || discoveredPane) && !document.documentElement.hasAttribute('data-resizing')) {
            enterPaneAnim(hasAnimatedTarget ? 260 : 200);
            paneAnimPendingScan = true;
          }
          if (discoveredPane || isMajorPaneJump) {
            syncDecorFrameGeometry(true);
            if (!geoTrackActive) startGeometryTrack(hasAnimatedTarget ? 520 : 360, true, hasAnimatedTarget ? 140 : 90);
          }
          if (!layoutRoRaf) {
            layoutRoRaf = requestAnimationFrame(() => {
              layoutRoRaf = 0;
              if (!isThemeOn()) return;
              syncDecorFrameGeometry(true);
              if (isPaneAnimating) {
                if (!geoTrackActive) startGeometryTrack(520, true);
              } else {
                scheduleScan();
              }
            });
          }
        }
      });
    }
    const nextSet = new Set(targets.filter(Boolean));
    roTargets.forEach((el) => {
      if (!nextSet.has(el)) {
        try { layoutRO.unobserve(el); } catch (_) {}
      }
    });
    nextSet.forEach((el) => {
      if (!roTargets.has(el)) {
        const rect = el.getBoundingClientRect();
        el.__hkLastW = Math.round(rect.width);
        el.__hkLastL = Math.round(rect.left);
        try { layoutRO.observe(el); } catch (_) {}
      }
    });
    roTargets = nextSet;
  }

  /* --------------------------------------------------------------------------
   * Chat Glass Ancestor Sanitizer (Chromium Backdrop Root guard)
   *   A transparent scroll / fade / React transition wrapper carrying opacity < 1,
   *   will-change: opacity|filter|backdrop-filter|mask|clip-path, a mask, filter,
   *   clip-path, isolation or blend mode becomes a Backdrop Root: ai-prose::before
   *   and composer::before then sample a flat layer and the glass turns clear.
   *   We stamp idempotent attributes whose CSS neutralizes ONLY the root trigger
   *   (never the translucent fill), and clean stale stamps on the next scan.
   * -------------------------------------------------------------------------- */
  const CHAT_GLASS_TARGET_SELECTOR = '[data-hk-surface="composer"], [data-hk-surface="queue"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"]';
  const CHAT_GLASS_EXCLUDE_SELECTOR = '[data-hk-surface="pane"], [data-hk-surface="popover"], [data-hk-surface="comment"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"]';

  const CHAT_GLASS_SKIP_LEAF_TAGS = new Set([
    'SPAN', 'SVG', 'PATH', 'G', 'CIRCLE', 'RECT', 'LINE', 'POLYLINE', 'POLYGON',
    'BUTTON', 'A', 'INPUT', 'P', 'LI', 'CODE', 'PRE', 'TD', 'TR', 'IMG',
  ]);

  function isChatGlassAncestor(node) {
    if (!node || node.nodeType !== 1) return false;
    if (HK_OWN_IDS.has(node.id) || (stageEl && stageEl.contains(node))) return false;
    if (!node.firstElementChild && CHAT_GLASS_SKIP_LEAF_TAGS.has(node.tagName)) return false;
    if (node.closest && node.closest(CHAT_GLASS_EXCLUDE_SELECTOR)) return false;
    if (layoutAnchors.mainComposerEl && layoutAnchors.mainComposerEl.isConnected && node.contains(layoutAnchors.mainComposerEl)) {
      return true;
    }
    return Boolean(node.querySelector && node.querySelector(CHAT_GLASS_TARGET_SELECTOR));
  }

  function sanitizeChatGlassAncestors() {
    if (!isThemeOn()) return;
    const targets = document.querySelectorAll(CHAT_GLASS_TARGET_SELECTOR);
    const liveAncestors = new Set();
    const toBackdropClear = [];
    const toOpacityFix = [];

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      // Frost inside an already-frosted pane / popover is a deliberate no-frost
      // zone (zero nested glass), so it must never influence ancestor stamping.
      if (target.closest(CHAT_GLASS_EXCLUDE_SELECTOR)) continue;

      let cur = target.parentElement;
      for (let depth = 0; depth < 64 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
        if (cur.nodeType !== 1) break;
        if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) break;
        // Ancestor deduplication: if already visited, every parent above it was also walked!
        if (liveAncestors.has(cur)) break;
        liveAncestors.add(cur);

        // Tiny wrappers cannot be the backdrop root that swallows the whole card.
        const rect = cur.getBoundingClientRect();
        if (rect.width < 200 || rect.height < 48) continue;

        const cs = getComputedStyle(cur);
        const hasBackdropRoot =
          (cs.backdropFilter && cs.backdropFilter !== 'none') ||
          (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none') ||
          (cs.filter && cs.filter !== 'none') ||
          (cs.maskImage && cs.maskImage !== 'none') ||
          (cs.webkitMaskImage && cs.webkitMaskImage !== 'none') ||
          (cs.clipPath && cs.clipPath !== 'none') ||
          cs.isolation === 'isolate' ||
          (cs.mixBlendMode && cs.mixBlendMode !== 'normal');
        if (hasBackdropRoot) toBackdropClear.push(cur);

        const opacity = parseFloat(cs.opacity);
        const willChange = String(cs.willChange || '');
        const opacityRoot = Number.isFinite(opacity) && opacity > 0.05 && opacity < 0.9995;
        const willChangeRoot = /opacity|filter|backdrop-filter|mask|clip-path|isolation|mix-blend-mode/i.test(willChange);
        // NEVER touch fully hidden elements (opacity <= 0.05): they are not painting.
        if (opacityRoot || willChangeRoot) toOpacityFix.push(cur);
      }
    }

    for (let i = 0; i < toBackdropClear.length; i++) {
      setAttrIfChanged(toBackdropClear[i], 'data-hk-backdrop-clear', '1');
    }
    for (let i = 0; i < toOpacityFix.length; i++) {
      setAttrIfChanged(toOpacityFix[i], 'data-hk-opacity-fix', '1');
    }

    // Clean up stale stamps on elements that are no longer chat-glass ancestors.
    const stamped = document.body
      ? document.body.querySelectorAll('[data-hk-backdrop-clear], [data-hk-opacity-fix]')
      : [];
    for (let i = 0; i < stamped.length; i++) {
      const el = stamped[i];
      if (liveAncestors.has(el)) continue;
      removeAttrIfPresent(el, 'data-hk-backdrop-clear');
      removeAttrIfPresent(el, 'data-hk-opacity-fix');
    }
  }

  function sanitizeComposerSurroundingLayers(compEl, vh, liveWraps) {
    if (!isThemeOn() || !compEl || !compEl.isConnected) return;
    if (compEl.closest && compEl.closest(CHAT_GLASS_EXCLUDE_SELECTOR)) return;
    const compRect = compEl.getBoundingClientRect();
    if (!compRect || compRect.width < 120 || compRect.height < 32) return;

    const markWrap = (el) => {
      if (!el || el.nodeType !== 1) return;
      if (HK_OWN_IDS.has(el.id) || (stageEl && stageEl.contains(el))) return;
      setAttrIfChanged(el, 'data-hk-composer-wrap', '1');
      if (liveWraps) liveWraps.add(el);
    };

    const isBackdropOverlayLike = (node, nr) => {
      if (!node || node.nodeType !== 1) return false;
      if (HK_OWN_IDS.has(node.id) || (stageEl && stageEl.contains(node))) return false;
      const surf = node.getAttribute('data-hk-surface');
      if (surf && surf !== 'stage') return false;
      if ((node.textContent || '').trim().length > 0) return false;
      if (node.matches('button, a, input, textarea, [contenteditable], [role="button"], [role="textbox"], [role="combobox"], svg')) return false;
      if (node.querySelector('button, a, input, textarea, [contenteditable], [role="button"], [role="textbox"], [role="combobox"]')) return false;
      if (!nr || nr.width < compRect.width * 0.65 || nr.height < compRect.height * 0.65) return false;
      return Math.abs(nr.left - compRect.left) <= 32 && Math.abs(nr.top - compRect.top) <= 32;
    };

    // 1. Tight composer dock/glow wrappers (1..5 levels up, even when height < 120px) + sibling backdrop plates
    let anc = compEl.parentElement;
    for (let depth = 0; depth < 5 && anc && anc !== document.body; depth++, anc = anc.parentElement) {
      if (anc.nodeType !== 1 || HK_OWN_IDS.has(anc.id) || (stageEl && stageEl.contains(anc))) break;
      if (anc.tagName === 'MAIN' || anc.tagName === 'ASIDE' || anc.hasAttribute('data-hk-app-root')) break;
      if (anc.hasAttribute('data-panel') || anc.hasAttribute('data-panel-id')) break;
      const ancSurf = anc.getAttribute('data-hk-surface');
      if (
        MODAL_SURFACES.has(ancSurf) ||
        ancSurf === 'pane' || ancSurf === 'popover' || ancSurf === 'prompt' ||
        ancSurf === 'sidebar' || ancSurf === 'queue'
      ) break;
      const ar = anc.getBoundingClientRect();
      if (
        ar.width > Math.min(1100, compRect.width + 80) ||
        ar.height > Math.min(440, compRect.height + 80)
      ) break;
      if (ar.width >= 200 && ar.height >= 48) {
        if (!ancSurf) setAttrIfChanged(anc, 'data-hk-surface', 'stage');
        markWrap(anc);
      }
      const kids = anc.children;
      for (let k = 0; k < kids.length && k < 16; k++) {
        const sib = kids[k];
        if (sib === compEl || sib.contains(compEl) || compEl.contains(sib)) continue;
        const sr = sib.getBoundingClientRect();
        if (isBackdropOverlayLike(sib, sr)) markWrap(sib);
      }
    }

    // 2. Decorative / negative-z / absolute backdrop plates mounted inside composer itself (1..2 levels deep)
    const directKids = compEl.children;
    for (let i = 0; i < directKids.length && i < 16; i++) {
      const ch = directKids[i];
      const cr = ch.getBoundingClientRect();
      const cst = getComputedStyle(ch);
      const zNum = parseInt(cst.zIndex, 10);
      const isBackLayer = cst.position === 'absolute' || cst.position === 'fixed' || (Number.isFinite(zNum) && zNum < 0);
      if (isBackLayer && isBackdropOverlayLike(ch, cr)) {
        markWrap(ch);
      }
      if (ch.children && ch.children.length > 0 && ch.children.length <= 8) {
        for (let j = 0; j < ch.children.length; j++) {
          const gch = ch.children[j];
          const gr = gch.getBoundingClientRect();
          const gst = getComputedStyle(gch);
          const gz = parseInt(gst.zIndex, 10);
          const gBack = gst.position === 'absolute' || gst.position === 'fixed' || (Number.isFinite(gz) && gz < 0);
          if (gBack && isBackdropOverlayLike(gch, gr)) {
            markWrap(gch);
          }
        }
      }
    }
  }

  /* --------------------------------------------------------------------------
   * Layer 2 Synchronous Microtask Chat Fast-Path (0ms before Frame 1 paint)
   *   Eliminates the 150ms+1rAF flash of raw dark bottom gradient fades, stage
   *   wrappers, user bubbles, composers, and semantic AI prose when switching
   *   conversations. Strictly skips streaming text/inline mutations inside
   *   already-tagged chat cards so AI token streaming stays O(1) zero-cost.
   * -------------------------------------------------------------------------- */
  const FAST_CHAT_GUARD_SEL =
    '[data-hk-surface="sidebar"], [data-hk-surface="pane"]:not([data-hk-chat-pane="1"]), [data-hk-surface="popover"], [data-hk-surface="comment"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="prompt"], [data-hk-surface="queue"], pre, code';
  const FAST_CHAT_SKIP_LEAF_TAGS = new Set([
    'SVG', 'PATH', 'G', 'CIRCLE', 'RECT', 'LINE', 'POLYLINE', 'POLYGON',
    'IMG', 'BR', 'HR', 'STYLE', 'SCRIPT', 'LINK', 'META', 'SOURCE',
  ]);
  const FAST_CHAT_INLINE_TAGS = new Set([
    'SPAN', 'A', 'B', 'I', 'EM', 'STRONG', 'SMALL', 'CODE', 'KBD', 'SAMP',
    'SUB', 'SUP', 'LABEL', 'TIME', 'MARK', 'ABBR', 'CITE', 'Q', 'S', 'U',
  ]);

  function shouldCollectFastChatRoot(added, vw, vh) {
    if (!added || added.nodeType !== 1 || !added.isConnected) return false;
    if (HK_OWN_IDS.has(added.id) || added.id === 'stability-result' || (stageEl && stageEl.contains(added))) return false;
    // Reject portal/overlay wrappers mounted directly on document.body or outside the app root
    if (added.parentElement === document.body && added.getAttribute('data-hk-app-root') !== '1') return false;
    if (added.closest && !added.closest('[data-hk-app-root="1"]')) return false;
    const tag = added.tagName;
    if (FAST_CHAT_SKIP_LEAF_TAGS.has(tag)) return false;
    if (FAST_CHAT_INLINE_TAGS.has(tag) && !added.firstElementChild) return false;
    const curSurf = added.getAttribute('data-hk-surface');
    if (MODAL_SURFACES.has(curSurf) || curSurf === 'popover' || curSurf === 'comment' || curSurf === 'comment-inner' || curSurf === 'sidebar' || curSurf === 'prompt' || curSurf === 'queue' || curSurf === 'code') return false;
    if (added.closest && added.closest(FAST_CHAT_GUARD_SEL)) return false;
    if (isInsideOverlay(added) || isPortalWrapperOnly(added)) return false;
    if (added.querySelector && added.querySelector('[data-hk-surface="popover"]')) return false;
    const w = vw || window.innerWidth || 1920;
    const h = vh || window.innerHeight || 1080;
    if (isRightPaneCandidate(added, w, h) || hasViewerPaneHeaderTabs(added)) return false;
    return true;
  }

  function fastClassifyChatSubtree(roots, vw, vh) {
    if (!isThemeOn() || !stageEl || !roots || roots.size === 0) return;

    const sidebarEl = layoutAnchors.sidebarEl || document.querySelector('[data-hk-surface="sidebar"]');
    const sidebarRight = (typeof lastLayout.sidebarRight === 'number' && lastLayout.sidebarRight >= 0)
      ? lastLayout.sidebarRight
      : (sidebarEl ? Math.round(sidebarEl.getBoundingClientRect().right) : 0);
    const chatLeft = (typeof lastLayout.chatLeft === 'number') ? lastLayout.chatLeft : sidebarRight;
    const chatRight = (typeof lastLayout.chatRight === 'number' && lastLayout.chatRight > chatLeft)
      ? lastLayout.chatRight
      : vw;
    const chatWidth = Math.max(240, chatRight - chatLeft);

    const topRoots = [];
    roots.forEach((r) => {
      if (!r || !r.isConnected) return;
      let cur = r.parentElement;
      while (cur && cur !== document.body) {
        if (roots.has(cur)) return;
        cur = cur.parentElement;
      }
      topRoots.push(r);
    });
    if (topRoots.length === 0) return;

    let stampedGlass = false;

    // 0. Detect newly mounted interactive prompt cards BEFORE fast prose/bubble stamping
    //    so Markdown-rendered question headers & choice rows never flash as ai-prose pills.
    let hasFastPromptBtn = false;
    for (let rIdx = 0; rIdx < topRoots.length && !hasFastPromptBtn; rIdx++) {
      const root = topRoots[rIdx];
      if (!root || !root.isConnected || isFullscreenModal(root, vw, vh) || isInsideOverlay(root)) continue;
      if (sidebarEl && (root === sidebarEl || sidebarEl.contains(root))) continue;
      if (root.matches && root.matches('button, [role="button"]')) {
        const lbl = normalizeBtnLabel(root);
        if (lbl && lbl.length <= 28 && PROMPT_BTN_RE.test(lbl)) {
          hasFastPromptBtn = true;
          break;
        }
      }
      if (root.querySelectorAll) {
        const rBtns = root.querySelectorAll('button, [role="button"]');
        const lim = Math.min(rBtns.length, 48);
        for (let b = 0; b < lim; b++) {
          const lbl = normalizeBtnLabel(rBtns[b]);
          if (lbl && lbl.length <= 28 && PROMPT_BTN_RE.test(lbl)) {
            hasFastPromptBtn = true;
            break;
          }
        }
      }
    }
    if (hasFastPromptBtn) {
      detectAndTagPrompts(vw, vh, sidebarEl, chatWidth);
    }

    for (let rIdx = 0; rIdx < topRoots.length; rIdx++) {
      const root = topRoots[rIdx];
      if (!root.isConnected || isFullscreenModal(root, vw, vh) || isInsideOverlay(root)) continue;
      if (sidebarEl && (root === sidebarEl || sidebarEl.contains(root))) continue;
      if (root.closest && root.closest(FAST_CHAT_GUARD_SEL)) continue;
      if (isRightPaneCandidate(root, vw, vh) || hasViewerPaneHeaderTabs(root)) continue;

      // 1. Newly mounted composer(s) (matches Pass 1B)
      const inputs = [];
      if (root.matches && root.matches('textarea:not(.xterm-helper-textarea), [contenteditable="true"]')) {
        inputs.push(root);
      }
      if (root.querySelectorAll) {
        const foundInputs = root.querySelectorAll('textarea:not(.xterm-helper-textarea), [contenteditable="true"]');
        for (let i = 0; i < foundInputs.length; i++) inputs.push(foundInputs[i]);
      }
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        if (HK_OWN_IDS.has(inp.id) || stageEl.contains(inp)) continue;
        if (isCodeEditorInput(inp)) continue;
        if (isFullscreenModal(inp, vw, vh)) continue;
        const commentCard = findInlineCommentCard(inp, vw, vh);
        if (commentCard) {
          stampCommentCard(commentCard);
          continue;
        }
        // Note: NEVER use isInsideOverlay(inp) here — Antigravity's chat composer
        // [contenteditable="true"] carries role="combobox" for @ / autocomplete!
        if (inp.closest && inp.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"], [role="menubar"], [role="listbox"], [data-radix-popper-content-wrapper], [data-radix-portal], [data-floating-ui-portal], [data-hk-surface="prompt"], [data-hk-surface="sidebar"], [data-hk-surface="popover"], [data-hk-surface="comment"], [data-hk-surface="page-header"], [data-testid="builtin-browser-pane"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], ' + TAKEOVER_PROMPT_SEL)) continue;
        const ir = inp.getBoundingClientRect();
        if (ir.width < 30 || ir.height < 16) continue;
        let cur = inp.parentElement;
        for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
          const cr = cur.getBoundingClientRect();
          const cst = getComputedStyle(cur);
          const hasBorder = parseFloat(cst.borderTopWidth) > 0 || parseFloat(cst.borderRadius) >= 10;
          if (
            hasBorder &&
            cr.height >= 48 &&
            cr.height <= 380 &&
            cr.width >= 200 &&
            cr.width <= 1040 &&
            cr.bottom > vh * 0.35
          ) {
            if (cur.getAttribute('data-hk-surface') !== 'composer') {
              cur.setAttribute('data-hk-surface', 'composer');
              stampedGlass = true;
            }
            ensurePositionedForBefore(cur, cst);
            sanitizeComposerSurroundingLayers(cur, vh);
            break;
          }
        }
      }

      // 2. Newly mounted fade / stage / bubble / code elements (matches Pass 3)
      //    For large conversation mounts (>320 descendants), cover outer wrappers (first 80)
      //    AND bottom-most visible turns (last 240) so user bubbles/code blocks are tagged before Pass 4b.
      const candidates = [root];
      if (root.querySelectorAll) {
        const desc = root.querySelectorAll('div, main, section, article, footer, header');
        if (desc.length <= 320) {
          for (let i = 0; i < desc.length; i++) candidates.push(desc[i]);
        } else {
          for (let i = 0; i < 80; i++) candidates.push(desc[i]);
          for (let i = desc.length - 240; i < desc.length; i++) candidates.push(desc[i]);
        }
      }

      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (!el || HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || stageEl.contains(el)) continue;
        if (isFullscreenModal(el, vw, vh) || isInsideOverlay(el)) continue;
        if (sidebarEl && (el === sidebarEl || sidebarEl.contains(el))) continue;

        const curSurf = el.getAttribute('data-hk-surface');
        if (
          MODAL_SURFACES.has(curSurf) ||
          curSurf === 'composer' || curSurf === 'comment' || curSurf === 'comment-inner' || curSurf === 'queue' || curSurf === 'queue-inner' ||
          curSurf === 'prompt' || curSurf === 'chrome' || curSurf === 'sidebar' ||
          curSurf === 'pane' || curSurf === 'popover' || curSurf === 'popover-inner' ||
          curSurf === 'code' || curSurf === 'ai-prose'
        ) continue;
        if (el.closest && el.closest('[data-hk-surface="comment"]')) continue;

        const rightPaneAnc = el.closest ? el.closest('[data-hk-surface="pane"]') : null;
        const inRightPane = Boolean(rightPaneAnc);
        const inRightChatPane = Boolean(rightPaneAnc && rightPaneAnc.getAttribute('data-hk-chat-pane') === '1');
        if (inRightPane && !inRightChatPane) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width < 18 || rect.height < 8) continue;
        const st = getComputedStyle(el);
        const isPositionedFloat = st.position === 'fixed' || st.position === 'absolute';

        // Floating Overview / hover popovers mounted inside #root must be promoted to
        // popover immediately at 0ms instead of ever being hijacked as chat stage/bubble.
        if (isCompactOverviewSurface(el, st, rect, true)) {
          const hasPopAnc = Boolean(el.parentElement && el.parentElement.closest('[data-hk-surface="popover"]'));
          if (!isPortalWrapperOnly(el) && (!hasPopAnc || isFloatingSubmenu(el, st, rect))) {
            stampPopoverSurface(el, st, rect);
          }
          continue;
        }
        if (isFloatingHoverCardOrTooltip(el, st, rect, sidebarRight)) {
          const hasPopAnc = Boolean(el.parentElement && el.parentElement.closest('[data-hk-surface="popover"]'));
          if (!isPortalWrapperOnly(el) && (!hasPopAnc || isFloatingSubmenu(el, st, rect))) {
            stampPopoverSurface(el, st, rect);
            if (shouldStampTooltipFlag(el, rect)) setAttrIfChanged(el, 'data-hk-tooltip', '1');
          }
          continue;
        }

        // Explicit code blocks: protect before stage/bubble
        if (isCodeBlockLike(el) && rect.width >= 80 && rect.height >= 24) {
          if (!el.closest('[data-hk-surface="code"]')) {
            setAttrIfChanged(el, 'data-hk-surface', 'code');
          }
          continue;
        }

        // Scroll-edge dark gradient fades (inline-style or non-Tailwind linear-gradient)
        if (!inRightPane && rect.width >= vw * 0.18 && rect.height <= 160 && isDarkGradientFade(st.backgroundImage)) {
          setAttrIfChanged(el, 'data-hk-surface', 'fade');
          continue;
        }

        const isDarkBg = parseDarkOpaqueBg(st.backgroundColor);
        const hasDarkFadeBg = isDarkGradientFade(st.backgroundImage);
        if (!isDarkBg && !hasDarkFadeBg) continue;

        const rad = parseFloat(st.borderRadius) || 0;
        const isExplicitUser = el.getAttribute('data-role') === 'user' || el.getAttribute('data-message-author') === 'user';
        const inChatColumn = rect.left >= chatLeft - 8 && rect.right <= chatRight + 8;

        const containsComposer = hasChatComposerDescendant(el);
        const hasInputOrFrame = containsComposer || Boolean(el.querySelector('iframe, webview'));
        const multiMsg = containsMultipleMessageGroups(el);

        const isMainChatShell = Boolean(
          layoutAnchors.mainChatColEl &&
          (el === layoutAnchors.mainChatColEl || el.contains(layoutAnchors.mainChatColEl))
        );
        const isFloatingStageExclude =
          !containsComposer &&
          !isMainChatShell &&
          rect.width <= 680 &&
          rect.height <= 760 &&
          (
            isPositionedFloat ||
            hasFloatingPortalAncestor(el) ||
            hasElevatedPositionedAncestor(el)
          );

        const isLargeChatContainer =
          !isExplicitUser &&
          !isFloatingStageExclude &&
          rect.height >= vh * 0.45 &&
          rect.width >= Math.max(260, chatWidth * 0.6);
        const isFeedOrComposerWrapper =
          !isExplicitUser &&
          !isFloatingStageExclude &&
          (
            (containsComposer && rect.width >= 200 && rect.height >= 48) ||
            (multiMsg && rect.width >= 240 && rect.height >= 120)
          );
        const isDarkGradientDock =
          !isExplicitUser &&
          !isFloatingStageExclude &&
          hasDarkFadeBg &&
          containsComposer &&
          rect.width >= Math.max(240, chatWidth * 0.45) &&
          rect.height <= 260;

        if (isLargeChatContainer || isFeedOrComposerWrapper || isDarkGradientDock) {
          setAttrIfChanged(el, 'data-hk-surface', 'stage');
          clearMiss(el);
          continue;
        }

        if (!isDarkBg) continue;

        const insideProtected = Boolean(el.closest('[data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="comment"], [data-hk-surface="queue"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="popover"]'));
        const looksLikeUserBubble = isExplicitUser || (
          inChatColumn &&
          rad >= 12 &&
          rect.width <= Math.min(820, chatWidth * 0.84) &&
          !el.querySelector('pre, table') &&
          rect.left > chatLeft + chatWidth * 0.12
        );
        const fitsCompactBubble =
          inChatColumn &&
          rad >= 12 &&
          rect.height <= 220 &&
          rect.width <= Math.min(640, chatWidth * 0.78) &&
          !el.querySelector('pre, table');
        const canBeBubble =
          !insideProtected &&
          !hasInputOrFrame &&
          !isScrollableY(st) &&
          (isExplicitUser || !isPositionedFloat) &&
          rad >= 8 &&
          rect.width >= 44 &&
          rect.width <= Math.min(960, chatWidth * 0.94) &&
          (rect.height < vh * 0.45 || isExplicitUser || looksLikeUserBubble) &&
          (looksLikeUserBubble || fitsCompactBubble);

        if (canBeBubble) {
          setAttrIfChanged(el, 'data-hk-surface', 'bubble');
          clearMiss(el);
        }
      }

      // Shared 0ms AI prose stamper (matches Pass 4 markProseSeen)
      const stampFastProse = (el, st) => {
        setAttrIfChanged(el, 'data-hk-surface', 'ai-prose');
        clearMiss(el);
        ensurePositionedForBefore(el, st);
        if (el.getAttribute('data-hk-pad') !== '1' && parseFloat(st.paddingLeft) < 8) {
          setAttrIfChanged(el, 'data-hk-pad', '1');
        }
        const proseTables = el.querySelectorAll ? el.querySelectorAll('table') : [];
        for (let t = 0; t < proseTables.length; t++) {
          let p = proseTables[t].parentElement;
          for (let d = 0; d < 4 && p && p !== el; d++, p = p.parentElement) {
            if (p.tagName === 'DIV' || p.tagName === 'SECTION') {
              setAttrIfChanged(p, 'data-hk-table-wrap', d === 0 ? 'card' : 'outer');
            }
          }
        }
        stampedGlass = true;
      };

      // 3. Newly mounted semantic AI prose containers (matches Pass 4a; tail-window when >40)
      const proseNodes = [];
      const semanticSel = '[class*="prose"], [class*="markdown"], [data-role="assistant"], [data-message-author="assistant"], article';
      if (root.matches && root.matches(semanticSel)) proseNodes.push(root);
      if (root.querySelectorAll) {
        const foundProse = root.querySelectorAll(semanticSel);
        const pStart = foundProse.length > 40 ? foundProse.length - 40 : 0;
        for (let i = pStart; i < foundProse.length; i++) proseNodes.push(foundProse[i]);
      }
      for (let i = 0; i < proseNodes.length; i++) {
        const el = proseNodes[i];
        if (!el || HK_OWN_IDS.has(el.id) || stageEl.contains(el)) continue;
        if (sidebarEl && (el === sidebarEl || sidebarEl.contains(el))) continue;
        if (el.closest && el.closest('[data-role="user"], [data-message-author="user"], header, nav')) continue;
        const pPane = el.closest ? el.closest('[data-hk-surface="pane"]') : null;
        if (pPane && pPane.getAttribute('data-hk-chat-pane') !== '1') continue;
        if (isInsideOverlay(el) || isFullscreenModal(el, vw, vh)) continue;
        if (hasProtectedSurfaceAncestor(el, false, true)) continue;
        if (el.parentElement && el.parentElement.closest('[data-hk-surface="ai-prose"]')) continue;
        const cur = el.getAttribute('data-hk-surface');
        if (cur && cur !== 'ai-prose') continue;
        if (el.querySelector('textarea, [contenteditable="true"], iframe, webview')) continue;
        const st = getComputedStyle(el);
        if (isScrollableY(st)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 90 || rect.height < 18) continue;
        const bounds = pPane
          ? (() => { const pr = pPane.getBoundingClientRect(); return { left: pr.left, right: pr.right }; })()
          : { left: chatLeft, right: chatRight };
        const padTol = el.getAttribute('data-hk-pad') === '1' ? 28 : 8;
        if (rect.left < bounds.left - padTol || rect.right > bounds.right + padTol) continue;
        if (((el.textContent || '').trim()).length < 2) continue;
        stampFastProse(el, st);
      }

      // 4. Bounded 0ms structural fallback for utility-class AI prose blocks (matches Pass 4b)
      //    Scans from bottom-most (viewport-visible on conversation switch) first with strict leaf caps.
      const mdLeafSel = 'p, ul, ol, blockquote, h1, h2, h3, table';
      const mdLeaves = [];
      if (root.matches && root.matches(mdLeafSel)) mdLeaves.push(root);
      if (root.querySelectorAll) {
        const foundLeaves = root.querySelectorAll(mdLeafSel);
        const maxCollect = 160;
        const startIdx = foundLeaves.length > maxCollect ? foundLeaves.length - maxCollect : 0;
        for (let i = foundLeaves.length - 1; i >= startIdx; i--) {
          mdLeaves.push(foundLeaves[i]);
        }
      }
      let fast4bChecks = 0;
      const FAST_4B_MAX_CHECKS = 60;
      for (let i = 0; i < mdLeaves.length && fast4bChecks < FAST_4B_MAX_CHECKS; i++) {
        const leaf = mdLeaves[i];
        if (!leaf || HK_OWN_IDS.has(leaf.id) || stageEl.contains(leaf)) continue;
        if (sidebarEl && (leaf === sidebarEl || sidebarEl.contains(leaf))) continue;
        // O(1) DOM-attribute skip once a sibling leaf has tagged the enclosing AI prose card.
        if (leaf.closest('[data-hk-surface="ai-prose"]')) continue;
        const lPane = leaf.closest ? leaf.closest('[data-hk-surface="pane"]') : null;
        if (lPane && lPane.getAttribute('data-hk-chat-pane') !== '1') continue;
        if (isInsideOverlay(leaf) || isFullscreenModal(leaf, vw, vh)) continue;
        if (hasProtectedSurfaceAncestor(leaf, false, true)) continue;
        if (leaf.closest('[data-hk-surface="bubble"], [data-hk-surface="card"], [data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="comment"], [data-hk-surface="prompt"], [data-hk-surface="popover"], [data-hk-surface="chrome"], [data-hk-surface="page-header"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-role="user"], [data-message-author="user"], header, nav, pre, ' + CODE_EDITOR_SKIP_SEL)) continue;
        let insideCodeBlock = false;
        let codeWalk = leaf;
        for (let cd = 0; cd < 4 && codeWalk && codeWalk !== document.body; cd++, codeWalk = codeWalk.parentElement) {
          if (isCodeBlockLike(codeWalk)) { insideCodeBlock = true; break; }
        }
        if (insideCodeBlock) continue;

        fast4bChecks++;
        const bounds = lPane
          ? (() => { const pr = lPane.getBoundingClientRect(); return { left: pr.left, right: pr.right, width: Math.max(200, pr.width) }; })()
          : { left: chatLeft, right: chatRight, width: chatWidth };
        const lr = leaf.getBoundingClientRect();
        if (lr.width < 60 || lr.height < 12 || lr.left < bounds.left - 8 || lr.right > bounds.right + 8) continue;
        if (lr.top < 64 && leaf.closest('[class*="titlebar"]')) continue;

        let candidate = leaf;
        let cur = leaf.parentElement;
        for (let depth = 0; depth < 4 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
          const cs = cur.getAttribute('data-hk-surface');
          if (cs === 'stage' || (cs && PROSE_PROTECTED.has(cs))) break;
          if (cur.getAttribute('data-hk-app-root') === '1' || cur.tagName === 'MAIN' || cur.tagName === 'HEADER' || cur.tagName === 'NAV') break;
          if (cur.getAttribute('data-role') === 'user' || cur.getAttribute('data-message-author') === 'user') break;
          if (isCodeBlockLike(cur)) break;
          const cst = getComputedStyle(cur);
          if (isScrollableY(cst)) break;
          if (cur.querySelector('textarea, [contenteditable="true"], iframe, webview, [data-hk-surface="bubble"], [data-hk-surface="ai-prose"], [data-role="user"], [data-message-author="user"]')) break;
          const cr = cur.getBoundingClientRect();
          if (cr.width > Math.min(960, bounds.width * 0.92) || cr.left < bounds.left - 4 || cr.right > bounds.right + 4) break;
          candidate = cur;
        }

        if (candidate.getAttribute('data-hk-surface')) continue;
        if (candidate.tagName === 'HEADER' || candidate.tagName === 'NAV') continue;
        if (candidate.getAttribute('data-role') === 'user' || candidate.getAttribute('data-message-author') === 'user') continue;
        if (isCodeBlockLike(candidate)) continue;
        if (hasProtectedSurfaceAncestor(candidate, true, true)) continue;
        if (candidate.querySelector && candidate.querySelector('textarea, [contenteditable="true"], iframe, webview, [data-role="user"], [data-message-author="user"]')) continue;
        const candSt = getComputedStyle(candidate);
        if (isScrollableY(candSt)) continue;
        // Never hijack an untagged dark rounded surface (e.g. user bubble / card) into ai-prose.
        if (parseDarkOpaqueBg(candSt.backgroundColor) && (parseFloat(candSt.borderRadius) || 0) >= 8) continue;
        const cr = candidate.getBoundingClientRect();
        if (cr.width < 80 || cr.height < 18) continue;
        if (((candidate.textContent || '').trim()).length < 2) continue;
        stampFastProse(candidate, candSt);
      }
    }

    if (stampedGlass) {
      if (isAnyScrolling() && !isRecentConvSwitch()) {
        proseFrostDeferred = true;
        scanDeferredDuringScroll = true;
      } else {
        syncProseFrostCap();
        sanitizeChatGlassAncestors();
      }
    }
  }

  function collectOverlayRoots() {
    const roots = new Set();
    if (!document.body) return roots;
    const matched = document.body.querySelectorAll(OVERLAY_FAST_SEL + ', [data-hk-surface="popover"]');
    for (let i = 0; i < matched.length; i++) {
      const m = matched[i];
      if (HK_OWN_IDS.has(m.id) || (stageEl && stageEl.contains(m))) continue;
      roots.add(m);
    }
    const bKids = document.body.children;
    for (let i = 0; i < bKids.length; i++) {
      const bk = bKids[i];
      if (
        !bk || bk.nodeType !== 1 || HK_OWN_IDS.has(bk.id) || bk.id === 'stability-result' ||
        bk.id === 'root' || bk.id === 'app' || bk.hasAttribute('data-hk-app-root') ||
        (stageEl && stageEl.contains(bk)) ||
        bk.tagName === 'SCRIPT' || bk.tagName === 'STYLE' || bk.tagName === 'LINK'
      ) continue;
      if (bk.getAttribute('data-hk-surface') === 'pane' || isPanelLikeElement(bk) || knownRightPaneEls.has(bk)) continue;
      if (getComputedStyle(bk).position === 'fixed') {
        const r = bk.getBoundingClientRect();
        const vw = window.innerWidth || 1920;
        const vh = window.innerHeight || 1080;
        if (r.height >= vh * 0.40 && r.left >= vw - 2) continue;
        roots.add(bk);
      }
    }
    return roots;
  }

  function isInsideOverlayRoot(el, overlayRootSet) {
    let cur = el;
    while (cur && cur !== document.body) {
      if (overlayRootSet.has(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  /* --------------------------------------------------------------------------
   * Main Heuristic Layout & Surface Classifier (v6.7.3 Overview Popover & Inner-Clear Fix)
   * -------------------------------------------------------------------------- */
  function scanAndLayout() {
    if (!isThemeOn() || !stageEl) return;
    scanDeferredDuringScroll = false;
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    markAppRoot(vw, vh);
    detectAndTagSettingsModals(vw, vh);

    // O(1) per-scan modal presence check: avoids thousands of ancestor climbs in Pass 1A/1C/3/4
    // when no dialog/aria-modal or fixed body-child overlay is mounted.
    scanHasPotentialModal = false;
    if (document.body) {
      if (document.body.querySelector('[role="dialog"], [aria-modal="true"], [role="alertdialog"]')) {
        scanHasPotentialModal = true;
      } else {
        const bKids = document.body.children;
        for (let k = 0; k < bKids.length; k++) {
          const bk = bKids[k];
          if (
            !bk || bk.nodeType !== 1 || HK_OWN_IDS.has(bk.id) || bk.id === 'stability-result' ||
            bk.id === 'root' || bk.id === 'app' || bk.hasAttribute('data-hk-app-root') ||
            bk.tagName === 'SCRIPT' || bk.tagName === 'STYLE' || bk.tagName === 'LINK'
          ) continue;
          if (getComputedStyle(bk).position === 'fixed') {
            scanHasPotentialModal = true;
            break;
          }
        }
      }
    }
    const isModalFast = (el) => (scanHasPotentialModal ? isFullscreenModal(el, vw, vh) : false);
    const overlayRootSet = collectOverlayRoots();
    const isOverlayFast = (el) => (overlayRootSet.size > 0 ? isInsideOverlayRoot(el, overlayRootSet) : false);

    let sidebarRight = 0;
    let topChromeBottom = 34;
    let rightPaneLeft = vw;
    let sidebarEl = null;
    let sidebarHeight = 0;
    let separatorRightX = null;
    const rightPanes = [];
    const separatorEls = [];

    const nodes = document.body
      ? document.body.querySelectorAll('div, main, section, aside, nav, header, footer, article, button, form, pre')
      : [];

    // Pass 1A: Left Sidebar & Top Chrome (fast landmark + shallow shell scan first,
    //          falling back to full `nodes` scan only if neither landmark was found).
    const maxSidebarWidth = Math.min(vw * 0.48, Math.max(540, vw * 0.45));
    const runPass1AOn = (list) => {
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (!el || !el.isConnected || HK_OWN_IDS.has(el.id) || stageEl.contains(el)) continue;
        if (isModalFast(el)) {
          const keepSurf = el.getAttribute('data-hk-surface');
          if (keepSurf && !MODAL_SURFACES.has(keepSurf) && keepSurf !== 'popover' && keepSurf !== 'popover-inner') {
            el.removeAttribute('data-hk-surface');
          }
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width < 18 || rect.height < 8) continue;

        const curSurf = el.getAttribute('data-hk-surface');

        // Left Sidebar detection — pick OUTERMOST (tallest/earliest) container, mark nested wrappers transparent.
        if (
          rect.left <= 16 &&
          rect.width >= 160 &&
          rect.width <= maxSidebarWidth &&
          rect.height >= vh * 0.55 &&
          rect.right < vw - 140 &&
          !el.querySelector('[data-hk-surface="composer"], [data-hk-surface="prompt"], textarea:not(.xterm-helper-textarea)')
        ) {
          const st = getComputedStyle(el);
          const isSidebarLike = (curSurf === 'sidebar' || curSurf === 'sidebar-inner') ||
            el.tagName === 'ASIDE' || el.tagName === 'NAV' || parseDarkOpaqueBg(st.backgroundColor);
          if (isSidebarLike) {
            if (!sidebarEl) {
              sidebarEl = el;
              sidebarHeight = rect.height;
              if (curSurf !== 'sidebar') el.setAttribute('data-hk-surface', 'sidebar');
              sidebarRight = Math.max(sidebarRight, Math.round(rect.right));
            } else if (sidebarEl.contains(el)) {
              if (st.position === 'sticky') {
                if (curSurf === 'sidebar-inner') el.removeAttribute('data-hk-surface');
              } else if (curSurf !== 'sidebar-inner') {
                el.setAttribute('data-hk-surface', 'sidebar-inner');
              }
            } else if (rect.height > sidebarHeight) {
              sidebarEl.setAttribute('data-hk-surface', 'sidebar-inner');
              sidebarEl = el;
              sidebarHeight = rect.height;
              el.setAttribute('data-hk-surface', 'sidebar');
              sidebarRight = Math.max(sidebarRight, Math.round(rect.right));
            }
            continue;
          }
        }

        // Top Chrome bar
        if (rect.top <= 4 && rect.left <= 30 && rect.width >= vw * 0.72 && rect.height >= 24 && rect.height <= 80) {
          const st = getComputedStyle(el);
          if (curSurf === 'chrome' || parseDarkOpaqueBg(st.backgroundColor)) {
            if (curSurf !== 'chrome') el.setAttribute('data-hk-surface', 'chrome');
            topChromeBottom = Math.max(topChromeBottom, Math.round(rect.bottom));
            continue;
          }
        }
      }
    };

    const landmarkSet = new Set();
    const landmarkList = [];
    const pushLandmark = (el) => {
      if (!el || el.nodeType !== 1 || landmarkSet.has(el)) return;
      if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return;
      landmarkSet.add(el);
      landmarkList.push(el);
    };
    if (layoutAnchors.sidebarEl && layoutAnchors.sidebarEl.isConnected) pushLandmark(layoutAnchors.sidebarEl);
    if (lastKnownSidebarEl && lastKnownSidebarEl.isConnected) pushLandmark(lastKnownSidebarEl);
    if (document.body) {
      const explicitLandmarks = document.body.querySelectorAll('aside, nav, header, [data-hk-surface="sidebar"], [data-hk-surface="sidebar-inner"], [data-hk-surface="chrome"]');
      for (let i = 0; i < explicitLandmarks.length; i++) pushLandmark(explicitLandmarks[i]);
      const appRoot = document.querySelector('[data-hk-app-root="1"]') || document.body;
      const walkShallow = (parent, depth) => {
        if (!parent || depth > 5) return;
        const kids = parent.children;
        for (let k = 0; k < kids.length; k++) {
          const ch = kids[k];
          if (!ch || ch.nodeType !== 1 || HK_OWN_IDS.has(ch.id) || stageEl.contains(ch)) continue;
          const tag = ch.tagName;
          if (tag === 'DIV' || tag === 'MAIN' || tag === 'SECTION' || tag === 'ASIDE' || tag === 'NAV' || tag === 'HEADER') {
            pushLandmark(ch);
            if (depth < 5) walkShallow(ch, depth + 1);
          }
        }
      };
      walkShallow(appRoot, 0);
    }
    runPass1AOn(landmarkList);
    if (!sidebarEl && !(lastKnownSidebarEl && lastKnownSidebarEl.isConnected)) {
      runPass1AOn(nodes);
    }
    if (sidebarEl) {
      if (sidebarEl !== lastKnownSidebarEl || Math.abs(sidebarRight - lastSidebarWidth) >= 2) {
        sidebarDirty = true;
      }
      lastKnownSidebarEl = sidebarEl;
      lastSidebarWidth = sidebarRight;
      // Ensure nested opaque wrappers inside sidebarEl are marked sidebar-inner (handles deeply nested wrappers)
      const sbWraps = sidebarEl.querySelectorAll('div, section, nav, aside');
      const sbWrapsToTag = [];
      for (let i = 0; i < sbWraps.length && i < 24; i++) {
        const sw = sbWraps[i];
        const swSurf = sw.getAttribute('data-hk-surface');
        if (swSurf === 'sidebar-inner' || swSurf === 'sidebar-sticky' || swSurf === 'sidebar-active' || swSurf === 'sidebar-row') continue;
        const sr = sw.getBoundingClientRect();
        if (sr.left <= 16 && sr.width >= 160 && sr.height >= vh * 0.55) {
          const sst = getComputedStyle(sw);
          if (sst.position !== 'sticky' && parseDarkOpaqueBg(sst.backgroundColor)) {
            sbWrapsToTag.push(sw);
          }
        }
      }
      for (let i = 0; i < sbWrapsToTag.length; i++) {
        setAttrIfChanged(sbWrapsToTag[i], 'data-hk-surface', 'sidebar-inner');
      }
    } else {
      lastSidebarWidth = 0;
    }
    const sbSkipEl = sidebarEl || (lastKnownSidebarEl && lastKnownSidebarEl.isConnected ? lastKnownSidebarEl : null);

    // Pass 1B: Inline Comment & Composer detection BEFORE Right Sidebar so native right sidebars
    //          containing xterm/terminal <textarea> or inline review comment cards are NEVER
    //          misclassified as chat composers, while subagent/side-chat composers are styled cleanly!
    const detectedComposers = [];
    const liveComposerEls = new Set();
    const liveComposerWraps = new Set();
    const liveCommentCards = new Set();
    const inputs = document.body ? document.body.querySelectorAll('textarea, [contenteditable="true"]') : [];
    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      if (HK_OWN_IDS.has(inp.id) || stageEl.contains(inp)) continue;
      if (isCodeEditorInput(inp)) continue;
      if (isFullscreenModal(inp, vw, vh)) continue;
      // Detect inline review / Markdown comment cards FIRST (even inside portals or non-chat panes!)
      const commentCard = findInlineCommentCard(inp, vw, vh);
      if (commentCard) {
        stampCommentCard(commentCard);
        liveCommentCards.add(commentCard);
        continue;
      }
      // Note: NEVER use isInsideOverlay(inp) here — Antigravity's chat composer
      // [contenteditable="true"] carries role="combobox" for @ / autocomplete!
      if (inp.closest && inp.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"], [role="menubar"], [role="listbox"], [data-radix-popper-content-wrapper], [data-radix-portal], [data-floating-ui-portal], [data-hk-surface="prompt"], [data-hk-surface="page-header"], [data-testid="builtin-browser-pane"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="popover"], [data-hk-surface="comment"], ' + TAKEOVER_PROMPT_SEL)) continue;
      const ir = inp.getBoundingClientRect();
      if (ir.width < 30 || ir.height < 16) continue;
      let cur = inp.parentElement;
      for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
        const cr = cur.getBoundingClientRect();
        const cst = getComputedStyle(cur);
        const hasBorder = parseFloat(cst.borderTopWidth) > 0 || parseFloat(cst.borderRadius) >= 10;
        if (
          hasBorder &&
          cr.height >= 48 &&
          cr.height <= 380 &&
          cr.width >= 200 &&
          cr.width <= 1040 &&
          cr.bottom > vh * 0.35
        ) {
          if (cur.getAttribute('data-hk-surface') !== 'composer') cur.setAttribute('data-hk-surface', 'composer');
          ensurePositionedForBefore(cur, cst);
          sanitizeComposerSurroundingLayers(cur, vh, liveComposerWraps);
          liveComposerEls.add(cur);
          detectedComposers.push({ el: cur, rect: cr });
          break;
        }
      }
    }
    if (document.body) {
      const prevComments = document.body.querySelectorAll('[data-hk-surface="comment"]');
      for (let i = 0; i < prevComments.length; i++) {
        const ce = prevComments[i];
        if (!liveCommentCards.has(ce)) {
          const inners = ce.querySelectorAll('[data-hk-surface="comment-inner"]');
          for (let j = 0; j < inners.length; j++) removeAttrIfPresent(inners[j], 'data-hk-surface');
          removeAttrIfPresent(ce, 'data-hk-surface');
        }
      }
      const prevComposers = document.body.querySelectorAll('[data-hk-surface="composer"]');
      for (let i = 0; i < prevComposers.length; i++) {
        const comp = prevComposers[i];
        if (!liveComposerEls.has(comp)) {
          const insideDisallowed = Boolean(
            comp.closest && comp.closest('[data-hk-surface="comment"], [data-hk-surface="prompt"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="popover"]')
          );
          let hasValidChatInput = false;
          if (!insideDisallowed && comp.querySelectorAll) {
            const cInputs = comp.querySelectorAll('textarea, [contenteditable="true"]');
            for (let j = 0; j < cInputs.length; j++) {
              const ci = cInputs[j];
              if (isCodeEditorInput(ci)) continue;
              if (ci.closest && ci.closest('[data-hk-surface="comment"], [data-hk-surface="prompt"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="popover"], [data-hk-surface="sidebar"]')) continue;
              hasValidChatInput = true;
              break;
            }
          }
          if (insideDisallowed || !hasValidChatInput) {
            removeAttrIfPresent(comp, 'data-hk-surface');
            removeAttrIfPresent(comp, 'data-hk-pos-rel');
            removeAttrIfPresent(comp, 'data-hk-z0');
          }
        }
      }
      const oldWraps = document.body.querySelectorAll('[data-hk-composer-wrap]');
      for (let i = 0; i < oldWraps.length; i++) {
        if (!liveComposerWraps.has(oldWraps[i])) removeAttrIfPresent(oldWraps[i], 'data-hk-composer-wrap');
      }
    }
    // Primary (leftmost) composer outside any right pane / aside / pointer-events:none overlay
    // identifies the MAIN chat column so subagent/side-chat panes or maximized-pane editors
    // never steal the hero, gold frame, or disqualify a maximized right pane!
    let mainComposerItem = null;
    for (let i = 0; i < detectedComposers.length; i++) {
      const c = detectedComposers[i];
      if (c.el.closest && c.el.closest('[data-hk-surface="pane"], aside')) continue;
      if (isInsidePointerEventsNone(c.el)) continue;
      if (!mainComposerItem || c.rect.left < mainComposerItem.rect.left) {
        mainComposerItem = c;
      }
    }
    const mainComposerEl = mainComposerItem ? mainComposerItem.el : null;
    const mainComposerRect = mainComposerItem ? mainComposerItem.rect : null;
    layoutAnchors.mainComposerEl = mainComposerEl;

    // Early sanitize deferred to the single deduplicated post-Pass-4 sanitizeChatGlassAncestors() call.

    // Single batched rect read for `nodes` reused across Pass 1C and Pass 3
    const nodeRects = new Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (HK_OWN_IDS.has(el.id) || el.id === 'stability-result' || stageEl.contains(el)) {
        nodeRects[i] = null;
        continue;
      }
      const par = el.parentElement;
      if (par && (par.closest('pre') || (par.closest('[data-hk-surface="code"]') && !el.closest('[data-hk-surface="comment"]')))) {
        nodeRects[i] = null;
        continue;
      }
      const r = el.getBoundingClientRect();
      nodeRects[i] = (r.width < 18 || r.height < 8) ? null : r;
    }

    // Pass 1C: Leftmost split boundary (mainChatRight) + Right Sidebar / Subagent / Side-Chat Panes
    const minRightLeft = Math.max(vw * 0.25, sidebarRight + 220);
    const sepNodes = document.body
      ? document.body.querySelectorAll('[data-panel-resize-handle-id], [role="separator"], [data-resize-handle], [class*="resize-handle" i], [class*="resizer" i]')
      : [];
    for (let i = 0; i < sepNodes.length; i++) {
      const sep = sepNodes[i];
      if (HK_OWN_IDS.has(sep.id) || stageEl.contains(sep)) continue;
      const sr = sep.getBoundingClientRect();
      // The left sidebar's own resize handle sits at sidebarRight; it is NOT a
      // right-pane separator. Only separators clearly right of the sidebar count.
      if (sr.left <= sidebarRight + 40) continue;
      if (
        sr.height >= vh * 0.40 &&
        sr.width >= 1 &&
        sr.width <= 20 &&
        sr.left >= minRightLeft &&
        sr.right < vw - 160
      ) {
        separatorEls.push(sep);
        separatorRightX = separatorRightX === null ? Math.round(sr.left) : Math.min(separatorRightX, Math.round(sr.left));
      }
    }

    const minSideLeft = sidebarRight > 0 ? Math.max(0, sidebarRight - 8) : 0;
    for (let i = 0; i < nodes.length; i++) {
      const rect = nodeRects[i];
      if (!rect) continue;
      const el = nodes[i];
      if (el.getAttribute('data-hk-app-root') === '1') continue;
      if (sbSkipEl && (el === sbSkipEl || sbSkipEl.contains(el))) continue;
      if (isModalFast(el)) continue;

      const curSurf = el.getAttribute('data-hk-surface');
      if (
        MODAL_SURFACES.has(curSurf) ||
        curSurf === 'composer' || curSurf === 'comment' || curSurf === 'comment-inner' || curSurf === 'chrome' || curSurf === 'sidebar' ||
        curSurf === 'popover' || curSurf === 'popover-inner' ||
        curSurf === 'stage' || curSurf === 'ai-prose' || curSurf === 'bubble' ||
        curSurf === 'card' || curSurf === 'prompt'
      ) continue;

      // Clear stale data-hk-pos-rel before measuring if the host transitioned to fixed/absolute/sticky.
      if (
        el.hasAttribute('data-hk-pos-rel') &&
        el.style &&
        (el.style.position === 'fixed' || el.style.position === 'absolute' || el.style.position === 'sticky')
      ) {
        removeAttrIfPresent(el, 'data-hk-pos-rel');
      }

      if (rect.width < 180 || rect.height < vh * 0.40) continue;
      if (rect.left >= vw - 160) continue;
      if (isTakeoverPromptEl(el)) continue;
      if (mainComposerEl && (el === mainComposerEl || el.contains(mainComposerEl))) continue;

      const touchesSidebar = sidebarRight > 0 && rect.left <= sidebarRight + 40;
      const isNormalDocked =
        rect.right >= vw - 24 &&
        rect.width <= vw * 0.72 &&
        rect.left >= minRightLeft &&
        !touchesSidebar;
      const isMaximizedDocked =
        rect.right >= vw - 24 &&
        !isNormalDocked &&
        rect.left >= minSideLeft;
      const isMidRightColumn =
        !isNormalDocked &&
        !isMaximizedDocked &&
        rect.width <= vw * 0.62 &&
        rect.left >= minRightLeft &&
        !touchesSidebar;
      if (!isNormalDocked && !isMaximizedDocked && !isMidRightColumn) continue;

      const st = getComputedStyle(el);
      // NEVER classify a pointer-events:none overlay layer (such as Antigravity's z-20
      // inset-0 pointer-events-none floating portal container) or compact Overview popover as a right pane!
      if (st.pointerEvents === 'none') continue;
      if (isCompactOverviewSurface(el, st, rect, true)) continue;

      const hasEmbeddedFrame = Boolean(el.querySelector('iframe, webview'));
      const hasSecondaryComposer = Boolean(el.querySelector('[data-hk-surface="composer"]'));
      const hasVisibleLeftBorder =
        parseFloat(st.borderLeftWidth) >= 1 &&
        st.borderLeftColor !== 'rgba(0, 0, 0, 0)' &&
        st.borderLeftColor !== 'transparent';
      const nearSeparator = separatorRightX !== null && Math.abs(rect.left - separatorRightX) <= 16;
      const mainPromptEl = !mainComposerRect ? document.querySelector('[data-hk-surface="prompt"]') : null;
      const mainAnchorRect = mainComposerRect || (mainPromptEl ? mainPromptEl.getBoundingClientRect() : null);
      const rightOfMainComposer = Boolean(mainAnchorRect && rect.left >= mainAnchorRect.right - 20);
      const isPanelAttr = el.tagName === 'ASIDE' || el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id');

      // Center chat content (messages, bubbles, prompts) must never be promoted to a
      // right pane. Only an explicit split pane strictly right of the main chat (or
      // carrying explicit panel/separator identity) may contain nested chat surfaces.
      const containsChatSurface = Boolean(
        el.querySelector('[data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="prompt"], [data-hk-surface="queue"]')
      );
      const explicitSplitIdentity = isPanelAttr || nearSeparator || hasEmbeddedFrame || hasSecondaryComposer || curSurf === 'pane';
      const allowedSplitPane =
        (rightOfMainComposer && (explicitSplitIdentity || hasVisibleLeftBorder)) ||
        (explicitSplitIdentity && (rect.left >= minRightLeft || isMaximizedDocked));
      if (containsChatSurface && !allowedSplitPane) continue;

      if (isMaximizedDocked) {
        if (hasMaximizedPaneIdentity(el, st, curSurf, mainComposerEl, hasEmbeddedFrame)) {
          rightPanes.push({ el, rect, hasEmbeddedFrame });
        }
      } else if (isNormalDocked) {
        const isRightDockedPanel =
          hasEmbeddedFrame ||
          hasSecondaryComposer ||
          curSurf === 'pane' ||
          curSurf === 'pane-inner' ||
          isPanelAttr ||
          parseDarkOpaqueBg(st.backgroundColor) ||
          parseSubtleDarkBg(st.backgroundColor) ||
          hasVisibleLeftBorder ||
          nearSeparator ||
          hasTopSearchInput(el, topChromeBottom);
        if (isRightDockedPanel) {
          rightPanes.push({ el, rect, hasEmbeddedFrame });
        }
      } else if (isMidRightColumn) {
        // Middle-right subagent / side-chat column sitting between Main Chat and far-right aux list.
        // Narrow geometry guard: never misclassify a centered chat card (e.g. tall takeover/approval
        // prompt horizontally overlapping mainAnchorRect above the composer) as a split right pane.
        const overlapsMainAnchorX = Boolean(
          mainAnchorRect &&
          rect.left < mainAnchorRect.right - 20 &&
          rect.right > mainAnchorRect.left + 20
        );
        const isSplitSubagentPanel =
          (!overlapsMainAnchorX || isPanelAttr || nearSeparator) &&
          (isPanelAttr || hasVisibleLeftBorder || nearSeparator || hasSecondaryComposer || rightOfMainComposer) &&
          (isPanelAttr || nearSeparator || hasSecondaryComposer || hasVisibleLeftBorder || parseDarkOpaqueBg(st.backgroundColor) || parseSubtleDarkBg(st.backgroundColor));
        if (isSplitSubagentPanel && (nearSeparator || isPanelAttr || hasSecondaryComposer || rightOfMainComposer)) {
          rightPanes.push({ el, rect, hasEmbeddedFrame });
        }
      }
    }

    // Resolve outermost non-overlapping right-side pane roots (supports 1 unified right pane OR sibling subagent + aux panes!)
    const promotedRightEls = [];
    for (let i = 0; i < rightPanes.length; i++) {
      let outerEl = rightPanes[i].el;
      let parent = outerEl.parentElement;
      for (let depth = 0; depth < 3 && parent && parent !== document.body; depth++, parent = parent.parentElement) {
        if (HK_OWN_IDS.has(parent.id) || stageEl.contains(parent)) break;
        if (parent.getAttribute('data-hk-app-root') === '1') break;
        if (sidebarEl && (parent === sidebarEl || parent.contains(sidebarEl))) break;
        if (mainComposerEl && (parent === mainComposerEl || parent.contains(mainComposerEl))) break;
        const pst = getComputedStyle(parent);
        if (pst.pointerEvents === 'none') break;
        const pr = parent.getBoundingClientRect();
        const fitsNormal =
          pr.left >= minRightLeft &&
          pr.left < vw - 160 &&
          pr.width >= 180 &&
          pr.width <= vw * 0.72 &&
          pr.height >= vh * 0.40 &&
          (separatorRightX === null || pr.left >= separatorRightX - 4);
        const fitsMax =
          pr.right >= vw - 24 &&
          pr.left >= minSideLeft &&
          pr.width > vw * 0.72 &&
          pr.height >= vh * 0.40 &&
          hasMaximizedPaneIdentity(
            parent,
            pst,
            parent.getAttribute('data-hk-surface'),
            mainComposerEl,
            Boolean(parent.querySelector('iframe, webview'))
          );
        if (fitsNormal || fitsMax) {
          outerEl = parent;
        } else {
          break;
        }
      }
      if (!promotedRightEls.includes(outerEl)) promotedRightEls.push(outerEl);
    }

    // Keep only outermost non-contained pane roots
    const rightPaneRoots = promotedRightEls
      .filter((el) => !promotedRightEls.some((other) => other !== el && other.contains(el)))
      .map((el) => ({
        el,
        rect: el.getBoundingClientRect(),
        hasEmbeddedFrame: Boolean(el.querySelector('iframe, webview')),
        hasChatComposer: Boolean(el.querySelector('[data-hk-surface="composer"]')),
        clipChain: collectClipAncestors(el),
        wrappers: collectLayoutParents(el, 2),
      }));

    const isInsideAnyRightPane = (node) => rightPaneRoots.some((p) => node === p.el || p.el.contains(node));

    // Clean up stale pane / pane-inner tags when right sidebar or subagent closes,
    // while remembering connected hosts in knownRightPaneEls for 0ms reopen fast-path.
    const prevPanes = document.body ? document.body.querySelectorAll('[data-hk-surface="pane"], [data-hk-surface="pane-inner"]') : [];
    for (let i = 0; i < prevPanes.length; i++) {
      const pe = prevPanes[i];
      if (!isInsideAnyRightPane(pe)) {
        if (pe.getAttribute('data-hk-surface') === 'pane' && pe.isConnected) {
          recordKnownRightPane(pe);
        }
        removeAttrIfPresent(pe, 'data-hk-surface');
        removeAttrIfPresent(pe, 'data-hk-has-iframe');
        removeAttrIfPresent(pe, 'data-hk-chat-pane');
        removeAttrIfPresent(pe, 'data-hk-pane-max');
        removeAttrIfPresent(pe, 'data-hk-pos-rel');
        removeAttrIfPresent(pe, 'data-hk-z0');
      }
    }

    for (let rIdx = 0; rIdx < rightPaneRoots.length; rIdx++) {
      const rp = rightPaneRoots[rIdx];
      const paneEl = rp.el;
      recordKnownRightPane(paneEl);
      if (paneEl.getAttribute('data-hk-surface') !== 'pane') paneEl.setAttribute('data-hk-surface', 'pane');
      ensurePositionedForBefore(paneEl, getComputedStyle(paneEl));
      if (rp.hasEmbeddedFrame) paneEl.setAttribute('data-hk-has-iframe', '1');
      else paneEl.removeAttribute('data-hk-has-iframe');
      if (rp.hasChatComposer) paneEl.setAttribute('data-hk-chat-pane', '1');
      else paneEl.removeAttribute('data-hk-chat-pane');
      const isMaximizedPane =
        rp.rect.right >= vw - 24 &&
        (rp.rect.width >= vw * 0.70 || (sidebarRight > 0 && rp.rect.left <= sidebarRight + 60));
      if (isMaximizedPane) setAttrIfChanged(paneEl, 'data-hk-pane-max', '1');
      else removeAttrIfPresent(paneEl, 'data-hk-pane-max');

      // Clip-aware boundary: a fixed-width inner pane inside a narrower
      // overflow:hidden/clip animating shell must report the visible left edge.
      const paneVisibleLeft = getPaneVisibleLeft(paneEl, rp.clipChain, vw);
      if (paneVisibleLeft < rightPaneLeft) rightPaneLeft = paneVisibleLeft;

      // Make intermediate opaque dark wrappers inside the right pane transparent
      // (batched read -> write to avoid interleaved layout thrashing).
      const pNodes = paneEl.querySelectorAll('div, section, main, aside');
      const paneInnersToTag = [];
      for (let i = 0; i < pNodes.length; i++) {
        const pn = pNodes[i];
        const pnSurf = pn.getAttribute('data-hk-surface');
        if (pnSurf === 'pane-inner' || pnSurf === 'composer' || pnSurf === 'comment' || pnSurf === 'comment-inner' || pnSurf === 'page-header' || pnSurf === 'popover' || pnSurf === 'code') continue;
        if (pn.closest && pn.closest('[data-hk-surface="comment"]')) continue;
        const pr = pn.getBoundingClientRect();
        if (pr.height < vh * 0.35 || pr.width < 160) continue;
        const pst = getComputedStyle(pn);
        if (parseDarkOpaqueBg(pst.backgroundColor)) {
          paneInnersToTag.push(pn);
        }
      }
      for (let i = 0; i < paneInnersToTag.length; i++) {
        setAttrIfChanged(paneInnersToTag[i], 'data-hk-surface', 'pane-inner');
      }
      // Ensure embedded iframes/webviews allow transparency
      const frames = paneEl.querySelectorAll('iframe, webview');
      for (let i = 0; i < frames.length; i++) {
        const fr = frames[i];
        if (fr.getAttribute('allowtransparency') !== 'true') fr.setAttribute('allowtransparency', 'true');
      }
    }

    if (separatorRightX !== null) {
      rightPaneLeft = Math.min(rightPaneLeft, separatorRightX);
    }
    rightPaneLeft = Math.min(vw, Math.max(0, Math.round(rightPaneLeft)));

    const rightOpen = rightPaneLeft < vw - 1;
    if (rightOpen) setAttrIfChanged(stageEl, 'data-hk-right-open', '1');
    else removeAttrIfPresent(stageEl, 'data-hk-right-open');

    // Refresh the lightweight geometry anchors used by syncDecorFrameGeometry()
    // and observe pane roots, their immediate layout wrappers, chat col + separators.
    layoutAnchors.sidebarEl = sidebarEl;
    layoutAnchors.mainChatColEl = resolveMainChatCol(mainComposerEl, sidebarRight, rightPaneLeft, vw, vh);
    layoutAnchors.rightPanes = rightPaneRoots;
    layoutAnchors.separators = separatorEls;

    const dyn = layoutAnchors.dynamicRightPanes;
    let dynWrite = 0;
    for (let i = 0; i < dyn.length; i++) {
      const de = dyn[i];
      if (!de || !de.el || !de.el.isConnected) continue;
      if (!isRightPaneCandidate(de.el, vw, vh)) continue;
      // Drop stale dynamic captures that now touch the (possibly widened) left sidebar,
      // unless they are legitimately maximized right panes.
      if (!de.el.hasAttribute('data-hk-pane-max') && de.el.getBoundingClientRect().left <= sidebarRight + 40) continue;
      let covered = false;
      for (let rIdx = 0; rIdx < rightPaneRoots.length; rIdx++) {
        if (rightPaneRoots[rIdx].el === de.el) { covered = true; break; }
      }
      if (covered) continue;
      de.clipChain = collectClipAncestors(de.el);
      de.wrappers = collectLayoutParents(de.el, 2);
      dyn[dynWrite++] = de;
    }
    dyn.length = dynWrite;

    const observedTargets = [sidebarEl, layoutAnchors.mainChatColEl, ...separatorEls];
    if (
      sidebarEl &&
      sidebarEl.parentElement &&
      sidebarEl.parentElement !== document.body &&
      !sidebarEl.parentElement.hasAttribute('data-hk-app-root') &&
      sidebarEl.parentElement.id !== 'root' &&
      sidebarEl.parentElement.id !== 'app' &&
      !isCenterChatContainer(sidebarEl.parentElement)
    ) {
      observedTargets.push(sidebarEl.parentElement);
    }
    for (let rIdx = 0; rIdx < rightPaneRoots.length; rIdx++) {
      observedTargets.push(rightPaneRoots[rIdx].el);
      const wraps = rightPaneRoots[rIdx].wrappers;
      for (let wIdx = 0; wIdx < wraps.length; wIdx++) observedTargets.push(wraps[wIdx]);
    }
    for (let dIdx = 0; dIdx < dyn.length; dIdx++) {
      observedTargets.push(dyn[dIdx].el);
      const wraps = dyn[dIdx].wrappers;
      for (let wIdx = 0; wIdx < wraps.length; wIdx++) observedTargets.push(wraps[wIdx]);
    }
    syncLayoutObserver(observedTargets);

    const chatLeft = sidebarRight;
    const chatRight = rightPaneLeft;
    const chatWidth = Math.max(240, chatRight - chatLeft);

    // Pass 1D: Interactive Approval / Choice Prompt Cards + Queued Messages Bar
    detectAndTagPrompts(vw, vh, sidebarEl, chatWidth);
    detectAndTagQueues(vw, vh, sidebarEl, detectedComposers);

    // Pass 3: Code blocks, Popovers, User Bubbles (uncapped height!), Cards, Fades, and STRICT Stage
    const bubbleEls = [];
    // Center-chat page headers already tagged by an earlier scan; stores { el, rect }
    // so anti-occlusion overlap checks never trigger extra getBoundingClientRect calls.
    const centerPageHeaders = [];
    if (document.body) {
      const taggedHeaders = document.body.querySelectorAll('[data-hk-surface="page-header"]');
      for (let hIdx = 0; hIdx < taggedHeaders.length; hIdx++) {
        const hdrEl = taggedHeaders[hIdx];
        const hdrRect = hdrEl.getBoundingClientRect();
        if (
          hdrRect.width >= 1 &&
          hdrRect.height >= 1 &&
          hdrRect.left >= chatLeft - 8 &&
          hdrRect.right <= chatRight + 8
        ) {
          centerPageHeaders.push({ el: hdrEl, rect: hdrRect });
        }
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      const rect = nodeRects[i];
      if (!rect) continue;
      const el = nodes[i];
      if (isModalFast(el)) continue;

      const curSurf = el.getAttribute('data-hk-surface');
      if (MODAL_SURFACES.has(curSurf) || curSurf === 'composer' || curSurf === 'comment' || curSurf === 'comment-inner' || curSurf === 'queue' || curSurf === 'queue-inner' || curSurf === 'prompt' || curSurf === 'chrome' || curSurf === 'sidebar' || curSurf === 'pane') continue;
      // Inner opaque body of a frosted popover stays transparent; never reclassify it as stage/card.
      if (curSurf === 'popover-inner') continue;
      // Descendants of an inline comment card stay owned by the comment surface.
      if (el.closest && el.closest('[data-hk-surface="comment"]')) continue;

      // Fast-skip sidebar & non-chat right-pane interiors BEFORE layout/style reads!
      const inSidebar = Boolean(sbSkipEl && (el === sbSkipEl || sbSkipEl.contains(el)));
      if (inSidebar) {
        if (!sidebarEl) continue; // collapsed sidebar (<160px): skip all rows in O(1)
        if (rect.left < Math.max(120, sidebarRight - 16)) continue;
        const sbPosHint =
          curSurf === 'popover' ||
          el.hasAttribute('role') ||
          el.hasAttribute('data-radix-popper-content-wrapper') ||
          el.hasAttribute('data-floating-ui-portal') ||
          (el.style && (el.style.position === 'fixed' || el.style.position === 'absolute')) ||
          /(?:^|\s|!)(?:fixed|absolute)(?:\s|$)/.test(elementClassName(el));
        if (!sbPosHint) continue;
      }
      const rightPaneAnc = el.closest('[data-hk-surface="pane"]');
      const inRightPane = Boolean(rightPaneAnc);
      const inRightChatPane = Boolean(rightPaneAnc && rightPaneAnc.getAttribute('data-hk-chat-pane') === '1');
      if (inRightPane && !inRightChatPane) {
        const rpCheckHint =
          el.tagName === 'PRE' ||
          curSurf === 'popover' ||
          curSurf === 'page-header' ||
          curSurf === 'code' ||
          el.hasAttribute('role') ||
          el.hasAttribute('data-radix-popper-content-wrapper') ||
          el.hasAttribute('data-floating-ui-portal') ||
          (el.style && (el.style.position === 'fixed' || el.style.position === 'absolute')) ||
          /(?:^|\s|!)(?:fixed|absolute|sticky)(?:\s|$)/.test(elementClassName(el));
        if (!rpCheckHint) {
          if (rect.top > topChromeBottom + 140 && !isCodeBlockLike(el)) continue;
        }
      }

      const st = getComputedStyle(el);
      if (isTransparentClickAwayBackdrop(el, st, rect, vw, vh)) continue;

      // Allow floating fixed/absolute hover cards mounted inside sidebarEl that protrude right of sidebarRight!
      const isFloatingOutOfSidebar =
        inSidebar &&
        (st.position === 'fixed' || st.position === 'absolute') &&
        rect.left >= Math.max(120, sidebarRight - 16);
      if (inSidebar && !isFloatingOutOfSidebar) continue;

      // Overlay floating popovers / dropdown menus / tooltips + plain-DOM floating hover cards -> ::before frosted glass
      const overviewLike = isCompactOverviewSurface(el, st, rect, true);
      const inOverlay = isOverlayFast(el);
      const floatingHover = isFloatingHoverCardOrTooltip(el, st, rect, sidebarRight);
      if (inOverlay || floatingHover || overviewLike) {
        const hasPopoverAncestor = Boolean(el.parentElement && el.parentElement.closest('[data-hk-surface="popover"]'));
        const allowPopover = !isPortalWrapperOnly(el) && (!hasPopoverAncestor || isFloatingSubmenu(el, st, rect));
        const isTooltip = isTooltipSurface(el, rect);
        const isPortalChild = Boolean(el.parentElement && isPortalWrapperOnly(el.parentElement));
        if (allowPopover && isTooltip && rect.width >= 60 && rect.height >= 24) {
          stampPopoverSurface(el, st, rect);
          setAttrIfChanged(el, 'data-hk-tooltip', '1');
        } else if (allowPopover && overviewLike) {
          stampPopoverSurface(el, st, rect);
        } else if (allowPopover && floatingHover) {
          stampPopoverSurface(el, st, rect);
          if (shouldStampTooltipFlag(el, rect)) setAttrIfChanged(el, 'data-hk-tooltip', '1');
        } else if (
          allowPopover &&
          inOverlay &&
          (curSurf === 'popover' || parseDarkOpaqueBg(st.backgroundColor) || (isPortalChild && parseSubtleDarkBg(st.backgroundColor))) &&
          ((isPortalChild && rect.width >= 60 && rect.height >= 24) || (rect.width >= 96 && rect.height >= 28))
        ) {
          stampPopoverSurface(el, st, rect);
        }
        continue;
      }
      if (inSidebar) continue;

      // Explicit Code Blocks & Diffs (ANY height — NEVER stripped to stage!)
      if (isCodeBlockLike(el) && rect.width >= 80 && rect.height >= 24) {
        if (!el.closest('[data-hk-surface="code"]')) {
          if (curSurf !== 'code') el.setAttribute('data-hk-surface', 'code');
        }
        continue;
      }

      // Scroll-edge gradient fades
      if (!inRightPane && rect.width >= vw * 0.18 && rect.height <= 160 && isDarkGradientFade(st.backgroundImage)) {
        if (curSurf !== 'fade') el.setAttribute('data-hk-surface', 'fade');
        continue;
      }

      // Top bar icon buttons (strictly inside full-width window titlebar)
      if (!inRightPane && rect.top <= topChromeBottom + 4 && rect.height <= 46 && rect.width <= 180 && parseDarkOpaqueBg(st.backgroundColor)) {
        if (curSurf !== 'chrome-btn') el.setAttribute('data-hk-surface', 'chrome-btn');
        continue;
      }

      const isAlreadyTaggedDark = (
        curSurf === 'bubble' ||
        curSurf === 'card' ||
        curSurf === 'stage' ||
        curSurf === 'chrome' ||
        curSurf === 'page-header'
      );
      const isStickyDark = st.position === 'sticky' && parseSubtleDarkBg(st.backgroundColor);
      const hasDarkSpreadShadow =
        !inRightPane &&
        rect.height >= vh * 0.35 &&
        rect.width >= Math.max(240, chatWidth * 0.6) &&
        hasDarkSpreadBoxShadow(st.boxShadow);
      if (!isAlreadyTaggedDark && !parseDarkOpaqueBg(st.backgroundColor) && !isStickyDark && !hasDarkSpreadShadow) continue;

      const rad = parseFloat(st.borderRadius) || 0;
      const isExplicitUser = el.getAttribute('data-role') === 'user' || el.getAttribute('data-message-author') === 'user';
      const inChatColumn = rect.left >= chatLeft - 8 && rect.right <= chatRight + 8;

      // Nested opaque layout strips / tablist containers inside an already-tagged page-header become transparent stage
      const parentPageHeader = el.parentElement ? el.parentElement.closest('[data-hk-surface="page-header"]') : null;
      if (parentPageHeader) {
        if (
          !isExplicitUser &&
          !inOverlay &&
          !floatingHover &&
          !overviewLike &&
          !isFloatingHoverCardOrTooltip(el, st, rect, sidebarRight) &&
          (rad < 10 || rect.width >= Math.max(200, chatWidth * 0.50)) &&
          rect.width >= 60 &&
          !isCodeBlockLike(el) &&
          el.tagName !== 'BUTTON' &&
          el.getAttribute('role') !== 'tab'
        ) {
          setAttrIfChanged(el, 'data-hk-surface', 'stage');
        }
        continue;
      }

      // Center-column AND Right/Subagent top/sticky page headers (e.g. Customizations header, chat breadcrumbs,
      // and right-side subagent/side-chat header bars) -> cohesive translucent star-indigo page-header!
      const inWorkspaceHeaderZone = rect.left >= chatLeft - 8 && (inChatColumn || inRightPane || rect.left >= chatRight - 8);
      const minHeaderW = inChatColumn ? Math.max(220, chatWidth * 0.40) : 180;
      const isCenterTopHeader =
        inWorkspaceHeaderZone &&
        !isExplicitUser &&
        rect.top >= topChromeBottom - 4 &&
        rect.top <= topChromeBottom + 140 &&
        rect.height >= 28 &&
        rect.height <= 180 &&
        rect.width >= minHeaderW &&
        !isCodeBlockLike(el) &&
        // Built-in sidebar browser (omnibox pill / URL toolbar) is NEVER a page header:
        // its transparent raw-URL input must not be repainted as an opaque page-header input.
        !el.closest('[data-testid="builtin-browser-pane"]') &&
        !el.querySelector('[data-testid="browser-url-bar"], [data-testid="browser-omnibox-pill"]') &&
        !el.closest('[data-hk-surface="composer"], [data-hk-surface="code"], [data-hk-surface="ai-prose"]') &&
        !el.querySelector('[data-hk-surface="composer"], textarea, [contenteditable="true"]') &&
        (rad < 12 || st.position === 'sticky' || Boolean(el.querySelector('input, [role="tablist"], [role="tab"]')));

      if (isCenterTopHeader) {
        setAttrIfChanged(el, 'data-hk-surface', 'page-header');
        ensurePositionedForBefore(el, st);
        clearMiss(el);
        if (inChatColumn && !centerPageHeaders.some((h) => h.el === el)) {
          centerPageHeaders.push({ el, rect });
        }
        continue;
      }

      // Anti-occlusion: an opaque/sticky top-zone layer in the center chat column must never
      // hide the bottom half of an already-tagged page-header (e.g. a rounded #111114 inner
      // strip or an overlapping sibling < 28px tall with rad >= 10).
      const inHeaderZone =
        inChatColumn &&
        !inRightPane &&
        !isExplicitUser &&
        rect.top >= topChromeBottom - 8 &&
        rect.top <= topChromeBottom + 140 &&
        rect.height >= 8 &&
        rect.height <= 140 &&
        rect.width >= Math.max(200, chatWidth * 0.50) &&
        (parseDarkOpaqueBg(st.backgroundColor) || isStickyDark) &&
        !isCodeBlockLike(el) &&
        !el.closest('[data-testid="builtin-browser-pane"]') &&
        !el.querySelector('[data-testid="browser-url-bar"], [data-testid="browser-omnibox-pill"], [data-hk-surface="composer"], textarea, [contenteditable="true"]') &&
        !el.closest('[data-hk-surface="composer"], [data-hk-surface="code"], [data-hk-surface="ai-prose"]') &&
        el.tagName !== 'BUTTON' &&
        el.getAttribute('role') !== 'tab';

      if (inHeaderZone) {
        let coversPageHeader = false;
        for (let hIdx = 0; hIdx < centerPageHeaders.length; hIdx++) {
          const entry = centerPageHeaders[hIdx];
          if (!entry || entry.el === el || !entry.el.isConnected) continue;
          const hdrRect = entry.rect;
          const overlapX = Math.min(rect.right, hdrRect.right) - Math.max(rect.left, hdrRect.left);
          if (
            rect.bottom > hdrRect.top + 2 &&
            rect.top < hdrRect.bottom - 2 &&
            overlapX >= chatWidth * 0.45
          ) {
            coversPageHeader = true;
            break;
          }
        }
        if (coversPageHeader) {
          setAttrIfChanged(el, 'data-hk-surface', 'stage');
          clearMiss(el);
          continue;
        }
        // No center page-header covers this top-zone layer yet -> promote it to the header
        // itself (even with rad >= 12), only if it spans the chat column top edge (or is sticky)
        // and was not already classified as a chat bubble/card inside the message feed.
        if (
          rect.height >= 20 &&
          (rect.top <= topChromeBottom + 44 || st.position === 'sticky') &&
          rect.left <= chatLeft + 32 &&
          rect.width >= chatWidth * 0.70 &&
          curSurf !== 'bubble' &&
          curSurf !== 'card'
        ) {
          setAttrIfChanged(el, 'data-hk-surface', 'page-header');
          ensurePositionedForBefore(el, st);
          clearMiss(el);
          if (!centerPageHeaders.some((h) => h.el === el)) {
            centerPageHeaders.push({ el, rect });
          }
          continue;
        }
      }

      // Inside plain non-chat right sidebars (e.g. native inspector / iframe tracker), stop after popover/code/page-header
      if (inRightPane && !inRightChatPane) continue;

      // (a) Large-container / composer-ancestor / multi-message rule FIRST -> ALWAYS stage (transparent!)
      //     regardless of border-radius or border so large rounded chat panels NEVER hide the background,
      //     while compact floating overlays / Overview cards are NEVER hijacked into stage!
      const isPositionedFloat = st.position === 'fixed' || st.position === 'absolute';
      const containsComposer = hasChatComposerDescendant(el);
      const isMainChatShell = Boolean(
        layoutAnchors.mainChatColEl &&
        (el === layoutAnchors.mainChatColEl || el.contains(layoutAnchors.mainChatColEl))
      );
      const isFloatingStageExclude =
        !containsComposer &&
        !isMainChatShell &&
        rect.width <= 680 &&
        rect.height <= 760 &&
        (
          isPositionedFloat ||
          hasFloatingPortalAncestor(el) ||
          hasElevatedPositionedAncestor(el)
        );
      const effectiveChatW =
        inRightChatPane && rightPaneAnc.getAttribute('data-hk-pane-max') === '1'
          ? Math.max(chatWidth, vw - chatLeft)
          : chatWidth;
      const codeLike = isCodeBlockLike(el);
      const isLargeChatContainer =
        !codeLike &&
        !isExplicitUser &&
        !isFloatingStageExclude &&
        rect.height >= vh * 0.45 &&
        rect.width >= Math.max(260, effectiveChatW * 0.6);
      if (isLargeChatContainer) {
        setAttrIfChanged(el, 'data-hk-surface', 'stage');
        clearMiss(el);
        continue;
      }

      const multiMsg = !codeLike && !isExplicitUser && !isFloatingStageExclude && rect.width >= 240 && rect.height >= 120 && containsMultipleMessageGroups(el);
      const isFeedOrComposerWrapper =
        !codeLike &&
        !isExplicitUser &&
        !isFloatingStageExclude &&
        (
          (containsComposer && rect.width >= 200 && rect.height >= 48) ||
          multiMsg
        );

      if (isFeedOrComposerWrapper) {
        setAttrIfChanged(el, 'data-hk-surface', 'stage');
        clearMiss(el);
        continue;
      }

      // (b) Capped User Bubbles & In-flow Cards (tall code blocks already handled above by isCodeBlockLike)
      const insideProtected = Boolean(el.closest('[data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="comment"], [data-hk-surface="queue"], [data-hk-surface="prompt"], [data-hk-surface="ai-prose"], [data-hk-surface="popover"]'));
      const basicBubbleOrCardShape =
        !insideProtected &&
        !containsComposer &&
        !isScrollableY(st) &&
        (isExplicitUser || !isPositionedFloat) &&
        rad >= 8 &&
        rect.width >= 44 &&
        rect.width <= Math.min(960, effectiveChatW * 0.94);
      const hasInputOrFrame = containsComposer || (basicBubbleOrCardShape && Boolean(el.querySelector('iframe, webview')));
      const looksLikeUserBubble = isExplicitUser || (
        basicBubbleOrCardShape &&
        inChatColumn &&
        rad >= 12 &&
        rect.width <= Math.min(820, chatWidth * 0.84) &&
        rect.left > chatLeft + chatWidth * 0.12 &&
        !el.querySelector('pre, table')
      );
      const fitsCompactBubble =
        basicBubbleOrCardShape &&
        inChatColumn &&
        rad >= 12 &&
        rect.height <= 220 &&
        rect.width <= Math.min(640, chatWidth * 0.78) &&
        !el.querySelector('pre, table');
      const canBeCardOrBubble =
        basicBubbleOrCardShape &&
        !hasInputOrFrame &&
        (rect.height < vh * 0.45 || isExplicitUser || looksLikeUserBubble);

      if (canBeCardOrBubble) {
        clearMiss(el);
        if (looksLikeUserBubble || fitsCompactBubble) {
          setAttrIfChanged(el, 'data-hk-surface', 'bubble');
          bubbleEls.push({ el, bottom: rect.bottom, height: rect.height });
        } else {
          setAttrIfChanged(el, 'data-hk-surface', 'card');
        }
        continue;
      }

      // (c) Stale-tag cleanup with 3-scan hysteresis when card/bubble/page-header no longer meets criteria
      if (curSurf === 'card' || curSurf === 'bubble' || curSurf === 'page-header') {
        recordMissAndMaybeClear(el, () => {
          removeAttrIfPresent(el, 'data-hk-surface');
          if (curSurf === 'page-header') {
            removeAttrIfPresent(el, 'data-hk-pos-rel');
            removeAttrIfPresent(el, 'data-hk-z0');
          }
        });
      }
    }

    // Pass 4: AI Prose & Markdown Replies Detection (idempotent 4a + 4b, 3-scan hysteresis)
    const aiProseEls = [];
    const seenProse = new Set();

    function getProseBounds(el) {
      const chatPane = el.closest('[data-hk-surface="pane"][data-hk-chat-pane="1"]');
      if (chatPane) {
        const pr = chatPane.getBoundingClientRect();
        return { left: pr.left, right: pr.right, width: Math.max(200, pr.width), inChatPane: true };
      }
      return { left: chatLeft, right: chatRight, width: chatWidth, inChatPane: false };
    }

    function isInNonChatRightPane(el) {
      const p = el.closest('[data-hk-surface="pane"]');
      return Boolean(p && p.getAttribute('data-hk-chat-pane') !== '1');
    }

    function hasMinTextLen(el, minChars) {
      if (!el) return false;
      if (typeof document.createTreeWalker !== 'function') {
        return ((el.textContent || '').trim()).length >= minChars;
      }
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let count = 0;
      let node;
      while ((node = tw.nextNode())) {
        const s = node.nodeValue;
        if (!s) continue;
        for (let i = 0; i < s.length; i++) {
          const ch = s.charCodeAt(i);
          if (ch !== 32 && ch !== 10 && ch !== 13 && ch !== 9) {
            count++;
            if (count >= minChars) return true;
          }
        }
      }
      return false;
    }

    function isValidProseContainer(el, allowPadTolerance) {
      if (!el || HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return false;
      if (sidebarEl && (el === sidebarEl || sidebarEl.contains(el))) return false;
      if (isInNonChatRightPane(el)) return false;
      if (isOverlayFast(el) || isModalFast(el)) return false;
      if (hasProtectedSurfaceAncestor(el, false, true)) return false;
      if (el.querySelector('textarea, [contenteditable="true"], iframe, webview')) return false;
      const cur = el.getAttribute('data-hk-surface');
      if (cur && cur !== 'ai-prose') return false;
      const st = getComputedStyle(el);
      if (isScrollableY(st)) return false;
      const r = el.getBoundingClientRect();
      if (r.top < topChromeBottom + 24 && el.closest && el.closest('[class*="titlebar"]')) return false;
      const bounds = getProseBounds(el);
      const padTol = (allowPadTolerance && el.getAttribute('data-hk-pad') === '1') ? 28 : 8;
      if (r.width < 60 || r.height < 16) return false;
      if (r.left < bounds.left - padTol || r.right > bounds.right + padTol) return false;
      return hasMinTextLen(el, 2);
    }

    function markProseSeen(el, st, rect) {
      setAttrIfChanged(el, 'data-hk-surface', 'ai-prose');
      clearMiss(el);
      ensurePositionedForBefore(el, st);
      if (el.getAttribute('data-hk-pad') !== '1' && parseFloat(st.paddingLeft) < 8) {
        setAttrIfChanged(el, 'data-hk-pad', '1');
      }
      const proseTables = el.querySelectorAll('table');
      for (let t = 0; t < proseTables.length; t++) {
        let p = proseTables[t].parentElement;
        for (let d = 0; d < 4 && p && p !== el; d++, p = p.parentElement) {
          if (p.tagName === 'DIV' || p.tagName === 'SECTION') {
            setAttrIfChanged(p, 'data-hk-table-wrap', d === 0 ? 'card' : 'outer');
          }
        }
      }
      if (!seenProse.has(el)) {
        seenProse.add(el);
        aiProseEls.push({ el, bottom: rect.bottom });
      }
    }

    // 4a. Semantic markdown/prose containers first (never hop inner <-> outer if outer is already ai-prose!)
    const semanticProse = document.body
      ? document.body.querySelectorAll('[class*="prose"], [class*="markdown"], [data-role="assistant"], [data-message-author="assistant"], article')
      : [];
    for (let i = 0; i < semanticProse.length; i++) {
      const el = semanticProse[i];
      if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) continue;
      if (sbSkipEl && (el === sbSkipEl || sbSkipEl.contains(el))) continue;
      if (isInNonChatRightPane(el)) continue;
      if (isOverlayFast(el) || isModalFast(el)) continue;
      if (hasProtectedSurfaceAncestor(el, false, true)) continue;

      // If an outer ancestor is already tagged ai-prose, preserve the outer one & mark it seen!
      const outerProse = el.parentElement ? el.parentElement.closest('[data-hk-surface="ai-prose"]') : null;
      if (outerProse) {
        if (seenProse.has(outerProse)) continue;
        if (isValidProseContainer(outerProse, true)) {
          markProseSeen(outerProse, getComputedStyle(outerProse), outerProse.getBoundingClientRect());
        }
        continue;
      }

      if (seenProse.has(el)) continue;
      if (!isValidProseContainer(el, true)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 90 || rect.height < 18) continue;
      markProseSeen(el, getComputedStyle(el), rect);
    }

    // 4b. Structural fallback for utility-class AI prose blocks lacking "prose"/"markdown" class names
    //     Idempotent: when leaf is already inside an ai-prose ancestor, mark that ancestor seen instead of skipping!
    const mdLeaves = document.body
      ? document.body.querySelectorAll('p, ul, ol, blockquote, h1, h2, h3, table')
      : [];
    for (let i = 0; i < mdLeaves.length; i++) {
      const leaf = mdLeaves[i];
      if (stageEl.contains(leaf)) continue;
      if (sbSkipEl && sbSkipEl.contains(leaf)) continue;
      if (isInNonChatRightPane(leaf)) continue;
      if (isOverlayFast(leaf)) continue;
      if (leaf.closest('pre')) continue;

      const existingProse = leaf.closest('[data-hk-surface="ai-prose"]');
      if (existingProse) {
        if (seenProse.has(existingProse)) continue;
        if (isValidProseContainer(existingProse, true)) {
          markProseSeen(existingProse, getComputedStyle(existingProse), existingProse.getBoundingClientRect());
        }
        continue;
      }
      if (hasProtectedSurfaceAncestor(leaf, false, true)) continue;
      if (leaf.closest('[data-hk-surface="bubble"], [data-hk-surface="card"], [data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="comment"], [data-hk-surface="prompt"], [data-hk-surface="popover"], [data-hk-surface="chrome"], [data-hk-surface="page-header"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], pre')) continue;

      const bounds = getProseBounds(leaf);
      const lr = leaf.getBoundingClientRect();
      if (lr.width < 60 || lr.height < 12 || lr.left < bounds.left - 8 || lr.right > bounds.right + 8) continue;
      if (lr.top < topChromeBottom + 24 && leaf.closest('[class*="titlebar"]')) continue;

      // Climb to the compact message/prose block wrapper without crossing scroll containers or multi-turn feeds
      let candidate = leaf;
      let cur = leaf.parentElement;
      for (let depth = 0; depth < 4 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
        const cs = cur.getAttribute('data-hk-surface');
        if (cs === 'stage' || (cs && PROSE_PROTECTED.has(cs))) break;
        if (cur.getAttribute('data-hk-app-root') === '1' || cur.tagName === 'MAIN') break;
        const cst = getComputedStyle(cur);
        if (isScrollableY(cst)) break;
        if (cur.querySelector('textarea, [contenteditable="true"], iframe, webview, [data-hk-surface="bubble"], [data-hk-surface="ai-prose"]')) break;
        const cr = cur.getBoundingClientRect();
        if (cr.width > Math.min(960, bounds.width * 0.92) || cr.left < bounds.left - 4 || cr.right > bounds.right + 4) break;
        candidate = cur;
      }

      if (seenProse.has(candidate) || hasProtectedSurfaceAncestor(candidate, true, true)) continue;
      const cr = candidate.getBoundingClientRect();
      const cst = getComputedStyle(candidate);
      if (cr.width < 80 || cr.height < 18) continue;

      markProseSeen(candidate, cst, cr);
    }

    // (c) Stale-tag cleanup for ai-prose with 3-scan hysteresis (prevents transient oscillation!)
    const allProseTagged = document.body ? document.body.querySelectorAll('[data-hk-surface="ai-prose"]') : [];
    for (let i = 0; i < allProseTagged.length; i++) {
      const el = allProseTagged[i];
      if (!seenProse.has(el) || hasProtectedSurfaceAncestor(el, true, true)) {
        recordMissAndMaybeClear(el, () => {
          removeAttrIfPresent(el, 'data-hk-surface');
          removeAttrIfPresent(el, 'data-hk-pad');
          removeAttrIfPresent(el, 'data-hk-frost');
          removeAttrIfPresent(el, 'data-hk-prose-mega');
          removeAttrIfPresent(el, 'data-hk-pos-rel');
          removeAttrIfPresent(el, 'data-hk-z0');
          visibleProseSet.delete(el);
          if (proseIO) { try { proseIO.unobserve(el); } catch (_) {} }
        });
      }
    }

    // Apply viewport/recent <= 6 cap for ::before L2 frosted glass on AI reply cards
    syncProseFrostCap();

    // Post-Pass-4 sanitize: freshly tagged ai-prose cards may have just gained new
    // transparent ancestors; neutralize their backdrop roots before paint.
    sanitizeChatGlassAncestors();

    // (d) Update latest-message contrast lift marker: short user bubbles ONLY (NEVER ai-prose!),
    //     only mutating attributes when the target element actually changes.
    let nextLatestBubble = null;
    const shortBubbles = bubbleEls.filter((b) => b.height <= 220);
    if (shortBubbles.length > 0) {
      let latest = shortBubbles[0];
      for (let i = 1; i < shortBubbles.length; i++) {
        if (shortBubbles[i].bottom >= latest.bottom) latest = shortBubbles[i];
      }
      nextLatestBubble = latest.el;
    }
    const prevLatest = document.querySelectorAll('[data-hk-latest="1"]');
    for (let i = 0; i < prevLatest.length; i++) {
      if (prevLatest[i] !== nextLatestBubble) removeAttrIfPresent(prevLatest[i], 'data-hk-latest');
    }
    if (nextLatestBubble) setAttrIfChanged(nextLatestBubble, 'data-hk-latest', '1');

    // Pass 5: Left Sidebar rows & active item (only run when left sidebar actually changed!)
    if (sidebarEl && sidebarDirty) {
      tagSidebarRows(sidebarEl);
      sidebarDirty = false;
    }

    // Pass 6: Full-width Stage geometry (extends behind Left & Right sidebars!)
    //         + Chat Decor Frame locked to the center chat viewport!
    const stageTop = topChromeBottom;
    const stageW = Math.max(300, vw);
    const stageH = Math.max(300, vh - stageTop);

    const prevStage = lastLayout.stage;
    if (!prevStage || prevStage.top !== stageTop || prevStage.width !== stageW || prevStage.height !== stageH) {
      stageEl.style.left = '0px';
      stageEl.style.top = stageTop + 'px';
      stageEl.style.width = stageW + 'px';
      stageEl.style.height = stageH + 'px';
    }

    const rightOpenP = computeRightOpenProgress(vw, rightPaneLeft, rightOpen);

    if (decorFrameEl && (decorFrameDirty || chatLeft !== lastLayout.chatLeft || chatWidth !== lastLayout.chatWidth || rightOpenP !== (lastLayout.rightOpenP ?? 0) || !decorFrameEl.style.getPropertyValue('--hk-chat-width'))) {
      decorFrameDirty = false;
      decorFrameEl.style.setProperty('--hk-chat-left', chatLeft + 'px');
      decorFrameEl.style.setProperty('--hk-chat-width', chatWidth + 'px');
      decorFrameEl.style.setProperty('--hk-right-open-p', String(rightOpenP));
    }

    lastLayout = {
      chatLeft,
      chatRight,
      chatWidth,
      sidebarRight,
      rightPaneLeft,
      topChromeBottom,
      rightOpen,
      rightOpenP,
      separatorRightX,
      stage: { left: 0, top: stageTop, width: stageW, height: stageH },
    };

    renderCrispStarfield(stageW, stageH);
    syncBrowserHoleCutouts();
    syncToggleLayer();
    broadcastThemeState();
  }

  function dumpDiagnostics() {
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    const minW = vw * 0.30;
    const minH = vh * 0.30;
    const elements = [];
    const floatingOverlays = [];
    const overviewMatches = [];
    const topHeaderElements = [];
    const topChromeBottom = typeof lastLayout.topChromeBottom === 'number' ? lastLayout.topChromeBottom : 0;
    const all = document.body ? document.body.querySelectorAll('*') : [];
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (stageEl && (el === stageEl || stageEl.contains(el))) continue;
      if (HK_OWN_IDS.has(el.id)) continue;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      const clsRaw = typeof el.className === 'string' ? el.className : (el.className && el.className.baseVal ? el.className.baseVal : '');

      // Semantic Overview diagnostic (概览/Overview + 审查/Review or 插件/Plugins, compact 160..680 x 120..760)
      if (
        (el.tagName === 'DIV' || el.tagName === 'SECTION') &&
        overviewMatches.length < 8 &&
        r.width >= 160 && r.width <= 680 &&
        r.height >= 120 && r.height <= 760 &&
        st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity) > 0 &&
        hasOverviewContent(el)
      ) {
        const ancestors = [];
        let p = el.parentElement;
        for (let d = 0; d < 6 && p; d++, p = p.parentElement) {
          const pst = getComputedStyle(p);
          const pcls = typeof p.className === 'string' ? p.className : (p.className && p.className.baseVal ? p.className.baseVal : '');
          const pr = p.getBoundingClientRect();
          ancestors.push({
            tag: p.tagName,
            id: p.id || '',
            className: pcls.slice(0, 120),
            position: pst.position,
            zIndex: pst.zIndex,
            rect: {
              left: Math.round(pr.left),
              top: Math.round(pr.top),
              width: Math.round(pr.width),
              height: Math.round(pr.height),
            },
          });
          if (p === document.body) break;
        }
        overviewMatches.push({
          tag: el.tagName,
          id: el.id || '',
          className: clsRaw.slice(0, 120),
          rect: {
            left: Math.round(r.left),
            top: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
            right: Math.round(r.right),
            bottom: Math.round(r.bottom),
          },
          position: st.position,
          zIndex: st.zIndex,
          role: el.getAttribute('role') || '',
          ariaModal: el.getAttribute('aria-modal'),
          bg: st.backgroundColor,
          'data-hk-surface': el.getAttribute('data-hk-surface'),
          ancestors,
        });
      }
      const isExternalPortalChild = (() => {
        let topAnc = el;
        while (topAnc.parentElement && topAnc.parentElement !== document.body) topAnc = topAnc.parentElement;
        return (
          topAnc !== el &&
          topAnc.parentElement === document.body &&
          topAnc.id !== 'root' &&
          topAnc.id !== 'app' &&
          !topAnc.hasAttribute('data-hk-app-root') &&
          !HK_OWN_IDS.has(topAnc.id)
        );
      })();
      if (
        (
          ((st.position === 'fixed' || st.position === 'absolute') && r.width >= 80 && r.width <= 680 && r.height >= 30 && r.height <= 760) ||
          (isExternalPortalChild && r.width >= 100 && r.width <= 700 && r.height >= 36 && r.height <= 800 && (getBgAlpha(st.backgroundColor) >= 0.05 || hasVisibleBorder(st)))
        ) &&
        floatingOverlays.length < 30
      ) {
        floatingOverlays.push({
          tagName: el.tagName,
          id: el.id || '',
          role: el.getAttribute('role') || '',
          className: clsRaw.slice(0, 120),
          position: st.position,
          zIndex: st.zIndex,
          rect: {
            left: Math.round(r.left),
            top: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
            right: Math.round(r.right),
            bottom: Math.round(r.bottom),
          },
          backgroundColor: st.backgroundColor,
          borderRadius: st.borderRadius,
          borderTopWidth: st.borderTopWidth,
          backdropFilter: st.backdropFilter,
          'data-hk-surface': el.getAttribute('data-hk-surface'),
          'data-hk-tooltip': el.getAttribute('data-hk-tooltip'),
          textSample: (el.textContent || '').trim().slice(0, 60),
        });
      }
      // Header-zone layers (including strips/siblings/z-20 overlays too small for large-element list)
      // Skip scrolled-off elements (r.bottom < topChromeBottom - 4) so offscreen chat items never
      // exhaust the cap before reaching overlays / siblings later in DOM order.
      const hasShadowOrEdge =
        (st.boxShadow && st.boxShadow !== 'none') ||
        (st.backgroundImage && st.backgroundImage !== 'none') ||
        hasVisibleBorder(st) ||
        clsRaw.indexOf('browser-hole') !== -1;
      const isTransparentInline =
        (el.tagName === 'SPAN' || el.tagName === 'A' || el.tagName === 'LI' || el.tagName === 'OL' || el.tagName === 'UL' || el.tagName === 'NAV') &&
        getBgAlpha(st.backgroundColor) < 0.02 &&
        !hasShadowOrEdge;
      if (
        topHeaderElements.length < 60 &&
        r.bottom >= topChromeBottom - 4 &&
        r.top <= topChromeBottom + 160 &&
        r.width >= 20 &&
        r.height >= 4 &&
        r.height <= 260 &&
        !isTransparentInline
      ) {
        const bSt = getComputedStyle(el, '::before');
        const aSt = getComputedStyle(el, '::after');
        topHeaderElements.push({
          tagName: el.tagName,
          className: clsRaw.slice(0, 140),
          rect: {
            left: Math.round(r.left),
            top: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
            right: Math.round(r.right),
            bottom: Math.round(r.bottom),
          },
          backgroundColor: st.backgroundColor,
          backgroundImage: st.backgroundImage !== 'none' ? st.backgroundImage.slice(0, 80) : 'none',
          boxShadow: st.boxShadow !== 'none' ? st.boxShadow.slice(0, 100) : 'none',
          borderRadius: st.borderRadius,
          position: st.position,
          zIndex: st.zIndex,
          overflow: st.overflow + '/' + st.overflowY,
          before: bSt && bSt.content !== 'none' ? { bg: bSt.backgroundColor, bgImg: bSt.backgroundImage !== 'none' ? bSt.backgroundImage.slice(0, 60) : 'none', shadow: bSt.boxShadow !== 'none' ? bSt.boxShadow.slice(0, 60) : 'none', z: bSt.zIndex } : null,
          after: aSt && aSt.content !== 'none' ? { bg: aSt.backgroundColor, bgImg: aSt.backgroundImage !== 'none' ? aSt.backgroundImage.slice(0, 60) : 'none', shadow: aSt.boxShadow !== 'none' ? aSt.boxShadow.slice(0, 60) : 'none', z: aSt.zIndex } : null,
          'data-hk-surface': el.getAttribute('data-hk-surface'),
        });
      }
      if (r.width < minW || r.height < minH) continue;
      const eb = getComputedStyle(el, '::before');
      const ea = getComputedStyle(el, '::after');
      elements.push({
        tagName: el.tagName,
        className: clsRaw.slice(0, 120),
        rect: {
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
          right: Math.round(r.right),
          bottom: Math.round(r.bottom),
        },
        backgroundColor: st.backgroundColor,
        backgroundImage: (st.backgroundImage || '').slice(0, 80),
        borderRadius: st.borderRadius,
        borderTopWidth: st.borderTopWidth,
        ...(st.boxShadow && st.boxShadow !== 'none' ? { boxShadow: st.boxShadow.slice(0, 80) } : {}),
        ...(eb && eb.content !== 'none' ? { before: { bg: eb.backgroundColor, bgImg: eb.backgroundImage !== 'none' ? eb.backgroundImage.slice(0, 60) : 'none', shadow: eb.boxShadow !== 'none' ? eb.boxShadow.slice(0, 60) : 'none' } } : {}),
        ...(ea && ea.content !== 'none' ? { after: { bg: ea.backgroundColor, bgImg: ea.backgroundImage !== 'none' ? ea.backgroundImage.slice(0, 60) : 'none', shadow: ea.boxShadow !== 'none' ? ea.boxShadow.slice(0, 60) : 'none' } } : {}),
        'data-hk-surface': el.getAttribute('data-hk-surface'),
      });
    }
    const cLeft = typeof lastLayout.chatLeft === 'number' ? lastLayout.chatLeft : 256;
    const cRight = typeof lastLayout.chatRight === 'number' ? lastLayout.chatRight : vw;
    const probePoints = [
      { label: 'hdrTopHalf', x: Math.round(cLeft + 140), y: Math.round(topChromeBottom + 8) },
      { label: 'hdrBottomHalf', x: Math.round(cLeft + 140), y: Math.round(topChromeBottom + 26) },
      { label: 'hdrRightIcons', x: Math.round(cRight - 40), y: Math.round(topChromeBottom + 26) },
      { label: 'cornerEar', x: Math.round(cLeft + 4), y: Math.round(topChromeBottom + 40) },
    ];
    const topPointStacks = {};
    for (let pi = 0; pi < probePoints.length; pi++) {
      const pt = probePoints[pi];
      const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(pt.x, pt.y) : [];
      topPointStacks[pt.label + '@' + pt.x + ',' + pt.y] = stack.slice(0, 14).map((sEl) => {
        const sst = getComputedStyle(sEl);
        const scls = typeof sEl.className === 'string' ? sEl.className : (sEl.className && sEl.className.baseVal ? sEl.className.baseVal : '');
        const sr = sEl.getBoundingClientRect();
        const sb = getComputedStyle(sEl, '::before');
        const sa = getComputedStyle(sEl, '::after');
        return {
          tag: sEl.tagName,
          id: sEl.id || '',
          cls: scls.slice(0, 100),
          rect: [Math.round(sr.left), Math.round(sr.top), Math.round(sr.right), Math.round(sr.bottom)],
          bg: sst.backgroundColor,
          bgImg: sst.backgroundImage !== 'none' ? sst.backgroundImage.slice(0, 60) : 'none',
          shadow: sst.boxShadow !== 'none' ? sst.boxShadow.slice(0, 80) : 'none',
          rad: sst.borderRadius,
          z: sst.zIndex,
          surf: sEl.getAttribute('data-hk-surface'),
          before: sb && sb.content !== 'none' ? { bg: sb.backgroundColor, shadow: sb.boxShadow !== 'none' ? sb.boxShadow.slice(0, 60) : 'none', z: sb.zIndex } : null,
          after: sa && sa.content !== 'none' ? { bg: sa.backgroundColor, shadow: sa.boxShadow !== 'none' ? sa.boxShadow.slice(0, 60) : 'none', z: sa.zIndex } : null,
        };
      });
    }
    const stRect = stageEl ? stageEl.getBoundingClientRect() : null;
    const dfRect = decorFrameEl ? decorFrameEl.getBoundingClientRect() : null;
    const heroEl = stageEl ? stageEl.querySelector('.hk-hero-unit') : null;
    const hrRect = heroEl ? heroEl.getBoundingClientRect() : null;
    const tBtn = toggleEl && toggleEl.isConnected ? toggleEl : document.getElementById('hakimi-theme-toggle');
    const tRect = tBtn ? tBtn.getBoundingClientRect() : null;
    const toggleDiag = tBtn
      ? {
          behind: tBtn.getAttribute('data-hk-behind') === '1',
          zIndex: getComputedStyle(tBtn).zIndex,
          pointerEvents: getComputedStyle(tBtn).pointerEvents,
          rect: tRect ? [Math.round(tRect.left), Math.round(tRect.top), Math.round(tRect.width), Math.round(tRect.height)] : null,
        }
      : null;
    const sidebarActive = Array.from(document.querySelectorAll('[data-hk-surface="sidebar-active"]')).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50),
        cls: elementClassName(el).slice(0, 140),
        attrs: Object.fromEntries(Array.from(el.attributes).filter((a) => a.name !== 'class').map((a) => [a.name, a.value])),
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      };
    });
    return {
      version: '6.7.3-crystal-glass',
      active: isThemeOn(),
      clarity: currentClarity,
      viewport: { width: vw, height: vh },
      topChromeBottom,
      stage: stRect
        ? { left: Math.round(stRect.left), top: Math.round(stRect.top), width: Math.round(stRect.width), height: Math.round(stRect.height) }
        : lastLayout.stage,
      decorFrameRect: dfRect
        ? { left: Math.round(dfRect.left), top: Math.round(dfRect.top), width: Math.round(dfRect.width), height: Math.round(dfRect.height), right: Math.round(dfRect.right), bottom: Math.round(dfRect.bottom) }
        : null,
      heroRect: hrRect
        ? { left: Math.round(hrRect.left), top: Math.round(hrRect.top), width: Math.round(hrRect.width), height: Math.round(hrRect.height), right: Math.round(hrRect.right), bottom: Math.round(hrRect.bottom) }
        : null,
      chatLeft: lastLayout.chatLeft,
      chatRight: lastLayout.chatRight,
      sidebarRight: lastLayout.sidebarRight,
      rightPaneLeft: lastLayout.rightPaneLeft,
      rightOpen: Boolean(lastLayout.rightOpen),
      separatorRightX: lastLayout.separatorRightX ?? null,
      toggle: toggleDiag,
      sidebarActive,
      floatingOverlays,
      overviewMatches,
      topPointStacks,
      topHeaderElements,
      elements,
    };
  }

  let scanTimer = null;
  function scheduleScan() {
    if (isPaneAnimating) {
      paneAnimPendingScan = true;
      return;
    }
    if (isAnyScrolling() && !isRecentConvSwitch()) {
      scanDeferredDuringScroll = true;
      return;
    }
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (isPaneAnimating) {
        paneAnimPendingScan = true;
        return;
      }
      if (isAnyScrolling() && !isRecentConvSwitch()) {
        scanDeferredDuringScroll = true;
        return;
      }
      requestAnimationFrame(scanAndLayout);
    }, 120);
  }

  function setPerfMode(mode, announce) {
    const next = mode === 'lite' ? 'lite' : 'balanced';
    currentPerfMode = next;
    if (next === 'lite') {
      document.documentElement.setAttribute('data-hk-perf', 'lite');
    } else {
      document.documentElement.removeAttribute('data-hk-perf');
    }
    try { localStorage.setItem(PERF_KEY, next); } catch (_) {}
    if (announce) {
      showHkToast(next === 'lite' ? '✦ 性能模式：轻量流畅（关闭正文卡片模糊）' : '✦ 性能模式：均衡晶透（默认）');
    }
  }

  function setClarity(val, announce) {
    currentClarity = clampClarity(val);
    document.documentElement.style.setProperty('--hk-bg-clarity', String(currentClarity));
    try { localStorage.setItem(CLARITY_KEY, String(currentClarity)); } catch (_) {}
    broadcastThemeState();
    if (announce) {
      showHkToast('✦ 背景清晰度：' + currentClarity.toFixed(2));
    }
  }

  function cycleClarity() {
    let idx = CLARITY_PRESETS.findIndex((p) => Math.abs(p.value - currentClarity) < 0.06);
    const next = CLARITY_PRESETS[(idx + 1) % CLARITY_PRESETS.length];
    setClarity(next.value, false);
    showHkToast('✦ 衬底透明度：' + next.label);
  }

  function setEnabled(on) {
    document.documentElement.classList.toggle('hakimi-theme-on', on);
    try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch (_) {}
    const btn = document.getElementById('hakimi-theme-toggle');
    if (btn) btn.textContent = on ? '✦ 星轨 v6.7.3' : '✧ 原版';
    broadcastThemeState();
    if (on) {
      sidebarDirty = true;
      scheduleScan();
    } else {
      leavePaneAnim(false);
      clearBrowserHoleCutouts();
    }
    scheduleToggleLayerSync();
  }

  function mount() {
    if (document.getElementById('hakimi-theme-style')) return;

    const style = document.createElement('style');
    style.id = 'hakimi-theme-style';
    style.textContent = CSS_TEXT;
    document.head.append(style);

    probeGlassCapability();
    setupResizeSuspension();

    stageEl = document.createElement('div');
    stageEl.id = 'hakimi-theme-stage';
    stageEl.innerHTML =
      '<canvas class="hk-bg-canvas" data-asset="backdrop"></canvas>' +
      '<canvas class="hk-stars-canvas"></canvas>' +
      BG_SVG +
      '<div class="hk-meteor"></div>' +
      '<div class="hk-chat-decor-frame">' +
      '  <div class="hk-props-layer">' +
      '    <canvas class="hk-prop hk-ribbon" data-asset="ribbon"></canvas>' +
      '    <div class="hk-pendant-wrap"><div class="hk-pendant-cord"></div><canvas class="hk-pendant" data-asset="pendant"></canvas></div>' +
      '    <div class="hk-hourglass-unit">' +
      '      <div class="hk-hg-thread"></div>' +
             HG_ANCHOR_SVG +
      '      <div class="hk-hg-glow"></div>' +
             HG_RING_SVG +
      '      <canvas class="hk-hourglass" data-asset="hourglass"></canvas>' +
      '    </div>' +
      '    <div class="hk-bl-group">' +
      '      <canvas class="hk-cat" data-asset="cat"></canvas>' +
      '      <div class="hk-lantern-wrap"><div class="hk-lantern-glow"></div><canvas class="hk-lantern" data-asset="lantern"></canvas></div>' +
      '    </div>' +
      '    <div class="hk-hero-unit">' +
             HERO_BACK_SVG +
      '      <canvas class="hk-hero" data-asset="hero"></canvas>' +
             HERO_FRONT_SVG +
      '    </div>' +
      '  </div>' +
      '  <div class="hk-reading-veil"></div>' +
         FRAME_SVG +
      '</div>' +
      BOKEH_HTML;
    document.body.prepend(stageEl);

    decorFrameEl = stageEl.querySelector('.hk-chat-decor-frame');
    starsCanvasEl = stageEl.querySelector('.hk-stars-canvas');

    stageEl.querySelectorAll('canvas[data-asset]').forEach((cv) => {
      const key = cv.getAttribute('data-asset');
      paintCutoutCanvas(cv, ASSETS[key], ASSET_FILTERS[key]);
    });

    const btn = document.createElement('button');
    btn.id = 'hakimi-theme-toggle';
    btn.type = 'button';
    btn.title = '左键或 Alt+Shift+H 切换哈基米星轨皮肤 v1.2；右键或 Shift+左键切换清晰度；中键或 Alt+Shift+P 切换轻量流畅模式；Ctrl+Alt+Shift+H 复制诊断信息（有按钮/标签重叠时自动沉底避让）';
    btn.addEventListener('pointerenter', () => {
      syncToggleLayer();
    }, { passive: true });
    btn.addEventListener('pointerdown', (ev) => {
      if (btn.getAttribute('data-hk-behind') === '1' || syncToggleLayer()) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
    btn.addEventListener('click', (ev) => {
      if (btn.getAttribute('data-hk-behind') === '1' || syncToggleLayer()) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.shiftKey) {
        ev.preventDefault();
        cycleClarity();
        return;
      }
      setEnabled(!isThemeOn());
    });
    btn.addEventListener('auxclick', (ev) => {
      if (btn.getAttribute('data-hk-behind') === '1' || syncToggleLayer()) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.button === 1) {
        ev.preventDefault();
        setPerfMode(currentPerfMode === 'lite' ? 'balanced' : 'lite', true);
      }
    });
    btn.addEventListener('contextmenu', (ev) => {
      if (btn.getAttribute('data-hk-behind') === '1' || syncToggleLayer()) {
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      cycleClarity();
    });
    toggleEl = btn;
    ensureToggleDomOrder(btn);
    if (!btn.isConnected) document.body.append(btn);

    let savedClarity = 1.0;
    try {
      const raw = localStorage.getItem(CLARITY_KEY);
      if (raw !== null) savedClarity = clampClarity(raw);
    } catch (_) {}
    setClarity(savedClarity, false);

    let savedPerf = 'balanced';
    try {
      const rawPerf = localStorage.getItem(PERF_KEY);
      if (rawPerf === 'lite') savedPerf = 'lite';
    } catch (_) {}
    setPerfMode(savedPerf, false);

    let saved = '1';
    try { saved = localStorage.getItem(STORAGE_KEY) ?? '1'; } catch (_) {}
    setEnabled(saved !== '0');

    setupFileContextMenu();

    // Pause stage animations while hidden/inactive to save idle GPU/battery
    const syncInactiveState = (inactive) => {
      if (inactive) document.documentElement.setAttribute('data-hk-inactive', '1');
      else document.documentElement.removeAttribute('data-hk-inactive');
    };
    document.addEventListener('visibilitychange', () => {
      syncInactiveState(Boolean(document.hidden));
    });
    window.addEventListener('blur', () => {
      if (!window.__HAKIMI_PREVIEW_MODE__) syncInactiveState(true);
    });
    window.addEventListener('focus', () => {
      syncInactiveState(Boolean(document.hidden));
    });

    // Expose lightweight control & diagnostics API for DevTools / user tweaking
    try {
      window.__hakimiTheme = {
        version: '1.2.0-crystal-glass',
        setEnabled,
        setClarity: (v) => setClarity(v, true),
        setPerfMode: (m) => setPerfMode(m, true),
        getState: () => ({ active: isThemeOn(), clarity: currentClarity, perfMode: currentPerfMode }),
        rescan: () => {
          geoTrackActive = false;
          geoTrackToken++;
          sidebarDirty = true;
          scanAndLayout();
        },
        syncToggleLayer,
        dump: dumpDiagnostics,
      };
    } catch (_) {}

    // Strict scan-loop guard: any mutation/transition/animation authored by our
    // own stage must never be able to feed the classifier again.
    const isOwnNode = (n) => Boolean(n && n.nodeType === 1 && (HK_OWN_IDS.has(n.id) || (stageEl && stageEl.contains(n))));

    // Diagnostics hotkey: Ctrl+Alt+Shift+H copies large-element layout/surface JSON to clipboard
    // Perf mode hotkey: Alt+Shift+P toggles balanced / lite mode
    document.addEventListener('keydown', async (ev) => {
      if (ev.ctrlKey && ev.altKey && ev.shiftKey && (ev.key === 'H' || ev.key === 'h' || ev.code === 'KeyH')) {
        ev.preventDefault();
        const payload = JSON.stringify(dumpDiagnostics(), null, 2);
        await copyText(payload);
        showHkToast('已复制 Hakimi 诊断信息');
      } else if (!ev.ctrlKey && !ev.metaKey && ev.altKey && ev.shiftKey && (ev.key === 'H' || ev.key === 'h' || ev.code === 'KeyH')) {
        ev.preventDefault();
        const nextOn = !isThemeOn();
        setEnabled(nextOn);
        showHkToast(nextOn ? '✦ 已开启星轨皮肤' : '✧ 已切回原版界面');
      } else if (!ev.ctrlKey && !ev.metaKey && ev.altKey && ev.shiftKey && (ev.key === 'P' || ev.key === 'p' || ev.code === 'KeyP')) {
        ev.preventDefault();
        setPerfMode(currentPerfMode === 'lite' ? 'balanced' : 'lite', true);
      }
    }, true);

    // Lightweight top-strip pointermove guard: sinks #hakimi-theme-toggle before pointer reaches
    // hover-revealed titlebar buttons/tabs (zero overhead outside top 56px strip near the pill).
    document.addEventListener('pointermove', (ev) => {
      if (!ev || ev.clientY > 56) return;
      if (lastToggleCenterX >= 0 && Math.abs(ev.clientX - lastToggleCenterX) > 150) return;
      scheduleToggleLayerSync();
    }, { passive: true, capture: true });

    // Keyboard-driven panel toggles (and any modified shortcut that may resize a
    // side panel) start the lightweight settle loop immediately, no click needed.
    // Also refresh interactive prompt selection when navigating choices via keyboard.
    const PROMPT_NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', ' ', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    document.addEventListener('keydown', (ev) => {
      if (!ev || ev.repeat || isOwnNode(ev.target)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) {
        if (isThemeOn()) {
          Promise.resolve().then(() => {
            syncKnownRightPanesFast(window.innerWidth || 1920, window.innerHeight || 1080);
          });
          if (!geoTrackActive) startGeometryTrack(320);
          scheduleScan();
        }
      } else if (PROMPT_NAV_KEYS.has(ev.key)) {
        const prompts = document.querySelectorAll('[data-hk-surface="prompt"]');
        if (prompts.length > 0) {
          for (let i = 0; i < prompts.length; i++) recordPromptKeyNav(prompts[i]);
          requestAnimationFrame(() => {
            for (let i = 0; i < prompts.length; i++) tagPromptRows(prompts[i], { fromKeyNav: true });
          });
        }
      }
    }, true);

    // Width / flex / transform transitions and keyframe-driven pane reveals.
    const handleLayoutTransition = (ev) => {
      const target = ev.target;
      if (!target || target.nodeType !== 1 || isOwnNode(target)) return;
      if (
        (ev.type === 'transitionrun' || ev.type === 'transitionend') &&
        ev.propertyName &&
        !LAYOUT_TRANSITION_PROPS.has(ev.propertyName)
      ) {
        return;
      }
      const sbAnc = target.closest ? target.closest('[data-hk-surface="sidebar"]') : null;
      if (sbAnc && target !== sbAnc && !isPanelLikeElement(target)) return;
      const now = performance.now();
      if (ev.type === 'transitionrun' && now - lastGeoEventTs < 40) return;
      lastGeoEventTs = now;
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      if (!isLayoutSizedTransitionTarget(target, vh)) return;

      // 0ms synchronous right-pane tagging on transitionrun/transitionend so animated
      // 0->W or translateX drawers never flash native black on Frame 0.
      const fastPane = fastClassifyRightPane(target, vw, vh, true);
      if (!fastPane) registerGeometryCandidate(target);

      const sbEl = layoutAnchors.sidebarEl || lastKnownSidebarEl;
      const isDedicatedSidebarWrap = Boolean(
        sbEl &&
        target !== sbEl &&
        target !== document.body &&
        !target.hasAttribute('data-hk-app-root') &&
        target.id !== 'root' &&
        target.id !== 'app' &&
        target.contains(sbEl) &&
        !isCenterChatContainer(target)
      );
      const isPaneOrSidebarTransition = Boolean(
        fastPane ||
        (sbEl && target === sbEl) ||
        isDedicatedSidebarWrap ||
        isRightPaneCandidate(target, vw, vh) ||
        (isPanelLikeElement(target) && !isCenterChatContainer(target))
      );

      if (ev.type === 'transitionrun' || ev.type === 'animationstart') {
        if (!isPaneOrSidebarTransition) return;
        if (!document.documentElement.hasAttribute('data-resizing')) {
          enterPaneAnim(260);
        }
        paneAnimPendingScan = true;
        const movedNow = syncDecorFrameGeometry(true);
        if (!geoTrackActive) startGeometryTrack(520, movedNow);
      } else {
        if (!isPaneOrSidebarTransition && !isPaneAnimating) return;
        // transitionend / animationend: settle decor geometry immediately and run ONE final scan.
        paneAnimPendingScan = true;
        if (isPaneAnimating) {
          leavePaneAnim(true);
        } else {
          const movedNow = syncDecorFrameGeometry(true);
          if (movedNow || fastPane) scheduleScan();
        }
      }
    };
    document.addEventListener('transitionrun', handleLayoutTransition, true);
    document.addEventListener('transitionend', handleLayoutTransition, true);
    document.addEventListener('animationstart', handleLayoutTransition, true);
    document.addEventListener('animationend', handleLayoutTransition, true);

    // Scan-loop guard + synchronous microtask fast-path for newly mounted right panes & popovers (0ms before Frame 1!)
    const layoutMutationAttrs = new Set(['style', 'class', 'hidden', 'aria-expanded']);
    const mo = new MutationObserver((records) => {
      let needScan = false;
      let layoutDirty = false;
      let needAncestorSanitize = false;
      let needFastQueue = false;
      let needFastPrompt = false;
      let needKnownRightPaneCheck = false;
      let needBrowserHoleSync = false;
      let composerToSanitize = null;
      let needComposerFallbackLookup = false;
      const dirtyPrompts = new Set();
      const dirtyQueues = new Set();
      const dirtySidebars = new Set();
      const dirtyModals = new Set();
      const fastChatRoots = new Set();
      const seenAttrPerTarget = new Map();
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      const themeOn = isThemeOn();
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (isOwnNode(rec.target)) continue;
        if (rec.type === 'childList') {
          let hasExternal = false;
          const targetInSb = Boolean(rec.target && rec.target.nodeType === 1 && rec.target.closest && rec.target.closest('[data-hk-surface="sidebar"]'));
          for (let j = 0; j < rec.addedNodes.length; j++) {
            const added = rec.addedNodes[j];
            if (isOwnNode(added)) continue;
            hasExternal = true;
            if (
              themeOn &&
              added.nodeType === 1 &&
              ((added.hasAttribute && added.hasAttribute('data-browser-hole')) ||
                (added.querySelector && added.querySelector('[data-browser-hole]')))
            ) {
              needBrowserHoleSync = true;
            }
            const addedParentModal =
              added.nodeType === 1 && added.closest ? added.closest('[data-hk-surface="modal"]') : null;
            if (addedParentModal) {
              const isNestedPopup = Boolean(
                (added.matches && added.matches(MODAL_NESTED_POPUP_SEL)) ||
                (added.querySelector && added.querySelector(MODAL_NESTED_POPUP_SEL))
              );
              if (isNestedPopup) {
                classifyOverlaySubtree(added, false);
              } else {
                dirtyModals.add(addedParentModal);
              }
              continue;
            }
            // Two-phase / Suspense modal mount: when content mounts inside an existing untagged
            // [role="dialog"] / [aria-modal="true"], classify the ancestor dialog synchronously at 0ms.
            const ancUntaggedDialog =
              added.nodeType === 1 && added.closest
                ? added.closest('[role="dialog"], [aria-modal="true"]')
                : null;
            if (
              ancUntaggedDialog &&
              ancUntaggedDialog !== added &&
              !ancUntaggedDialog.getAttribute('data-hk-surface')
            ) {
              classifyOverlaySubtree(ancUntaggedDialog, false);
              if (ancUntaggedDialog.getAttribute('data-hk-surface') === 'modal') {
                continue;
              }
            }
            // 0ms Frame-0 right-pane fast-path BEFORE isOverlayCandidateNode so newly mounted
            // right sidebars get `pane` + `pane-inner` at 0ms and never waste ms in classifyOverlaySubtree!
            let handledRightPane = false;
            if (themeOn && !targetInSb && added.nodeType === 1 && !FAST_CHAT_SKIP_LEAF_TAGS.has(added.tagName)) {
              const fastPane = fastClassifyRightPane(added, vw, vh, false);
              if (fastPane) {
                handledRightPane = true;
                layoutDirty = true;
                const justOpened = Boolean(fastPane.__hkNewlyStamped);
                fastPane.__hkNewlyStamped = false;
                const fastMotion = hasLayoutMotion(getComputedStyle(fastPane)) || (fastPane.parentElement && hasLayoutMotion(getComputedStyle(fastPane.parentElement)));
                if (fastMotion && !document.documentElement.hasAttribute('data-resizing')) {
                  enterPaneAnim(260);
                  paneAnimPendingScan = true;
                  syncDecorFrameGeometry(true);
                  if (!geoTrackActive) startGeometryTrack(520, true, 140);
                } else if (justOpened && !document.documentElement.hasAttribute('data-resizing')) {
                  syncDecorFrameGeometry(true);
                  if (!geoTrackActive) startGeometryTrack(360, true, 90);
                } else {
                  syncDecorFrameGeometry(true);
                }
              }
            }
            if (!handledRightPane) {
              if (added.nodeType === 1 && isOverlayCandidateNode(added)) {
                classifyOverlaySubtree(added, false);
              } else if (added.nodeType === 1 && added.closest) {
                const parentPop = added.closest('[data-hk-surface="popover"]');
                if (parentPop) tagPopoverItems(parentPop);
                const parentPrompt = added.closest('[data-hk-surface="prompt"]');
                if (parentPrompt) dirtyPrompts.add(parentPrompt);
                const parentQueue = added.closest('[data-hk-surface="queue"]');
                if (parentQueue) dirtyQueues.add(parentQueue);
                const parentSb = added.closest('[data-hk-surface="sidebar"]');
                if (parentSb) dirtySidebars.add(parentSb);

                if (!parentPrompt && !parentQueue && !added.closest('[data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="code"], [data-hk-surface="sidebar"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], pre, code')) {
                  const txt = added.textContent || '';
                  if (txt.length <= 12000 && !(added.querySelector && added.querySelector('[data-hk-surface="ai-prose"], [data-hk-surface="bubble"], article'))) {
                    if (QUEUE_SEMANTIC_RE.test(txt) || (added.querySelector && added.querySelector('[data-testid="queued-decorators"], [aria-label*="queued" i], [aria-label*="排队"]'))) {
                      needFastQueue = true;
                    }
                    if (PROMPT_SEMANTIC_RE.test(txt) || (added.querySelector && added.querySelector('button, [role="button"]') && /提交|跳过|允许|Submit|Skip|Allow/i.test(txt))) {
                      needFastPrompt = true;
                    }
                  }
                }
              }
            }
            // 0ms Frame-0 inline review/Markdown comment card classification (even inside non-chat panes!)
            if (
              themeOn &&
              !targetInSb &&
              added.nodeType === 1 &&
              !FAST_CHAT_SKIP_LEAF_TAGS.has(added.tagName) &&
              !(FAST_CHAT_INLINE_TAGS.has(added.tagName) && !added.firstElementChild) &&
              !(added.closest && added.closest('[data-hk-surface="sidebar"], [data-hk-surface="modal"], [data-hk-surface="modal-backdrop"], [data-hk-surface="prompt"], [data-hk-surface="code"], [data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="composer"], [data-hk-surface="queue"], [data-hk-surface="comment"], pre, code'))
            ) {
              if (added.matches && added.matches('textarea, [contenteditable="true"]')) {
                const cCard = findInlineCommentCard(added, vw, vh);
                if (cCard) stampCommentCard(cCard);
              } else if (added.querySelectorAll) {
                const cInputs = added.querySelectorAll('textarea, [contenteditable="true"]');
                for (let ci = 0; ci < cInputs.length; ci++) {
                  const cCard = findInlineCommentCard(cInputs[ci], vw, vh);
                  if (cCard) stampCommentCard(cCard);
                }
              }
            }
            // Run outside the isOverlayCandidateNode else-if trap so standalone
            // position:absolute fade bars and freshly mounted chat panes are classified at 0ms.
            if (!handledRightPane && themeOn && added.nodeType === 1) {
              const panelLike = !targetInSb && isPanelLikeElement(added);
              const rightCand = !targetInSb && isRightPaneCandidate(added, vw, vh);
              if (panelLike || rightCand) {
                layoutDirty = true;
              }
              if (!rightCand && shouldCollectFastChatRoot(added, vw, vh)) {
                fastChatRoots.add(added);
              }
            }
          }
          if (!hasExternal) {
            for (let j = 0; j < rec.removedNodes.length; j++) {
              const removed = rec.removedNodes[j];
              if (isOwnNode(removed)) continue;
              hasExternal = true;
              if (!targetInSb && removed.nodeType === 1 && isPanelLikeElement(removed)) layoutDirty = true;
            }
          }
          if (!hasExternal) continue;
          if (themeOn && hasActiveBrowserHole && rec.removedNodes.length > 0) {
            needBrowserHoleSync = true;
          }
          let sidebarOnlyRec = false;
          let modalOnlyRec = false;
          if (rec.target && rec.target.nodeType === 1 && rec.target.closest) {
            const parentModal = rec.target.closest('[data-hk-surface="modal"]');
            if (parentModal) {
              dirtyModals.add(parentModal);
              if (!layoutDirty) modalOnlyRec = true;
            }
            const parentPrompt = rec.target.closest('[data-hk-surface="prompt"]');
            if (parentPrompt) dirtyPrompts.add(parentPrompt);
            const parentQueue = rec.target.closest('[data-hk-surface="queue"]');
            if (parentQueue) dirtyQueues.add(parentQueue);
            const parentSb = rec.target.closest('[data-hk-surface="sidebar"]');
            if (parentSb) {
              dirtySidebars.add(parentSb);
              if (!layoutDirty && !parentPrompt && !parentQueue) {
                sidebarOnlyRec = true;
              }
            }
          }
          if (!sidebarOnlyRec && !modalOnlyRec) needScan = true;
        } else {
          const attr = rec.attributeName;
          if (attr && attr.startsWith('data-hk-')) continue;
          if (attr === 'data-browser-hole') {
            if (themeOn) {
              needBrowserHoleSync = true;
              if (rec.target && rec.target.nodeType === 1 && rec.target.closest && !rec.target.closest('[data-hk-surface="pane"]')) {
                needScan = true;
              }
            }
            continue;
          }
          if (rec.target && attr) {
            let attrSet = seenAttrPerTarget.get(rec.target);
            if (attrSet && attrSet.has(attr)) continue;
            if (!attrSet) {
              attrSet = new Set();
              seenAttrPerTarget.set(rec.target, attrSet);
            }
            attrSet.add(attr);
          }
          const attrParentModal =
            rec.target && rec.target.nodeType === 1 && rec.target.closest
              ? rec.target.closest('[data-hk-surface="modal"]')
              : null;
          if (attrParentModal) {
            if (rec.target !== attrParentModal) {
              dirtyModals.add(attrParentModal);
            }
            const mdState = rec.target.getAttribute('data-state');
            if (
              attr === 'data-state' &&
              (mdState === 'open' || mdState === 'delayed-open' || mdState === 'instant-open') &&
              ((rec.target.matches && rec.target.matches(MODAL_NESTED_POPUP_SEL)) || (rec.target.querySelector && rec.target.querySelector(MODAL_NESTED_POPUP_SEL)))
            ) {
              classifyOverlaySubtree(rec.target, false);
            }
            continue;
          }
          const isChatAncestorMutation =
            (attr === 'style' || attr === 'class') && isChatGlassAncestor(rec.target);
          if (isChatAncestorMutation) needAncestorSanitize = true;
          if (
            themeOn &&
            (attr === 'style' || attr === 'class') &&
            rec.target &&
            rec.target.nodeType === 1
          ) {
            if (rec.target.getAttribute('data-hk-surface') === 'composer') {
              composerToSanitize = rec.target;
            } else if (!isPaneAnimating && !composerToSanitize && !rec.target.closest('[data-hk-surface="sidebar"]')) {
              const mainComp = layoutAnchors.mainComposerEl;
              if (mainComp && mainComp.isConnected && rec.target.contains(mainComp)) {
                composerToSanitize = mainComp;
              } else if (!mainComp) {
                needComposerFallbackLookup = true;
              }
            }
          }
          const attrParentSb =
            rec.target && rec.target.nodeType === 1 && rec.target.closest
              ? rec.target.closest('[data-hk-surface="sidebar"]')
              : null;
          if (
            rec.target &&
            rec.target.nodeType === 1 &&
            rec.target.closest &&
            (attr === 'aria-selected' || attr === 'aria-checked' || attr === 'aria-current' || attr === 'aria-pressed' || attr === 'data-active' || attr === 'data-selected' || attr === 'data-current' || attr === 'data-state' || attr === 'data-highlighted')
          ) {
            const parentPop = rec.target.closest('[data-hk-surface="popover"]');
            if (parentPop) tagPopoverItems(parentPop);
            const parentPrompt = rec.target.closest('[data-hk-surface="prompt"]');
            if (parentPrompt) dirtyPrompts.add(parentPrompt);
            if (attrParentSb) {
              const inSbActions = Boolean(rec.target.closest('[data-hk-sb-actions="1"]'));
              if (!(inSbActions && (attr === 'data-state' || attr === 'aria-expanded'))) {
                dirtySidebars.add(attrParentSb);
              }
            }
          } else if (
            rec.target &&
            rec.target.nodeType === 1 &&
            rec.target.closest &&
            attr === 'class'
          ) {
            const parentPrompt = rec.target.closest('[data-hk-surface="prompt"]');
            if (parentPrompt && rec.target !== parentPrompt) dirtyPrompts.add(parentPrompt);
            const parentQueue = rec.target.closest('[data-hk-surface="queue"]');
            if (parentQueue && rec.target !== parentQueue) dirtyQueues.add(parentQueue);
            if (attrParentSb && rec.target !== attrParentSb && !rec.target.closest('[data-hk-sb-actions="1"]')) {
              dirtySidebars.add(attrParentSb);
            }
          } else if (
            rec.target &&
            rec.target.nodeType === 1 &&
            rec.target.closest &&
            attr === 'style' &&
            rec.target.getAttribute('data-hk-sb-label') !== '1'
          ) {
            const parentPrompt = rec.target.closest('[data-hk-surface="prompt"]');
            if (parentPrompt && rec.target !== parentPrompt) dirtyPrompts.add(parentPrompt);
            const parentQueue = rec.target.closest('[data-hk-surface="queue"]');
            if (parentQueue && rec.target !== parentQueue) dirtyQueues.add(parentQueue);
          }
          // Scroll-container / virtualizer style/class mutations strictly inside the sidebar
          // must never escalate to a full-page scanAndLayout() or startGeometryTrack().
          if (attrParentSb && rec.target !== attrParentSb && !isPanelLikeElement(rec.target) && (attr === 'style' || attr === 'class')) {
            continue;
          }
          // 0ms Frame-0 right-pane reveal fast-path on style/class/hidden/data-state mutations
          // (handles width:0->W, transform:translateX(100%)->0, and #root.right-closed removal BEFORE paint!)
          let attrHandledRightPane = false;
          if (
            themeOn &&
            rec.target &&
            rec.target.nodeType === 1 &&
            (attr === 'style' || attr === 'class' || attr === 'hidden' || attr === 'data-state')
          ) {
            const isRootShell = rec.target.hasAttribute('data-hk-app-root') || rec.target.id === 'root' || rec.target.id === 'app';
            if (isRootShell) {
              needKnownRightPaneCheck = true;
            } else if (!attrParentSb) {
              const fastPane = fastClassifyRightPane(rec.target, vw, vh, false);
              if (fastPane) {
                attrHandledRightPane = true;
                layoutDirty = true;
                const justOpened = Boolean(fastPane.__hkNewlyStamped);
                fastPane.__hkNewlyStamped = false;
                const fastMotion = hasLayoutMotion(getComputedStyle(fastPane)) || (fastPane.parentElement && hasLayoutMotion(getComputedStyle(fastPane.parentElement)));
                if (fastMotion && !document.documentElement.hasAttribute('data-resizing')) {
                  enterPaneAnim(260);
                  paneAnimPendingScan = true;
                  syncDecorFrameGeometry(true);
                  if (!geoTrackActive) startGeometryTrack(520, true, 140);
                } else if (justOpened && !document.documentElement.hasAttribute('data-resizing')) {
                  syncDecorFrameGeometry(true);
                  if (!geoTrackActive) startGeometryTrack(360, true, 90);
                } else {
                  if (syncDecorFrameGeometry(true) && geoTrackActive && !isPaneAnimating && !document.documentElement.hasAttribute('data-resizing')) {
                    enterPaneAnim(200);
                    paneAnimPendingScan = true;
                  }
                }
              } else if (isPanelLikeElement(rec.target) && !isCenterChatContainer(rec.target)) {
                needKnownRightPaneCheck = true;
                if (hasLayoutMotion(getComputedStyle(rec.target)) && !document.documentElement.hasAttribute('data-resizing')) {
                  enterPaneAnim(260);
                  syncDecorFrameGeometry(true);
                  if (!geoTrackActive) startGeometryTrack(520, true);
                }
              }
            } else if (rec.target === attrParentSb && (attr === 'style' || attr === 'class')) {
              if (hasLayoutMotion(getComputedStyle(rec.target)) && !document.documentElement.hasAttribute('data-resizing')) {
                enterPaneAnim(260);
              }
            }
          }
          // Synchronous Frame-0 modal reveal fast-path (hidden / aria-hidden / display:none->flex /
          // opacity-0->1 / role="dialog" / aria-modal="true" / data-state="open") BEFORE bailouts.
          let largeTargetChecked = false;
          let isLargeTarget = false;
          const checkLargeTarget = () => {
            if (!largeTargetChecked) {
              largeTargetChecked = true;
              isLargeTarget = isLargeLayoutMutationTarget(rec.target, vh);
            }
            return isLargeTarget;
          };
          if (
            !attrHandledRightPane &&
            themeOn &&
            rec.target &&
            rec.target.nodeType === 1 &&
            !attrParentSb &&
            !rec.target.hasAttribute('data-hk-app-root') &&
            rec.target.id !== 'root' &&
            rec.target.id !== 'app'
          ) {
            const isSelfDialog = Boolean(rec.target.matches && rec.target.matches('[role="dialog"], [aria-modal="true"]'));
            if (attr === 'role' || attr === 'aria-modal') {
              if (isSelfDialog) classifyOverlaySubtree(rec.target, false);
            } else if (attr === 'hidden' || attr === 'aria-hidden') {
              if (isSelfDialog || (rec.target.querySelector && rec.target.querySelector('[role="dialog"], [aria-modal="true"]'))) {
                classifyOverlaySubtree(rec.target, false);
              }
            } else if (attr === 'style' || attr === 'class') {
              if (isSelfDialog) {
                classifyOverlaySubtree(rec.target, false);
              } else if (
                !rec.target.closest('[data-hk-surface="ai-prose"], [data-hk-surface="bubble"], [data-hk-surface="code"], [data-hk-surface="composer"], [data-hk-surface="pane"]') &&
                checkLargeTarget() &&
                isOverlayCandidateNode(rec.target)
              ) {
                classifyOverlaySubtree(rec.target, false);
              }
            }
          }
          if (!attrHandledRightPane && layoutMutationAttrs.has(attr) && !checkLargeTarget()) {
            // Tiny hover/button/icon animations never force a full scan; chat-glass
            // ancestors still take the cheap sanitizer fast-path above.
            continue;
          }
          const dState = rec.target && rec.target.nodeType === 1 ? rec.target.getAttribute('data-state') : null;
          if (
            !attrHandledRightPane &&
            rec.type === 'attributes' &&
            attr === 'data-state' &&
            (dState === 'open' || dState === 'delayed-open' || dState === 'instant-open') &&
            isOverlayCandidateNode(rec.target)
          ) {
            classifyOverlaySubtree(rec.target, false);
          }
          needScan = true;
          if (layoutMutationAttrs.has(attr) || attr === 'data-state') {
            if (attrHandledRightPane || checkLargeTarget() || isPanelLikeElement(rec.target)) {
              layoutDirty = true;
            }
          }
        }
      }
      if (themeOn) {
        if (needBrowserHoleSync || (hasActiveBrowserHole && layoutDirty)) {
          syncBrowserHoleCutouts();
          scheduleToggleLayerSync();
        }
        if (!composerToSanitize && needComposerFallbackLookup && document.body) {
          composerToSanitize = document.body.querySelector('[data-hk-surface="composer"]');
        }
        if (composerToSanitize && composerToSanitize.isConnected) {
          ensurePositionedForBefore(composerToSanitize, getComputedStyle(composerToSanitize));
          sanitizeComposerSurroundingLayers(composerToSanitize, vh);
        }
        if (needKnownRightPaneCheck) {
          if (syncKnownRightPanesFast(vw, vh)) {
            layoutDirty = true;
            if (!isPaneAnimating) syncDecorFrameGeometry(true);
          }
        }
        const sbEl = layoutAnchors.sidebarEl || document.querySelector('[data-hk-surface="sidebar"]');
        if (needFastPrompt) {
          const cw = (lastLayout.chatRight && lastLayout.chatLeft !== undefined)
            ? Math.max(240, lastLayout.chatRight - lastLayout.chatLeft)
            : Math.max(240, vw - 260);
          detectAndTagPrompts(vw, vh, sbEl, cw);
        }
        if (needFastQueue) {
          detectAndTagQueues(vw, vh, sbEl, null);
        }
        if (fastChatRoots.size > 0) {
          fastClassifyChatSubtree(fastChatRoots, vw, vh);
        }
      }
      if (dirtyModals.size > 0) {
        dirtyModals.forEach((m) => {
          if (m && m.isConnected && m.getAttribute('data-hk-surface') === 'modal') {
            syncModalSubsurfaces(m);
          }
        });
      }
      if (dirtyPrompts.size > 0) {
        dirtyPrompts.forEach((p) => tagPromptRows(p));
      }
      if (dirtyQueues.size > 0) {
        dirtyQueues.forEach((q) => tagQueueInner(q));
      }
      if (dirtySidebars.size > 0) {
        sidebarDirty = true;
        dirtySidebars.forEach((sb) => scheduleSidebarResync(sb));
      }
      if (needAncestorSanitize) {
        if (isPaneAnimating) paneAnimPendingScan = true;
        else sanitizeChatGlassAncestors();
      }
      if (needScan) {
        if (layoutDirty && !geoTrackActive) startGeometryTrack(320);
        scheduleScan();
        scheduleToggleLayerSync();
      } else if (layoutDirty) {
        scheduleToggleLayerSync();
      }
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-checked', 'aria-current', 'aria-pressed', 'aria-expanded', 'aria-hidden', 'aria-modal', 'role', 'data-active', 'data-selected', 'data-current', 'data-state', 'data-highlighted', 'data-browser-hole', 'hidden', 'style', 'class'],
    });
    // Passive capture scroll tracker: stamps data-hk-scrolling="1" globally during active
    // scroll (pauses stage animations, defers prose frost & scans) AND data-hk-sb-scrolling="1"
    // on sidebar scrolling, then runs one clean settle flush after ~150ms.
    window.addEventListener('scroll', (ev) => {
      if (!isThemeOn()) return;
      const t = ev.target;
      const sb = (t && t instanceof Element) ? t.closest('[data-hk-surface="sidebar"]') : null;
      // Ignore programmatic chat auto-scroll immediately following a sidebar conversation switch
      // so newly mounted ai-prose cards receive frost & ancestor sanitization at 0ms with zero stutter.
      if (!sb && isRecentConvSwitch()) {
        return;
      }
      if (!isAnyScrollingState) {
        isAnyScrollingState = true;
        document.documentElement.setAttribute('data-hk-scrolling', '1');
      }
      if (!sb) {
        chatScrolledSinceSettle = true;
        scheduleProseFrostSync();
      }
      if (anyScrollSettleTimer) clearTimeout(anyScrollSettleTimer);
      anyScrollSettleTimer = setTimeout(() => {
        anyScrollSettleTimer = null;
        isAnyScrollingState = false;
        const hadChatScroll = chatScrolledSinceSettle;
        chatScrolledSinceSettle = false;
        document.documentElement.removeAttribute('data-hk-scrolling');
        if (isThemeOn()) {
          if (proseFrostDeferred || hadChatScroll) {
            syncProseFrostCap();
            if (!scanDeferredDuringScroll) sanitizeChatGlassAncestors();
          }
          if (scanDeferredDuringScroll) {
            scanDeferredDuringScroll = false;
            if (isPaneAnimating) {
              paneAnimPendingScan = true;
            } else {
              if (scanTimer) {
                clearTimeout(scanTimer);
                scanTimer = null;
              }
              requestAnimationFrame(scanAndLayout);
            }
          }
        } else {
          proseFrostDeferred = false;
          scanDeferredDuringScroll = false;
        }
      }, 150);

      if (!sb) return;
      lastSidebarScrollTs = performance.now();
      setAttrIfChanged(sb, 'data-hk-sb-scrolling', '1');
      if (sbScrollSettleTimer) clearTimeout(sbScrollSettleTimer);
      sbScrollSettleTimer = setTimeout(() => {
        sbScrollSettleTimer = null;
        lastSidebarScrollTs = 0;
        const activeSbs = document.querySelectorAll('[data-hk-sb-scrolling="1"]');
        for (let i = 0; i < activeSbs.length; i++) {
          removeAttrIfPresent(activeSbs[i], 'data-hk-sb-scrolling');
        }
        if (isThemeOn() && sb.isConnected) {
          scheduleSidebarResync(sb);
        }
      }, 140);
    }, { passive: true, capture: true });
    document.addEventListener('pointerdown', (ev) => {
      if (!ev.target || isOwnNode(ev.target) || !ev.target.closest) return;
      const navItem = ev.target.closest('[data-hk-surface="modal"] [data-hk-modal-nav]');
      if (navItem) lastClickedModalNav = navItem;
      const segBtn = ev.target.closest('[data-hk-surface="modal"] [data-hk-modal-seg="active"], [data-hk-surface="modal"] [data-hk-modal-seg="inactive"], [data-hk-surface="modal"] [data-hk-modal-seg="active-semantic"]');
      if (segBtn) lastClickedModalSegBtn = segBtn;
      const pdSidebar = ev.target.closest('[data-hk-surface="sidebar"]');
      if (pdSidebar && !ev.target.closest('[data-hk-sb-actions="1"]')) {
        lastConvSwitchTs = performance.now();
        clearGlobalScrollState();
      }
    }, { passive: true, capture: true });
    document.addEventListener('pointerdown', (ev) => {
      if (!ev || (ev.target && isOwnNode(ev.target))) return;
      const inPrompt = ev.target && ev.target.closest && ev.target.closest('[data-hk-surface="prompt"]');
      if (inPrompt) recordPromptClick(inPrompt, ev.target);
    }, { passive: true, capture: true });
    let promptHoverLeaveRaf = 0;
    let pendingPromptLeaveEl = null;
    document.addEventListener('pointerout', (ev) => {
      if (!isThemeOn() || !ev || !ev.target || isOwnNode(ev.target) || !ev.target.closest) return;
      const row = ev.target.closest('[data-hk-prompt-row]');
      if (!row) return;
      if (ev.relatedTarget && row.contains(ev.relatedTarget)) return;
      const inPrompt = row.closest('[data-hk-surface="prompt"]');
      if (!inPrompt) return;
      pendingPromptLeaveEl = inPrompt;
      if (promptHoverLeaveRaf) return;
      promptHoverLeaveRaf = requestAnimationFrame(() => {
        promptHoverLeaveRaf = 0;
        const p = pendingPromptLeaveEl;
        pendingPromptLeaveEl = null;
        if (p && p.isConnected && p.getAttribute('data-hk-surface') === 'prompt') {
          tagPromptRows(p);
        }
      });
    }, { passive: true, capture: true });
    document.addEventListener('click', (ev) => {
      if (ev.target && isOwnNode(ev.target)) return;
      const inModal = ev.target && ev.target.closest && ev.target.closest('[data-hk-surface="modal"]');
      if (inModal) {
        const navItem = ev.target.closest('[data-hk-modal-nav]');
        if (navItem) lastClickedModalNav = navItem;
        const segBtn = ev.target.closest('[data-hk-modal-seg="active"], [data-hk-modal-seg="inactive"], [data-hk-modal-seg="active-semantic"]');
        if (segBtn) lastClickedModalSegBtn = segBtn;
        Promise.resolve().then(() => {
          if (inModal.isConnected && inModal.getAttribute('data-hk-surface') === 'modal') {
            syncModalSubsurfaces(inModal);
          }
        });
        return;
      }
      const inTopBar = Boolean(
        ev.target &&
        ev.target.closest &&
        ev.target.closest('[data-hk-surface="page-header"], [data-hk-surface="chrome"]')
      );
      if (inTopBar) {
        // Lightweight 0ms pane fast-path instead of double full-DOM scanAndLayout() mid-slide!
        Promise.resolve().then(() => {
          if (isThemeOn()) {
            syncKnownRightPanesFast(window.innerWidth || 1920, window.innerHeight || 1080);
          }
        });
      }
      const inPrompt = ev.target && ev.target.closest && ev.target.closest('[data-hk-surface="prompt"]');
      if (inPrompt) {
        recordPromptClick(inPrompt, ev.target);
        requestAnimationFrame(() => tagPromptRows(inPrompt));
      }
      const inSidebar = ev.target && ev.target.closest && ev.target.closest('[data-hk-surface="sidebar"]');
      if (inSidebar) {
        const inSbNonSelect = Boolean(ev.target.closest('[data-hk-sb-actions="1"], [data-hk-surface="sidebar-sticky"]'));
        if (!inSbNonSelect) {
          lastSidebarClickedRow = ev.target;
          lastSidebarClickTs = Date.now();
        }
        if (!ev.target.closest('[data-hk-sb-actions="1"]')) {
          lastConvSwitchTs = performance.now();
        }
        clearGlobalScrollState();
        sidebarDirty = true;
        lastSidebarScrollTs = 0;
        removeAttrIfPresent(inSidebar, 'data-hk-sb-scrolling');
        requestAnimationFrame(() => tagSidebarRows(inSidebar));
      }
      scheduleScan();
    }, { passive: true, capture: true });
    document.addEventListener('focusin', (ev) => {
      if (ev.target && isOwnNode(ev.target)) return;
      const inPrompt = ev.target && ev.target.closest && ev.target.closest('[data-hk-surface="prompt"]');
      if (inPrompt) tagPromptRows(inPrompt);
    }, true);
    let hoverSbRaf = 0;
    let pendingHoverSbTarget = null;
    document.addEventListener('mouseover', (ev) => {
      if (!isThemeOn() || isSidebarScrolling() || !ev.target || isOwnNode(ev.target) || !ev.target.closest) return;
      if (ev.target.closest('[data-hk-sb-has-actions="1"], [data-hk-surface="sidebar-sticky"]')) return;
      const sb = ev.target.closest('[data-hk-surface="sidebar"]');
      if (!sb) return;
      pendingHoverSbTarget = ev.target;
      if (hoverSbRaf) return;
      hoverSbRaf = requestAnimationFrame(() => {
        hoverSbRaf = 0;
        const tgt = pendingHoverSbTarget;
        pendingHoverSbTarget = null;
        if (!isThemeOn() || isSidebarScrolling() || !tgt || !tgt.isConnected || !tgt.closest) return;
        if (tgt.closest('[data-hk-sb-has-actions="1"], [data-hk-surface="sidebar-sticky"]')) return;
        const curSb = tgt.closest('[data-hk-surface="sidebar"]');
        if (!curSb) return;
        let cur = tgt;
        let best = null;
        let bestRect = null;
        for (let d = 0; d < 6 && cur && cur !== curSb; d++, cur = cur.parentElement) {
          if (cur.nodeType !== 1) continue;
          if (!cur.matches('div, button, a, li, section, header')) continue;
          const surf = cur.getAttribute('data-hk-surface');
          if (surf === 'sidebar' || surf === 'sidebar-inner' || surf === 'sidebar-sticky') break;
          if (cur.hasAttribute('aria-expanded')) continue;
          const r = cur.getBoundingClientRect();
          if (r && r.width >= 110 && r.height >= 18 && r.height <= 68) {
            if (cur.querySelectorAll('button, [role="button"], svg').length >= 2) {
              best = cur;
              bestRect = r;
              break;
            }
          }
        }
        if (best) {
          const timeMarked = tagSidebarTimeLabels(best, bestRect);
          tagSidebarRowActions(best, bestRect, undefined, timeMarked);
        }
      });
    }, { passive: true, capture: true });
    // Run an immediate layout pass on mount so initial classification happens right away
    requestAnimationFrame(scanAndLayout);
  }

  /* --------------------------------------------------------------------------
   * Star-Orbit File Context Menu & Toast (Preserved from v6.2, ::before Frost)
   * -------------------------------------------------------------------------- */
  let ipcRef = null;
  try { ipcRef = require('electron').ipcRenderer; } catch (_) {}

  function normalizeLocalPath(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let s = raw.trim().replace(/^["'`(<\[{]+|["'`>\]})]+$/g, '');
    if (!s) return null;
    if (/^file:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        let p = decodeURIComponent(u.pathname || '');
        if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
        else if (u.host && /^[A-Za-z]:?$/.test(u.host)) p = u.host.replace(/:?$/, ':') + p;
        s = p;
      } catch (_) {
        s = s.replace(/^file:\/\/\/?/i, '');
        try { s = decodeURIComponent(s); } catch (__) {}
      }
    }
    s = s.split('#')[0].split('?')[0].replace(/:\d+(?::\d+)?$/, '').trim();
    if (/^[A-Za-z]:[\\/]/.test(s)) {
      return s.replace(/\//g, '\\').replace(/\\{2,}/g, '\\');
    }
    return null;
  }

  function extractPathFromString(text) {
    if (!text || typeof text !== 'string') return null;
    const t = text.trim();
    if (!t || t.length > 1024) return null;
    const direct = normalizeLocalPath(t);
    if (direct) return direct;
    const mUri = t.match(/file:\/\/\/[^\s"'<>|]+/i);
    if (mUri) {
      const p = normalizeLocalPath(mUri[0]);
      if (p) return p;
    }
    const mWin = t.match(/[A-Za-z]:[\\/][^\r\n"'<>|*?\t]+/);
    if (mWin) {
      const p = normalizeLocalPath(mWin[0].replace(/[.,;:!?)]+$/, ''));
      if (p) return p;
    }
    return null;
  }

  function extractPathFromTarget(target) {
    const attrs = ['href', 'data-path', 'data-filepath', 'data-file-path', 'data-uri', 'data-url', 'title', 'aria-label'];
    let cur = target;
    for (let depth = 0; depth < 7 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
      if (cur.getAttribute) {
        for (const a of attrs) {
          const v = cur.getAttribute(a);
          const p = extractPathFromString(v);
          if (p) return p;
        }
      }
      try {
        for (const k of Object.keys(cur)) {
          if (k.startsWith('__reactProps$')) {
            const props = cur[k];
            if (props && typeof props === 'object') {
              for (const pk of ['href', 'path', 'filePath', 'absolutePath', 'uri', 'url', 'title']) {
                const p = extractPathFromString(props[pk]);
                if (p) return p;
              }
            }
          }
        }
      } catch (_) {}
      const tag = cur.tagName;
      if (tag === 'CODE' || tag === 'A' || tag === 'BUTTON' || tag === 'SPAN' || tag === 'MARK') {
        const txt = (cur.textContent || '').trim();
        if (txt.length >= 4 && txt.length <= 420 && (txt.includes(':\\') || txt.includes(':/') || /^file:\/\//i.test(txt))) {
          const p = extractPathFromString(txt);
          if (p) return p;
        }
      }
    }
    try {
      const sel = window.getSelection ? String(window.getSelection()).trim() : '';
      if (sel && sel.length >= 4 && sel.length <= 420) {
        const p = extractPathFromString(sel);
        if (p) return p;
      }
    } catch (_) {}
    return null;
  }

  function toFileUrl(winPath) {
    const norm = winPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = norm.split('/').map((seg, idx) => (idx === 0 && /^[A-Za-z]:$/.test(seg)) ? seg : encodeURIComponent(seg));
    return 'file:///' + parts.join('/');
  }

  let toastTimer = null;
  function showHkToast(msg) {
    let el = document.getElementById('hakimi-file-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hakimi-file-toast';
      document.body.append(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function setupFileContextMenu() {
    if (document.getElementById('hakimi-file-ctxmenu')) return;
    const menu = document.createElement('div');
    menu.id = 'hakimi-file-ctxmenu';
    menu.innerHTML =
      '<div class="hk-ctx-header"></div>' +
      '<button type="button" class="hk-ctx-item" data-act="reveal"><span class="hk-ctx-icon">📂</span><span>在资源管理器中显示</span></button>' +
      '<button type="button" class="hk-ctx-item" data-act="copy-path"><span class="hk-ctx-icon">📋</span><span>复制绝对路径</span></button>' +
      '<button type="button" class="hk-ctx-item" data-act="copy-name"><span class="hk-ctx-icon">📄</span><span>复制文件名</span></button>';
    document.body.append(menu);

    const headerEl = menu.querySelector('.hk-ctx-header');
    let currentPath = null;

    function closeMenu() {
      menu.classList.remove('open');
      currentPath = null;
    }

    menu.addEventListener('click', async (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('.hk-ctx-item') : null;
      if (!btn || !currentPath) return;
      const act = btn.getAttribute('data-act');
      const targetPath = currentPath;
      closeMenu();
      if (act === 'reveal') {
        if (ipcRef) {
          try {
            await ipcRef.invoke('shell:reveal-in-file-picker', toFileUrl(targetPath));
            showHkToast('✦ 已在资源管理器中打开');
          } catch (err) {
            console.warn('[hakimi-file-ctx] reveal failed:', err);
            showHkToast('打开文件夹失败，已尝试复制路径');
            await copyText(targetPath);
          }
        } else {
          await copyText(targetPath);
          showHkToast('✦ 已复制路径');
        }
      } else if (act === 'copy-path') {
        const ok = await copyText(targetPath);
        showHkToast(ok ? '✦ 已复制绝对路径' : '复制失败');
      } else if (act === 'copy-name') {
        const base = targetPath.split(/[\\/]/).filter(Boolean).pop() || targetPath;
        const ok = await copyText(base);
        showHkToast(ok ? '✦ 已复制文件名：' + base : '复制失败');
      }
    });

    document.addEventListener('contextmenu', (ev) => {
      if (menu.contains(ev.target)) return;
      const filePath = extractPathFromTarget(ev.target);
      if (!filePath) {
        closeMenu();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      currentPath = filePath;
      const base = filePath.split(/[\\/]/).filter(Boolean).pop() || filePath;
      headerEl.textContent = base;
      headerEl.title = filePath;
      menu.classList.add('open');
      const mw = menu.offsetWidth || 236;
      const mh = menu.offsetHeight || 136;
      const x = Math.min(ev.clientX, Math.max(8, window.innerWidth - mw - 10));
      const y = Math.min(ev.clientY, Math.max(8, window.innerHeight - mh - 10));
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
    }, true);

    document.addEventListener('mousedown', (ev) => {
      if (menu.classList.contains('open') && !menu.contains(ev.target)) closeMenu();
    }, true);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && menu.classList.contains('open')) closeMenu();
    }, true);
    window.addEventListener('blur', closeMenu);
    window.addEventListener('scroll', closeMenu, { passive: true, capture: true });
  }

  if (document.body && document.head) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
})();
