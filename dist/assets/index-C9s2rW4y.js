(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const a of i)if(a.type==="childList")for(const l of a.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&s(l)}).observe(document,{childList:!0,subtree:!0});function n(i){const a={};return i.integrity&&(a.integrity=i.integrity),i.referrerPolicy&&(a.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?a.credentials="include":i.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function s(i){if(i.ep)return;i.ep=!0;const a=n(i);fetch(i.href,a)}})();const r={grid:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',users:'<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',bell:'<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',bed:'<svg viewBox="0 0 24 24"><path d="M2 4v16M22 20v-9a2 2 0 0 0-2-2H2"/><path d="M2 15h20M7 9V6h4a3 3 0 0 1 3 3v3"/></svg>',heart:'<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/><path d="M3.5 12h4l2-4 3 8 2-4h6"/></svg>',lungs:'<svg viewBox="0 0 24 24"><path d="M12 13V3M12 8c-3 0-5 2-5 5v6a3 3 0 0 1-3-3c0-4 2-8 8-8 6 0 8 4 8 8a3 3 0 0 1-3 3v-6c0-3-2-5-5-5"/></svg>',body:'<svg viewBox="0 0 24 24"><circle cx="12" cy="4" r="2"/><path d="M12 6v6M8 21l4-9 4 9M7 11l5 1 5-1"/></svg>',shield:'<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',settings:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-1.91 1.91-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V20h-3v-.09A1.65 1.65 0 0 0 11 18.4a1.65 1.65 0 0 0-1.82.33l-.06.06-1.91-1.91.06-.06A1.65 1.65 0 0 0 7.6 15a1.65 1.65 0 0 0-1.51-1H6v-3h.09A1.65 1.65 0 0 0 7.6 10a1.65 1.65 0 0 0-.33-1.82l-.06-.06L9.12 6.2l.06.06A1.65 1.65 0 0 0 11 6.6a1.65 1.65 0 0 0 1-1.51V5h3v.09A1.65 1.65 0 0 0 16 6.6a1.65 1.65 0 0 0 1.82-.33l.06-.06 1.91 1.91-.06.06A1.65 1.65 0 0 0 19.4 10a1.65 1.65 0 0 0 1.51 1H21v3h-.09A1.65 1.65 0 0 0 19.4 15z"/></svg>'},p=[{id:1,initials:"ЕМ",name:"Елена Морозова",room:"Палата 201 · Койка 1",age:78,sex:"Ж",status:"attention",position:"На боку",heart:72,breath:16,pressureRisk:"Средний",time:"12 мин назад"},{id:2,initials:"АК",name:"Алексей Кузнецов",room:"Палата 201 · Койка 2",age:65,sex:"М",status:"normal",position:"На спине",heart:68,breath:14,pressureRisk:"Низкий",time:"Сейчас"},{id:3,initials:"ИС",name:"Ирина Смирнова",room:"Палата 203 · Койка 1",age:82,sex:"Ж",status:"normal",position:"На спине",heart:75,breath:15,pressureRisk:"Средний",time:"Сейчас"},{id:4,initials:"ПВ",name:"Павел Васильев",room:"Палата 204 · Койка 1",age:71,sex:"М",status:"critical",position:"На боку",heart:98,breath:21,pressureRisk:"Высокий",time:"3 мин назад"}];let v=1,c=!0,d=!0,o=98;function w(){return`
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark"><span></span><span></span><span></span></div>
        <div><strong>Smart</strong><strong>Care</strong></div>
      </div>
      <nav>
        <button class="nav-item" data-view="overview">${r.grid}<span>Обзор</span></button>
        <button class="nav-item active" data-view="patients">${r.users}<span>Пациенты</span><b>12</b></button>
        <button class="nav-item" data-view="alerts">${r.bell}<span>Оповещения</span><b class="alert-count">3</b></button>
        <button class="nav-item" data-view="beds">${r.bed}<span>Матрасы</span></button>
      </nav>
      <div class="sidebar-bottom">
        <button class="nav-item">${r.settings}<span>Настройки</span></button>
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
          <button class="demo-toggle ${c?"on":""}" id="demoToggle"><span></span>Демо режим</button>
          <div class="connection ${d?"live":""}" id="connection"><i></i><span>${d?"Данные обновляются":"Остановлено"}</span></div>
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
  `}function u(t=""){const e=document.querySelector("#patientList"),n=p.filter(s=>s.name.toLowerCase().includes(t.toLowerCase()));e.innerHTML=n.map(s=>`
    <button class="patient-row ${s.id===v?"selected":""}" data-patient="${s.id}">
      <div class="patient-avatar ${s.status}">${s.initials}</div>
      <div class="patient-copy">
        <div class="patient-name"><strong>${s.name}</strong><span class="status-dot ${s.status}"></span></div>
        <span>${s.room}</span>
        <small>${s.time}</small>
      </div>
    </button>
  `).join(""),document.querySelectorAll(".patient-row").forEach(s=>{s.addEventListener("click",()=>{v=Number(s.dataset.patient),u(document.querySelector("#search").value),g()})})}function m(t,e="#5e72e4"){const a=Math.min(...t)-2,l=Math.max(...t)+2,h=t.map((f,y)=>{const x=4+y*212/(t.length-1),M=54-(f-a)*50/(l-a);return`${x.toFixed(1)},${M.toFixed(1)}`}).join(" "),$=`4,58 ${h} 216,58`;return`<svg class="sparkline" viewBox="0 0 220 58" preserveAspectRatio="none">
    <defs><linearGradient id="grad-${e.replace("#","")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${e}" stop-opacity=".18"/><stop offset="1" stop-color="${e}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${$}" fill="url(#grad-${e.replace("#","")})"/><polyline points="${h}" fill="none" stroke="${e}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`}function g(){const t=p.find(a=>a.id===v),e=document.querySelector("#patientDetail"),n=[68,70,69,73,71,74,72,75,73,72,74,72],s=[14,15,15,16,15,16,17,16,15,16,16,15],i=t.status==="critical"?"Требует внимания":t.status==="attention"?"Наблюдение":"В норме";e.innerHTML=`
    <div class="patient-header">
      <div class="patient-identity">
        <div class="large-avatar ${t.status}">${t.initials}</div>
        <div><h2>${t.name}</h2><p>${t.age} лет · ${t.sex==="Ж"?"Женщина":"Мужчина"} · <span>${t.room}</span></p></div>
      </div>
      <div class="header-status ${t.status}"><i></i>${i}</div>
    </div>
    <div class="metrics-grid">
      <article class="metric-card">
        <div class="metric-title"><span class="metric-icon heart">${r.heart}</span><div><strong>Сердцебиение</strong><small>Пульс в минуту</small></div></div>
        <div class="metric-value"><strong id="heartValue">${t.heart}</strong><span>уд/мин</span><em class="stable">Норма</em></div>
        ${m(n,"#ef6a78")}
      </article>
      <article class="metric-card">
        <div class="metric-title"><span class="metric-icon lungs">${r.lungs}</span><div><strong>Дыхание</strong><small>Частота в минуту</small></div></div>
        <div class="metric-value"><strong id="breathValue">${t.breath}</strong><span>вд/мин</span><em class="stable">Норма</em></div>
        ${m(s,"#6b7bd7")}
      </article>
      <article class="metric-card position-card">
        <div class="metric-title"><span class="metric-icon body">${r.body}</span><div><strong>Положение тела</strong><small>Обновлено сейчас</small></div></div>
        <div class="position-content">
          <div class="bed-graphic">
            <div class="bed-head"></div>
            <div class="bed-base"><span class="person ${t.position==="На боку"?"side":""}"><i></i><b></b></span></div>
          </div>
          <div class="position-copy"><strong id="positionValue">${t.position}</strong><span>В течение 42 мин</span></div>
        </div>
      </article>
    </div>
    <div class="bottom-grid">
      <article class="prevention-card">
        <div class="card-heading"><div><span class="metric-icon shield">${r.shield}</span><strong>Профилактика пролежней</strong></div><button class="text-button">История</button></div>
        <div class="risk-row">
          <div><span>Риск развития пролежней</span><strong class="${t.pressureRisk==="Высокий"?"high":t.pressureRisk==="Средний"?"medium":"low"}">${t.pressureRisk}</strong></div>
          <div class="turn-timer"><span>До переворачивания</span><strong id="turnTimer">${Math.floor(o/60)} ч ${o%60} мин</strong></div>
        </div>
        <div class="progress-track"><span style="width:${Math.min(o/120*100,100)}%"></span></div>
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
  `,document.querySelector("#markTurn")?.addEventListener("click",()=>{o=0,b()}),document.querySelector("#scheduleTurn")?.addEventListener("click",a=>{a.currentTarget.textContent="Осмотр запланирован",a.currentTarget.classList.add("confirmed")})}function b(){const t=document.querySelector("#turnTimer");if(!t)return;const e=Math.max(0,120-o);t.textContent=`${Math.floor(e/60)} ч ${e%60} мин`;const n=document.querySelector(".progress-track span");n&&(n.style.width=`${Math.min(o/120*100,100)}%`)}document.querySelector("#app").innerHTML=w();u();g();document.querySelector("#search").addEventListener("input",t=>u(t.target.value));document.querySelector("#demoToggle").addEventListener("click",t=>{c=!c,t.currentTarget.classList.toggle("on",c),d=c;const e=document.querySelector("#connection");e.classList.toggle("live",d),e.querySelector("span").textContent=d?"Данные обновляются":"Остановлено"});document.querySelectorAll(".nav-item[data-view]").forEach(t=>{t.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(e=>e.classList.remove("active")),t.classList.add("active")})});setInterval(()=>{if(!d||!c)return;const t=p.find(s=>s.id===v);t.heart+=Math.round(Math.random()*2-1),t.breath+=Math.round(Math.random()*2-1),t.heart=Math.max(60,Math.min(105,t.heart)),t.breath=Math.max(12,Math.min(24,t.breath));const e=document.querySelector("#heartValue"),n=document.querySelector("#breathValue");e&&(e.textContent=t.heart),n&&(n.textContent=t.breath),o+=1,b()},4e3);
