/*
 * English With Kal — Sistema de Aulas v3 (REESCRITO)
 * Features: salvamento instantaneo, drag-and-drop, semana atual, admin-professor
 */

(function() {
'use strict';

// ============================================
// CONFIGURACAO
// ============================================
const CLASS_DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
const CLASS_DAYS_FULL = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'];

// Gerar horarios de 06:00 ate 23:30
const TIME_SLOTS = (function() {
  const slots = [];
  for (let h = 6; h <= 23; h++) {
    const hh = String(h).padStart(2, '0');
    slots.push(`${hh}:00`, `${hh}:30`);
  }
  return slots;
})();

// ============================================
// UTILITARIOS DE DATA
// ============================================
function getWeeksOfMonth(year, month) {
  const weeks = [];
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  let current = new Date(firstDay);
  current.setDate(current.getDate() - current.getDay()); // comeca no domingo

  while (current <= lastDay) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function getCurrentWeekIndex(year, month) {
  const today = new Date();
  const weeks = getWeeksOfMonth(year, month);
  for (let i = 0; i < weeks.length; i++) {
    const week = weeks[i];
    if (today >= week[0] && today <= week[6]) return i;
  }
  return 0;
}

function formatDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// ============================================
// GESTAO DE SETTINGS
// ============================================
function getClassSettings() {
  if (!state.settings) state.settings = {};
  if (!state.settings.classSettings) state.settings.classSettings = {};
  const cs = state.settings.classSettings;

  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  if (!cs.month) cs.month = currentMonth;
  if (typeof cs.weekIndex !== 'number') cs.weekIndex = getCurrentWeekIndex(today.getFullYear(), today.getMonth());

  // Para admin, default = aulas dele (se tiver teacherId)
  if (!cs.teacherId) {
    if (currentUser?.role === 'admin' && currentUser?.teacherId) {
      cs.teacherId = currentUser.teacherId;
    } else if (currentUser?.role === 'teacher' && currentUser?.teacherId) {
      cs.teacherId = currentUser.teacherId;
    }
  }

  return cs;
}

function setClassSettings(props) {
  const cs = getClassSettings();
  Object.assign(cs, props);
  saveState();
}

// ============================================
// GESTAO DE AULAS
// ============================================
function getLessonKey(teacherId, studentId, date, time) {
  return `${teacherId}|${studentId}|${date}|${time}`;
}

function parseLessonKey(key) {
  const parts = key.split('|');
  return { teacherId: parts[0], studentId: parts[1], date: parts[2], time: parts[3] };
}

function getLesson(teacherId, studentId, date, time) {
  if (!state.lessons) return null;
  const key = getLessonKey(teacherId, studentId, date, time);
  return state.lessons[key] || null;
}

function setLesson(teacherId, studentId, date, time, data) {
  if (!state.lessons) state.lessons = {};
  const key = getLessonKey(teacherId, studentId, date, time);
  if (data === null) {
    delete state.lessons[key];
  } else {
    state.lessons[key] = data;
  }
}

function getLessonsForTeacherDate(teacherId, date) {
  if (!state.lessons) return [];
  return Object.entries(state.lessons)
    .map(([key, data]) => ({ ...parseLessonKey(key), data, key }))
    .filter(l => l.teacherId === teacherId && l.date === date);
}

function getLessonsForTeacherMonth(teacherId, monthKey) {
  if (!state.lessons) return [];
  return Object.entries(state.lessons)
    .map(([key, data]) => ({ ...parseLessonKey(key), data, key }))
    .filter(l => l.teacherId === teacherId && l.date.startsWith(monthKey))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

function moveLesson(oldKey, newTeacherId, newStudentId, newDate, newTime) {
  if (!state.lessons || !state.lessons[oldKey]) return false;
  const data = state.lessons[oldKey];
  delete state.lessons[oldKey];
  const newKey = getLessonKey(newTeacherId, newStudentId, newDate, newTime);
  state.lessons[newKey] = data;
  return true;
}

// ============================================
// RENDERIZACAO DO DIARIO SEMANAL
// ============================================
window.renderClasses = function() {
  const cs = getClassSettings();
  const [year, month] = cs.month.split('-').map(Number);
  const weeks = getWeeksOfMonth(year, month - 1);
  const weekIndex = Math.max(0, Math.min(cs.weekIndex, weeks.length - 1));
  const week = weeks[weekIndex];

  // Atualizar labels
  const monthLabel = document.getElementById('classesMonthLabel');
  if (monthLabel) monthLabel.textContent = `${String(month).padStart(2, '0')}/${year}`;

  const weekLabel = document.getElementById('classesWeekLabel');
  if (weekLabel) {
    const start = week[0];
    const end = week[6];
    weekLabel.textContent = `${start.getDate()}-${end.getDate()}/${String(month).padStart(2, '0')}`;
  }

  // Atualizar select de professor
  updateTeacherFilter();

  // Renderizar tabela
  renderDiaryTable(week, cs.teacherId);

  // Renderizar KPIs
  renderClassKPIs(cs.teacherId, cs.month);

  // Renderizar analytics
  renderClassAnalytics(cs.teacherId, cs.month);

  // Inicializar drag-and-drop
  setTimeout(initLessonDragDrop, 50);
};

function updateTeacherFilter() {
  const select = document.getElementById('classesTeacherFilter');
  if (!select) return;

  const currentTeacher = getClassSettings().teacherId;
  const allTeachers = (state.teachers || []).filter(t => t.status !== 'inactive');

  // Se admin tem teacherId, colocar ele primeiro
  const sortedTeachers = [...allTeachers].sort((a, b) => {
    if (currentUser?.role === 'admin' && currentUser?.teacherId) {
      if (a.id === currentUser.teacherId) return -1;
      if (b.id === currentUser.teacherId) return -1;
    }
    return a.name.localeCompare(b.name);
  });

  select.innerHTML = sortedTeachers.map(t => 
    `<option value="${e(t.id)}" ${t.id === currentTeacher ? 'selected' : ''}>${e(t.name)}</option>`
  ).join('');

  select.onchange = function() {
    setClassSettings({ teacherId: this.value });
    renderClasses();
  };
}

function renderDiaryTable(week, teacherId) {
  const container = document.getElementById('classesDiary');
  if (!container) return;

  const teacher = (state.teachers || []).find(t => t.id === teacherId);
  if (!teacher) {
    container.innerHTML = '<div class="empty-state">Selecione um professor para visualizar as aulas.</div>';
    return;
  }

  // Obter alunos vinculados ao professor
  const linkedStudents = (state.months?.[getClassSettings().month]?.students || [])
    .filter(s => s.teacherId === teacherId && !['Cancelado'].includes(s.status));

  // Cabecalho dos dias
  let html = '<div class="classes-table-inner">';
  html += '<div class="classes-row classes-header">';
  html += '<div class="classes-time-col">Horario</div>';
  week.forEach((day, idx) => {
    const isToday = formatDateKey(day) === formatDateKey(new Date());
    const dayClass = isToday ? 'classes-day-col today' : 'classes-day-col';
    html += `<div class="${dayClass}"><strong>${CLASS_DAYS[idx]}</strong><small>${day.getDate()}</small></div>`;
  });
  html += '</div>';

  // Linhas de horarios
  TIME_SLOTS.forEach(time => {
    html += '<div class="classes-row">';
    html += `<div class="classes-time-col"><span>${time}</span></div>`;

    week.forEach((day, dayIdx) => {
      const dateKey = formatDateKey(day);
      const lessons = getLessonsForTeacherDate(teacherId, dateKey).filter(l => l.time === time);

      if (lessons.length > 0) {
        const lesson = lessons[0]; // uma aula por celula
        const student = linkedStudents.find(s => s.id === lesson.studentId) || { name: 'Aluno removido' };
        const statusMeta = getLessonStatusMeta(lesson.data.status);
        const statusColor = statusMeta?.color || '#64748B';

        html += `<div class="classes-day-col lesson-cell has-lesson" 
          draggable="true"
          data-lesson-key="${e(lesson.key)}"
          data-teacher-id="${e(teacherId)}"
          data-student-id="${e(lesson.studentId)}"
          data-date="${e(dateKey)}"
          data-time="${e(time)}"
          style="border-left: 3px solid ${statusColor};"
          onclick="openLessonModal('${e(lesson.key)}')">`;
        html += `<div class="lesson-student">${e(student.name)}</div>`;
        html += `<div class="lesson-status" style="color:${statusColor}">${e(lesson.data.status || 'Sem status')}</div>`;
        if (lesson.data.note) html += `<div class="lesson-note">${e(lesson.data.note.substring(0, 20))}</div>`;
        html += '</div>';
      } else {
        // Celula vazia (drop target)
        html += `<div class="classes-day-col lesson-cell empty-cell" 
          data-teacher-id="${e(teacherId)}"
          data-date="${e(dateKey)}"
          data-time="${e(time)}"
          onclick="openNewLessonModal('${e(teacherId)}', '${e(dateKey)}', '${e(time)}')">`;
        html += '<div class="lesson-empty">+</div>';
        html += '</div>';
      }
    });

    html += '</div>';
  });

  html += '</div>';
  container.innerHTML = html;
}

function renderClassKPIs(teacherId, monthKey) {
  const entries = getLessonsForTeacherMonth(teacherId, monthKey);
  const done = entries.filter(e => e.data.status === 'Reposicao - Feita').length;
  const pending = entries.filter(e => e.data.status === 'Falta • Aula Pendente').length;
  const absences = entries.filter(e => ['Falta - Aula', 'Reposicao - Perdida'].includes(e.data.status)).length;
  const total = entries.length;
  const rate = total ? Math.round((done / total) * 100) : 0;

  const elDone = document.getElementById('classDoneTotal');
  const elPending = document.getElementById('classPendingTotal');
  const elAbs = document.getElementById('classStudentAbsences');
  const elRate = document.getElementById('classPresenceRate');

  if (elDone) elDone.textContent = done;
  if (elPending) elPending.textContent = pending;
  if (elAbs) elAbs.textContent = absences;
  if (elRate) elRate.textContent = `${rate}%`;
}

function renderClassAnalytics(teacherId, monthKey) {
  // Ranking de presenca
  const entries = getLessonsForTeacherMonth(teacherId, monthKey);
  const linkedStudents = (state.months?.[monthKey]?.students || []).filter(s => s.teacherId === teacherId);

  const presenceItems = linkedStudents.map(s => {
    const sEntries = entries.filter(e => e.studentId === s.id);
    const ok = sEntries.filter(e => e.data.status === 'Reposicao - Feita').length;
    const bad = sEntries.filter(e => ['Falta - Aula', 'Falta • Aula Pendente', 'Reposicao - Perdida'].includes(e.data.status)).length;
    const rate = ok + bad ? Math.round((ok / (ok + bad)) * 100) : 0;
    return { label: s.name, value: rate, color: rate >= 80 ? '#12B76A' : rate >= 50 ? '#F79009' : '#64748B' };
  }).filter(x => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);

  if (typeof renderRevenueBars === 'function') {
    renderRevenueBars('#classesPresenceRanking', presenceItems, v => `${v}%`);
  }

  // Evolucao semanal
  const weeks = getWeeksOfMonth(Number(monthKey.split('-')[0]), Number(monthKey.split('-')[1]) - 1);
  const weeklyItems = weeks.map((week, idx) => {
    const weekStart = formatDateKey(week[0]);
    const weekEnd = formatDateKey(week[6]);
    const weekEntries = entries.filter(e => e.date >= weekStart && e.date <= weekEnd);
    const wDone = weekEntries.filter(e => e.data.status === 'Reposicao - Feita').length;
    return { label: `S${idx + 1}`, value: wDone, color: '#2563EB' };
  });

  if (typeof renderRevenueBars === 'function') {
    renderRevenueBars('#classesWeeklyEvolution', weeklyItems, v => `${v}`);
  }
}

// ============================================
// DRAG AND DROP
// ============================================
window.initLessonDragDrop = function() {
  let draggedKey = null;
  let draggedData = null;

  document.querySelectorAll('.lesson-cell.has-lesson').forEach(cell => {
    cell.draggable = true;

    cell.addEventListener('dragstart', function(e) {
      draggedKey = this.dataset.lessonKey;
      draggedData = state.lessons?.[draggedKey];
      this.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedKey);
    });

    cell.addEventListener('dragend', function() {
      this.classList.remove('dragging');
      document.querySelectorAll('.lesson-cell').forEach(c => c.classList.remove('drag-over'));
      draggedKey = null;
      draggedData = null;
    });
  });

  document.querySelectorAll('.lesson-cell').forEach(cell => {
    cell.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!this.classList.contains('has-lesson') && draggedKey) {
        this.classList.add('drag-over');
      }
    });

    cell.addEventListener('dragleave', function() {
      this.classList.remove('drag-over');
    });

    cell.addEventListener('drop', async function(e) {
      e.preventDefault();
      this.classList.remove('drag-over');

      if (!draggedKey || !draggedData) return;
      if (this.classList.contains('has-lesson')) return;

      const newTeacherId = this.dataset.teacherId;
      const newDate = this.dataset.date;
      const newTime = this.dataset.time;

      if (!newDate || !newTime) return;

      const old = parseLessonKey(draggedKey);

      // Mover aula
      if (moveLesson(draggedKey, newTeacherId, old.studentId, newDate, newTime)) {
        try {
          await saveState();
          showToast('Aula movida com sucesso!');
          renderClasses();
        } catch (err) {
          console.error('[EWK] Erro ao mover aula:', err);
          showToast('Erro ao mover aula.');
        }
      }
    });
  });
};

