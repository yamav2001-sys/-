const STORAGE_KEY = 'genealogy_app_v1';

const state = {
  people: {},
  rootId: null,
  selectedId: null,
  zoom: 1,
  viewMode: 'cards',
  dateFormat: 'numeric',
  styleDraft: { bg: '#b8d6ea', border: '#5f87a3', width: 1 }
};

const el = {
  cardsLayer: document.getElementById('cardsLayer'),
  linksLayer: document.getElementById('linksLayer'),
  workspace: document.getElementById('workspace'),
  viewport: document.getElementById('workspaceViewport'),
  miniInfo: document.getElementById('miniInfo'),
  miniMap: document.getElementById('miniMap'),
  searchInput: document.getElementById('searchInput'),
  viewModeSelect: document.getElementById('viewModeSelect'),
  dateFormatSelect: document.getElementById('dateFormatSelect'),
  fileMenuBtn: document.getElementById('fileMenuBtn'),
  fileMenu: document.getElementById('fileMenu'),
  hiddenFileInput: document.getElementById('hiddenFileInput'),
  zoomInBtn: document.getElementById('zoomInBtn'),
  zoomOutBtn: document.getElementById('zoomOutBtn'),
  zoomResetBtn: document.getElementById('zoomResetBtn'),
  zoomLabel: document.getElementById('zoomLabel'),
  cardBgColor: document.getElementById('cardBgColor'),
  cardBorderColor: document.getElementById('cardBorderColor'),
  cardBorderWidth: document.getElementById('cardBorderWidth'),
  previewStyleBtn: document.getElementById('previewStyleBtn'),
  applyStyleBtn: document.getElementById('applyStyleBtn'),
  personModal: document.getElementById('personModal'),
  modalTitle: document.getElementById('modalTitle'),
  personName: document.getElementById('personName'),
  personGender: document.getElementById('personGender'),
  personBirth: document.getElementById('personBirth'),
  personDeath: document.getElementById('personDeath'),
  personNote: document.getElementById('personNote'),
  showNameChk: document.getElementById('showNameChk'),
  showDatesChk: document.getElementById('showDatesChk'),
  showRelationChk: document.getElementById('showRelationChk'),
  personRelations: document.getElementById('personRelations'),
  deletePersonBtn: document.getElementById('deletePersonBtn'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  savePersonBtn: document.getElementById('savePersonBtn'),
};

let editingId = null;

function createPerson(partial = {}) {
  const id = partial.id || crypto.randomUUID();
  return {
    id,
    name: partial.name || '—',
    gender: partial.gender || 'unknown',
    birth: partial.birth || '',
    death: partial.death || '',
    note: partial.note || '',
    fatherId: partial.fatherId || null,
    motherId: partial.motherId || null,
    spouses: partial.spouses || [],
    children: partial.children || [],
    showName: partial.showName ?? true,
    showDates: partial.showDates ?? true,
    showRelation: partial.showRelation ?? true,
    style: partial.style || null,
  };
}

function boot() {
  loadState();
  if (!state.rootId || !state.people[state.rootId]) {
    const me = createPerson({ name: 'Я' });
    state.people[me.id] = me;
    state.rootId = me.id;
    state.selectedId = me.id;
  }

  bindEvents();
  renderAll();
}

function bindEvents() {
  el.searchInput.addEventListener('input', renderAll);
  el.viewModeSelect.addEventListener('change', () => { state.viewMode = el.viewModeSelect.value; saveState(); renderAll(); });
  el.dateFormatSelect.addEventListener('change', () => { state.dateFormat = el.dateFormatSelect.value; saveState(); renderAll(); });

  el.fileMenuBtn.addEventListener('click', () => el.fileMenu.classList.toggle('hidden'));
  document.addEventListener('click', (e) => {
    if (!el.fileMenu.contains(e.target) && e.target !== el.fileMenuBtn) el.fileMenu.classList.add('hidden');
  });
  el.fileMenu.addEventListener('click', handleFileActions);
  el.hiddenFileInput.addEventListener('change', openJson);

  el.zoomInBtn.addEventListener('click', () => setZoom(state.zoom + 0.1));
  el.zoomOutBtn.addEventListener('click', () => setZoom(state.zoom - 0.1));
  el.zoomResetBtn.addEventListener('click', () => setZoom(1));
  el.viewport.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom(state.zoom + (e.deltaY < 0 ? 0.05 : -0.05));
  }, { passive: false });

  el.previewStyleBtn.addEventListener('click', previewStyle);
  el.applyStyleBtn.addEventListener('click', applyStyleAll);

  document.querySelectorAll('.quick-actions button').forEach(btn => btn.addEventListener('click', () => quickAction(btn.dataset.q)));
  el.closeModalBtn.addEventListener('click', closeModal);
  el.savePersonBtn.addEventListener('click', saveModal);
  el.deletePersonBtn.addEventListener('click', deleteCurrentPerson);
  ['input','change'].forEach(ev => {
    [el.personName, el.personGender, el.personBirth, el.personDeath, el.personNote, el.showNameChk, el.showDatesChk, el.showRelationChk]
      .forEach(node => node.addEventListener(ev, autoSaveModal));
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    Object.assign(state, parsed);
  } catch (_) {}
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    people: state.people,
    rootId: state.rootId,
    selectedId: state.selectedId,
    zoom: state.zoom,
    viewMode: state.viewMode,
    dateFormat: state.dateFormat,
    styleDraft: state.styleDraft,
  }));
}

