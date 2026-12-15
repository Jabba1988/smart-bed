/* =========================================================
   «Умный матрас» — экран планшета у постели
   Крупные показатели пациента, выбор койки, отметка смены положения
   ========================================================= */
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);

  const POS_LABEL = { back: 'на спине', left: 'на левом боку', right: 'на правом боку', sitting: 'сидя', out: 'вне постели' };
  const POS_COLOR = { back: '#4f83cc', left: '#7c5cd6', right: '#0e9488', sitting: '#d97706', out: '#dc2626' };
  const TURN_LIMIT = 120; // мин — регламент смены положения

  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  // ---------- Тема ----------
  const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>';
  const ICON_MOON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const themeBtn = $('#themeToggle');
  function syncThemeBtn() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.innerHTML = dark ? ICON_MOON : ICON_SUN;
    themeBtn.style.color = dark ? '#eaf6fb' : '#0b3a4a';
  }
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    syncThemeBtn();
  });
  syncThemeBtn();

  // ---------- Пиктограммы положения тела ----------
  function posSvg(pos) {
    const base = '<rect x="4" y="34" width="56" height="4" rx="2" opacity=".28"/>';
    if (pos === 'sitting') {
      return base +
        '<circle cx="20" cy="11" r="7"/>' +
        '<rect x="15" y="20" width="11" height="13" rx="5" opacity=".92"/>' +
        '<rect x="25" y="26" width="27" height="8" rx="4" opacity=".75"/>';
    }
    if (pos === 'out') {
      return base +
        '<path d="M42 28 L54 16 M54 16 h-9 M54 16 v9" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    // лежит: на спине / на боку
    const g = '<g>' +
      '<circle cx="13" cy="21" r="7"/>' +
      '<rect x="23" y="15" width="27" height="11" rx="5.5" opacity=".92"/>' +
      '<rect x="50" y="17" width="9" height="7" rx="3.5" opacity=".65"/>' +
      '</g>';
    if (pos === 'right') return base + '<g transform="translate(64,0) scale(-1,1)">' + g.slice(3, -4) + '</g>';
    return base + g;
  }

  // ---------- Состояние ----------
  const params = new URLSearchParams(location.search);
  let bed = Number(params.get('bed')) || 1;
  let data = null;

  const fmtClock = (t) => {
    const m = Math.floor(t) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

  // ---------- Связь ----------
  function connect() {
    const es = new EventSource('/api/stream');
    es.onmessage = (e) => {
      $('#conn').className = 'conn ok';
      try { onData(JSON.parse(e.data)); } catch { /* ignore */ }
    };
    es.onerror = () => { $('#conn').className = 'conn bad'; };
  }

  function onData(d) {
    data = d;
    renderBeds(d);
    render(d);
  }

  // уровень статуса пациента по тревогам: ok / warn / crit
  function bedLevel(p, d) {
    const mine = (d.alerts || []).filter((a) => a.pid === p.id);
    if (mine.some((a) => a.level === 'crit')) return 'crit';
    if (mine.length) return 'warn';
    return 'ok';
  }

  function renderBeds(d) {
    const box = $('#beds');
    const same = box.children.length === d.patients.length &&
        [...box.children].every((b, i) => Number(b.dataset.bed) === d.patients[i].bed);
    if (!same) {
      box.innerHTML = d.patients.map((p) =>
        `<button class="bed-btn" data-bed="${p.bed}" aria-label="койка ${p.bed}, палата ${p.ward}"><span class="bed-dot"></span>койка ${p.bed}<small>палата ${p.ward}</small></button>`
      ).join('');
      [...box.children].forEach((b) => {
        b.addEventListener('click', () => {
          bed = Number(b.dataset.bed);
          const u = new URL(location.href);
          u.searchParams.set('bed', bed);
          history.replaceState(null, '', u);
          renderBeds(data);
          render(data);
        });
      });
    }
    // обновляем статусы и активную койку на каждом кадре данных
    [...box.children].forEach((b) => {
      const p = d.patients.find((x) => x.bed === Number(b.dataset.bed));
      if (!p) return;
      b.classList.toggle('active', p.bed === bed);
      const lvl = bedLevel(p, d);
      b.className = 'bed-btn st-' + lvl + (p.bed === bed ? ' active' : '');
      const dot = b.querySelector('.bed-dot');
      if (dot) dot.className = 'bed-dot d-' + lvl;
    });
  }

  // ---------- Отрисовка ----------
  function render(d) {
    $('#clock').textContent = fmtClock(d.t);

    const p = d.patients.find((x) => x.bed === bed);
    if (!p) return;

    // шапка пациента
    $('#tpName').textContent = p.name;
    $('#tpSub').textContent = `койка ${p.bed} · палата ${p.ward} · ${p.age} лет · ${p.diagnosis}`;

    // тревоги этого пациента
    const mine = (d.alerts || []).filter((a) => a.bed === p.bed);
    const banner = $('#tAlert');
    if (mine.length) {
      const crit = mine.some((a) => a.level === 'crit');
      banner.hidden = false;
      banner.className = 'tablet-alert' + (crit ? '' : ' warn');
      banner.textContent = (crit ? 'ВНИМАНИЕ! ' : 'Внимание: ') + mine.map((a) => a.text).join(' · ');
    } else {
      banner.hidden = true;
    }

    // показатели
    const hrBad = p.hr > 110 || p.hr < 50;
    const rrBad = p.rr > 24 || p.rr < 8;
    const tHr = $('#tHr'), tRr = $('#tRr');
    tHr.textContent = p.hr;
    tRr.textContent = p.rr;
    tHr.className = 't-big t-hr' + (hrBad ? ' bad' : '');
    tRr.className = 't-big t-rr' + (rrBad ? ' bad' : '');

    // живые анимации: сердце бьётся в темпе пульса, «лёгкие» дышат в темпе дыхания
    const heart = document.querySelector('.ic-heart');
    const lungs = document.querySelector('.ic-lungs');
    if (p.hr > 0 && p.hr < 190) heart.style.animationDuration = (60 / p.hr).toFixed(3) + 's';
    if (p.rr > 0 && p.rr < 40) lungs.style.animationDuration = (60 / p.rr).toFixed(2) + 's';

    // положение тела
    $('#tPosName').textContent = POS_LABEL[p.pos];
    $('#tPosTile').style.color = POS_COLOR[p.pos];
    $('#tPosIcon').innerHTML = posSvg(p.pos);
    const since = Math.max(0, Math.round(d.t - p.posSince));
    $('#tSince').textContent = `в этом положении ${since} мин`;

    // профилактика пролежней
    const noTurn = Math.max(0, Math.round(d.t - p.lastTurn));
    const left = TURN_LIMIT - noTurn;
    const tTurn = $('#tTurn');
    if (left >= 0) {
      tTurn.textContent = `смена положения через ${left} мин`;
      tTurn.className = 't-turn-num';
    } else {
      tTurn.textContent = `ПРОСРОЧЕНО на ${-left} мин`;
      tTurn.className = 't-turn-num over';
    }
    const pct = Math.min(100, Math.round((noTurn / TURN_LIMIT) * 100));
    const bar = $('#tTurnBar');
    bar.style.width = pct + '%';
    bar.className = left >= 0 ? '' : 'over';

    // спарклайны
    drawSpark($('#tSparkHr'), p.spark, 'hr');
    drawSpark($('#tSparkRr'), p.spark, 'rr');
  }

  function drawSpark(cv, spark, key) {
    const idx = key === 'hr' ? 1 : 2;
    const color = cssVar('--chart-' + key) || (key === 'hr' ? '#be123c' : '#0e7490');
    const w = cv.clientWidth || 300, h = cv.clientHeight || 54;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio;
    const ctx = cv.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    const vals = spark.map((s) => s[idx]);
    if (vals.length < 2) return;
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx - mn < 8) { const mid = (mx + mn) / 2; mn = mid - 5; mx = mid + 5; }
    const px = (i) => (i / (vals.length - 1)) * w;
    const py = (v) => h - 4 - ((v - mn) / (mx - mn)) * (h - 8);
    ctx.beginPath();
    vals.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    // заливка под линией
    ctx.lineTo(w, h - 1); ctx.lineTo(0, h - 1); ctx.closePath();
    ctx.fillStyle = color + '22'; ctx.fill();
    // последняя точка
    ctx.beginPath();
    ctx.arc(w - 2, py(vals[vals.length - 1]), 3.4, 0, 7);
    ctx.fillStyle = color; ctx.fill();
  }

  // ---------- Отметка смены положения ----------
  $('#tTurnBtn').addEventListener('click', async () => {
    await post('/api/turn', { pid: data ? (data.patients.find((x) => x.bed === bed) || {}).id : null });
    const btn = $('#tTurnBtn');
    const old = btn.textContent;
    btn.textContent = 'Отмечено — спасибо!';
    setTimeout(() => (btn.textContent = old), 2500);
  });

  // ---------- Старт ----------
  connect();
})();