// ============================================
// MODAL DE AULA
// ============================================
window.openLessonModal = function(lessonKey) {
  const lesson = state.lessons?.[lessonKey];
  if (!lesson) return;

  const parsed = parseLessonKey(lessonKey);
  const teacher = (state.teachers || []).find(t => t.id === parsed.teacherId);
  const students = (state.months?.[getClassSettings().month]?.students || [])
    .filter(s => s.teacherId === parsed.teacherId);

  document.getElementById('classLessonModalTitle').textContent = 'Editar aula';
  document.getElementById('classLessonTeacherLabel').textContent = teacher?.name || '-';
  document.getElementById('classLessonDateLabel').textContent = parsed.date.split('-').reverse().join('/');
  document.getElementById('classLessonTimeLabel').textContent = parsed.time;
  document.getElementById('classLessonDate').value = parsed.date;
  document.getElementById('classLessonTime').value = parsed.time;

  // Preencher select de alunos
  const studentSelect = document.getElementById('classLessonStudent');
  studentSelect.innerHTML = students.map(s => 
    `<option value="${e(s.id)}" ${s.id === parsed.studentId ? 'selected' : ''}>${e(s.name)}</option>`
  ).join('');

  document.getElementById('classLessonStatus').value = lesson.status || '';
  document.getElementById('classLessonLink').value = lesson.link || '';
  document.getElementById('classLessonNote').value = lesson.note || '';

  // Guardar chave original para edicao
  const form = document.getElementById('classLessonForm');
  form.dataset.originalKey = lessonKey;

  document.getElementById('classLessonModal').classList.add('active');
};

