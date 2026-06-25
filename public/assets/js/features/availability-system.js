/*
 * English With Kal — Sistema de Disponibilidade v3 (REESCRITO)
 * Features: salvamento instantaneo, grade ate 23h30, admin nao precisa
 */

(function() {
'use strict';

// Horarios de 06:00 ate 23:30
const TIME_SLOTS = (function() {
  const slots = [];
  for (let h = 6; h <= 23; h++) {
    const hh = String(h).padStart(2, '0');
    slots.push(`${hh}:00`, `${hh}:30`);
  }
  return slots;
})();

const DAYS = [
  { key: '1', label: 'Seg', full: 'Segunda-feira' },
  { key: '2', label: 'Ter', full: 'Terca-feira' },
  { key: '3', label: 'Qua', full: 'Quarta-feira' },
  { key: '4', label: 'Qui', full: 'Quinta-feira' },
  { key: '5', label: 'Sex', full: 'Sexta-feira' },
  { key: '6', label: 'Sab', full: 'Sabado' },
  { key: '0', label: 'Dom', full: 'Domingo' }
];

// ============================================
// GESTAO DE DISPONIBILIDADE
// ============================================
function getAvailability(teacherId, day) {
  if (!state.availability || !state.availability[teacherId]) return [];
  return state.availability[teacherId][day] || [];
}

function toggleAvailability(teacherId, day, time) {
  if (!state.availability) state.availability = {};
  if (!state.availability[teacherId]) state.availability[teacherId] = {};
  if (!state.availability[teacherId][day]) state.availability[teacherId][day] = [];

  const current = state.availability[teacherId][day];
  const idx = current.indexOf(time);

  if (idx >= 0) {
    current.splice(idx, 1);
  } else {
    current.push(time);
    current.sort();
  }

  // Limpar array vazio
  if (current.length === 0) {
    delete state.availability[teacherId][day];
  }

  return idx < 0; // true = adicionou, false = removeu
}

function getAvailabilityStats(teacherId) {
  const avail = state.availability?.[teacherId] || {};
  let totalSlots = 0;
  let busySlots = 0;
  let conflicts = 0;

  // Contar horarios disponiveis
  Object.values(avail).forEach(times => {
    totalSlots += times.length;
  });

  // Contar aulas ocupadas
  const monthKey = currentMonthKey();
  const lessons = Object.entries(state.lessons || {})
    .map(([key, data]) => {
      const [tId, studentId, date, time] = key.split('|');
      return { teacherId: tId, date, time, data };
    })
    .filter(l => l.teacherId === teacherId && l.date.startsWith(monthKey));

  busySlots = lessons.length;

  // Verificar conflitos (mesmo horario, mesmo dia, multiplos alunos)
  const dayTimeMap = {};
  lessons.forEach(l => {
    const dt = `${l.date}|${l.time}`;
    dayTimeMap[dt] = (dayTimeMap[dt] || 0) + 1;
  });
  conflicts = Object.values(dayTimeMap).filter(c => c > 1).length;

  // Cobertura (dias da semana com pelo menos 1 slot)
  const weekDays = ['1', '2', '3', '4', '5'];
  const coveredDays = weekDays.filter(d => avail[d] && avail[d].length > 0).length;
  const coverage = Math.round((coveredDays / weekDays.length) * 100);

  return { totalSlots, busySlots, conflicts, coverage };
}

// ============================================
// RENDERIZACAO
// ============================================
window.renderAvailability = function() {
  const isAdmin = currentUser?.role === 'admin';
  const isTeacher = currentUser?.role === 'teacher';

  // Se admin e nao tem teacherId, mostrar mensagem
  if (isAdmin && !currentUser?.teacherId) {
    document.getElementById('availabilityGrid').innerHTML = 
      '<div class="empty-state">Administradores nao precisam configurar disponibilidade. Use o filtro para visualizar de outros professores.</div>';
    return;
  }

  // Determinar qual professor mostrar
  let teacherId = document.getElementById('availabilityTeacherFilter')?.value;
  if (!teacherId) {
    if (isTeacher && currentUser?.teacherId) {
      teacherId = currentUser.teacherId;
    } else if (isAdmin && currentUser?.teacherId) {
      teacherId = currentUser.teacherId;
    }
  }

  const teacher = (state.teachers || []).find(t => t.id === teacherId);
  if (!teacher) {
    document.getElementById('availabilityGrid').innerHTML = 
      '<div class="empty-state">Selecione um professor.</div>';
    return;
  }

  // Atualizar titulo
  const titleEl = document.getElementById('availabilityGridTitle');
  if (titleEl) {
    if (teacherId === currentUser?.teacherId) {
      titleEl.textContent = 'Minha disponibilidade';
    } else {
      titleEl.textContent = `Disponibilidade de ${teacher.name}`;
    }
  }

  // Atualizar select de professores
  updateAvailabilityTeacherFilter(teacherId);

  // Renderizar grade
  renderAvailabilityGrid(teacherId);

  // Renderizar comparativo (apenas admin)
  if (isAdmin) {
    renderAvailabilityComparison();
  }

  // Renderizar KPIs
  renderAvailabilityKPIs(teacherId);
};

function updateAvailabilityTeacherFilter(selectedId) {
  const select = document.getElementById('availabilityTeacherFilter');
  if (!select) return;

  const teachers = (state.teachers || []).filter(t => t.status !== 'inactive');
  select.innerHTML = teachers.map(t => 
    `<option value="${e(t.id)}" ${t.id === selectedId ? 'selected' : ''}>${e(t.name)}</option>`
  ).join('');

  select.onchange = function() {
    renderAvailability();
  };
}

function renderAvailabilityGrid(teacherId) {
  const container = document.getElementById('availabilityGrid');
  if (!container) return;

  const isOwn = teacherId === currentUser?.teacherId;
  const canEdit = isOwn || currentUser?.role === 'admin';

  let html = '<div class="availability-grid-inner">';

  // Cabecalho
  html += '<div class="availability-row availability-header">';
  html += '<div class="availability-time-col">Horario</div>';
  DAYS.forEach(day => {
    html += `<div class="availability-day-col"><strong>${day.label}</strong></div>`;
  });
  html += '</div>';

  // Linhas de horarios
  TIME_SLOTS.forEach(time => {
    html += '<div class="availability-row">';
    html += `<div class="availability-time-col"><span>${time}</span></div>`;

    DAYS.forEach(day => {
      const isAvailable = getAvailability(teacherId, day.key).includes(time);
      const hasLesson = checkHasLesson(teacherId, day.key, time);

      let cellClass = 'availability-day-col';
      if (isAvailable) cellClass += ' avail-on';
      if (hasLesson) cellClass += ' avail-busy';

      if (canEdit) {
        html += `<div class="${cellClass} availability-cell" 
          data-teacher-id="${e(teacherId)}" 
          data-day="${e(day.key)}" 
          data-time="${e(time)}"
          onclick="toggleAvailabilityCell('${e(teacherId)}', '${e(day.key)}', '${e(time)}')">`;
      } else {
        html += `<div class="${cellClass}">`;
      }

      if (isAvailable) {
        html += '<div class="avail-dot"></div>';
      } else if (hasLesson) {
        html += '<div class="avail-busy-dot"></div>';
      }

      html += '</div>';
    });

    html += '</div>';
  });

  html += '</div>';
  container.innerHTML = html;
}

function checkHasLesson(teacherId, dayKey, time) {
  // Verificar se tem aula neste dia/horario (proxima semana ou mes atual)
  const today = new Date();
  const dayNum = parseInt(dayKey);
  const diff = dayNum - today.getDay();
  const checkDate = new Date(today);
  checkDate.setDate(today.getDate() + diff);
  const dateStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;

  return Object.keys(state.lessons || {}).some(key => {
    const [tId, , date, t] = key.split('|');
    return tId === teacherId && date === dateStr && t === time;
  });
}

window.toggleAvailabilityCell = async function(teacherId, day, time) {
  const added = toggleAvailability(teacherId, day, time);

  try {
    await saveState();
    showToast(added ? 'Horario adicionado' : 'Horario removido');
    renderAvailability();
  } catch (err) {
    console.error('[EWK] Erro ao salvar disponibilidade:', err);
    showToast('Erro ao salvar. Tente novamente.');
  }
};

function renderAvailabilityKPIs(teacherId) {
  const stats = getAvailabilityStats(teacherId);

  const elTotal = document.getElementById('availabilityTotalSlots');
  const elBusy = document.getElementById('availabilityBusySlots');
  const elConflicts = document.getElementById('availabilityConflicts');
  const elCoverage = document.getElementById('availabilityCoverage');

  if (elTotal) elTotal.textContent = stats.totalSlots;
  if (elBusy) elBusy.textContent = stats.busySlots;
  if (elConflicts) elConflicts.textContent = stats.conflicts;
  if (elCoverage) elCoverage.textContent = `${stats.coverage}%`;
}

function renderAvailabilityComparison() {
  const container = document.getElementById('availabilityComparison');
  if (!container) return;

  const teachers = (state.teachers || []).filter(t => t.status !== 'inactive');

  let html = '<div class="availability-comp-list">';
  teachers.forEach(teacher => {
    const avail = state.availability?.[teacher.id] || {};
    const totalSlots = Object.values(avail).reduce((sum, times) => sum + times.length, 0);
    const weekDays = ['1', '2', '3', '4', '5'];
    const coveredDays = weekDays.filter(d => avail[d] && avail[d].length > 0).length;

    html += `<div class="availability-comp-item">`;
    html += `<div class="availability-comp-name">${e(teacher.name)}</div>`;
    html += `<div class="availability-comp-bar">`;
    html += `<div class="availability-comp-fill" style="width:${(coveredDays / 5 * 100)}%"></div>`;
    html += `</div>`;
    html += `<div class="availability-comp-meta">${totalSlots} horarios | ${coveredDays}/5 dias</div>`;
    html += `</div>`;
  });
  html += '</div>';

  container.innerHTML = html;
}

// Botao "comparar todos"
document.getElementById('availabilityShowAllBtn')?.addEventListener('click', () => {
  renderAvailabilityComparison();
});

// ============================================
// UTILITARIOS
// ============================================
function e(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

console.log('[EWK Availability] Sistema de disponibilidade v3 carregado.');
})();