/*
 * English With Kal — Compatibilidade professor/aluno por idioma, nível e disponibilidade.
 * Arquivo extraído da versão monolítica e carregado como script clássico para manter compatibilidade entre funções globais.
 */
(function(){
  'use strict';

  const LEVEL_RANK = { Beginner: 1, Intermediate: 2, Advanced: 3 };
  const LEVEL_ALIASES = {
    'Básico': 'Beginner', 'Basico': 'Beginner', 'beginner': 'Beginner', 'basic': 'Beginner', 'básico': 'Beginner', 'basico': 'Beginner',
    'Intermediário': 'Intermediate', 'Intermediario': 'Intermediate', 'intermediate': 'Intermediate', 'intermediário': 'Intermediate', 'intermediario': 'Intermediate',
    'Avançado': 'Advanced', 'Avancado': 'Advanced', 'advanced': 'Advanced', 'avançado': 'Advanced', 'avancado': 'Advanced'
  };

  function $(sel){ return document.querySelector(sel); }
  function safeEscape(value){
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(value);
    return String(value ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }
  function normalizeLevelStrict(level){
    const raw = String(level || '').trim();
    return LEVEL_ALIASES[raw] || LEVEL_ALIASES[raw.toLowerCase()] || (['Beginner','Intermediate','Advanced'].includes(raw) ? raw : 'Beginner');
  }
  function levelRank(level){ return LEVEL_RANK[normalizeLevelStrict(level)] || 1; }
  function teacherList(){ return typeof window.teachers === 'function' ? window.teachers() : (window.state?.teachers || []); }
  function studentList(){ return typeof window.students === 'function' ? window.students() : []; }
  function getTeacherSafe(id){ return typeof window.getTeacher === 'function' ? window.getTeacher(id) : teacherList().find(t => t.id === id); }
  function hasAvailabilitySafe(teacherId, day, time){ return typeof window.hasAvailability === 'function' ? window.hasAvailability(teacherId, day, time) : true; }
  function saveSafe(){ if (typeof window.saveState === 'function') window.saveState(); }
  function renderAllSafe(){ if (typeof window.render === 'function') window.render(); }
  function toastSafe(msg){ if (typeof window.showToast === 'function') window.showToast(msg); }
  function lessonKeySafe(teacherId, studentId, date, time){ return typeof window.lessonKey === 'function' ? window.lessonKey(teacherId, studentId, date, time) : [teacherId, studentId, date, time].join('|'); }

  function isCompatibleTeacherForStudent(teacher, student, opts = {}){
    if (!teacher || !student) return false;
    
    const studentLevel = normalizeLevelStrict(student.englishLevel || 'Beginner');
    const teacherLevel = normalizeLevelStrict(teacher.level || 'Beginner');
    if (levelRank(teacherLevel) < levelRank(studentLevel)) return false;
    const studentLanguage = String(student.languageId || '').trim();
    const teacherLanguage = String(teacher.languageId || '').trim();
    if (studentLanguage && teacherLanguage && teacherLanguage !== studentLanguage) return false;
    const day = String(student.desiredDay || opts.day || '').trim();
    const time = String(student.desiredTime || opts.time || '').trim();
    if (opts.requireAvailability && day && time && !hasAvailabilitySafe(teacher.id, day, time)) return false;
    return true;
  }

  function compatibleTeacherList(student, opts = {}){
    const draft = Object.assign({ englishLevel: 'Beginner' }, student || {});
    const list = teacherList().filter(t => isCompatibleTeacherForStudent(t, draft, opts));
    return list.sort((a,b) => {
      const byRank = levelRank(a.level) - levelRank(b.level);
      if (byRank) return byRank;
      return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    });
  }

  window.normalizeLevel = normalizeLevelStrict;
  window.teacherCanTeachStudent = isCompatibleTeacherForStudent;
  window.compatibleTeachersForStudent = function(student){
    return compatibleTeacherList(student, { requireAvailability: false });
  };
  window.availabilityTeacherMatches = function(student){
    const withAvailability = compatibleTeacherList(student, { requireAvailability: true, excludeFixedOwner: true });
    if (String(student?.desiredDay || '').trim() && String(student?.desiredTime || '').trim()) return withAvailability;
    return compatibleTeacherList(student, { requireAvailability: false, excludeFixedOwner: true });
  };

  function migrateStudentTeacherLinks(studentId, oldTeacherId, newTeacherId){
    if (!studentId || !oldTeacherId || !newTeacherId || oldTeacherId === newTeacherId || !window.state) return;
    window.state.lessons ||= {};
    const nextLessons = Object.assign({}, window.state.lessons);
    Object.entries(window.state.lessons).forEach(([key, rec]) => {
      const parts = key.split('|');
      if (parts.length !== 4) return;
      const [teacherId, sId, date, time] = parts;
      if (teacherId !== oldTeacherId || sId !== studentId) return;
      const newKey = lessonKeySafe(newTeacherId, studentId, date, time);
      if (nextLessons[newKey]) {
        nextLessons[newKey] = Object.assign({}, rec || {}, nextLessons[newKey] || {});
      } else {
        nextLessons[newKey] = rec;
      }
      delete nextLessons[key];
    });
    window.state.lessons = nextLessons;

    const notes = window.state.teacherStudentNotes;
    if (notes?.[oldTeacherId]?.[studentId]) {
      notes[newTeacherId] ||= {};
      if (!notes[newTeacherId][studentId]) notes[newTeacherId][studentId] = notes[oldTeacherId][studentId];
    }

    if (window.state.classSettings?.teacherId === oldTeacherId) window.state.classSettings.teacherId = newTeacherId;
    if (window.state.settings?.availability?.teacherId === oldTeacherId) window.state.settings.availability.teacherId = newTeacherId;
  }
  window.reassignStudentTeacher = migrateStudentTeacherLinks;

  function setStudentTeacher(student, requestedTeacherId){
    if (!student) return '';
    const previousTeacherId = student.teacherId || '';
    const requested = getTeacherSafe(requestedTeacherId);
    const compatible = compatibleTeacherList(student, { requireAvailability: false });
    let finalTeacher = requested && compatible.some(t => t.id === requested.id) ? requested : compatible[0];
    student.teacherId = finalTeacher?.id || '';
    if (finalTeacher?.languageId && !student.languageId) student.languageId = finalTeacher.languageId;
    if (previousTeacherId && student.teacherId && previousTeacherId !== student.teacherId) migrateStudentTeacherLinks(student.id, previousTeacherId, student.teacherId);
    return student.teacherId;
  }
  window.setStudentTeacherSafely = setStudentTeacher;

  window.refreshStudentTeacherOptions = function(selectedId = ''){
    const draft = {
      englishLevel: normalizeLevelStrict($('#studentEnglishLevel')?.value || 'Beginner'),
      languageId: $('#studentLanguage')?.value || '',
      desiredDay: $('#studentDesiredDay')?.value || '',
      desiredTime: $('#studentDesiredTime')?.value || ''
    };
    const list = (draft.desiredDay && draft.desiredTime) ? window.availabilityTeacherMatches(draft) : compatibleTeacherList(draft, { excludeFixedOwner: false });
    const select = $('#studentTeacher');
    if (select) {
      select.innerHTML = list.length
        ? list.map(t => `<option value="${safeEscape(t.id)}">${safeEscape(t.name)} • ${safeEscape(normalizeLevelStrict(t.level))}</option>`).join('')
        : '<option value="">Nenhum professor compatível</option>';
      if (selectedId && list.some(t => t.id === selectedId)) select.value = selectedId;
      else if (list[0]) select.value = list[0].id;
    }
    const box = $('#studentAvailabilityMatches');
    if (box) {
      if (!draft.desiredDay || !draft.desiredTime) box.textContent = 'Selecione dia e horário para filtrar também por disponibilidade.';
      else if (list.length) box.innerHTML = `<div class="availability-match-list">${list.map(t => `<span>${safeEscape(t.name)} • ${safeEscape(normalizeLevelStrict(t.level))}</span>`).join('')}</div>`;
      else box.textContent = 'Nenhum professor compatível com nível, idioma e disponibilidade informados.';
    }
  };

  const previousSaveInlineControl = window.saveInlineControl;
  window.saveInlineControl = function(control){
    if (!control || !control.dataset?.inlineField) return previousSaveInlineControl?.call(this, control);
    const student = studentList().find(s => s.id === control.dataset.id);
    if (!student) return;
    const field = control.dataset.inlineField;
    const type = control.dataset.type;
    if (type === 'teacher') {
      setStudentTeacher(student, control.value);
      control.value = student.teacherId || '';
      saveSafe(); renderAllSafe(); toastSafe('Professor vinculado e dashboards sincronizados.');
      return;
    }
    if (type === 'level' || field === 'englishLevel') {
      const oldTeacherId = student.teacherId || '';
      student.englishLevel = normalizeLevelStrict(control.value);
      if (!compatibleTeacherList(student).some(t => t.id === student.teacherId)) setStudentTeacher(student, compatibleTeacherList(student)[0]?.id || '');
      if (oldTeacherId !== student.teacherId) migrateStudentTeacherLinks(student.id, oldTeacherId, student.teacherId);
      saveSafe(); renderAllSafe();
      return;
    }
    if (type === 'language' || field === 'languageId') {
      const oldTeacherId = student.teacherId || '';
      student.languageId = control.value;
      if (!compatibleTeacherList(student).some(t => t.id === student.teacherId)) setStudentTeacher(student, compatibleTeacherList(student)[0]?.id || '');
      if (oldTeacherId !== student.teacherId) migrateStudentTeacherLinks(student.id, oldTeacherId, student.teacherId);
      saveSafe(); renderAllSafe();
      return;
    }
    return previousSaveInlineControl?.call(this, control);
  };

  const previousSaveStudentForm = window.saveStudentFormV14 || window.saveStudentForm;
  window.saveStudentFormV14 = window.saveStudentForm = function(e){
    e?.preventDefault?.();
    e?.stopImmediatePropagation?.();
    const id = $('#studentId')?.value || '';
    const existing = id ? studentList().find(s => s.id === id) : null;
    const data = {
      id: id || (typeof window.uid === 'function' ? window.uid() : 'id_' + Math.random().toString(36).slice(2,10)),
      name: ($('#studentName')?.value || '').trim(),
      phone: ($('#studentPhone')?.value || '').trim(),
      email: ($('#studentEmail')?.value || '').trim(),
      dueDay: Number($('#studentDueDay')?.value || 1),
      planId: $('#studentPlan')?.value || '',
      value: (typeof window.isCustomPlan === 'function' && window.isCustomPlan($('#studentPlan')?.value)) ? Number($('#studentValue')?.value || 0) : (typeof window.getPlan === 'function' ? Number(window.getPlan($('#studentPlan')?.value).price || 0) : Number($('#studentValue')?.value || 0)),
      status: $('#studentStatus')?.value || 'Pendente',
      teacherId: $('#studentTeacher')?.value || '',
      englishLevel: normalizeLevelStrict($('#studentEnglishLevel')?.value || existing?.englishLevel || 'Beginner'),
      languageId: $('#studentLanguage')?.value || existing?.languageId || '',
      desiredDay: $('#studentDesiredDay')?.value || '',
      desiredTime: $('#studentDesiredTime')?.value || '',
      startDate: $('#studentStartDate')?.value || '',
      notes: ($('#studentNotes')?.value || '').trim()
    };
    if (data.desiredDay && data.desiredTime && !window.availabilityTeacherMatches(data).some(t => t.id === data.teacherId)) {
      alert('Selecione um professor compatível e disponível para o dia e horário informados.');
      return;
    }
    const previousTeacherId = existing?.teacherId || '';
    setStudentTeacher(data, data.teacherId);
    const list = studentList();
    if (id && existing) {
      const ix = list.findIndex(s => s.id === id);
      list[ix] = Object.assign({}, existing, data);
      if (previousTeacherId !== data.teacherId) migrateStudentTeacherLinks(data.id, previousTeacherId, data.teacherId);
      toastSafe('Aluno atualizado e vínculo sincronizado.');
    } else {
      list.push(data);
      toastSafe('Aluno cadastrado.');
    }
    saveSafe();
    if (typeof window.closeStudentModal === 'function') window.closeStudentModal();
    renderAllSafe();
  };

  document.addEventListener('change', function(e){
    const target = e.target;
    if (!target) return;
    if (target.id === 'studentTeacher') {
      e.stopImmediatePropagation();
      const teacher = getTeacherSafe(target.value);
      if (teacher?.languageId && !$('#studentLanguage')?.value) $('#studentLanguage').value = teacher.languageId;
      window.refreshStudentTeacherOptions(target.value);
      return;
    }
    if (['studentEnglishLevel','studentLanguage','studentDesiredDay','studentDesiredTime'].includes(target.id)) {
      setTimeout(() => window.refreshStudentTeacherOptions($('#studentTeacher')?.value || ''), 0);
    }
  }, true);

  const previousBulkUpdateStudents = window.bulkUpdateStudents;
  window.bulkUpdateStudents = function(sheet, field, value){
    if (field !== 'englishLevel' && field !== 'languageId' && field !== 'teacherId') return previousBulkUpdateStudents?.apply(this, arguments);
    const ids = window.selectedRows?.[sheet] || new Set();
    studentList().forEach(s => {
      if (!ids.has(s.id)) return;
      if (window.currentUser?.role === 'teacher' && s.teacherId !== window.currentUser.teacherId) return;
      const oldTeacherId = s.teacherId || '';
      if (field === 'englishLevel') s.englishLevel = normalizeLevelStrict(value);
      else if (field === 'languageId') s.languageId = value;
      else if (field === 'teacherId') setStudentTeacher(s, value);
      if (!compatibleTeacherList(s).some(t => t.id === s.teacherId)) setStudentTeacher(s, compatibleTeacherList(s)[0]?.id || '');
      if (oldTeacherId !== s.teacherId) migrateStudentTeacherLinks(s.id, oldTeacherId, s.teacherId);
    });
    if (window.selectedRows?.[sheet]) window.selectedRows[sheet].clear();
    saveSafe(); renderAllSafe(); toastSafe('Registros atualizados e vínculos sincronizados.');
  };

  const previousRenderClassControls = window.renderClassControls;
  window.renderClassControls = function(){
    previousRenderClassControls?.apply(this, arguments);
    const select = $('#classesTeacherFilter');
    if (!select) return;
    if (window.currentUser?.role === 'teacher') return;
    const operational = teacherList();
    if (operational.length) {
      const current = window.classSettings?.().teacherId || select.value;
      select.innerHTML = operational.map(t => `<option value="${safeEscape(t.id)}" ${t.id === current ? 'selected' : ''}>${safeEscape(t.name)} • ${safeEscape(normalizeLevelStrict(t.level))}</option>`).join('');
    }
  };

  const previousRenderAvailabilityControls = window.renderAvailabilityControls;
  window.renderAvailabilityControls = function(){
    previousRenderAvailabilityControls?.apply(this, arguments);
    const select = $('#availabilityTeacherFilter');
    if (!select || window.currentUser?.role === 'teacher') return;
    const list = teacherList();
    if (list.length) {
      const current = select.value;
      select.innerHTML = list.map(t => `<option value="${safeEscape(t.id)}" ${t.id === current ? 'selected' : ''}>${safeEscape(t.name)} • ${safeEscape(normalizeLevelStrict(t.level))}</option>`).join('');
    }
  };

  document.addEventListener('DOMContentLoaded', function(){
    window.refreshStudentTeacherOptions?.($('#studentTeacher')?.value || '');
    renderAllSafe();
  });
})();