function setZoom(z) {
  state.zoom = Math.min(2.5, Math.max(0.4, z));
  el.workspace.style.transform = `scale(${state.zoom})`;
  el.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
  saveState();
}

function buildLayout() {
  const gapX = state.viewMode === 'cards' ? 260 : 110;
  const gapY = state.viewMode === 'cards' ? 170 : 100;
  const root = state.people[state.rootId];
  if (!root) return { pos: {} };

  const levelMap = { [root.id]: 0 };
  const q = [root.id];
  while (q.length) {
    const id = q.shift();
    const p = state.people[id];
    const here = levelMap[id];
    [p.fatherId, p.motherId].filter(Boolean).forEach(pid => {
      if (levelMap[pid] === undefined || levelMap[pid] < here + 1) { levelMap[pid] = here + 1; q.push(pid); }
    });
    p.children.forEach(cid => {
      if (levelMap[cid] === undefined || levelMap[cid] > here - 1) { levelMap[cid] = here - 1; q.push(cid); }
    });
    p.spouses.forEach(sid => {
      if (levelMap[sid] === undefined) { levelMap[sid] = here; q.push(sid); }
    });
  }

  const levels = {};
  Object.entries(levelMap).forEach(([id, lv]) => {
    levels[lv] ??= [];
    levels[lv].push(id);
  });
  Object.values(levels).forEach(arr => arr.sort((a,b) => (state.people[a].name || '').localeCompare(state.people[b].name || '')));

  const pos = {};
  const baseY = 1000;
  Object.entries(levels).forEach(([lv, ids]) => {
    const y = baseY - Number(lv) * gapY;
    const total = (ids.length - 1) * gapX;
    ids.forEach((id, i) => {
      pos[id] = { x: 900 - total / 2 + i * gapX, y };
    });
  });

  Object.values(state.people).forEach(p => {
    if (p.fatherId && p.motherId && pos[p.fatherId] && pos[p.motherId] && pos[p.id]) {
      const cx = (pos[p.fatherId].x + pos[p.motherId].x) / 2;
      pos[p.id].x = (pos[p.id].x + cx) / 2;
    }
  });

  return { pos, gapY };
}

function renderAll() {
  el.viewModeSelect.value = state.viewMode;
  el.dateFormatSelect.value = state.dateFormat;
  document.documentElement.style.setProperty('--card-bg', state.styleDraft.bg);
  document.documentElement.style.setProperty('--card-border', state.styleDraft.border);
  document.documentElement.style.setProperty('--card-border-width', `${state.styleDraft.width}px`);
  setZoom(state.zoom || 1);

  const { pos } = buildLayout();
  drawLinks(pos);
  drawNodes(pos);
  drawMiniInfo();
  drawMiniMap(pos);
  saveState();
}