window.openNewLessonModal = function(teacherId, date, time) {
  const teacher = (state.teachers || []).find(t => t.id === teacherId);
  const students = (state.months?.[getClassSettings().month]?.students || [])
    .filter(s => s.teacherId === teacherId);

  if (students.length === 0) {
    showToast('Nenhum aluno vinculado a este professor.');
    return;
  }

  document.getElementById('classLessonModalTitle').textContent = 'Nova aula';
  document.getElementById('classLessonTeacherLabel').textContent = teacher?.name || '-';
  document.getElementById('classLessonDateLabel').textContent = date.split('-').reverse().join('/');
  document.getElementById('classLessonTimeLabel').textContent = time;
  document.getElementById('classLessonDate').value = date;
  document.getElementById('classLessonTime').value = time;

  const studentSelect = document.getElementById('classLessonStudent');
  studentSelect.innerHTML = students.map(s => `<option value="${e(s.id)}">${e(s.name)}</option>`).join('');

  document.getElementById('classLessonStatus').value = '';
  document.getElementById('classLessonLink').value = '';
  document.getElementById('classLessonNote').value = '';

  const form = document.getElementById('classLessonForm');
  delete form.dataset.originalKey;

  document.getElementById('classLessonModal').classList.add('active');
};

window.closeClassLessonModal = function() {
  document.getElementById('classLessonModal')?.classList.remove('active');
};

