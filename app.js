(function() {
  'use strict';
  const CFG = window.APP_CONFIG;

  const state = {
    data: {}, indices: {}, filters: { object: '', contractor: '', status: 'active', search: '' },
    view: 'dogovory', sortKey: 'idA', sortDir: 1
  };

  // ===== Загрузка =====
  async function loadJSON(name) {
    const r = await fetch(CFG.dataBase + CFG.files[name], { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status + ': ' + CFG.files[name]);
    return r.json();
  }

  async function loadAll() {
    setStatus('Загрузка данных…');
    const names = Object.keys(CFG.files);
    const results = await Promise.all(names.map(loadJSON));
    names.forEach((n, i) => state.data[n] = results[i]);
    buildIndices();
    populateFilters();
    setMetaInfo();
    setStatus('Загружено: ' + state.data.dogovory.length + ' договоров, ' +
              state.data.ks2.length + ' КС2, ' +
              state.data.upd.length + ' УПД, ' +
              state.data.go.length + ' ГО, ' +
              state.data.oplaty.length + ' оплат');
  }

  // ===== Индексы для drill-down =====
  function buildIndices() {
    ['ks2','upd','go','oplaty'].forEach(k => {
      const m = new Map();
      state.data[k].forEach(r => {
        if (r.idA == null) return;
        if (!m.has(r.idA)) m.set(r.idA, []);
        m.get(r.idA).push(r);
      });
      state.indices[k] = m;
    });
  }

  // ===== Фильтры (сёлекты) =====
  function populateFilters() {
    const objs = new Set(), conts = new Set();
    state.data.dogovory.forEach(r => {
      if (r.object) objs.add(r.object);
      if (r.contractor) conts.add(r.contractor);
    });
    fillSelect('f-object', [...objs].sort());
    fillSelect('f-contractor', [...conts].sort());
  }
  function fillSelect(id, list) {
    const sel = document.getElementById(id);
    list.forEach(v => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v;
      sel.appendChild(o);
    });
  }

  // ===== Применение фильтров =====
  function filteredDogovory() {
    const f = state.filters;
    const q = f.search.toLowerCase();
    return state.data.dogovory.filter(r => {
      if (f.object && r.object !== f.object) return false;
      if (f.contractor && r.contractor !== f.contractor) return false;
      if (f.status === 'active'    && r.statusA !== 'законтрактован') return false;
      if (f.status === 're-signed' && r.statusA !== 'переподписан') return false;
      if (f.status === 'other'     && (r.statusA === 'законтрактован' || r.statusA === 'переподписан')) return false;
      if (q) {
        const hay = [r.idA, r.object, r.work, r.contract, r.contractor].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ===== KPI =====
  function computeKPIs(rows) {
    const activeIDs = new Set(rows.filter(r => r.statusA === 'законтрактован').map(r => r.idA));
    let total = rows.length, contracted = 0, reSigned = 0, other = 0;
    let sumCost = 0, sumPaid = 0;
    rows.forEach(r => {
      if (r.statusA === 'законтрактован') {
        contracted++;
        if (r.cost != null) sumCost += r.cost;
        if (r.paid != null) sumPaid += r.paid;
      } else if (r.statusA === 'переподписан') reSigned++;
      else other++;
    });

    // ГО
    let goCount = 0;
    const goIDs = new Set();
    state.data.go.forEach(r => {
      if (r.idA != null && activeIDs.has(r.idA)) { goCount++; goIDs.add(r.idA); }
    });

    // КС2
    let ks2Count=0, ks2Sum=0, ks2PaidCount=0, ks2PaidSum=0;
    let ks2WorkCount=0, ks2WorkSum=0, ks2Awaiting=0, ks2Cancelled=0;
    state.data.ks2.forEach(r => {
      if (r.idA == null || !activeIDs.has(r.idA)) return;
      ks2Count++;
      const s = r.sumKs || 0;
      ks2Sum += s;
      const st = (r.status || '').trim();
      if (st === 'Оплачено')        { ks2PaidCount++; ks2PaidSum += s; }
      else if (st === 'Ожидаем КС') ks2Awaiting++;
      else if (st === 'Расторжение') ks2Cancelled++;
      else                          { ks2WorkCount++; ks2WorkSum += s; }
    });

    // УПД
    let updCount=0, updSum=0;
    state.data.upd.forEach(r => {
      if (r.idA != null && activeIDs.has(r.idA)) { updCount++; updSum += (r.sumUpd || 0); }
    });

    // Справочники
    const works = new Set(), objs = new Set(), conts = new Set();
    rows.forEach(r => {
      if (r.statusA !== 'законтрактован') return;
      if (r.work) works.add(r.work);
      if (r.object) objs.add(r.object);
      if (r.contractor) conts.add(r.contractor);
    });

    return {
      total, contracted, reSigned, other,
      reSignedPct: total > 0 ? reSigned / total * 100 : 0,
      sumCost, sumPaid,
      paidPct:   sumCost > 0 ? sumPaid / sumCost * 100 : 0,
      goCount, goIDsCount: goIDs.size,
      goPct: contracted > 0 ? goIDs.size / contracted * 100 : 0,
      ks2Count, ks2Sum, ks2PaidCount, ks2PaidSum, ks2WorkCount, ks2WorkSum, ks2Awaiting, ks2Cancelled,
      updCount, updSum,
      closurePct: sumCost > 0 ? (ks2Sum + updSum) / sumCost * 100 : 0,
      remainder: sumCost - (ks2Sum + updSum),
      workKinds: works.size, objCount: objs.size, contCount: conts.size
    };
  }

  function renderKPIs(k) {
    const cards = [
      ['Договоров (всего)', k.total, 'включая переподписанные'],
      ['Законтрактовано', k.contracted, 'уникальных id A'],
      ['Переподписано', k.reSigned, fmtPct(k.reSignedPct) + ' от всех'],
      ['Отменено/прочее', k.other, ''],
      ['% переподписано', fmtPct(k.reSignedPct), k.reSigned + ' / ' + k.total],
      ['Сумма договоров', fmtMoney(k.sumCost), 'законтрактовано'],
      ['Сумма оплат', fmtMoney(k.sumPaid), fmtPct(k.paidPct)],
      ['% оплачено', fmtPct(k.paidPct), ''],
      ['Отчётов ГО', k.goCount, 'по активным id A'],
      ['% наличия ГО', fmtPct(k.goPct), k.goIDsCount + ' / ' + k.contracted],
      ['КС2 (шт.)', k.ks2Count, ''],
      ['Сумма КС2', fmtMoney(k.ks2Sum), ''],
      ['КС2 оплачено (шт.)', k.ks2PaidCount, ''],
      ['КС2 оплачено (руб.)', fmtMoney(k.ks2PaidSum), ''],
      ['КС2 в работе (шт.)', k.ks2WorkCount, ''],
      ['КС2 в работе (руб.)', fmtMoney(k.ks2WorkSum), ''],
      ['КС2 ожидаем КС', k.ks2Awaiting, ''],
      ['КС2 расторжение', k.ks2Cancelled, ''],
      ['УПД (шт.)', k.updCount, ''],
      ['Сумма УПД', fmtMoney(k.updSum), ''],
      ['% закрытия', fmtPct(k.closurePct), '(КС2+УПД)/договоры'],
      ['Остаток', fmtMoney(k.remainder), ''],
      ['Видов работ', k.workKinds, ''],
      ['Объектов', k.objCount, ''],
      ['Подрядчиков', k.contCount, '']
    ];
    document.getElementById('kpi-grid').innerHTML = cards.map(c =>
      `<div class="kpi-card"><div class="kpi-label">${esc(c[0])}</div><div class="kpi-value">${esc(String(c[1]))}</div><div class="kpi-hint">${esc(c[2])}</div></div>`
    ).join('');
  }

  // ===== Таблица договоров =====
  const COLS = [
    { key:'idA', label:'id A', type:'num', w:80 },
    { key:'object', label:'Объект', w:180 },
    { key:'work', label:'Работа', w:240 },
    { key:'contractor', label:'Подрядчик', w:180 },
    { key:'contract', label:'Договор', w:150 },
    { key:'date', label:'Дата', type:'date', w:100 },
    { key:'cost', label:'Стоимость', type:'money', w:120 },
    { key:'paid', label:'Оплачено', type:'money', w:120 },
    { key:'statusWork', label:'Статус работ', w:140 },
    { key:'statusA', label:'Статус А', w:130 }
  ];

  function renderTable(rows) {
    const thead = document.getElementById('dogovory-thead');
    if (!thead.dataset.rendered) {
      thead.innerHTML = COLS.map(c =>
        `<th data-key="${c.key}" style="min-width:${c.w}px">${esc(c.label)}</th>`
      ).join('');
      thead.dataset.rendered = '1';
      thead.querySelectorAll('th').forEach(th => {
        th.addEventListener('click', () => {
          if (state.sortKey === th.dataset.key) state.sortDir *= -1;
          else { state.sortKey = th.dataset.key; state.sortDir = 1; }
          applyFiltersAndRender();
        });
      });
    }

    const sorted = rows.slice().sort((a, b) => {
      const av = a[state.sortKey], bv = b[state.sortKey];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * state.sortDir;
      return String(av).localeCompare(String(bv)) * state.sortDir;
    });

    const tbody = document.getElementById('dogovory-tbody');
    const frag = document.createDocumentFragment();
    sorted.forEach(r => {
      const tr = document.createElement('tr');
      tr.className = 'dog-row';
      tr.dataset.idA = r.idA;
      tr.innerHTML = COLS.map(c => {
        let v = r[c.key];
        if (v == null) v = '';
        if (c.type === 'money') v = fmtMoney(v);
        return `<td>${esc(String(v))}</td>`;
      }).join('');
      tr.addEventListener('click', () => openDrilldown(r.idA));
      frag.appendChild(tr);
    });
    tbody.innerHTML = '';
    tbody.appendChild(frag);

    document.getElementById('row-count').textContent = sorted.length + ' строк';
  }

  // ===== Drill-down =====
  function openDrilldown(idA) {
    const row = state.data.dogovory.find(r => r.idA === idA);
    if (!row) return;
    const ks2 = state.indices.ks2.get(idA) || [];
    const upd = state.indices.upd.get(idA) || [];
    const go  = state.indices.go.get(idA)  || [];
    const opl = state.indices.oplaty.get(idA) || [];
    const sum = (arr, k) => arr.reduce((s, r) => s + (r[k] || 0), 0);

    document.getElementById('modal-title').textContent = 'Договор idA ' + idA + ' · ' + row.contract;
    document.getElementById('modal-content').innerHTML = `
      <section class="modal-block">
        <h3>Договор</h3>
        <dl class="kv">
          <dt>Объект</dt><dd>${esc(row.object)}</dd>
          <dt>Работа</dt><dd>${esc(row.work)}</dd>
          <dt>Подрядчик</dt><dd>${esc(row.contractor)}</dd>
          <dt>Договор</dt><dd>${esc(row.contract)}</dd>
          <dt>Дата</dt><dd>${esc(row.date)}</dd>
          <dt>Стоимость</dt><dd>${fmtMoney(row.cost)}</dd>
          <dt>Оплачено</dt><dd>${fmtMoney(row.paid)}</dd>
          <dt>Статус работ</dt><dd>${esc(row.statusWork)}</dd>
          <dt>Статус А</dt><dd>${esc(row.statusA)}</dd>
          <dt>Отчёт</dt><dd>${esc(row.report)}</dd>
        </dl>
      </section>
      <section class="modal-block">
        <h3>ГО (${go.length})</h3>
        ${go.length === 0 ? '<p class="muted">нет</p>' : `<table class="mini-table"><thead><tr><th>Отчёт</th><th>Статус</th><th>Дата</th></tr></thead><tbody>${go.map(r => `<tr><td>${esc(r.report)}</td><td>${esc(r.statusWork)}</td><td>${esc(r.dateReport)}</td></tr>`).join('')}</tbody></table>`}
      </section>
      <section class="modal-block">
        <h3>КС2 (${ks2.length}, ${fmtMoney(sum(ks2,'sumKs'))})</h3>
        ${ks2.length === 0 ? '<p class="muted">нет</p>' : `<table class="mini-table"><thead><tr><th>№</th><th>Дата</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>${ks2.map(r => `<tr><td>${esc(r.ksNum)}</td><td>${esc(r.dateKs)}</td><td>${fmtMoney(r.sumKs)}</td><td>${esc(r.status)}</td></tr>`).join('')}</tbody></table>`}
      </section>
      <section class="modal-block">
        <h3>УПД (${upd.length}, ${fmtMoney(sum(upd,'sumUpd'))})</h3>
        ${upd.length === 0 ? '<p class="muted">нет</p>' : `<table class="mini-table"><thead><tr><th>№</th><th>Дата</th><th>Сумма</th></tr></thead><tbody>${upd.map(r => `<tr><td>${esc(r.updNum)}</td><td>${esc(r.dateUpd)}</td><td>${fmtMoney(r.sumUpd)}</td></tr>`).join('')}</tbody></table>`}
      </section>
      <section class="modal-block">
        <h3>Оплаты (${opl.length}, ${fmtMoney(sum(opl,'amount'))})</h3>
        ${opl.length === 0 ? '<p class="muted">нет</p>' : `<table class="mini-table"><thead><tr><th>Дата</th><th>Сумма</th><th>Назначение</th><th>Статус</th></tr></thead><tbody>${opl.map(r => `<tr><td>${esc(r.date)}</td><td>${fmtMoney(r.amount)}</td><td>${esc(r.purpose)}</td><td>${esc(r.status)}</td></tr>`).join('')}</tbody></table>`}
      </section>`;
    document.getElementById('modal').showModal();
  }

  // ===== Статусы КС2 =====
  function renderKS2Statuses() {
    const rows = filteredDogovory();
    const activeIDs = new Set(rows.filter(r => r.statusA === 'законтрактован').map(r => r.idA));
    const map = new Map();
    state.data.ks2.forEach(r => {
      if (r.idA == null || !activeIDs.has(r.idA)) return;
      const st = ((r.status || '').trim()) || '(пусто)';
      if (!map.has(st)) map.set(st, { count: 0, sum: 0 });
      const v = map.get(st);
      v.count++;
      v.sum += r.sumKs || 0;
    });
    const tc = [...map.values()].reduce((s, v) => s + v.count, 0);
    const ts = [...map.values()].reduce((s, v) => s + v.sum, 0);
    const sorted = [...map.entries()].sort((a,b) => b[1].count - a[1].count);
    document.getElementById('ks2-statuses-container').innerHTML = `
      <table class="statuses-table">
        <thead><tr><th>Статус</th><th class="num">Кол-во</th><th class="num">% кол-ва</th><th class="num">Сумма</th><th class="num">% суммы</th></tr></thead>
        <tbody>${sorted.map(([st, v]) => `<tr><td>${esc(st)}</td><td class="num">${v.count}</td><td class="num">${fmtPct(tc>0 ? v.count/tc*100 : 0)}</td><td class="num">${fmtMoney(v.sum)}</td><td class="num">${fmtPct(ts>0 ? v.sum/ts*100 : 0)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th>Итого</th><th class="num">${tc}</th><th class="num">100%</th><th class="num">${fmtMoney(ts)}</th><th class="num">100%</th></tr></tfoot>
      </table>`;
  }

  // ===== Управление =====
  function applyFiltersAndRender() {
    const rows = filteredDogovory();
    renderKPIs(computeKPIs(rows));
    renderTable(rows);
    if (state.view === 'ks2-statuses') renderKS2Statuses();
  }

  function switchView(view) {
    state.view = view;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.dataset.view === view));
    if (view === 'ks2-statuses') renderKS2Statuses();
  }

  function wireFilters() {
    const rebind = (id, key) => document.getElementById(id).addEventListener('change', e => {
      state.filters[key] = e.target.value;
      applyFiltersAndRender();
    });
    rebind('f-object', 'object');
    rebind('f-contractor', 'contractor');
    rebind('f-status', 'status');
    let timer;
    document.getElementById('f-search').addEventListener('input', e => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.filters.search = e.target.value; applyFiltersAndRender(); }, 200);
    });
    document.getElementById('f-reset').addEventListener('click', () => {
      state.filters = { object: '', contractor: '', status: 'active', search: '' };
      document.getElementById('f-object').value = '';
      document.getElementById('f-contractor').value = '';
      document.getElementById('f-status').value = 'active';
      document.getElementById('f-search').value = '';
      applyFiltersAndRender();
    });
  }

  // ===== Утилиты =====
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  }
  function fmtMoney(n) {
    if (n == null || isNaN(n)) return '—';
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(n) + ' ₽';
  }
  function fmtPct(n) { return (n == null || isNaN(n)) ? '—' : n.toFixed(1) + '%'; }
  function setStatus(m) { document.getElementById('footer-status').textContent = m; }
  function setMetaInfo() {
    const m = state.data.meta || {};
    document.getElementById('meta-info').textContent = m.exportedAt
      ? 'на ' + new Date(m.exportedAt).toLocaleString('ru-RU')
      : '';
  }
  function initTheme() {
    const saved = localStorage.getItem('theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('theme-btn').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }

  // ===== Init =====
  async function init() {
    initTheme();
    document.getElementById('modal-close').addEventListener('click', () => document.getElementById('modal').close());
    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchView(t.dataset.view)));
    wireFilters();
    try {
      await loadAll();
      applyFiltersAndRender();
    } catch (e) {
      console.error(e);
      setStatus('Ошибка: ' + e.message);
      document.getElementById('kpi-grid').innerHTML = `<div class="error-box">Не удалось загрузить данные: ${esc(e.message)}<br><br>Проверьте, что 6 JSON лежат в папке <code>data/</code> рядом с index.html, и сайт открыт через http-сервер (не file://)</div>`;
    }
  }
  init();
})();