function relationToRoot(id) {
  if (id === state.rootId) return 'Главный';
  const visited = new Set([state.rootId]);
  const q = [{ id: state.rootId, path: [] }];
  while (q.length) {
    const cur = q.shift();
    if (cur.id === id) return pathToRelation(cur.path, state.people[id]?.gender);
    const p = state.people[cur.id];
    const next = [
      [p.fatherId, 'up_m'], [p.motherId, 'up_f'],
      ...p.children.map(c => [c, 'down']),
      ...p.spouses.map(s => [s, 'spouse']),
    ];
    next.forEach(([nid, edge]) => {
      if (!nid || visited.has(nid)) return;
      visited.add(nid);
      q.push({ id: nid, path: [...cur.path, edge] });
    });
  }
  return 'Родственник';
}

function pathToRelation(path, gender='unknown') {
  const key = path.join('>');
  const male = gender === 'male';
  const female = gender === 'female';
  const m = {
    'up_m': 'Отец', 'up_f': 'Мать',
    'up_m>up_m': 'Дедушка', 'up_m>up_f': 'Бабушка',
    'up_f>up_m': 'Дедушка', 'up_f>up_f': 'Бабушка',
    'down': male ? 'Сын' : female ? 'Дочь' : 'Ребёнок',
    'down>down': male ? 'Внук' : female ? 'Внучка' : 'Внук/Внучка',
    'spouse': male ? 'Муж' : female ? 'Жена' : 'Супруг',
    'up_m>down': male ? 'Брат' : female ? 'Сестра' : 'Сиблинг',
    'up_f>down': male ? 'Брат' : female ? 'Сестра' : 'Сиблинг',
    'up_m>up_m>down': male ? 'Дядя' : female ? 'Тётя' : 'Дядя/Тётя',
    'up_f>up_m>down': male ? 'Дядя' : female ? 'Тётя' : 'Дядя/Тётя',
    'up_m>up_f>down': male ? 'Дядя' : female ? 'Тётя' : 'Дядя/Тётя',
    'up_f>up_f>down': male ? 'Дядя' : female ? 'Тётя' : 'Дядя/Тётя',
    'up_m>up_m>down>down': male ? 'Двоюродный брат' : female ? 'Двоюродная сестра' : 'Двоюродный родственник',
    'up_f>up_m>down>down': male ? 'Двоюродный брат' : female ? 'Двоюродная сестра' : 'Двоюродный родственник',
    'up_m>up_m>up_m>down>down': male ? 'Троюродный брат' : female ? 'Троюродная сестра' : 'Троюродный родственник',
  };
  return m[key] || 'Родственник';
}

function drawNodes(pos) {
  const q = (el.searchInput.value || '').trim().toLowerCase();
  el.cardsLayer.innerHTML = '';
  Object.values(state.people).forEach(p => {
    const xy = pos[p.id];
    if (!xy) return;
    const match = !q || (p.name || '').toLowerCase().includes(q);

    const node = document.createElement('div');
    node.className = state.viewMode === 'cards' ? 'person-card' : `symbol-node ${p.gender === 'female' ? 'female' : ''} ${(p.name === '—' || !p.name) ? 'missing' : ''}`;
    node.style.left = `${xy.x}px`;
    node.style.top = `${xy.y}px`;
    node.style.opacity = match ? '1' : '.25';
    if (p.style && state.viewMode === 'cards') {
      node.style.background = p.style.bg;
      node.style.borderColor = p.style.border;
      node.style.borderWidth = `${p.style.width}px`;
    }
    if (p.id === state.selectedId) node.classList.add('selected');

    if (state.viewMode === 'cards') {
      const rel = relationToRoot(p.id);
      const dates = formatDates(p.birth, p.death);
      node.innerHTML = `
        <div class="relation-label">${p.showRelation ? rel : '&nbsp;'}</div>
        <div class="name">${p.showName ? safe(p.name) : ''}</div>
        <div class="dates">${p.showDates ? safe(dates) : ''}</div>`;
    }

    node.addEventListener('click', () => { state.selectedId = p.id; renderAll(); });
    node.addEventListener('dblclick', () => openModal(p.id));
    el.cardsLayer.appendChild(node);
  });
}