// ============================================
// SALVAMENTO DE AULA
// ============================================
window.saveClassLesson = async function(e) {
  if (e) e.preventDefault();

  const form = document.getElementById('classLessonForm');
  const teacherId = document.getElementById('classLessonTeacherLabel')?.dataset.teacherId || getClassSettings().teacherId;
  const studentId = document.getElementById('classLessonStudent').value;
  const date = document.getElementById('classLessonDate').value;
  const time = document.getElementById('classLessonTime').value;
  const status = document.getElementById('classLessonStatus').value;
  const link = document.getElementById('classLessonLink').value;
  const note = document.getElementById('classLessonNote').value;

  if (!studentId || !date || !time) {
    showToast('Preencha todos os campos obrigatorios.');
    return;
  }

  // Se editando, remover chave antiga
  const originalKey = form.dataset.originalKey;
  if (originalKey && state.lessons?.[originalKey]) {
    delete state.lessons[originalKey];
  }

  setLesson(teacherId, studentId, date, time, { status, link, note });

  try {
    await saveState();
    showToast('Aula salva com sucesso!');
    closeClassLessonModal();
    renderClasses();
  } catch (err) {
    console.error('[EWK] Erro ao salvar aula:', err);
    showToast('Erro ao salvar aula.');
  }
};

