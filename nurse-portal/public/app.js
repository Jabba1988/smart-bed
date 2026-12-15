/* =========================================================
   «Умный матрас» — фронтенд портала медсестры
   Данные приходят с сервера по SSE (fallback — опрос раз в 1 с)
   ========================================================= */
(() => {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ---------- Константы ----------
  const POS_LABEL = { back: 'на спине', left: 'на левом боку', right: 'на правом боку', sitting: 'сидя', out: 'вне постели' };
  const POS_COLOR = { back: '#4f83cc', left: '#7c5cd6', right: '#0e9488', sitting: '#d97706', out: '#dc2626' };
  const TURN_LIMIT = 120; // мин — регламент смены положения (2 ч)

  const SCENARIOS = [
    { id: 'normal', title: 'Обычный режим', desc: 'Все пациенты стабильны: показатели в пределах нормы, положение тела меняется своевременно. Тревог нет.' },
    { id: 'apnea', title: 'Апноэ — койка 3', desc: 'Козлова А.С. (ХОБЛ): эпизоды остановки дыхания с компенсаторной гипервентиляцией и ростом ЧСС. Тревога: «угнетение дыхания».' },
    { id: 'tachy', title: 'Тахикардия — койка 5', desc: 'Смирнова О.Н.: ЧСС плавно нарастает до ~130 уд/мин. Тревога: «тахикардия» — сработает примерно через 30 секунд.' },
    { id: 'no_turn', title: 'Риск пролежней — койка 2', desc: 'Сидоров Н.А. (перелом бедра) не меняет положение. Через ~10 минут времени отделения сработает тревога «нет смены положения более 2 ч».' },
    { id: 'exit', title: 'Пациент покинул постель — койка 4', desc: 'Петров В.И. (деменция, риск падений): через 2 минуты встанет. Тревога: «пациент покинул постель».' },
  ];

  // ---------- Состояние ----------
  const state = {
    data: null,
    tab: 'dash',
    ward: 0,
    seenAlerts: new Set(),
    acked: new Set(),
    ackedList: [],
    modalId: null,
    modalTimer: null,
    pollTimer: null,
    sseOk: false,
  };

  // ---------- Утилиты ----------
  const fmtClock = (t) => {
    const m = Math.floor(t) % 1440;
    const h = Math.floor(m / 60);
    return String(h).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  const agoMin = (from, to) => Math.max(0, Math.round(to - from));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v) => (v == null ? '—' : String(v));
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  // ---------- Тема ----------
  const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>';
  const ICON_MOON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const themeBtn = $('#themeToggle');
  function syncThemeBtn() {
    if (!themeBtn) return;
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.innerHTML = dark ? ICON_MOON : ICON_SUN;
    themeBtn.style.color = dark ? '#eaf6fb' : '#0b3a4a';
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('theme', next);
      syncThemeBtn();
    });
  }
  syncThemeBtn();

  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  }

  // ---------- Связь ----------
  function connect() {
    const es = new EventSource('/api/stream');
    es.onmessage = (e) => {
      state.sseOk = true;
      stopPolling();
      try { onData(JSON.parse(e.data)); } catch (err) { /* ignore */ }
    };
    es.onerror = () => {
      state.sseOk = false;
      startPolling();
    };
  }

  function startPolling() {
    if (state.pollTimer) return;
    state.pollTimer = setInterval(async () => {
      try {
        const r = await fetch('/api/snapshot');
        state.sseOk = true;
        onData(await r.json());
      } catch { state.sseOk = false; }
    }, 1000);
  }
  function stopPolling() {
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
  }

  // ---------- Входящие данные ----------
  function onData(data) {
    // новые тревоги → тосты и звук
    for (const a of data.alerts || []) {
      if (!state.seenAlerts.has(a.id)) {
        state.seenAlerts.add(a.id);
        toast(a);
        if (a.level === 'crit') beep();
      }
    }
    state.data = data;
    renderHeader();
    renderTab();
  }

  // ---------- Шапка ----------
  function renderHeader() {
    const d = state.data;
    if (!d) return;
    $('#clock').textContent = fmtClock(d.t);
    $('#clockSpeed').textContent = d.speed > 1 ? `демо ×${d.speed}` : 'реальное время';
    $('#demoChip').hidden = d.scenario === 'normal' && d.speed === 1;
    $('#demoScenario').textContent = (SCENARIOS.find((s) => s.id === d.scenario) || {}).title || d.scenario;

    const conn = $('#conn');
    conn.classList.toggle('ok', state.sseOk);
    conn.classList.toggle('bad', !state.sseOk);
    conn.lastChild.textContent = state.sseOk ? ' связь с матрасами' : ' нет связи с матрасами';

    const badge = $('#alertBadge');
    const n = (d.alerts || []).filter((a) => !state.acked.has(a.id)).length;
    badge.hidden = n === 0;
    badge.textContent = n;
  }

  // ---------- Дашборд ----------
  function patientLevel(p, alerts) {
    if (alerts.some((a) => a.level === 'crit')) return 'crit';
    if (alerts.length) return 'warn';
    return 'ok';
  }

  function renderDash() {
    const d = state.data;
    if (!d) return;
    const alertsByPatient = new Map();
    for (const a of d.alerts || []) {
      if (!alertsByPatient.has(a.pid)) alertsByPatient.set(a.pid, []);
      alertsByPatient.get(a.pid).push(a);
    }
    const list = d.patients.filter((p) => state.ward === 0 || p.ward === state.ward);

    const crit = d.patients.filter((p) => patientLevel(p, alertsByPatient.get(p.id) || []) === 'crit').length;
    const warn = d.patients.filter((p) => patientLevel(p, alertsByPatient.get(p.id) || []) === 'warn').length;
    $('#summary').innerHTML =
      `<span>пациентов: <b>${d.patients.length}</b></span>` +
      (crit ? `<span style="color:var(--red);font-weight:700">критических: <b>${crit}</b></span>` : '') +
      (warn ? `<span style="color:var(--amber);font-weight:700">предупреждений: <b>${warn}</b></span>` : '') +
      (crit + warn === 0 ? `<span style="color:var(--green);font-weight:600">все пациенты стабильны</span>` : '');

    const cards = $('#cards');
    cards.innerHTML = list.map((p) => {
      const alerts = (alertsByPatient.get(p.id) || []).filter((a) => !state.acked.has(a.id));
      const lvl = patientLevel(p, alerts);
      const noTurn = agoMin(p.lastTurn, d.t);
      const turnPct = Math.min(100, Math.round((noTurn / TURN_LIMIT) * 100));
      const overdue = noTurn > TURN_LIMIT;
      const hrBad = p.hr > 110 || p.hr < 50;
      const rrBad = p.rr > 24 || p.rr < 8;
      return `
      <article class="pcard ${lvl}" data-pid="${p.id}">
        <div class="pcard-top">
          <div>
            <div class="pcard-bed">Койка ${p.bed} · палата ${p.ward}</div>
            <div class="pcard-name">${esc(p.name)}</div>
            <div class="pcard-diag">${esc(p.diagnosis)}</div>
          </div>
          <span class="status-dot ${lvl}"></span>
        </div>
        <div class="vitals">
          <div class="vital">
            <div class="v-label">ЧСС</div>
            <div class="v-row"><span class="v-num hr ${hrBad ? 'bad' : ''}">${num(p.hr)}</span><small>уд/мин</small></div>
            <canvas class="spark" data-spark="hr" data-pid="${p.id}"></canvas>
          </div>
          <div class="vital">
            <div class="v-label">Дыхание</div>
            <div class="v-row"><span class="v-num rr ${rrBad ? 'bad' : ''}">${num(p.rr)}</span><small>/мин</small></div>
            <canvas class="spark" data-spark="rr" data-pid="${p.id}"></canvas>
          </div>
        </div>
        <div class="pcard-row">
          <span class="pos-chip ${p.pos === 'out' ? 'out' : ''}">${POS_LABEL[p.pos]}</span>
          <span class="turn-info ${overdue ? 'overdue' : ''}">смена положения: <b>${noTurn} мин назад</b></span>
        </div>
        <div class="turnbar"><i class="${overdue ? 'over' : ''}" style="width:${turnPct}%"></i></div>
        ${alerts.length ? `<div class="pcard-alerts">${alerts.map((a) =>
          `<span class="alert-chip ${a.level}">${esc(a.text)}</span>`).join('')}</div>` : ''}
      </article>`;
    }).join('');

    // спарклайны
    $$('.spark', cards).forEach((cv) => {
      const p = d.patients.find((x) => x.id === Number(cv.dataset.pid));
      const key = cv.dataset.spark;
      drawSpark(cv, p ? p.spark : [], key);
    });

    // клики по карточкам
    $$('.pcard', cards).forEach((el) => {
      el.addEventListener('click', () => openModal(Number(el.dataset.pid)));
    });
  }

  // ---------- Спарклайн ----------
  function drawSpark(cv, spark, key) {
    const idx = key === 'hr' ? 1 : 2;
    const color = cssVar('--chart-' + key) || (key === 'hr' ? '#be123c' : '#0e7490');
    const w = cv.clientWidth || 140, h = cv.clientHeight || 26;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio;
    const ctx = cv.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    const vals = spark.map((s) => s[idx]);
    if (vals.length < 2) return;
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx - mn < 8) { const mid = (mx + mn) / 2; mn = mid - 5; mx = mid + 5; }
    const px = (i) => (i / (vals.length - 1)) * w;
    const py = (v) => h - 3 - ((v - mn) / (mx - mn)) * (h - 6);
    ctx.beginPath();
    vals.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    // последняя точка
    ctx.beginPath();
    ctx.arc(w - 1, py(vals[vals.length - 1]), 2.4, 0, 7);
    ctx.fillStyle = color; ctx.fill();
  }

  // ---------- Тревоги ----------
  function renderAlerts() {
    const d = state.data;
    if (!d) return;
    const active = (d.alerts || []).filter((a) => !state.acked.has(a.id));
    const box = $('#activeAlerts');
    if (!active.length) {
      box.innerHTML = `<div class="no-alerts">Активных тревог нет — состояние всех пациентов под контролем.</div>`;
    } else {
      box.innerHTML = active.map((a) => {
        const p = d.patients.find((x) => x.id === a.pid) || {};
        return `
        <div class="alert-row ${a.level}">
          <span class="alert-level ${a.level}">${a.level === 'crit' ? 'КРИТИЧНО' : 'ВНИМАНИЕ'}</span>
          <span class="alert-bed">койка ${p.bed || '—'}</span>
          <span class="alert-text">${esc(a.text)}</span>
          <span class="alert-pname">${esc(p.name || '')}</span>
          <span class="alert-since">с ${fmtClock(a.since)}</span>
          <button class="btn-ack" data-ack="${a.id}">Принять</button>
        </div>`;
      }).join('');
      $$('[data-ack]', box).forEach((b) => {
        b.addEventListener('click', () => {
          state.acked.add(b.dataset.ack);
          const a = active.find((x) => x.id === b.dataset.ack);
          if (a) state.ackedList.unshift({ ...a, ackAt: new Date() });
          renderAlerts(); renderHeader();
        });
      });
    }

    $('#eventLog').innerHTML = (d.events || []).map((e) => `
      <div class="ev-row">
        <span class="ev-time">${fmtClock(e.t)}</span>
        <span class="ev-text lvl-${e.level || ''}">${esc(e.text)}</span>
      </div>`).join('');
  }

  // ---------- Демо ----------
  function renderDemo() {
    const d = state.data;
    const grid = $('#scenarioGrid');
    grid.innerHTML = SCENARIOS.map((s) => `
      <div class="scenario ${d && d.scenario === s.id ? 'active' : ''}" data-sc="${s.id}">
        <div class="sc-title">${s.title}</div>
        <div class="sc-desc">${s.desc}</div>
        <button class="sc-btn" data-run="${s.id}">${d && d.scenario === s.id ? 'Запущено' : 'Запустить'}</button>
      </div>`).join('');
    $$('[data-run]', grid).forEach((b) => {
      b.addEventListener('click', async () => {
        await post('/api/scenario', { name: b.dataset.run });
        state.acked.clear(); state.ackedList = [];
        renderDemo();
      });
    });
    $$('.speed-row button').forEach((b) => {
      b.classList.toggle('active', d && Number(b.dataset.speed) === d.speed);
      b.onclick = async () => {
        await post('/api/speed', { speed: Number(b.dataset.speed) });
        $$('.speed-row button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
      };
    });
  }

  $('#resetBtn').addEventListener('click', async () => {
    await post('/api/reset');
    state.seenAlerts.clear(); state.acked.clear(); state.ackedList = [];
    renderDemo();
    toast({ level: 'info', bed: '', text: 'Демо-данные сгенерированы заново' });
  });

  // ---------- Модалка пациента ----------
  async function openModal(pid) {
    state.modalId = pid;
    $('#modal').hidden = false;
    $('#modalBackdrop').hidden = false;
    await refreshModal();
    if (state.modalTimer) clearInterval(state.modalTimer);
    state.modalTimer = setInterval(refreshModal, 3000);
  }
  function closeModal() {
    state.modalId = null;
    if (state.modalTimer) { clearInterval(state.modalTimer); state.modalTimer = null; }
    $('#modal').hidden = true;
    $('#modalBackdrop').hidden = true;
  }
  $('#mClose').addEventListener('click', closeModal);
  $('#modalBackdrop').addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  async function refreshModal() {
    if (!state.modalId) return;
    let p;
    try { p = await (await fetch('/api/patient/' + state.modalId)).json(); } catch { return; }
    if (p.error) return;
    $('#mTitle').textContent = `${p.name}`;
    $('#mSub').textContent = `койка ${p.bed} · палата ${p.ward} · ${p.age} лет · ${p.diagnosis}`;

    const noTurn = agoMin(p.lastTurn, p.t);
    const hrBad = p.hr > 110 || p.hr < 50;
    const rrBad = p.rr > 24 || p.rr < 8;
    $('#mVitals').innerHTML = `
      <div class="mvital"><div class="v-label">ЧСС СЕЙЧАС</div><div class="v-num ${hrBad ? 'v-num bad' : ''}" style="color:${hrBad ? 'var(--red)' : cssVar('--chart-hr') || '#be123c'}">${p.hr}<small> уд/мин</small></div></div>
      <div class="mvital"><div class="v-label">ДЫХАНИЕ СЕЙЧАС</div><div class="v-num" style="color:${rrBad ? 'var(--red)' : cssVar('--chart-rr') || '#0e7490'}">${p.rr}<small> /мин</small></div></div>
      <div class="mvital"><div class="v-label">ПОЛОЖЕНИЕ ТЕЛА</div><div class="v-num" style="font-size:17px;color:${POS_COLOR[p.pos]}">${POS_LABEL[p.pos]}</div></div>
      <div class="mvital"><div class="v-label">БЕЗ СМЕНЫ ПОЛОЖЕНИЯ</div><div class="v-num" style="color:${noTurn > TURN_LIMIT ? 'var(--red)' : 'inherit'}">${noTurn}<small> мин</small></div></div>`;

    $('#mBody').innerHTML = `
      ${p.alerts && p.alerts.length ? `<div class="pcard-alerts" style="margin:2px 0 8px">${p.alerts.map((a) =>
        `<span class="alert-chip ${a.level}">${esc(a.text)}</span>`).join('')}</div>` : ''}
      <div class="chart-block"><h4>ЧСС <span>уд/мин · последние ~4 ч</span></h4><canvas id="chartHr" class="chart"></canvas></div>
      <div class="chart-block"><h4>Дыхание <span>циклов/мин</span></h4><canvas id="chartRr" class="chart"></canvas></div>
      <div class="chart-block"><h4>Положение тела <span>хронология</span></h4><canvas id="chartPos" class="chart" style="height:64px"></canvas>
        <div class="legend-row">${Object.entries(POS_LABEL).map(([k, v]) =>
          `<span class="lg"><i style="background:${POS_COLOR[k]}"></i>${v}</span>`).join('')}</div>
      </div>
      <div class="chart-block"><h4>Журнал пациента <span>повороты и события</span></h4>
        <table class="ev-table"><thead><tr><th>Время</th><th>Событие</th></tr></thead>
        <tbody>${p.events.map((e) => `<tr><td class="t">${fmtClock(e.t)}</td><td>${esc(e.text)}</td></tr>`).join('')}</tbody></table>
      </div>`;

    drawChart($('#chartHr'), p.hist, 'hr', cssVar('--chart-hr') || '#be123c');
    drawChart($('#chartRr'), p.hist, 'rr', cssVar('--chart-rr') || '#0e7490');
    drawPosTimeline($('#chartPos'), p.hist);
  }

  // ---------- Графики ----------
  function drawChart(cv, hist, key, color) {
    if (!cv) return;
    const w = cv.clientWidth || 700, h = cv.clientHeight || 150;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio;
    const ctx = cv.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    const vals = hist.map((x) => x[key]);
    const ts = hist.map((x) => x.t);
    if (vals.length < 2) return;
    let mn = Math.min(...vals), mx = Math.max(...vals);
    const pad = Math.max(4, (mx - mn) * 0.12);
    mn -= pad; mx += pad;
    const t0 = ts[0], t1 = ts[ts.length - 1];
    const px = (t) => ((t - t0) / Math.max(1e-6, t1 - t0)) * (w - 44) + 38;
    const py = (v) => h - 18 - ((v - mn) / (mx - mn)) * (h - 30);

    // сетка
    ctx.strokeStyle = cssVar('--grid') || '#e6eef4'; ctx.fillStyle = cssVar('--ink-2') || '#7d97a5'; ctx.font = '10px system-ui'; ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const v = mn + ((mx - mn) * i) / 3;
      const y = py(v);
      ctx.beginPath(); ctx.moveTo(38, y); ctx.lineTo(w - 6, y); ctx.stroke();
      ctx.fillText(Math.round(v), 6, y + 3);
    }
    // зона нормы
    ctx.fillStyle = key === 'hr' ? 'rgba(34,197,94,.07)' : 'rgba(34,197,94,.07)';
    if (key === 'hr') { ctx.fillRect(38, py(100), w - 44, py(50) - py(100)); }
    if (key === 'rr') { ctx.fillRect(38, py(24), w - 44, py(8) - py(24)); }

    // линия + заливка
    ctx.beginPath();
    hist.forEach((x, i) => { const X = px(x.t), Y = py(x[key]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineTo(px(t1), h - 18); ctx.lineTo(px(t0), h - 18); ctx.closePath();
    ctx.fillStyle = color + '18'; ctx.fill();

    // подписи времени
    ctx.fillStyle = cssVar('--ink-2') || '#7d97a5';
    ctx.fillText(fmtClock(t0), 38, h - 4);
    const mid = ts[Math.floor(ts.length / 2)];
    ctx.fillText(fmtClock(mid), px(mid) - 14, h - 4);
    ctx.fillText(fmtClock(t1), w - 46, h - 4);
  }

  function drawPosTimeline(cv, hist) {
    if (!cv) return;
    const w = cv.clientWidth || 700, h = cv.clientHeight || 64;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio;
    const ctx = cv.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    if (hist.length < 2) return;
    const t0 = hist[0].t, t1 = hist[hist.length - 1].t;
    const x0 = 38, x1 = w - 6;
    const px = (t) => x0 + ((t - t0) / Math.max(1e-6, t1 - t0)) * (x1 - x0);
    const y = 8, bh = h - 24;
    let segStart = 0;
    for (let i = 1; i <= hist.length; i++) {
      const changed = i === hist.length || hist[i].pos !== hist[segStart].pos;
      if (changed) {
        const xa = px(hist[segStart].t), xb = px(hist[Math.min(i, hist.length - 1)].t);
        ctx.fillStyle = POS_COLOR[hist[segStart].pos];
        ctx.globalAlpha = 0.9;
        ctx.fillRect(xa, y, Math.max(1.5, xb - xa - 1), bh);
        ctx.globalAlpha = 1;
        segStart = i;
      }
    }
    // рамка и подписи
    ctx.strokeStyle = cssVar('--line') || '#dbe5ec'; ctx.strokeRect(x0, y, x1 - x0, bh);
    ctx.fillStyle = cssVar('--ink-2') || '#7d97a5'; ctx.font = '10px system-ui';
    ctx.fillText(fmtClock(t0), x0, h - 4);
    ctx.fillText(fmtClock(t1), x1 - 40, h - 4);
  }

  // ---------- Тосты и звук ----------
  function toast(a) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (a.level || '');
    el.innerHTML = `<div class="t-title">${a.level === 'crit' ? 'Критическая тревога' : 'Внимание'}${a.bed ? ' · койка ' + a.bed : ''}</div>
      <div class="t-text">${esc(a.text)}</div>`;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 5200);
    setTimeout(() => el.remove(), 5800);
  }

  function beep() {
    if (!$('#soundToggle') || !$('#soundToggle').checked) return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.28].forEach((delay) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'square'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ac.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.12, ac.currentTime + delay + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + delay + 0.2);
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + delay); o.stop(ac.currentTime + delay + 0.22);
      });
      setTimeout(() => ac.close(), 1000);
    } catch { /* звук недоступен */ }
  }

  // ---------- Вкладки ----------
  $$('.tab').forEach((t) => {
    t.addEventListener('click', () => {
      $$('.tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      state.tab = t.dataset.tab;
      renderTab();
    });
  });
  $$('.wf-btn').forEach((b) => {
    b.addEventListener('click', () => {
      $$('.wf-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.ward = Number(b.dataset.ward);
      renderDash();
    });
  });

  function renderTab() {
    $('#tab-dash').hidden = state.tab !== 'dash';
    $('#tab-alerts').hidden = state.tab !== 'alerts';
    $('#tab-demo').hidden = state.tab !== 'demo';
    if (state.tab === 'dash') renderDash();
    if (state.tab === 'alerts') renderAlerts();
    if (state.tab === 'demo') renderDemo();
  }

  // ---------- Старт ----------
  connect();
  renderDemo(); // сценарии доступны до первого снимка
})();