function drawLinks(pos) {
  const ns = 'http://www.w3.org/2000/svg';
  el.linksLayer.innerHTML = '';
  const line = (x1, y1, x2, y2) => {
    const l = document.createElementNS(ns, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1);
    l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', '#202020'); l.setAttribute('stroke-width', '1.4');
    el.linksLayer.appendChild(l);
  };

  Object.values(state.people).forEach(p => {
    const a = pos[p.id];
    if (!a) return;
    const ay = a.y + (state.viewMode === 'cards' ? 44 : 17);

    p.spouses.forEach(sid => {
      if (p.id > sid) return;
      const b = pos[sid]; if (!b) return;
      line(a.x + 110, ay, b.x + 110, b.y + 44);
    });

    p.children.forEach(cid => {
      const c = pos[cid]; if (!c) return;
      const child = state.people[cid];
      const fatherX = child.fatherId && pos[child.fatherId] ? pos[child.fatherId].x + 110 : null;
      const motherX = child.motherId && pos[child.motherId] ? pos[child.motherId].x + 110 : null;
      const topY = c.y;

      if (fatherX && motherX) {
        const midY = topY - 20;
        line(fatherX, midY, motherX, midY);
        const cx = (fatherX + motherX) / 2;
        line(cx, midY, cx, topY);
      } else {
        const px = a.x + 110;
        line(px, ay, px, topY);
      }
    });
  });
}

function formatDates(birth, death) {
  const b = formatDate(birth);
  const d = formatDate(death);
  if (b && d) return `${b} - ${d}`;
  if (b) return b;
  if (d) return `† ${d}`;
  return '';
}

function formatDate(raw) {
  const t = (raw || '').trim();
  if (!t) return '';
  const [a, b, c] = t.split('.');
  const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];

  if (!b && a.length === 4) return a;
  if (!c && a && b) {
    const month = Number(a);
    if (state.dateFormat === 'numeric') return `${a.padStart(2,'0')}.${b}`;
    if (state.dateFormat === 'monthYear') return `${months[Math.max(0, month-1)] || a} ${b}`;
    return `${months[Math.max(0, month-1)] || a} ${b}`;
  }

  if (a && b && c) {
    if (state.dateFormat === 'numeric') return `${a.padStart(2,'0')}.${b.padStart(2,'0')}.${c}`;
    if (state.dateFormat === 'monthYear') return `${months[Math.max(0, Number(b)-1)] || b} ${c}`;
    return `${Number(a)} ${months[Math.max(0, Number(b)-1)] || b} ${c}`;
  }
  return t;
}

function drawMiniInfo() {
  const p = state.people[state.selectedId];
  if (!p) { el.miniInfo.textContent = 'Ничего не выбрано'; return; }
  el.miniInfo.innerHTML = `
    <div><b>${safe(p.name)}</b></div>
    <div>${relationToRoot(p.id)}</div>
    <div>${safe(formatDates(p.birth,p.death))}</div>
    <div>${safe(p.note || '')}</div>`;
}