// Bind do form
const classLessonForm = document.getElementById('classLessonForm');
if (classLessonForm) {
  classLessonForm.addEventListener('submit', window.saveClassLesson);
}

// Botao deletar aula
const deleteBtn = document.getElementById('classLessonDeleteBtn');
if (deleteBtn) {
  deleteBtn.addEventListener('click', async function() {
    const form = document.getElementById('classLessonForm');
    const originalKey = form?.dataset.originalKey;
    if (!originalKey) {
      closeClassLessonModal();
      return;
    }
    if (!confirm('Deseja remover este registro de aula?')) return;

    if (state.lessons?.[originalKey]) {
      delete state.lessons[originalKey];
      try {
        await saveState();
        showToast('Aula removida.');
        closeClassLessonModal();
        renderClasses();
      } catch (err) {
        showToast('Erro ao remover aula.');
      }
    }
  });
}

// ============================================
// NAVEGACAO DE SEMANA/MES
// ============================================
document.getElementById('classesPrevWeek')?.addEventListener('click', () => {
  const cs = getClassSettings();
  if (cs.weekIndex > 0) {
    setClassSettings({ weekIndex: cs.weekIndex - 1 });
    renderClasses();
  }
});

document.getElementById('classesNextWeek')?.addEventListener('click', () => {
  const cs = getClassSettings();
  const [year, month] = cs.month.split('-').map(Number);
  const weeks = getWeeksOfMonth(year, month - 1);
  if (cs.weekIndex < weeks.length - 1) {
    setClassSettings({ weekIndex: cs.weekIndex + 1 });
    renderClasses();
  }
});

document.getElementById('classesPrevMonth')?.addEventListener('click', () => {
  const cs = getClassSettings();
  const [year, month] = cs.month.split('-').map(Number);
  const newDate = new Date(year, month - 2, 1);
  const newMonth = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`;
  const newWeekIndex = getCurrentWeekIndex(newDate.getFullYear(), newDate.getMonth());
  setClassSettings({ month: newMonth, weekIndex: newWeekIndex });
  renderClasses();
});

document.getElementById('classesNextMonth')?.addEventListener('click', () => {
  const cs = getClassSettings();
  const [year, month] = cs.month.split('-').map(Number);
  const newDate = new Date(year, month, 1);
  const newMonth = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`;
  const newWeekIndex = getCurrentWeekIndex(newDate.getFullYear(), newDate.getMonth());
  setClassSettings({ month: newMonth, weekIndex: newWeekIndex });
  renderClasses();
});

// ============================================
// UTILITARIOS
// ============================================
function e(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getLessonStatusMeta(status) {
  const statuses = [
    { value: 'Presenca', label: 'Presenca', color: '#12B76A' },
    { value: 'Falta - Aula', label: 'Falta - Aula', color: '#EF4444' },
    { value: 'Falta • Aula Pendente', label: 'Falta • Aula Pendente', color: '#F79009' },
    { value: 'Reposicao - Feita', label: 'Reposicao - Feita', color: '#12B76A' },
    { value: 'Reposicao - Perdida', label: 'Reposicao - Perdida', color: '#8B5CF6' },
    { value: 'Falta - Professor', label: 'Falta - Professor', color: '#64748B' },
  ];
  return statuses.find(s => s.value === status);
}

// Sobrescrever openPage para ir na semana atual ao abrir aulas
const _origOpenPage = window.openPage;
window.openPage = function(page) {
  if (page === 'classes') {
    const today = new Date();
    const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const weekIndex = getCurrentWeekIndex(today.getFullYear(), today.getMonth());

    // Para admin, default = aulas dele
    let teacherId = getClassSettings().teacherId;
    if (currentUser?.role === 'admin' && currentUser?.teacherId && !teacherId) {
      teacherId = currentUser.teacherId;
    } else if (currentUser?.role === 'teacher' && currentUser?.teacherId) {
      teacherId = currentUser.teacherId;
    }

    setClassSettings({ month: currentMonth, weekIndex, teacherId });
  }
  if (_origOpenPage) _origOpenPage(page);
};

console.log('[EWK Classes] Sistema de aulas v3 carregado.');
})();