import './styles.css';

const icons = {
  grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  users: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  bed: '<svg viewBox="0 0 24 24"><path d="M2 4v16M22 20v-9a2 2 0 0 0-2-2H2"/><path d="M2 15h20M7 9V6h4a3 3 0 0 1 3 3v3"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/><path d="M3.5 12h4l2-4 3 8 2-4h6"/></svg>',
  lungs: '<svg viewBox="0 0 24 24"><path d="M12 13V3M12 8c-3 0-5 2-5 5v6a3 3 0 0 1-3-3c0-4 2-8 8-8 6 0 8 4 8 8a3 3 0 0 1-3 3v-6c0-3-2-5-5-5"/></svg>',
  body: '<svg viewBox="0 0 24 24"><circle cx="12" cy="4" r="2"/><path d="M12 6v6M8 21l4-9 4 9M7 11l5 1 5-1"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-1.91 1.91-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V20h-3v-.09A1.65 1.65 0 0 0 11 18.4a1.65 1.65 0 0 0-1.82.33l-.06.06-1.91-1.91.06-.06A1.65 1.65 0 0 0 7.6 15a1.65 1.65 0 0 0-1.51-1H6v-3h.09A1.65 1.65 0 0 0 7.6 10a1.65 1.65 0 0 0-.33-1.82l-.06-.06L9.12 6.2l.06.06A1.65 1.65 0 0 0 11 6.6a1.65 1.65 0 0 0 1-1.51V5h3v.09A1.65 1.65 0 0 0 16 6.6a1.65 1.65 0 0 0 1.82-.33l.06-.06 1.91 1.91-.06.06A1.65 1.65 0 0 0 19.4 10a1.65 1.65 0 0 0 1.51 1H21v3h-.09A1.65 1.65 0 0 0 19.4 15z"/></svg>',
  chevron: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
};

const patients = [
  { id: 1, initials: 'ЕМ', name: 'Елена Морозова', room: 'Палата 201 · Койка 1', age: 78, sex: 'Ж', status: 'attention', position: 'На боку', heart: 72, breath: 16, pressureRisk: 'Средний', time: '12 мин назад' },
  { id: 2, initials: 'АК', name: 'Алексей Кузнецов', room: 'Палата 201 · Койка 2', age: 65, sex: 'М', status: 'normal', position: 'На спине', heart: 68, breath: 14, pressureRisk: 'Низкий', time: 'Сейчас' },
  { id: 3, initials: 'ИС', name: 'Ирина Смирнова', room: 'Палата 203 · Койка 1', age: 82, sex: 'Ж', status: 'normal', position: 'На спине', heart: 75, breath: 15, pressureRisk: 'Средний', time: 'Сейчас' },
  { id: 4, initials: 'ПВ', name: 'Павел Васильев', room: 'Палата 204 · Койка 1', age: 71, sex: 'М', status: 'critical', position: 'На боку', heart: 98, breath: 21, pressureRisk: 'Высокий', time: '3 мин назад' },
];

let selectedId = 1;
let demoMode = true;
let live = true;
let lastTurnMinutes = 98;

function appTemplate() {
  return `
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark"><span></span><span></span><span></span></div>
        <div><strong>Smart</strong><strong>Care</strong></div>
      </div>
      <nav>
        <button class="nav-item" data-view="overview">${icons.grid}<span>Обзор</span></button>
        <button class="nav-item active" data-view="patients">${icons.users}<span>Пациенты</span><b>12</b></button>
        <button class="nav-item" data-view="alerts">${icons.bell}<span>Оповещения</span><b class="alert-count">3</b></button>
        <button class="nav-item" data-view="beds">${icons.bed}<span>Матрасы</span></button>
      </nav>
      <div class="sidebar-bottom">
        <button class="nav-item">${icons.settings}<span>Настройки</span></button>
        <div class="nurse">
          <div class="avatar">АО</div>
          <div><strong>Анна Орлова</strong><span>Старшая медсестра</span></div>
        </div>
      </div>
    </aside>
    <main class="main">
      <header class="topbar">
        <div>
          <p class="eyebrow">Система мониторинга</p>
          <h1>Карта пациента</h1>
        </div>
        <div class="top-actions">
          <button class="demo-toggle ${demoMode ? 'on' : ''}" id="demoToggle"><span></span>Демо режим</button>
          <div class="connection ${live ? 'live' : ''}" id="connection"><i></i><span>${live ? 'Данные обновляются' : 'Остановлено'}</span></div>
        </div>
      </header>
      <div class="content">
        <section class="patient-panel">
          <div class="panel-heading">
            <h2>Пациенты</h2>
            <button class="icon-button" title="Фильтр"><svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg></button>
          </div>
          <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="search" placeholder="Поиск пациента" /></div>
          <div class="patient-list" id="patientList"></div>
        </section>
        <section class="patient-detail" id="patientDetail"></section>
      </div>
    </main>
  `;
}