function drawMiniMap(pos) {
  const c = el.miniMap;
  const ctx = c.getContext('2d');
  ctx.clearRect(0,0,c.width,c.height);
  const ids = Object.keys(pos);
  if (!ids.length) return;
  const xs = ids.map(id => pos[id].x), ys = ids.map(id => pos[id].y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = (c.width - 20) / Math.max(1, maxX - minX + 220);
  const sy = (c.height - 20) / Math.max(1, maxY - minY + 90);
  const s = Math.min(sx, sy);

  Object.values(state.people).forEach(p => {
    const a = pos[p.id]; if (!a) return;
    p.children.forEach(cid => {
      const b = pos[cid]; if (!b) return;
      ctx.strokeStyle = '#777';
      ctx.beginPath();
      ctx.moveTo((a.x-minX)*s+10, (a.y-minY)*s+10);
      ctx.lineTo((b.x-minX)*s+10, (b.y-minY)*s+10);
      ctx.stroke();
    });
  });

  ids.forEach(id => {
    const p = pos[id];
    ctx.fillStyle = id === state.selectedId ? '#156dc2' : '#888';
    ctx.fillRect((p.x-minX)*s+8, (p.y-minY)*s+8, 6, 6);
  });
}

function openModal(id) {
  editingId = id;
  const p = state.people[id];
  el.modalTitle.textContent = `Карточка: ${p.name || 'Без имени'}`;
  el.personName.value = p.name || '';
  el.personGender.value = p.gender || 'unknown';
  el.personBirth.value = p.birth || '';
  el.personDeath.value = p.death || '';
  el.personNote.value = p.note || '';
  el.showNameChk.checked = p.showName;
  el.showDatesChk.checked = p.showDates;
  el.showRelationChk.checked = p.showRelation;
  fillRelationsBox(p);
  el.personModal.classList.remove('hidden');
}
function closeModal() { el.personModal.classList.add('hidden'); editingId = null; }
function autoSaveModal() {
  if (!editingId) return;
  saveModal(true);
}
function saveModal(silent=false) {
  const p = state.people[editingId];
  if (!p) return;
  p.name = el.personName.value.trim() || '—';
  p.gender = el.personGender.value;
  p.birth = el.personBirth.value.trim();
  p.death = el.personDeath.value.trim();
  p.note = el.personNote.value.trim();
  p.showName = el.showNameChk.checked;
  p.showDates = el.showDatesChk.checked;
  p.showRelation = el.showRelationChk.checked;
  fillRelationsBox(p);
  saveState();
  renderAll();
  if (!silent) closeModal();
}

function fillRelationsBox(p) {
  const names = ids => ids.map(id => state.people[id]?.name || '—').join(', ') || 'нет';
  const siblings = getSiblings(p.id);
  el.personRelations.innerHTML = `
    <div><b>Родители:</b> ${names([p.fatherId, p.motherId].filter(Boolean))}</div>
    <div><b>Братья/сёстры:</b> ${names(siblings)}</div>
    <div><b>Дети:</b> ${names(p.children)}</div>
    <div><b>Супруги:</b> ${names(p.spouses)}</div>`;
}

function getSiblings(id) {
  const p = state.people[id];
  return Object.values(state.people)
    .filter(x => x.id !== id && ((p.fatherId && x.fatherId === p.fatherId) || (p.motherId && x.motherId === p.motherId)))
    .map(x => x.id);
}

function ensureBidirectional() {
  Object.values(state.people).forEach(p => { p.children = [...new Set(p.children)]; p.spouses = [...new Set(p.spouses)]; });
  Object.values(state.people).forEach(p => {
    p.children.forEach(cid => {
      const c = state.people[cid]; if (!c) return;
      if (p.gender === 'male' && !c.fatherId) c.fatherId = p.id;
      if (p.gender === 'female' && !c.motherId) c.motherId = p.id;
    });
  });
}

function quickAction(type) {
  if (!editingId) return;
  const current = state.people[editingId];
  const n = createPerson({ name: '—' });
  state.people[n.id] = n;

  if (type === 'add-mother') {
    n.gender = 'female';
    current.motherId = n.id;
    n.children.push(current.id);
  }
  if (type === 'add-father') {
    n.gender = 'male';
    current.fatherId = n.id;
    n.children.push(current.id);
  }
  if (type === 'add-child') {
    n.children = [];
    current.children.push(n.id);
    if (current.gender === 'male') n.fatherId = current.id;
    if (current.gender === 'female') n.motherId = current.id;
    if (current.spouses[0]) {
      const s = state.people[current.spouses[0]];
      if (s?.gender === 'male') n.fatherId = s.id;
      if (s?.gender === 'female') n.motherId = s.id;
      s.children.push(n.id);
    }
  }
  if (type === 'add-spouse') {
    n.gender = current.gender === 'male' ? 'female' : current.gender === 'female' ? 'male' : 'unknown';
    current.spouses.push(n.id);
    n.spouses.push(current.id);
  }
  if (type === 'add-sibling') {
    n.fatherId = current.fatherId;
    n.motherId = current.motherId;
    if (n.fatherId) state.people[n.fatherId].children.push(n.id);
    if (n.motherId) state.people[n.motherId].children.push(n.id);
  }
  if (type === 'set-root') state.rootId = current.id;

  ensureBidirectional();
  saveState();
  renderAll();
  openModal(current.id);
}

function deleteCurrentPerson() {
  if (!editingId) return;
  const id = editingId;
  if (id === state.rootId) { alert('Нельзя удалить главного человека. Сначала назначьте другого главным.'); return; }
  Object.values(state.people).forEach(p => {
    p.children = p.children.filter(x => x !== id);
    p.spouses = p.spouses.filter(x => x !== id);
    if (p.fatherId === id) p.fatherId = null;
    if (p.motherId === id) p.motherId = null;
  });
  delete state.people[id];
  state.selectedId = state.rootId;
  closeModal();
  ensureBidirectional();
  saveState();
  renderAll();
}

function previewStyle() {
  state.styleDraft = { bg: el.cardBgColor.value, border: el.cardBorderColor.value, width: Number(el.cardBorderWidth.value) };
  renderAll();
}

function applyStyleAll() {
  const style = { bg: el.cardBgColor.value, border: el.cardBorderColor.value, width: Number(el.cardBorderWidth.value) };
  Object.values(state.people).forEach(p => p.style = style);
  state.styleDraft = style;
  saveState();
  renderAll();
}

function handleFileActions(e) {
  const action = e.target.dataset.action;
  if (!action) return;
  if (action === 'new') {
    if (!confirm('Создать новый файл? Текущее дерево будет очищено.')) return;
    state.people = {};
    const me = createPerson({ name: 'Я' });
    state.people[me.id] = me;
    state.rootId = me.id;
    state.selectedId = me.id;
    saveState();
    renderAll();
  }
  if (action === 'open') el.hiddenFileInput.click();
  if (action === 'save-json') download('tree.json', JSON.stringify(state, null, 2), 'application/json');
  if (action === 'save-excel') exportTSV();
  if (action === 'save-svg') exportSVG();
  if (action === 'save-png') exportPNG();
  if (action === 'print') window.print();
  el.fileMenu.classList.add('hidden');
}

function openJson(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const data = JSON.parse(rd.result);
      if (!data.people) throw new Error('bad');
      Object.assign(state, data);
      ensureBidirectional();
      saveState();
      renderAll();
    } catch (_) { alert('Ошибка чтения JSON файла'); }
  };
  rd.readAsText(f, 'utf-8');
}

function exportTSV() {
  const rows = [['ID','ФИО','Пол','Рождение','Смерть','Отец ID','Мать ID','Заметка']];
  Object.values(state.people).forEach(p => rows.push([p.id,p.name,p.gender,p.birth,p.death,p.fatherId||'',p.motherId||'',p.note]));
  download('tree.xls', rows.map(r => r.join('\t')).join('\n'), 'application/vnd.ms-excel');
}

function exportSVG() {
  const svg = new XMLSerializer().serializeToString(el.linksLayer);
  download('tree.svg', svg, 'image/svg+xml');
}

function exportPNG() {
  const svg = new XMLSerializer().serializeToString(el.workspace);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = el.workspace.clientWidth;
    canvas.height = el.workspace.clientHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img, 0, 0);
    canvas.toBlob((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'tree.png';
      a.click();
    });
  };
  img.src = url;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}
function safe(t) { return String(t || '').replace(/[<>&"]/g, (m) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[m])); }

boot();
