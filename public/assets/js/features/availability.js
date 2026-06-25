/*
 * English With Kal — Disponibilidade profissional estável.
 * Responsável somente pela grade semanal, métricas e comparação de professores.
 */
(function(){
  'use strict';

  const DAYS = [
    { value: '1', label: 'Segunda' },
    { value: '2', label: 'Terça' },
    { value: '3', label: 'Quarta' },
    { value: '4', label: 'Quinta' },
    { value: '5', label: 'Sexta' }
  ];

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const esc = (value) => typeof window.escapeHtml === 'function'
    ? window.escapeHtml(value)
    : String(value ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));

  function appState(){
    window.state ||= {};
    window.state.settings ||= {};
    window.state.teachers ||= [];
    window.state.lessons ||= {};
    window.state.availability ||= {};
    return window.state;
  }

  function teachersList(){
    return typeof window.teachers === 'function' ? window.teachers() : (appState().teachers || []);
  }

  function isAvailabilityTeacher(profile){
    if (!profile || !profile.id) return false;
    const role = String(profile.accessRole || profile.role || 'teacher').toLowerCase();
    const status = String(profile.status || 'Ativo').toLowerCase();
    return role !== 'admin' && status !== 'inativo';
  }

  function availabilityProfiles(){
    const st = appState();
    const byId = new Map();

    teachersList()
      .filter(isAvailabilityTeacher)
      .forEach(t => byId.set(t.id, t));

    const users = Array.isArray(window.ewkKnownUsers) ? window.ewkKnownUsers : [];
    users.forEach(user => {
      const teacherId = String(user.teacherId || '').trim();
      if (!teacherId || byId.has(teacherId)) return;
      if (String(user.role || '').toLowerCase() !== 'teacher') return;
      byId.set(teacherId, {
        id: teacherId,
        name: user.name || 'Professor',
        accessRole: 'teacher',
        country: '',
        languageId: st.languages?.[0]?.id || '',
        level: 'Beginner',
        virtualUser: true
      });
    });

    const session = currentSession();
    if (session?.role === 'teacher' && session.teacherId && !byId.has(session.teacherId)) {
      byId.set(session.teacherId, {
        id: session.teacherId,
        name: session.name || 'Professor',
        accessRole: 'teacher',
        country: '',
        languageId: st.languages?.[0]?.id || '',
        level: 'Beginner',
        virtualUser: true
      });
    }

    return Array.from(byId.values())
      .filter(isAvailabilityTeacher)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
  }

  function getTeacherSafe(id){
    return (typeof window.getTeacher === 'function' ? window.getTeacher(id) : teachersList().find(t => t.id === id))
      || availabilityProfiles().find(t => t.id === id);
  }

  function getLanguageSafe(id){
    return typeof window.getLanguage === 'function' ? window.getLanguage(id) : (appState().languages || []).find(l => l.id === id) || { name: 'Idioma não definido', color: '#98A2B3' };
  }

  function currentSession(){
    if (window.currentUser) return window.currentUser;
    try { return JSON.parse(sessionStorage.getItem('ewk_auth_session_v2') || 'null'); }
    catch { return null; }
  }

  function availabilityTimes(){
    const out = [];
    for (let h = 7; h <= 23; h++) {
      out.push(`${String(h).padStart(2, '0')}:00`);
      if (h !== 23) out.push(`${String(h).padStart(2, '0')}:30`);
    }
    return out;
  }

  function availabilityKey(day, time){
    return `${day}|${time}`;
  }

  function lessonDayFromDate(date){
    const d = new Date(`${date}T12:00:00`);
    return Number.isNaN(d.getTime()) ? '' : String(d.getDay());
  }

  function lessonEntriesAll(){
    if (typeof window.lessonEntriesAll === 'function') return window.lessonEntriesAll();
    return Object.entries(appState().lessons || {}).map(([key, rec]) => {
      const [teacherId, studentId, date, time] = key.split('|');
      return { key, teacherId, studentId, date, time, status: rec?.status || '', note: rec?.note || '', link: rec?.link || '' };
    }).filter(e => e.teacherId && e.studentId && e.date && e.time);
  }

  function ensureAvailabilityState(){
    const st = appState();
    st.settings.availability ||= { teacherId: '', showAll: true };
    availabilityProfiles().forEach(t => { if (t?.id) st.availability[t.id] ||= {}; });
    Object.keys(st.availability || {}).forEach(id => { if (!getTeacherSafe(id)) delete st.availability[id]; });

    const session = currentSession();
    if (session?.role === 'teacher') {
      st.settings.availability.teacherId = session.teacherId || '';
      return;
    }

    const selected = st.settings.availability.teacherId;
    if (!selected || !getTeacherSafe(selected)) {
      st.settings.availability.teacherId = session?.teacherId && getTeacherSafe(session.teacherId)
        ? session.teacherId
        : (availabilityProfiles()[0]?.id || '');
    }
  }

  function selectedTeacherId(){
    ensureAvailabilityState();
    const session = currentSession();
    if (session?.role === 'teacher') return session.teacherId || '';
    return appState().settings.availability?.teacherId || availabilityProfiles()[0]?.id || '';
  }

  function availabilityFor(teacherId){
    const st = appState();
    ensureAvailabilityState();
    st.availability[teacherId] ||= {};
    return st.availability[teacherId];
  }

  function hasAvailability(teacherId, day, time){
    return !!availabilityFor(teacherId)[availabilityKey(day, time)];
  }

  function setAvailability(teacherId, day, time, enabled){
    const bucket = availabilityFor(teacherId);
    const key = availabilityKey(day, time);
    if (enabled) bucket[key] = true;
    else delete bucket[key];
    if (typeof window.saveState === 'function') window.saveState({ immediate: true, reason: 'availability-save' });
    if (typeof window.persistStateNow === 'function') window.persistStateNow('availability-save');
  }

  function occupiedCountForSlot(teacherId, day, time){
    return lessonEntriesAll().filter(e => e.teacherId === teacherId && lessonDayFromDate(e.date) === String(day) && e.time === time && e.status).length;
  }

  function teacherStats(teacherId){
    const slots = Object.keys(availabilityFor(teacherId)).length;
    const busySet = new Set();
    const counts = {};
    lessonEntriesAll().filter(e => e.teacherId === teacherId && e.status).forEach(e => {
      const key = availabilityKey(lessonDayFromDate(e.date), e.time);
      busySet.add(key);
      counts[key] = (counts[key] || 0) + 1;
    });
    return { slots, busy: busySet.size, conflicts: Object.values(counts).filter(v => v > 1).length };
  }

  function renderAvailabilityControls(){
    ensureAvailabilityState();
    const select = $('#availabilityTeacherFilter');
    if (!select) return;

    const session = currentSession();
    const list = session?.role === 'teacher'
      ? availabilityProfiles().filter(t => t.id === session.teacherId)
      : availabilityProfiles();

    select.innerHTML = list.length
      ? list.map(t => `<option value="${esc(t.id)}">${esc(t.name || 'Professor')}</option>`).join('')
      : '<option value="">Nenhum professor disponível</option>';
    select.value = selectedTeacherId();
    select.disabled = session?.role === 'teacher';
  }

  function renderAvailabilityGrid(){
    const target = $('#availabilityGrid');
    if (!target) return;
    ensureAvailabilityState();

    const session = currentSession();
    const teacherId = selectedTeacherId();
    const teacher = getTeacherSafe(teacherId);

    if (!teacherId || !teacher) {
      const title = $('#availabilityGridTitle');
      if (title) title.textContent = 'Disponibilidade';
      target.innerHTML = '<div class="availability-empty-note">Cadastre ou selecione um professor para configurar disponibilidade.</div>';
      return;
    }

    const editable = session?.role === 'admin' || session?.teacherId === teacherId;
    const title = $('#availabilityGridTitle');
    if (title) title.textContent = session?.role === 'teacher' ? 'Minha disponibilidade' : `Grade de ${teacher.name || 'Professor'}`;

    const rows = availabilityTimes().map(time => {
      const cells = DAYS.map(day => {
        const available = hasAvailability(teacherId, day.value, time);
        const busy = occupiedCountForSlot(teacherId, day.value, time);
        const classes = [
          'availability-cell',
          available ? 'available' : '',
          busy ? 'busy' : '',
          busy > 1 ? 'conflict' : '',
          !editable ? 'disabled' : ''
        ].filter(Boolean).join(' ');
        const titleText = busy > 1 ? `${busy} aulas neste horário — conflito` : busy ? `${busy} aula registrada neste horário` : available ? 'Disponível' : 'Indisponível';
        return `<div class="${classes}" data-teacher="${esc(teacherId)}" data-day="${day.value}" data-time="${time}" title="${esc(titleText)}"><span class="availability-pill"></span></div>`;
      }).join('');
      return `<div class="availability-row"><div>${time}</div>${cells}</div>`;
    }).join('');

    target.innerHTML = `<div class="availability-head"><div>Horário</div>${DAYS.map(day => `<div>${day.label}</div>`).join('')}</div>${rows}`;
  }

  function renderAvailabilityMetrics(){
    if (!$('#availabilityTotalSlots')) return;
    ensureAvailabilityState();
    const session = currentSession();
    const teacherIds = session?.role === 'admin'
      ? availabilityProfiles().map(t => t.id).filter(Boolean)
      : [selectedTeacherId()].filter(Boolean);

    const total = teacherIds.reduce((acc, id) => {
      const s = teacherStats(id);
      acc.slots += s.slots;
      acc.busy += s.busy;
      acc.conflicts += s.conflicts;
      return acc;
    }, { slots: 0, busy: 0, conflicts: 0 });

    const possible = teacherIds.length * DAYS.length * availabilityTimes().length;
    $('#availabilityTotalSlots').textContent = String(total.slots);
    $('#availabilityBusySlots').textContent = String(total.busy);
    $('#availabilityConflicts').textContent = String(total.conflicts);
    $('#availabilityCoverage').textContent = possible ? `${Math.round((total.slots / possible) * 100)}%` : '0%';
  }

  function renderAvailabilityComparison(){
    const box = $('#availabilityComparison');
    if (!box) return;
    ensureAvailabilityState();
    const session = currentSession();
    if (session?.role !== 'admin') {
      box.innerHTML = '';
      return;
    }
    const active = selectedTeacherId();
    const list = availabilityProfiles();
    box.innerHTML = list.length ? list.map(t => {
      const total = Object.keys(availabilityFor(t.id)).length;
      const byDay = DAYS.map(day => {
        const count = availabilityTimes().filter(time => hasAvailability(t.id, day.value, time)).length;
        return count ? `<span>${day.label.slice(0,3)} · ${count}</span>` : '';
      }).join('');
      const stats = teacherStats(t.id);
      const lang = getLanguageSafe(t.languageId);
      return `<div class="availability-teacher-card ${t.id === active ? 'is-selected' : ''}" data-open-availability-teacher="${esc(t.id)}"><div class="availability-card-head"><div><strong>${esc(t.name || 'Professor')}</strong><small>${esc(lang.name || 'Idioma não definido')} • ${esc(t.country || 'País não informado')}</small></div><span class="availability-card-actions">Abrir grade <i class="ri-arrow-right-s-line"></i></span></div><div class="availability-mini-days">${byDay || '<span>Sem horários</span>'}</div><div class="availability-kpi-line"><div><span>Livres</span><strong>${total}</strong></div><div><span>Ocupados</span><strong>${stats.busy}</strong></div><div><span>Conflitos</span><strong>${stats.conflicts}</strong></div></div></div>`;
    }).join('') : '<div class="availability-empty-note">Cadastre professores para configurar disponibilidade.</div>';
  }

  function renderAvailability(){
    renderAvailabilityControls();
    renderAvailabilityGrid();
    renderAvailabilityMetrics();
    renderAvailabilityComparison();
  }

  function availabilityTeacherMatches(student){
    const level = typeof window.normalizeLevel === 'function' ? window.normalizeLevel(student?.englishLevel || 'Beginner') : (student?.englishLevel || 'Beginner');
    const lang = student?.languageId || '';
    const day = String(student?.desiredDay || $('#studentDesiredDay')?.value || '');
    const time = student?.desiredTime || $('#studentDesiredTime')?.value || '';
    return availabilityProfiles().filter(t => {
      if (typeof window.teacherCanTeachStudent === 'function' && !window.teacherCanTeachStudent(t, student || {}, { day, time, requireAvailability: false })) return false;
      if (typeof window.teacherCanTeachStudent !== 'function' && (typeof window.normalizeLevel === 'function' ? window.normalizeLevel(t.level) : t.level) !== level) return false;
      if (lang && t.languageId && t.languageId !== lang) return false;
      if (day && time && !hasAvailability(t.id, day, time)) return false;
      return true;
    });
  }

  function populateDesiredTimeOptions(){
    const el = $('#studentDesiredTime');
    if (!el) return;
    const current = el.value;
    el.innerHTML = '<option value="">Não definido</option>' + availabilityTimes().map(t => `<option value="${t}">${t}</option>`).join('');
    if (current) el.value = current;
  }

  function bindAvailability(){
    populateDesiredTimeOptions();

    const select = $('#availabilityTeacherFilter');
    if (select && select.dataset.boundAvailability !== '1') {
      select.addEventListener('change', (e) => {
        ensureAvailabilityState();
        appState().settings.availability.teacherId = e.target.value;
        if (typeof window.saveState === 'function') window.saveState({ immediate: true, reason: 'availability-save' });
    if (typeof window.persistStateNow === 'function') window.persistStateNow('availability-save');
        renderAvailability();
      });
      select.dataset.boundAvailability = '1';
    }

    const grid = $('#availabilityGrid');
    if (grid && grid.dataset.boundAvailability !== '1') {
      grid.addEventListener('click', (e) => {
        const cell = e.target.closest('.availability-cell');
        if (!cell || cell.classList.contains('disabled')) return;
        const session = currentSession();
        const teacherId = cell.dataset.teacher;
        if (session?.role !== 'admin' && session?.teacherId !== teacherId) return;
        setAvailability(teacherId, cell.dataset.day, cell.dataset.time, !cell.classList.contains('available'));
        renderAvailability();
      });
      grid.dataset.boundAvailability = '1';
    }

    const comparison = $('#availabilityComparison');
    if (comparison && comparison.dataset.boundAvailability !== '1') {
      comparison.addEventListener('click', (e) => {
        const card = e.target.closest('[data-open-availability-teacher]');
        if (!card) return;
        appState().settings.availability.teacherId = card.dataset.openAvailabilityTeacher;
        if (typeof window.saveState === 'function') window.saveState({ immediate: true, reason: 'availability-save' });
    if (typeof window.persistStateNow === 'function') window.persistStateNow('availability-save');
        renderAvailability();
        $('#availabilityGrid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      comparison.dataset.boundAvailability = '1';
    }

    $('#availabilityShowAllBtn')?.addEventListener('click', () => $('#availabilityComparison')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), { once: false });
  }

  window.availabilityTimes = availabilityTimes;
  window.availabilityKey = availabilityKey;
  window.availabilityFor = availabilityFor;
  window.hasAvailability = hasAvailability;
  window.setAvailability = setAvailability;
  window.renderAvailability = renderAvailability;
  window.renderAvailabilityControls = renderAvailabilityControls;
  window.renderAvailabilityGrid = renderAvailabilityGrid;
  window.availabilityTeacherMatches = availabilityTeacherMatches;
  window.populateDesiredTimeOptions = populateDesiredTimeOptions;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindAvailability);
  else bindAvailability();
})();