function renderPatientList(filter = '') {
  const list = document.querySelector('#patientList');
  const filtered = patients.filter(p => p.name.toLowerCase().includes(filter.toLowerCase()));
  list.innerHTML = filtered.map(p => `
    <button class="patient-row ${p.id === selectedId ? 'selected' : ''}" data-patient="${p.id}">
      <div class="patient-avatar ${p.status}">${p.initials}</div>
      <div class="patient-copy">
        <div class="patient-name"><strong>${p.name}</strong><span class="status-dot ${p.status}"></span></div>
        <span>${p.room}</span>
        <small>${p.time}</small>
      </div>
    </button>
  `).join('');
  document.querySelectorAll('.patient-row').forEach(row => {
    row.addEventListener('click', () => {
      selectedId = Number(row.dataset.patient);
      renderPatientList(document.querySelector('#search').value);
      renderPatientDetail();
    });
  });
}

function sparkline(values, color = '#5e72e4') {
  const width = 220, height = 58, pad = 4;
  const min = Math.min(...values) - 2, max = Math.max(...values) + 2;
  const points = values.map((v, i) => {
    const x = pad + i * (width - pad * 2) / (values.length - 1);
    const y = height - pad - (v - min) * (height - pad * 2) / (max - min);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const area = `4,${height} ${points} ${width - 4},${height}`;
  return `<svg class="sparkline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <defs><linearGradient id="grad-${color.replace('#','')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".18"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${area}" fill="url(#grad-${color.replace('#','')})"/><polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function renderPatientDetail() {
  const p = patients.find(item => item.id === selectedId);
  const detail = document.querySelector('#patientDetail');
  const hrValues = [68,70,69,73,71,74,72,75,73,72,74,72];
  const brValues = [14,15,15,16,15,16,17,16,15,16,16,15];
  const riskLabel = p.status === 'critical' ? 'Требует внимания' : p.status === 'attention' ? 'Наблюдение' : 'В норме';
  detail.innerHTML = `
    <div class="patient-header">
      <div class="patient-identity">
        <div class="large-avatar ${p.status}">${p.initials}</div>
        <div><h2>${p.name}</h2><p>${p.age} лет · ${p.sex === 'Ж' ? 'Женщина' : 'Мужчина'} · <span>${p.room}</span></p></div>
      </div>
      <div class="header-status ${p.status}"><i></i>${riskLabel}</div>
    </div>
    <div class="metrics-grid">
      <article class="metric-card">
        <div class="metric-title"><span class="metric-icon heart">${icons.heart}</span><div><strong>Сердцебиение</strong><small>Пульс в минуту</small></div></div>
        <div class="metric-value"><strong id="heartValue">${p.heart}</strong><span>уд/мин</span><em class="stable">Норма</em></div>
        ${sparkline(hrValues, '#ef6a78')}
      </article>
      <article class="metric-card">
        <div class="metric-title"><span class="metric-icon lungs">${icons.lungs}</span><div><strong>Дыхание</strong><small>Частота в минуту</small></div></div>
        <div class="metric-value"><strong id="breathValue">${p.breath}</strong><span>вд/мин</span><em class="stable">Норма</em></div>
        ${sparkline(brValues, '#6b7bd7')}
      </article>
      <article class="metric-card position-card">
        <div class="metric-title"><span class="metric-icon body">${icons.body}</span><div><strong>Положение тела</strong><small>Обновлено сейчас</small></div></div>
        <div class="position-content">
          <div class="bed-graphic">
            <div class="bed-head"></div>
            <div class="bed-base"><span class="person ${p.position === 'На боку' ? 'side' : ''}"><i></i><b></b></span></div>
          </div>
          <div class="position-copy"><strong id="positionValue">${p.position}</strong><span>В течение 42 мин</span></div>
        </div>
      </article>
    </div>
    <div class="bottom-grid">
      <article class="prevention-card">
        <div class="card-heading"><div><span class="metric-icon shield">${icons.shield}</span><strong>Профилактика пролежней</strong></div><button class="text-button">История</button></div>
        <div class="risk-row">
          <div><span>Риск развития пролежней</span><strong class="${p.pressureRisk === 'Высокий' ? 'high' : p.pressureRisk === 'Средний' ? 'medium' : 'low'}">${p.pressureRisk}</strong></div>
          <div class="turn-timer"><span>До переворачивания</span><strong id="turnTimer">${Math.floor(lastTurnMinutes / 60)} ч ${lastTurnMinutes % 60} мин</strong></div>
        </div>
        <div class="progress-track"><span style="width:${Math.min(lastTurnMinutes / 120 * 100, 100)}%"></span></div>
        <div class="turn-actions"><button class="secondary-button" id="markTurn">Отметить переворачивание</button><button class="primary-button" id="scheduleTurn">Запланировать осмотр</button></div>
      </article>
      <article class="alerts-card">
        <div class="card-heading"><strong>Последние события</strong><button class="text-button">Все</button></div>
        <div class="event-list">
          <div class="event"><span class="event-dot green"></span><div><strong>Положение стабилизировано</strong><small>12 минут назад</small></div></div>
          <div class="event"><span class="event-dot blue"></span><div><strong>Переворачивание выполнено</strong><small>1 час 38 минут назад</small></div></div>
          <div class="event"><span class="event-dot amber"></span><div><strong>Повышенное давление в матрасе</strong><small>Вчера, 21:14</small></div></div>
        </div>
      </article>
    </div>
  `;

  document.querySelector('#markTurn')?.addEventListener('click', () => {
    lastTurnMinutes = 0;
    updateTurnTimer();
  });
  document.querySelector('#scheduleTurn')?.addEventListener('click', (e) => {
    e.currentTarget.textContent = 'Осмотр запланирован';
    e.currentTarget.classList.add('confirmed');
  });
}

function updateTurnTimer() {
  const el = document.querySelector('#turnTimer');
  if (!el) return;
  const remaining = Math.max(0, 120 - lastTurnMinutes);
  el.textContent = `${Math.floor(remaining / 60)} ч ${remaining % 60} мин`;
  const track = document.querySelector('.progress-track span');
  if (track) track.style.width = `${Math.min(lastTurnMinutes / 120 * 100, 100)}%`;
}

document.querySelector('#app').innerHTML = appTemplate();
renderPatientList();
renderPatientDetail();

document.querySelector('#search').addEventListener('input', e => renderPatientList(e.target.value));

document.querySelector('#demoToggle').addEventListener('click', e => {
  demoMode = !demoMode;
  e.currentTarget.classList.toggle('on', demoMode);
  live = demoMode;
  const conn = document.querySelector('#connection');
  conn.classList.toggle('live', live);
  conn.querySelector('span').textContent = live ? 'Данные обновляются' : 'Остановлено';
});

document.querySelectorAll('.nav-item[data-view]').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
    item.classList.add('active');
  });
});

setInterval(() => {
  if (!live || !demoMode) return;
  const p = patients.find(item => item.id === selectedId);
  p.heart += Math.round(Math.random() * 2 - 1);
  p.breath += Math.round(Math.random() * 2 - 1);
  p.heart = Math.max(60, Math.min(105, p.heart));
  p.breath = Math.max(12, Math.min(24, p.breath));
  const heart = document.querySelector('#heartValue');
  const breath = document.querySelector('#breathValue');
  if (heart) heart.textContent = p.heart;
  if (breath) breath.textContent = p.breath;
  lastTurnMinutes += 1;
  updateTurnTimer();
}, 4000);
