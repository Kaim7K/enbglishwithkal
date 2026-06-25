/*
 * English With Kal — camada profissional v3.
 * Centraliza autenticação visual, rotas, permissões, cadastro de professores e ajustes finais.
 */
(function(){
  'use strict';

  const AUTH_KEY = 'ewk_auth_session_v2';
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const esc = (value) => typeof window.escapeHtml === 'function'
    ? window.escapeHtml(value)
    : String(value ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));

  const api = (action, payload = {}) => {
    if (typeof window.ewkApi === 'function') return window.ewkApi(action, payload);
    return fetch('./api.php', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload })
    }).then(async response => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok === false) throw new Error(data.error || 'Falha na API.');
      return data;
    });
  };


  async function refreshKnownUsers(){
    const session = getSession();
    if (session?.role !== 'admin') {
      window.ewkKnownUsers = [];
      return [];
    }
    try {
      const response = await api('users.list');
      window.ewkKnownUsers = Array.isArray(response.users) ? response.users : [];
      return window.ewkKnownUsers;
    } catch(error) {
      console.warn('Não foi possível carregar usuários para disponibilidade:', error.message);
      window.ewkKnownUsers ||= [];
      return window.ewkKnownUsers;
    }
  }
  window.refreshKnownUsers = refreshKnownUsers;

  function getSession(){
    try { return JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null'); }
    catch { return null; }
  }

  function setSession(session){
    if (session) sessionStorage.setItem(AUTH_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(AUTH_KEY);
    window.currentUser = session || null;
    try { currentUser = session || null; } catch(e) {}
    return session || null;
  }

  function syncCurrentUser(){
    return setSession(getSession());
  }

  function state(){
    window.state ||= {};
    window.state.settings ||= {};
    window.state.teachers ||= [];
    window.state.months ||= {};
    window.state.lessons ||= {};
    window.state.classSettings ||= {};
    window.state.availability ||= {};
    return window.state;
  }

  function teachersList(){
    return typeof window.teachers === 'function' ? window.teachers() : (state().teachers || []);
  }

  function studentsList(){
    return typeof window.students === 'function' ? window.students() : [];
  }

  function currentMonthKeySafe(){
    return typeof window.currentMonthKey === 'function' ? window.currentMonthKey() : (state().settings.currentMonth || new Date().toISOString().slice(0, 7));
  }

  function normalizeLevelSafe(value){
    return typeof window.normalizeLevel === 'function' ? window.normalizeLevel(value) : (value || 'Beginner');
  }

  function getLanguageSafe(id){
    return typeof window.getLanguage === 'function' ? window.getLanguage(id) : (state().languages || []).find(l => l.id === id) || { name: '-', color: '#98A2B3' };
  }

  function getTeacherSafe(id){
    return typeof window.getTeacher === 'function' ? window.getTeacher(id) : teachersList().find(t => t.id === id);
  }

  function slug(value){
    if (typeof window.slugLogin === 'function') return window.slugLogin(value);
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '') || 'professor';
  }

  function randomPassword(length = 12){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const fallback = () => Math.floor(Math.random() * chars.length);
    try {
      const bytes = new Uint32Array(length);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, n => chars[n % chars.length]).join('');
    } catch(e) {
      return Array.from({ length }, () => chars[fallback()]).join('');
    }
  }

  function lessonEntries(){
    if (typeof window.lessonEntriesAll === 'function') return window.lessonEntriesAll();
    return Object.entries(state().lessons || {}).map(([key, rec]) => {
      const [teacherId, studentId, date, time] = key.split('|');
      return { teacherId, studentId, date, time, status: rec?.status || '', note: rec?.note || '', link: rec?.link || '' };
    }).filter(e => e.teacherId && e.studentId && e.date && e.time);
  }

  function renderBars(target, rows, formatter = v => String(v)){
    if (typeof window.renderRevenueBars === 'function') {
      return window.renderRevenueBars(target, rows.map(row => ({ label: row.label || row.name, value: row.value, color: row.color || '#2563EB' })), formatter);
    }
    const el = $(target);
    if (!el) return;
    el.innerHTML = rows.length ? rows.map(row => `<div class="teacher-chart-row"><div class="teacher-chart-top"><span>${esc(row.label || row.name)}</span><strong>${esc(formatter(row.value))}</strong></div><div class="teacher-chart-bar"><div class="teacher-chart-fill" style="width:${Math.max(0, Math.min(100, Number(row.value) || 0))}%"></div></div></div>`).join('') : '<div class="placeholder compact-empty">Sem dados para exibir.</div>';
  }

  function ensureProfileForLoggedUser(){
    const session = syncCurrentUser();
    if (!session?.teacherId) return null;
    const st = state();
    let teacher = teachersList().find(t => t.id === session.teacherId);
    if (!teacher) {
      teacher = {
        id: session.teacherId,
        name: session.name || (session.role === 'admin' ? 'Administrador' : 'Professor'),
        level: session.role === 'admin' ? 'Advanced' : 'Beginner',
        spreadsheet: '',
        pix: '',
        notes: session.role === 'admin' ? 'Perfil criado automaticamente para vincular o admin à planilha de aulas.' : '',
        trialClasses: 0,
        phone: '',
        country: '',
        languageId: st.languages?.[0]?.id || '',
        login: slug(session.name || session.role || 'usuario'),
        accessRole: session.role === 'admin' ? 'admin' : 'teacher'
      };
      st.teachers.push(teacher);
      if (typeof window.saveState === 'function') window.saveState();
    } else {
      let changed = false;
      if (!teacher.accessRole) { teacher.accessRole = session.role === 'admin' ? 'admin' : 'teacher'; changed = true; }
      if (!teacher.login) { teacher.login = slug(teacher.name || session.name); changed = true; }
      if (teacher.country === undefined) { teacher.country = ''; changed = true; }
      if (changed && typeof window.saveState === 'function') window.saveState();
    }
    return teacher;
  }

  function collapseNavGroups(){
    $$('.nav-group-label').forEach(label => {
      let node = label.nextElementSibling;
      let visible = false;
      while (node && !node.classList?.contains('nav-group-label')) {
        if (node.matches?.('button[data-page]') && getComputedStyle(node).display !== 'none') visible = true;
        node = node.nextElementSibling;
      }
      label.classList.toggle('hide-empty-group', !visible);
    });
  }

  function closeFloatingUI(){
    $$('.month-popover, .classes-month-popover').forEach(el => el.classList.remove('active'));
    document.body.classList.remove('month-popover-open');
  }

  const baseApplyAuthMode = window.applyAuthMode;
  window.applyAuthMode = function(){
    try { baseApplyAuthMode?.apply(this, arguments); } catch(e) {}
    const session = syncCurrentUser();
    const logged = !!session;

    const loginScreen = $('#loginScreen');
    if (loginScreen) {
      loginScreen.classList.toggle('hidden', logged);
      loginScreen.style.display = logged ? 'none' : '';
      loginScreen.style.pointerEvents = logged ? 'none' : '';
    }
    $('#appShell')?.classList.toggle('hidden', !logged);
    document.body.classList.toggle('auth-locked', !logged);
    document.body.classList.toggle('admin-mode', session?.role === 'admin');
    document.body.classList.toggle('teacher-mode', session?.role === 'teacher');

    if (logged) ensureProfileForLoggedUser();

    if ($('#sidebarUserName')) $('#sidebarUserName').textContent = session?.name || 'Usuário';
    if ($('#sidebarUserRole')) $('#sidebarUserRole').textContent = session?.role === 'admin' ? 'Admin' : 'Professor';
    if ($('#sidebarUserAvatar')) $('#sidebarUserAvatar').textContent = (session?.name || 'U').trim().slice(0, 1).toUpperCase();
    if ($('#financeNavLabel')) $('#financeNavLabel').textContent = session?.role === 'teacher' ? 'Dashboard' : 'Finanças';
    if ($('#financePageTitle')) $('#financePageTitle').textContent = session?.role === 'teacher' ? 'Dashboard' : 'Finanças';
    if ($('#financePageSubtitle')) $('#financePageSubtitle').textContent = session?.role === 'teacher'
      ? 'Seus alunos, próximas aulas, presença e pendências. Sem informações financeiras.'
      : 'Controle por competência mensal, planos, alunos e recebimentos.';

    collapseNavGroups();
  };

  function classSettingsPro(){
    const st = state();
    st.classSettings ||= {};
    st.classSettings.month ||= currentMonthKeySafe();
    const session = syncCurrentUser();
    const loggedProfile = ensureProfileForLoggedUser();

    if (session?.role === 'teacher') {
      st.classSettings.teacherId = session.teacherId || '';
    } else if (session?.role === 'admin' && loggedProfile?.id) {
      if (!st.classSettings.teacherId || !getTeacherSafe(st.classSettings.teacherId)) st.classSettings.teacherId = loggedProfile.id;
    } else if (!st.classSettings.teacherId || !getTeacherSafe(st.classSettings.teacherId)) {
      st.classSettings.teacherId = teachersList()[0]?.id || '';
    }
    return st.classSettings;
  }

  try { classSettings = classSettingsPro; } catch(e) {}
  window.classSettings = classSettingsPro;

  function renderClassControlsPro(){
    const select = $('#classesTeacherFilter');
    if (!select) return;
    const session = syncCurrentUser();
    const settings = classSettingsPro();
    const list = session?.role === 'teacher'
      ? teachersList().filter(t => t.id === session.teacherId)
      : teachersList();

    select.innerHTML = list.length
      ? list.map(t => `<option value="${esc(t.id)}">${esc(t.name || 'Professor')}</option>`).join('')
      : '<option value="">Nenhum professor</option>';
    select.value = settings.teacherId || '';
    select.disabled = session?.role === 'teacher';

    const monthFn = typeof window.classMonthKey === 'function' ? window.classMonthKey : null;
    const activeMonth = monthFn ? monthFn() : (settings.month || currentMonthKeySafe());
    const [year, month] = activeMonth.split('-').map(Number);
    if ($('#classesMonthLabel') && year && month) {
      const label = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      $('#classesMonthLabel').textContent = label.charAt(0).toUpperCase() + label.slice(1);
    }
  }

  window.renderClassControls = renderClassControlsPro;
  try { renderClassControls = renderClassControlsPro; } catch(e) {}

  function sanitizeLessonStatusSelect(){
    const select = $('#classLessonStatus');
    if (!select || select.querySelector('option[value="Presença"]')) return;
    select.insertAdjacentHTML('afterbegin', '<option value="Presença">Presença</option>');
  }

  function teacherIdForDashboard(){
    const session = syncCurrentUser();
    if (session?.role === 'teacher') return session.teacherId || '';
    return classSettingsPro().teacherId || session?.teacherId || '';
  }

  window.renderTeacherDashboard = function(){
    if (!$('.teacher-dashboard')) return;
    const teacherId = teacherIdForDashboard();
    const students = studentsList().filter(s => s.teacherId === teacherId && s.status !== 'Cancelado');
    const month = currentMonthKeySafe();
    const today = new Date().toISOString().slice(0, 10);
    const entries = lessonEntries().filter(e => e.teacherId === teacherId && String(e.date || '').startsWith(month));
    const upcoming = entries.filter(e => e.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const present = entries.filter(e => ['Presença', 'Reposição - Feita'].includes(e.status)).length;
    const absence = entries.filter(e => ['Falta - Aula', 'Falta • Aula Pendente', 'Reposição - Perdida'].includes(e.status)).length;
    const pending = entries.filter(e => e.status === 'Falta • Aula Pendente').length;
    const teacherAbsence = entries.filter(e => e.status === 'Falta - Professor').length;

    if ($('#dashStudentsTotal')) $('#dashStudentsTotal').textContent = String(students.length);
    if ($('#dashUpcomingLessons')) $('#dashUpcomingLessons').textContent = String(upcoming.length);
    if ($('#dashMonthLessons')) $('#dashMonthLessons').textContent = String(entries.length);
    if ($('#dashPresenceRate')) $('#dashPresenceRate').textContent = present + absence ? `${Math.round((present / (present + absence)) * 100)}%` : '0%';

    renderBars('#dashboardLessonStatusChart', [
      { label: 'Presenças', value: present, color: '#12B76A' },
      { label: 'Pendentes', value: pending, color: '#F79009' },
      { label: 'Faltas do aluno', value: absence, color: '#D30002' },
      { label: 'Faltas do professor', value: teacherAbsence, color: '#64748B' }
    ], value => `${value}`);

    const presenceByStudent = students.map(student => {
      const own = entries.filter(e => e.studentId === student.id);
      const ok = own.filter(e => ['Presença', 'Reposição - Feita'].includes(e.status)).length;
      const bad = own.filter(e => ['Falta - Aula', 'Falta • Aula Pendente', 'Reposição - Perdida'].includes(e.status)).length;
      return { label: student.name || 'Aluno', value: ok + bad ? Math.round((ok / (ok + bad)) * 100) : 0, color: '#2563EB' };
    }).sort((a, b) => b.value - a.value).slice(0, 8);
    renderBars('#dashboardPresenceByStudent', presenceByStudent, value => `${value}%`);

    const table = $('#teacherDashboardStudents');
    if (!table) return;
    table.innerHTML = students.length ? `<div class="teacher-dashboard-table-inner"><div class="teacher-dashboard-row head teacher-dashboard-row-rich"><span>Aluno</span><span>Contato</span><span>Nível</span><span>Idioma</span><span>Próxima aula</span><span>Último registro</span><span>Anotações</span></div>${students.map(student => {
      const lang = getLanguageSafe(student.languageId);
      const own = entries.filter(e => e.studentId === student.id).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const next = own.find(e => e.date >= today);
      const last = [...own].reverse()[0];
      const note = state().teacherStudentNotes?.[teacherId]?.[student.id] || '';
      return `<div class="teacher-dashboard-row teacher-dashboard-row-rich"><strong>${esc(student.name)}</strong><span>${esc(student.phone || 'Sem contato')}</span><span class="status-badge-soft">${esc(normalizeLevelSafe(student.englishLevel))}</span><span class="status-badge-soft" style="border-color:${esc(lang.color)};color:${esc(lang.color)}">${esc(lang.name)}</span><span>${next ? `${esc(next.date)} • ${esc(next.time)}` : 'Sem próxima aula'}</span><span>${last ? `${esc(last.date)} • ${esc(last.status || 'Sem status')}` : 'Sem histórico'}</span><button class="btn btn-ghost teacher-note-btn" type="button" data-teacher-note="${esc(student.id)}">${note ? 'Ver' : 'Anotar'}</button></div>`;
    }).join('')}</div>` : '<div class="placeholder">Nenhum aluno vinculado neste mês.</div>';
  };
  try { renderTeacherDashboard = window.renderTeacherDashboard; } catch(e) {}

  window.openTeacherStudentNoteModal = function(studentId){
    const teacherId = teacherIdForDashboard();
    const st = state();
    st.teacherStudentNotes ||= {};
    st.teacherStudentNotes[teacherId] ||= {};
    let modal = $('#teacherStudentNoteModal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', `<div class="modal-backdrop" id="teacherStudentNoteModal"><div class="modal" style="width:min(620px,100%)"><div class="modal-header"><h3 id="teacherStudentNoteTitle">Anotações do aluno</h3><button class="icon-btn" type="button" id="closeTeacherStudentNote"><i class="ri-close-line"></i></button></div><form id="teacherStudentNoteForm"><div class="modal-body"><input type="hidden" id="teacherStudentNoteStudentId"><div class="form-group full"><label>Anotações internas</label><textarea class="field" id="teacherStudentNoteText" style="min-height:160px"></textarea></div></div><div class="modal-footer"><button type="button" class="btn btn-ghost" id="cancelTeacherStudentNote">Cancelar</button><button type="submit" class="btn btn-primary">Salvar anotações</button></div></form></div></div>`);
      modal = $('#teacherStudentNoteModal');
      $('#closeTeacherStudentNote').onclick = () => modal.classList.remove('active');
      $('#cancelTeacherStudentNote').onclick = () => modal.classList.remove('active');
      $('#teacherStudentNoteForm').onsubmit = (event) => {
        event.preventDefault();
        const sid = $('#teacherStudentNoteStudentId').value;
        st.teacherStudentNotes[teacherId][sid] = ($('#teacherStudentNoteText').value || '').trim();
        if (typeof window.saveState === 'function') window.saveState();
        modal.classList.remove('active');
        window.renderTeacherDashboard();
      };
    }
    const student = studentsList().find(s => s.id === studentId);
    $('#teacherStudentNoteTitle').textContent = student ? `Anotações • ${student.name}` : 'Anotações do aluno';
    $('#teacherStudentNoteStudentId').value = studentId;
    $('#teacherStudentNoteText').value = st.teacherStudentNotes?.[teacherId]?.[studentId] || '';
    modal.classList.add('active');
  };

  function ensureTeacherRoleField(){
    if ($('#teacherAccessRole')) return;
    const loginGroup = $('#teacherLogin')?.closest('.form-group');
    if (!loginGroup) return;
    loginGroup.insertAdjacentHTML('beforebegin', '<div class="form-group"><label>Cargo / acesso</label><select class="field" id="teacherAccessRole"><option value="teacher">Professor</option><option value="admin">Admin</option></select></div>');
  }

  function bindTeacherFormTools(){
    ensureTeacherRoleField();
    const name = $('#teacherName');
    const login = $('#teacherLogin');
    if (login && login.dataset.professionalLoginBound !== '1') {
      login.dataset.autoGenerated = login.value ? '0' : '1';
      login.addEventListener('input', () => { login.dataset.autoGenerated = '0'; });
      login.dataset.professionalLoginBound = '1';
    }
    if (name && login && name.dataset.professionalLoginBound !== '1') {
      name.addEventListener('input', () => {
        if (!login.value.trim() || login.dataset.autoGenerated === '1') {
          login.value = slug(name.value);
          login.dataset.autoGenerated = '1';
        }
      });
      name.dataset.professionalLoginBound = '1';
    }
    const generator = $('#generateTeacherPasswordBtn');
    if (generator && generator.dataset.professionalPasswordBound !== '1') {
      generator.addEventListener('click', () => {
        const input = $('#teacherPassword');
        if (!input) return;
        input.type = 'text';
        input.value = randomPassword(12);
        input.focus();
      });
      generator.dataset.professionalPasswordBound = '1';
    }
  }

  const baseOpenTeacherModal = window.openTeacherModal;
  window.openTeacherModal = function(teacherId = null){
    bindTeacherFormTools();
    baseOpenTeacherModal?.apply(this, arguments);
    bindTeacherFormTools();
    const teacher = teacherId ? teachersList().find(t => t.id === teacherId) : null;
    if ($('#teacherCountry')) $('#teacherCountry').value = teacher?.country || '';
    if ($('#teacherAccessRole')) $('#teacherAccessRole').value = teacher?.accessRole === 'admin' ? 'admin' : 'teacher';
    if ($('#teacherLogin')) {
      $('#teacherLogin').value = teacher?.login || (teacher?.name ? slug(teacher.name) : '');
      $('#teacherLogin').dataset.autoGenerated = teacher?.login ? '0' : '1';
    }
    if ($('#teacherPassword')) $('#teacherPassword').value = '';
  };

  async function saveTeacherProfessional(event){
    event?.preventDefault?.();
    event?.stopImmediatePropagation?.();
    bindTeacherFormTools();

    const id = $('#teacherId')?.value || '';
    const existing = id ? teachersList().find(t => t.id === id) : null;
    const data = {
      id: id || (typeof window.uid === 'function' ? window.uid() : `id_${Math.random().toString(36).slice(2, 10)}`),
      name: ($('#teacherName')?.value || '').trim(),
      level: normalizeLevelSafe($('#teacherLevel')?.value),
      spreadsheet: ($('#teacherSpreadsheet')?.value || '').trim(),
      pix: ($('#teacherPix')?.value || '').trim(),
      notes: ($('#teacherNotes')?.value || '').trim(),
      trialClasses: Math.max(0, Number($('#teacherTrials')?.value || 0)),
      phone: ($('#teacherPhone')?.value || '').trim(),
      country: ($('#teacherCountry')?.value || '').trim(),
      languageId: $('#teacherLanguage')?.value || '',
      login: ($('#teacherLogin')?.value || '').trim() || slug($('#teacherName')?.value || ''),
      accessRole: $('#teacherAccessRole')?.value === 'admin' ? 'admin' : 'teacher'
    };
    const password = ($('#teacherPassword')?.value || '').trim();
    if (!data.name) { alert('Informe o nome do professor.'); return false; }
    if (!data.login) { alert('Informe o login do professor.'); return false; }
    if (!existing && !password) { alert('Gere ou informe uma senha para criar o acesso deste professor.'); return false; }

    const list = teachersList();
    const index = list.findIndex(t => t.id === data.id);
    if (index >= 0) list[index] = Object.assign({}, list[index], data);
    else list.push(data);
    if (typeof window.saveState === 'function') window.saveState({ immediate: true, reason: 'teacher-save' });

    try {
      await api('users.upsert_teacher', {
        teacherId: data.id,
        name: data.name,
        username: data.login,
        role: data.accessRole,
        status: 'active',
        ...(password ? { password } : {})
      });
      await refreshKnownUsers();
      if (typeof window.persistStateNow === 'function') await window.persistStateNow('teacher-save-confirm');
      if (typeof window.showToast === 'function') window.showToast(index >= 0 ? 'Professor e acesso atualizados.' : 'Professor e acesso criados.');
    } catch(error) {
      alert('Professor salvo, mas o acesso de login não foi atualizado: ' + error.message);
    }

    if (typeof window.closeTeacherModal === 'function') window.closeTeacherModal();
    if (typeof window.renderTeachers === 'function') window.renderTeachers();
    if (typeof window.renderAvailability === 'function') window.renderAvailability();
    return false;
  }

  window.saveTeacherForm = saveTeacherProfessional;
  try { saveTeacherForm = saveTeacherProfessional; } catch(e) {}

  function bindTeacherSubmit(){
    const form = $('#teacherForm');
    if (!form || form.dataset.professionalSubmitBound === '1') return;
    form.addEventListener('submit', saveTeacherProfessional, true);
    form.onsubmit = saveTeacherProfessional;
    form.dataset.professionalSubmitBound = '1';
  }

  window.handleLogin = async function(event){
    event?.preventDefault?.();
    event?.stopImmediatePropagation?.();
    const username = String($('#loginUser')?.value || '').trim();
    const password = String($('#loginPass')?.value || '');
    const errorBox = $('#loginError');
    errorBox?.classList.remove('show');
    try {
      const response = await api('login', { username, password });
      const user = response.user || {};
      setSession({
        role: user.role === 'admin' ? 'admin' : 'teacher',
        teacherId: user.teacherId || '',
        name: user.name || (user.role === 'admin' ? 'Admin' : 'Professor'),
        accessRole: user.role === 'admin' ? 'admin' : 'teacher'
      });
      await refreshKnownUsers();
      if ($('#loginPass')) $('#loginPass').value = '';
      window.applyAuthMode();
      if (typeof window.syncStateFromServer === 'function') window.syncStateFromServer(true);
      window.openPage(user.role === 'admin' ? 'finances' : 'finances');
    } catch(error) {
      errorBox?.classList.add('show');
      console.warn('Login recusado:', error.message);
    }
    return false;
  };

  window.logout = async function(){
    try { await api('logout'); } catch(e) {}
    setSession(null);
    window.applyAuthMode();
    $('#loginUser')?.focus();
  };

  window.openPage = function(page){
    const session = syncCurrentUser();
    if (!session) page = 'finances';
    if (session?.role === 'teacher' && !['finances', 'classes', 'availability'].includes(page)) page = 'finances';
    closeFloatingUI();

    const target = $(`#page-${page}`) ? page : 'finances';
    $$('.page').forEach(section => section.classList.remove('active'));
    $(`#page-${target}`)?.classList.add('active');
    document.body.classList.toggle('availability-page', target === 'availability');

    $$('.nav button[data-page]').forEach(button => {
      const visible = getComputedStyle(button).display !== 'none';
      button.classList.toggle('active', visible && button.dataset.page === target);
      button.classList.toggle('is-current', visible && button.dataset.page === target);
    });

    if (typeof window.render === 'function') window.render();
    if (target === 'availability' && typeof window.renderAvailability === 'function') window.renderAvailability();
    if (target === 'classes' && typeof window.renderClasses === 'function') window.renderClasses();
    if (target === 'finances' && session?.role === 'teacher' && typeof window.renderTeacherDashboard === 'function') window.renderTeacherDashboard();
    window.applyAuthMode();
  };

  function bindNavigation(){
    $$('.nav button[data-page]').forEach(button => {
      if (button.dataset.professionalNavBound === '1') return;
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        window.openPage(button.dataset.page);
      }, true);
      button.dataset.professionalNavBound = '1';
    });
  }

  function bindLoginLogout(){
    const form = $('#loginForm');
    if (form) form.onsubmit = window.handleLogin;
    $('#logoutBtn') && ($('#logoutBtn').onclick = window.logout);
  }

  function bindTeacherNotes(){
    document.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-teacher-note]');
      if (!btn) return;
      event.preventDefault();
      window.openTeacherStudentNoteModal(btn.dataset.teacherNote);
    });
  }

  function bindClassTeacherFilter(){
    const select = $('#classesTeacherFilter');
    if (!select || select.dataset.professionalClassBound === '1') return;
    select.addEventListener('change', (event) => {
      const settings = classSettingsPro();
      settings.teacherId = event.target.value;
      if (typeof window.saveState === 'function') window.saveState();
      if (typeof window.renderClasses === 'function') window.renderClasses();
      if (typeof window.renderTeacherDashboard === 'function') window.renderTeacherDashboard();
    }, true);
    select.dataset.professionalClassBound = '1';
  }

  function moveStudentsChartsBelowTable(){
    const page = $('#page-students');
    if (!page) return;
    const charts = page.querySelector('.students-analytics-grid') || page.querySelector('.students-dashboard .students-analytics-grid');
    const tableCard = page.querySelector('.students-register-card') || page.querySelector('#officialStudentsRows')?.closest('section.card');
    if (charts && tableCard && charts.compareDocumentPosition(tableCard) & Node.DOCUMENT_POSITION_PRECEDING) {
      tableCard.insertAdjacentElement('afterend', charts);
    }
  }

  function safeInitialRender(){
    window.applyAuthMode();
    sanitizeLessonStatusSelect();
    moveStudentsChartsBelowTable();
    if (typeof window.renderAvailability === 'function') window.renderAvailability();
    const active = $('.page.active')?.id?.replace('page-', '') || 'finances';
    window.openPage(active);
  }

  function boot(){
    bindLoginLogout();
    bindNavigation();
    bindTeacherFormTools();
    bindTeacherSubmit();
    bindClassTeacherFilter();
    bindTeacherNotes();
    sanitizeLessonStatusSelect();

    api('me').then(async response => {
      if (response.user) {
        setSession({
          role: response.user.role === 'admin' ? 'admin' : 'teacher',
          teacherId: response.user.teacherId || '',
          name: response.user.name || '',
          accessRole: response.user.role === 'admin' ? 'admin' : 'teacher'
        });
        await refreshKnownUsers();
      } else {
        setSession(null);
        window.ewkKnownUsers = [];
      }
      window.applyAuthMode();
      if (response.user && typeof window.syncStateFromServer === 'function') window.syncStateFromServer(true);
      safeInitialRender();
    }).catch(() => {
      syncCurrentUser();
      safeInitialRender();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
