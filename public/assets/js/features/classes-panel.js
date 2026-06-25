/*
 * English With Kal — Painel de aulas por professor.
 * Arquivo extraído da versão monolítica e carregado como script clássico para manter compatibilidade entre funções globais.
 */
function openTeacherClassesPanel(teacherId) {
const teacher = getTeacher(teacherId);
if (!teacher) return;
const cs = classSettings();
const today = new Date();
const month = dateKey(today).slice(0, 7);
cs.teacherId = teacherId;
cs.month = month;
cs.weekIndex = currentClassWeekIndex(month);
saveState();
openPage('classes');
renderClasses();
showToast(`Aulas de ${teacher.name}.`);
}
function lessonEntriesForTeacherMonth(teacherId, monthKey) {
return Object.entries(state.lessons || {}).map(([key, rec]) => {
const [tId, studentId, date, time] = key.split('|');
return { key, teacherId: tId, studentId, date, time, status: rec.status || '', note: rec.note || '', link: rec.link || '' };
}).filter(e => e.teacherId === teacherId && e.date?.startsWith(monthKey) && (e.status || e.note || e.link));
}
function formatLessonDateTime(e) {
if (!e?.date) return 'Sem data';
return `${e.date.split('-').reverse().join('/')} ${e.time || ''}`.trim();
}
function renderTeacherDashboardEmptyAwareBars(selector, items, formatter) {
const el = $(selector);
if (!el) return;
if (!items.length) {
el.innerHTML = '<div class="empty compact-empty">Sem registros no mês selecionado.</div>';
return;
}
renderRevenueBars(selector, items, formatter);
}
renderTeacherDashboard = function() {
if (!$('#teacherDashboardStudents')) return;
const teacherId = currentUser?.role === 'teacher' ? currentUser.teacherId : '';
const list = teacherDashboardStudents();
const month = currentMonthKey();
const entries = lessonEntriesForTeacherMonth(teacherId, month);
const today = dateKey(new Date());
const in7 = new Date(); in7.setDate(in7.getDate() + 7);
const end7 = dateKey(in7);
const upcoming = entries.filter(e => e.date >= today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
const upcoming7 = upcoming.filter(e => e.date <= end7);
const done = entries.filter(e => e.status === 'Reposição - Feita').length;
const pending = entries.filter(e => e.status === 'Falta • Aula Pendente').length;
const studentAbs = entries.filter(e => e.status === 'Falta - Aula').length;
const teacherAbs = entries.filter(e => e.status === 'Falta - Professor').length;
const lost = entries.filter(e => e.status === 'Reposição - Perdida').length;
const considered = done + pending + studentAbs + lost;
const presence = considered ? Math.round(done / considered * 100) : 0;
$('#dashStudentsTotal').textContent = list.length;
$('#dashUpcomingLessons').textContent = upcoming7.length;
$('#dashMonthLessons').textContent = entries.length;
$('#dashPresenceRate').textContent = `${presence}%`;
$('#dashStudentsTotal')?.closest('.stat')?.querySelector('.hint') && ($('#dashStudentsTotal').closest('.stat').querySelector('.hint').textContent = 'Ativos vinculados');
$('#dashUpcomingLessons')?.closest('.stat')?.querySelector('.hint') && ($('#dashUpcomingLessons').closest('.stat').querySelector('.hint').textContent = 'Próximos 7 dias');
$('#dashMonthLessons')?.closest('.stat')?.querySelector('.hint') && ($('#dashMonthLessons').closest('.stat').querySelector('.hint').textContent = `${done} realizadas`);
$('#dashPresenceRate')?.closest('.stat')?.querySelector('.hint') && ($('#dashPresenceRate').closest('.stat').querySelector('.hint').textContent = 'Presença no mês');
const statusItems = [
{ label: 'Realizadas', value: done, color: '#12B76A' },
{ label: 'Pendentes', value: pending, color: '#F79009' },
{ label: 'Faltas do aluno', value: studentAbs, color: '#EF4444' },
{ label: 'Faltas do professor', value: teacherAbs, color: '#64748B' },
{ label: 'Reposições perdidas', value: lost, color: '#8B5CF6' }
].filter(x => x.value);
renderTeacherDashboardEmptyAwareBars('#dashboardLessonStatusChart', statusItems, v => `${v}`);
const presenceItems = list.map(s => {
const e = entries.filter(x => x.studentId === s.id);
const ok = e.filter(x => x.status === 'Reposição - Feita').length;
const bad = e.filter(x => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(x.status)).length;
const rate = ok + bad ? Math.round(ok/(ok+bad)*100) : 0;
return { label: s.name, value: rate, color: rate >= 80 ? '#12B76A' : rate >= 50 ? '#F79009' : '#64748B' };
}).filter(x => x.value).sort((a,b)=>b.value-a.value).slice(0,8);
renderTeacherDashboardEmptyAwareBars('#dashboardPresenceByStudent', presenceItems, v => `${v}%`);
const rows = list.map(s => {
const lang = getLanguage(s.languageId);
const studentEntries = entries.filter(e => e.studentId === s.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
const next = studentEntries.find(e => e.date >= today);
const last = [...studentEntries].reverse()[0];
const studentDone = studentEntries.filter(e => e.status === 'Reposição - Feita').length;
const studentBad = studentEntries.filter(e => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(e.status)).length;
const studentRate = studentDone + studentBad ? Math.round(studentDone/(studentDone+studentBad)*100) : 0;
const nextText = next ? `${formatLessonDateTime(next)} • ${next.status || 'Sem status'}` : 'Sem agenda';
const lastText = last ? `${formatLessonDateTime(last)} • ${last.status || 'Sem status'}` : 'Sem histórico';
return `<div class="teacher-dashboard-row teacher-dashboard-row-rich"><strong>${escapeHtml(s.name)}</strong><span>${escapeHtml(s.phone || 'Sem contato')}</span><span class="status-badge-soft">${escapeHtml(normalizeLevel(s.englishLevel))}</span><span class="status-badge-soft" style="border-color:${lang.color};color:${lang.color}">${escapeHtml(lang.name)}</span><span>${escapeHtml(nextText)}</span><span>${escapeHtml(lastText)}</span><span>${studentEntries.length ? studentRate + '%' : '-'}</span></div>`;
}).join('');
const agenda = upcoming.slice(0, 6).map(e => {
const student = getStudent(e.studentId);
const meta = lessonStatusMeta(e.status);
return `<div class="teacher-agenda-item"><strong>${escapeHtml(student?.name || 'Aluno removido')}</strong><span>${escapeHtml(formatLessonDateTime(e))}</span><em style="border-color:${meta.color};color:${meta.color}">${escapeHtml(e.status || 'Sem status')}</em>
${e.link ? `<a href="${escapeHtml(e.link)}" target="_blank" rel="noopener"><i class="ri-external-link-line"></i></a>` : ''}
</div>`;
}).join('');
$('#teacherDashboardStudents').innerHTML = `
<div class="teacher-dashboard-split"><div class="teacher-dashboard-panel"><div class="section-head compact-head"><div><h3>Agenda próxima</h3></div></div>
${agenda || '<div class="empty compact-empty">Nenhuma aula futura registrada.</div>'}
</div><div class="teacher-dashboard-panel"><div class="section-head compact-head"><div><h3>Resumo do mês</h3></div></div><div class="teacher-mini-grid"><div><span>Realizadas</span><strong>${done}</strong></div><div><span>Pendentes</span><strong>${pending}</strong></div><div><span>Faltas aluno</span><strong>${studentAbs}</strong></div><div><span>Faltas professor</span><strong>${teacherAbs}</strong></div></div></div></div><div class="teacher-dashboard-table-inner">
${list.length ? `<div class="teacher-dashboard-row head teacher-dashboard-row-rich"><span>Aluno</span><span>Contato</span><span>Nível</span><span>Idioma</span><span>Próxima aula</span><span>Último registro</span><span>Presença</span></div>${rows}` : '<div class="placeholder">Nenhum aluno vinculado neste mês.</div>'}
</div>`;
};
