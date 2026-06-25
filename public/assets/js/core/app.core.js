/*
 * English With Kal — Nucleo consolidado v2 (ESTAVEL)
 * Correcoes aplicadas: namespace, tratamento de erro, memory leak protection,
 * debounce otimizado, cleanup de timers, inicializacao segura.
 */

// Namespace global unico
window.EWK = window.EWK || {};

// Tratamento de erro global para nao quebrar a UI
window.onerror = function(msg, url, line, col, err) {
    console.error('[EWK Global Error]', msg, 'at', line + ':' + col, err);
    return true; // Evita crash da UI
};

// Wrapper seguro para funcoes criticas
window.EWK.safeCall = function(fn, fallback) {
    try { return fn(); } catch(e) { console.error('[EWK SafeCall]', e); return fallback; }
};

// Cleanup de timers ao sair da pagina
window.addEventListener('beforeunload', function() {
    if (window.EWK.syncTimer) clearInterval(window.EWK.syncTimer);
    if (window.EWK.saveStateTimer) clearTimeout(window.EWK.saveStateTimer);
});

// Proteger contra multiplos carregamentos
if (window.EWK.__coreLoaded) {
    console.warn('[EWK] app.core.js ja foi carregado. Ignorando recarga.');
    throw new Error('EWK Core already loaded');
}
window.EWK.__coreLoaded = true;

/*
 * English With Kal — Núcleo herdado consolidado: estado, renderização, tabelas, formulários e páginas principais.
 * Arquivo extraído da versão monolítica e carregado como script clássico para manter compatibilidade entre funções globais.
 */
const STORAGE_KEY = 'ewk_financial_os_v1';
const statuses = ['Pago', 'Pendente', 'Atrasado', 'Pausado', 'Cancelado'];
const CUSTOM_PLAN_NAME = 'Personalizado';
const AUTH_KEY = 'ewk_auth_session_v2';
const API_ENDPOINT = window.EWK_API_ENDPOINT || '/api.php';
const SYNC_INTERVAL_MS = 15000;
let currentUser = null;
let isSyncingRemoteState = false;
let lastStateSignature = '';
let syncTimer = null;
let saveStateTimer = null;
let ewkSaveInFlight = false;
let ewkSaveQueued = false;
let ewkSaveDirty = false;
let ewkLastPersistedSignature = '';
let ewkLastSaveError = null;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
window.$ = $;
window.$$ = $$;
const defaultState = {
settings: {
theme: 'dark',
defaultDarkApplied: true,
currentMonth: getCurrentMonthKey(),
filters: {
search: '',
status: '',
plan: ''
},
teacherFilters: {
search: '',
language: '',
level: '',
page: 1,
pageSize: 10,
sortBy: 'name',
sortDir: 'asc'
}
},
plans: [
{ id: uid(), name: 'Silver', color: '#64748B', price: 150, description: 'Plano de entrada para alunos regulares.', active: true },
{ id: uid(), name: 'Gold', color: '#B77900', price: 220, description: 'Plano intermediário com melhor recorrência.', active: true },
{ id: uid(), name: 'Diamond', color: '#087E8B', price: 300, description: 'Plano avançado para alunos dedicados.', active: true },
{ id: uid(), name: 'Emerald', color: '#067647', price: 380, description: 'Plano premium com maior acompanhamento.', active: true },
{ id: uid(), name: 'Platinum', color: '#6840C6', price: 500, description: 'Plano de maior valor mensal.', active: true },
{ id: uid(), name: 'Personalizado', color: '#D30002', price: 0, description: 'Valor definido manualmente no cadastro do aluno.', active: true, custom: true }
],
months: {},
languages: [
{ id: uid(), name: 'Inglês', color: '#2563EB' },
{ id: uid(), name: 'Espanhol', color: '#D97706' },
{ id: uid(), name: 'Francês', color: '#7C3AED' }
],
teachers: [],
lessons: {},
classSettings: {}
};
let state = loadState();
window.state = state;
migrateState();
function uid() {
return 'id_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
function getCurrentMonthKey() {
const d = new Date();
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function apiRequestSync(action, payload = {}) {
const xhr = new XMLHttpRequest();
xhr.open('POST', API_ENDPOINT, false);
xhr.setRequestHeader('Content-Type', 'application/json');
try {
xhr.send(JSON.stringify({ action, ...payload }));
if (xhr.status < 200 || xhr.status >= 300) throw new Error(xhr.responseText || `HTTP ${xhr.status}`);
const response = JSON.parse(xhr.responseText || '{}');
if (!response.ok) throw new Error(response.error || 'Falha na API');
return response;
} catch (error) {
console.error('Falha na comunicação com api.php:', error);
return { ok: false, error: String(error?.message || error) };
}
}
function parseStatePayload(payload) {
if (!payload) return null;
if (typeof payload === 'string') return JSON.parse(payload);
return payload;
}
function loadState() {
const response = apiRequestSync('load');
const savedState = parseStatePayload(response?.state || null);
if (savedState) {
const parsed = savedState;
parsed.settings ||= {};
parsed.settings.teacherFilters ||= { search: '', language: '', level: '', page: 1, pageSize: 10, sortBy: 'name', sortDir: 'asc' };
parsed.languages ||= [
{ id: uid(), name: 'Inglês', color: '#2563EB' },
{ id: uid(), name: 'Espanhol', color: '#D97706' },
{ id: uid(), name: 'Francês', color: '#7C3AED' }
];
parsed.teachers ||= [];
parsed.lessons ||= {};
if (!parsed.settings.defaultDarkApplied) {
parsed.settings.theme = 'dark';
parsed.settings.defaultDarkApplied = true;
apiRequestSync('save', { state: parsed });
}
return parsed;
}
const starter = structuredClone(defaultState);
const month = starter.settings.currentMonth;
starter.months[month] = { students: [] };
starter.teachers = [];
starter.lessons = {};
starter.classSettings = {};
starter.availability = {};
starter.teacherStudentNotes = {};
apiRequestSync('save', { state: starter });
return starter;
}
function migrateState(shouldSave = true) {
state.settings ||= {};
state.settings.filters ||= { search: '', status: '', plan: '' };
state.languages ||= [];
state.teachers ||= [];
state.months ||= {};
state.lessons ||= {};
state.classSettings ||= {};
if (!state.languages.length) state.languages = [{ id: uid(), name: 'Inglês', color: '#2563EB' }];
state.languages.forEach((lang, index) => { if (!lang.color) lang.color = ['#2563EB','#D97706','#7C3AED','#059669','#D30002'][index % 5]; });
ensureCustomPlan();
const fallbackTeacher = state.teachers[0] || null;
Object.values(state.months).forEach(month => {
month.students ||= [];
month.students.forEach(student => {
if (!student.teacherId && fallbackTeacher) student.teacherId = fallbackTeacher.id;
const teacher = getTeacher(student.teacherId) || fallbackTeacher;
if (!student.languageId) student.languageId = teacher?.languageId || state.languages[0]?.id || '';
student.englishLevel = normalizeLevel(student.englishLevel || teacher?.level || 'Beginner');
if (!student.status) student.status = 'Pendente';
if (!student.startDate) student.startDate = `${currentMonthKey()}-01`;
});
});
if (shouldSave) saveState();
}
function ensureCustomPlan() {
const existing = state.plans.find(p => String(p.name || '').toLowerCase() === CUSTOM_PLAN_NAME.toLowerCase());
if (existing) { existing.custom = true; existing.price = Number(existing.price || 0); return existing; }
const plan = { id: uid(), name: CUSTOM_PLAN_NAME, color: '#D30002', price: 0, description: 'Valor definido manualmente no cadastro do aluno.', active: true, custom: true };
state.plans.push(plan);
return plan;
}
function getStateSignature(payload) {
try {
return JSON.stringify(payload || {});
} catch (error) {
return String(Date.now());
}
}
ewkLastPersistedSignature = getStateSignature(state);

function setSaveStatus(status, message = '') {
window.ewkSaveStatus = { status, message, at: new Date().toISOString() };
window.dispatchEvent(new CustomEvent('ewk:save-status', { detail: window.ewkSaveStatus }));
}

async function persistStateNow(reason = 'auto') {
if (isSyncingRemoteState) return false;
if (ewkSaveInFlight) {
  ewkSaveQueued = true;
  return false;
}

const signature = getStateSignature(state);
if (!ewkSaveDirty && signature === ewkLastPersistedSignature) return true;

ewkSaveInFlight = true;
ewkSaveDirty = false;
setSaveStatus('saving', reason);

try {
  const response = await fetch(API_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save', state })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);

  ewkLastPersistedSignature = signature;
  lastStateSignature = signature;
  ewkLastSaveError = null;
  setSaveStatus('saved', reason);

  const currentSignature = getStateSignature(state);
  if (ewkSaveQueued || currentSignature !== signature) {
    ewkSaveQueued = false;
    ewkSaveDirty = true;
    clearTimeout(saveStateTimer);
    saveStateTimer = setTimeout(() => { saveStateTimer = null; persistStateNow('queued'); }, 80);
  }
  return true;
} catch (error) {
  ewkLastSaveError = error;
  ewkSaveDirty = true;
  console.error('Falha definitiva ao salvar estado:', error);
  setSaveStatus('error', String(error?.message || error));
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(() => { saveStateTimer = null; persistStateNow('retry'); }, 2500);
  return false;
} finally {
  ewkSaveInFlight = false;
}
}

function saveState(options = {}) {
if (isSyncingRemoteState) return;
ewkSaveDirty = true;
const immediate = options === true || options?.immediate === true;
const delay = immediate ? 0 : Number(options?.delay ?? 350);
setSaveStatus('pending', options?.reason || 'change');
clearTimeout(saveStateTimer);
saveStateTimer = setTimeout(() => { saveStateTimer = null; persistStateNow(options?.reason || 'debounced'); }, delay);
}

function flushStateSync() {
if (!ewkSaveDirty && getStateSignature(state) === ewkLastPersistedSignature) return true;
try {
  const xhr = new XMLHttpRequest();
  xhr.open('POST', API_ENDPOINT, false);
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.send(JSON.stringify({ action: 'save', state }));
  if (xhr.status >= 200 && xhr.status < 300) {
    const data = JSON.parse(xhr.responseText || '{}');
    if (data.ok !== false) {
      ewkLastPersistedSignature = getStateSignature(state);
      ewkSaveDirty = false;
      return true;
    }
  }
} catch (error) {
  console.error('Falha ao salvar estado em modo síncrono:', error);
}
return false;
}

function syncStateFromServer(force = false) {
if (isSyncingRemoteState || ewkSaveInFlight || ewkSaveDirty || saveStateTimer) return;
const response = apiRequestSync('load');
const remoteState = parseStatePayload(response?.state || null);
if (!remoteState) return;
const remoteSignature = getStateSignature(remoteState);
if (!force && remoteSignature === ewkLastPersistedSignature) return;
isSyncingRemoteState = true;
try {
state = remoteState;
window.state = state;
migrateState(false);
ewkLastPersistedSignature = getStateSignature(state);
lastStateSignature = ewkLastPersistedSignature;
render();
} finally {
isSyncingRemoteState = false;
}
}
function startRealtimeSync() {
if (syncTimer) clearInterval(syncTimer);
ewkLastPersistedSignature = getStateSignature(state);
lastStateSignature = ewkLastPersistedSignature;
syncTimer = setInterval(() => syncStateFromServer(false), Math.max(SYNC_INTERVAL_MS, 15000));
window.addEventListener('focus', () => syncStateFromServer(false));
document.addEventListener('visibilitychange', () => {
if (!document.hidden) syncStateFromServer(false);
else if (ewkSaveDirty) flushStateSync();
});
window.addEventListener('beforeunload', () => { if (ewkSaveDirty) flushStateSync(); });
}
window.saveState = saveState;
window.persistStateNow = persistStateNow;
window.flushStateSync = flushStateSync;
window.forceSaveState = async function(reason = 'manual') {
  saveState({ immediate: true, reason });
  return persistStateNow(reason);
};
window.ewkStateSave = { saveState, persistStateNow, flushStateSync, forceSaveState: window.forceSaveState };
function createCleanState() {
const clean = structuredClone(defaultState);
const month = clean.settings.currentMonth || getCurrentMonthKey();
clean.settings.currentMonth = month;
clean.months = { [month]: { students: [] } };
clean.lessons = {};
clean.classSettings = {};
clean.availability = {};
clean.teacherStudentNotes = {};
clean.teachers = [];
return clean;
}
function normalizeImportedState(imported) {
if (!imported || typeof imported !== 'object') throw new Error('Arquivo inválido.');
imported.settings ||= {};
imported.settings.currentMonth ||= getCurrentMonthKey();
imported.plans ||= structuredClone(defaultState.plans);
imported.languages ||= structuredClone(defaultState.languages);
imported.months ||= { [imported.settings.currentMonth]: { students: [] } };
imported.teachers ||= [];
imported.lessons ||= {};
imported.classSettings ||= {};
imported.availability ||= {};
imported.teacherStudentNotes ||= {};
return imported;
}
function exportFullData() {
const payload = { exportedAt: new Date().toISOString(), app: 'English With Kal', version: 1, state };
const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `english-with-kal-backup-${new Date().toISOString().slice(0,10)}.json`;
document.body.appendChild(a);
a.click();
a.remove();
URL.revokeObjectURL(url);
showToast('Backup exportado.');
}
function importFullDataFile(file) {
if (!file) return;
const reader = new FileReader();
reader.onload = () => {
try {
const parsed = JSON.parse(String(reader.result || '{}'));
state = normalizeImportedState(parsed.state || parsed);
window.state = state;
migrateState();
saveState();
render();
showToast('Dados importados.');
} catch (error) {
alert('Não foi possível importar. Verifique se o arquivo JSON é um backup válido.');
console.error(error);
}
};
reader.readAsText(file, 'utf-8');
}
function currency(value) {
return Number(value || 0).toLocaleString('pt-BR', {
style: 'currency',
currency: 'BRL'
});
}
function hexToRgba(hex, alpha = .14) {
const clean = hex.replace('#', '');
const bigint = parseInt(clean, 16);
const r = (bigint >> 16) & 255;
const g = (bigint >> 8) & 255;
const b = bigint & 255;
return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
function currentMonthKey() {
return state.settings.currentMonth;
}
function currentMonthData() {
const key = currentMonthKey();
if (!state.months[key]) state.months[key] = { students: [] };
return state.months[key];
}
function students() {
return currentMonthData().students;
}
function activePlans() {
return state.plans.filter(p => p.active);
}
function getPlan(planId) {
return state.plans.find(p => p.id === planId) || {
id: '',
name: 'Plano removido',
color: '#98A2B3',
price: 0,
active: false
};
}
function getTeacher(teacherId) {
return (state.teachers || []).find(t => t.id === teacherId) || null;
}
function financeStudents() {
return students();
}
function isCustomPlan(planId) {
return getPlan(planId).custom || getPlan(planId).name === CUSTOM_PLAN_NAME;
}
function normalizeLevel(level) {
const map = { 'Básico': 'Beginner', 'Basico': 'Beginner', 'Intermediário': 'Intermediate', 'Intermediario': 'Intermediate', 'Avançado': 'Advanced', 'Avancado': 'Advanced' };
return map[level] || level || 'Beginner';
}
function levelColor(level) {
const normalized = normalizeLevel(level);
if (normalized === 'Beginner') return '#38BDF8';
if (normalized === 'Intermediate') return '#F59E0B';
if (normalized === 'Advanced') return '#22C55E';
return '#98A2B3';
}
function levelClass(level) {
return 'level-' + String(normalizeLevel(level)).toLowerCase();
}
function compatibleTeachersForStudent(student) {
const level = normalizeLevel(student?.englishLevel || 'Beginner');
return teachers().filter(t => normalizeLevel(t.level) === level);
}
function getLanguage(languageId) {
return languages().find(l => l.id === languageId) || { id: '', name: 'Sem idioma', color: '#98A2B3' };
}
function getStudentTeacher(student) {
return getTeacher(student.teacherId) || { id: '', name: 'Sem professor', level: normalizeLevel(student.englishLevel || 'Beginner'), languageId: student.languageId || '' };
}
function getStudentCode(index) {
return `EWK-${String(index + 1).padStart(3, '0')}`;
}
function showToast(message) {
const toast = $('#toast');
toast.textContent = message;
toast.classList.add('show');
setTimeout(() => toast.classList.remove('show'), 2200);
}
function slugLogin(name) {
return String(name || 'professor').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'professor';
}
function getStoredSession() {
try { return JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; }
}
function authUserFromSession(session) {
if (!session) return null;
if (session.role === 'admin') {
return { role: 'admin', name: session.name || 'Admin', teacherId: session.teacherId || '', accessRole: 'admin' };
}
const teacher = getTeacher(session.teacherId);
return { role: 'teacher', name: teacher?.name || session.name || 'Professor', teacherId: session.teacherId || teacher?.id || '', accessRole: 'teacher' };
}
function renderSidebarUser() {
const user = currentUser || authUserFromSession(getStoredSession());
const name = user?.name || 'Usuário';
$('#sidebarUserAvatar') && ($('#sidebarUserAvatar').textContent = getInitials(name));
$('#sidebarUserName') && ($('#sidebarUserName').textContent = name);
$('#sidebarUserRole') && ($('#sidebarUserRole').textContent = user?.role === 'teacher' ? 'Professor' : 'Admin');
}
function applyAuthMode() {
currentUser = authUserFromSession(getStoredSession());
const logged = !!currentUser;
$('#loginScreen')?.classList.toggle('hidden', logged);
document.body.classList.toggle('teacher-mode', currentUser?.role === 'teacher');
document.body.classList.toggle('admin-mode', currentUser?.role === 'admin');
renderSidebarUser();
$('#financeNavLabel') && ($('#financeNavLabel').textContent = currentUser?.role === 'teacher' ? 'Dashboard' : 'Finanças');
$('#financePageTitle') && ($('#financePageTitle').textContent = currentUser?.role === 'teacher' ? 'Dashboard' : 'Finanças');
$('#financePageSubtitle') && ($('#financePageSubtitle').textContent = currentUser?.role === 'teacher' ? 'Seus alunos, próximas aulas e histórico resumido.' : 'Controle por competência mensal, planos, alunos e recebimentos.');
if (currentUser?.role === 'teacher') {
const cs = classSettings(); cs.teacherId = currentUser.teacherId;
if (!['finances','classes','availability'].includes(document.querySelector('.page.active')?.id?.replace('page-',''))) openPage('finances');
}
}
function handleLogin(e) {
if (typeof window.handleLogin === 'function' && window.handleLogin !== handleLogin) return window.handleLogin(e);
e?.preventDefault?.();
return false;
}
function logout() {
sessionStorage.removeItem(AUTH_KEY);
currentUser = null;
applyAuthMode();
$('#loginUser')?.focus();
}
function currentVisibleTeacherId() {
return currentUser?.role === 'teacher' ? currentUser.teacherId : (classSettings().teacherId || teachers()[0]?.id || '');
}
function openPage(page) {
if (currentUser?.role === 'teacher' && !['finances','classes','availability'].includes(page)) page = 'finances';
const target = $(`#page-${page}`) ? page : 'finances';
$$('.page').forEach(p => p.classList.remove('active'));
$(`#page-${target}`)?.classList.add('active');
$$('.month-popover, .classes-month-popover').forEach(el => el.classList.remove('active'));
document.body.classList.toggle('availability-page', target === 'availability');
$$('.nav button[data-page]').forEach(btn => {
  const visible = getComputedStyle(btn).display !== 'none';
  btn.classList.toggle('active', visible && btn.dataset.page === target);
  btn.classList.toggle('is-current', visible && btn.dataset.page === target);
});
render();
if (target === 'availability' && typeof window.renderAvailability === 'function') window.renderAvailability();
}
function initTheme() {
document.body.classList.toggle('dark', state.settings.theme === 'dark');
}
function toggleTheme() {
state.settings.theme = document.body.classList.contains('dark') ? 'light' : 'dark';
document.body.classList.toggle('dark');
saveState();
showToast('Tema atualizado.');
}
function changeMonth(offset) {
const [year, month] = currentMonthKey().split('-').map(Number);
const d = new Date(year, month - 1 + offset, 1);
state.settings.currentMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
saveState();
render();
}
function setCurrentMonth() {
state.settings.currentMonth = getCurrentMonthKey();
saveState();
render();
}
function renderMonthControls() {
const [year, month] = currentMonthKey().split('-').map(Number);
const label = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', {
month: 'long',
year: 'numeric'
});
if ($('#monthDisplay')) $('#monthDisplay').textContent = label.charAt(0).toUpperCase() + label.slice(1);
const badge = $('#currentMonthBadge');
if (badge) {
badge.textContent = label;
badge.style.background = 'var(--blue-soft)';
badge.style.color = 'var(--primary-2)';
}
if ($('#studentsMonthLabel')) $('#studentsMonthLabel').textContent = label.charAt(0).toUpperCase() + label.slice(1);
}
function renderStats() {
const list = financeStudents();
const active = list.filter(s => !['Pausado', 'Cancelado'].includes(s.status));
const received = list.filter(s => s.status === 'Pago').reduce((sum, s) => sum + Number(s.value), 0);
const pending = list.filter(s => ['Pendente', 'Atrasado'].includes(s.status)).reduce((sum, s) => sum + Number(s.value), 0);
const total = active.reduce((sum, s) => sum + Number(s.value), 0);
const late = list.filter(s => s.status === 'Atrasado').length;
$('#totalStudents').textContent = active.length;
$('#receivedValue').textContent = currency(received);
$('#pendingValue').textContent = currency(pending);
$('#totalValue').textContent = currency(total);
$('#lateCount').textContent = late;
$('#sideTotal').textContent = currency(total);
}
function renderStatusDonut() {
const counts = {};
statuses.forEach(status => counts[status] = financeStudents().filter(s => s.status === status).length);
const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
const paidDeg = counts.Pago / total * 360;
const pendingDeg = counts.Pendente / total * 360;
const lateDeg = counts.Atrasado / total * 360;
const cancelledDeg = counts.Cancelado / total * 360;
$('#statusDonut').style.setProperty('--paid', `${paidDeg}deg`);
$('#statusDonut').style.setProperty('--pending', `${pendingDeg}deg`);
$('#statusDonut').style.setProperty('--late', `${lateDeg}deg`);
$('#statusDonut').style.setProperty('--cancelled', `${cancelledDeg}deg`);
$('#donutTotal').textContent = financeStudents().length;
$('#statusLegend').innerHTML = `
${legendItem('pago', 'Pago', counts.Pago, total)}
${legendItem('pendente', 'Pendente', counts.Pendente, total)}
${legendItem('atrasado', 'Atrasado', counts.Atrasado, total)}
${legendItem('pausado', 'Pausado', counts.Pausado, total)}
${legendItem('cancelado', 'Cancelado', counts.Cancelado, total)}
`;
}
function legendItem(className, label, value, total) {
const percent = total ? Math.round((value / total) * 100) : 0;
return `
<div class="legend-item"><div class="legend-left"><span class="dot ${className}"></span><span>${label}</span></div><strong>${value} · ${percent}%</strong></div>
`;
}
function renderPlanChart() {
const totals = state.plans.map(plan => {
const linked = financeStudents().filter(s => s.planId === plan.id && !['Pausado', 'Cancelado'].includes(s.status));
return {
plan,
count: linked.length,
total: linked.reduce((sum, s) => sum + Number(s.value), 0)
};
}).filter(item => item.count > 0 || item.plan.active);
const max = Math.max(...totals.map(item => item.total), 1);
if (!totals.length) {
$('#planChart').innerHTML = '<div class="empty">Nenhuma receita por plano neste mês.</div>';
$('#planMiniMetrics').innerHTML = '';
return;
}
$('#planChart').innerHTML = totals.map(item => {
const height = item.total ? Math.max((item.total / max) * 106, 10) : 6;
return `
<div class="plan-col" title="${item.plan.name}: ${currency(item.total)} | ${item.count} aluno(s)"><div class="plan-bars"><div
class="plan-bar"
style="
height:${height}px;
background:linear-gradient(180deg, ${item.plan.color}, ${item.plan.color}AA);
box-shadow:0 12px 24px ${hexToRgba(item.plan.color, .25)};
"></div></div><div class="plan-label">${item.plan.name}</div></div>
`;
}).join('');
const topPlan = totals.reduce((best, item) => item.total > (best?.total || 0) ? item : best, null);
const averageTicket = financeStudents().filter(s => !['Pausado', 'Cancelado'].includes(s.status)).reduce((sum, s) => sum + Number(s.value), 0) / Math.max(financeStudents().filter(s => !['Pausado', 'Cancelado'].includes(s.status)).length, 1);
$('#planMiniMetrics').innerHTML = `
<div class="mini-metric"><span>Melhor plano</span><strong>${topPlan ? topPlan.plan.name : '-'}</strong></div><div class="mini-metric"><span>Ticket médio</span><strong>${currency(averageTicket)}</strong></div><div class="mini-metric"><span>Planos ativos</span><strong>${activePlans().length}</strong></div><div class="mini-metric"><span>Com receita</span><strong>${totals.filter(t => t.total > 0).length}</strong></div>
`;
}
function renderFilters() {
$('#statusFilter').innerHTML = `
<option value="">Todos os status</option>
${statuses.map(s => `<option value="${s}">${s}</option>`).join('')}
`;
$('#planFilter').innerHTML = `
<option value="">Todos os planos</option>
${state.plans.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
`;
$('#searchInput').value = state.settings.filters.search || '';
$('#statusFilter').value = state.settings.filters.status || '';
$('#planFilter').value = state.settings.filters.plan || '';
}
function filteredStudents() {
const search = (state.settings.filters.search || '').toLowerCase();
const status = state.settings.filters.status || '';
const plan = state.settings.filters.plan || '';
return financeStudents().filter(s => {
const planObj = getPlan(s.planId);
const matchesSearch =
s.name.toLowerCase().includes(search) ||
(s.phone || '').toLowerCase().includes(search) ||
(s.email || '').toLowerCase().includes(search) ||
planObj.name.toLowerCase().includes(search);
return matchesSearch &&
(!status || s.status === status) &&
(!plan || s.planId === plan);
});
}
function buildStudentRows(list) {
if (!list.length) return `<div class="empty">Nenhum aluno encontrado neste mês.</div>`;
return list.map(student => {
const realIndex = students().findIndex(s => s.id === student.id);
const plan = getPlan(student.planId);
const initials = getInitials(student.name);
return `
<div class="finance-row" data-row-id="${student.id}" style="--plan-color:${plan.color}" role="row" title="Clique na linha para abrir o cadastro completo"><span class="finance-code" role="cell">${getStudentCode(realIndex)}</span><div class="finance-student-cell" role="cell"><div class="student-initials">${escapeHtml(initials)}</div><div class="student-fields"><input class="cell-input cell-name" data-inline-field="name" data-type="text" data-id="${student.id}" value="${escapeHtml(student.name)}" aria-label="Nome do aluno"></div></div><div class="select-shell" role="cell"><select class="cell-select level-select ${levelClass(student.englishLevel)}" data-inline-field="englishLevel" data-type="level" data-id="${student.id}" aria-label="Nível de inglês">${teacherLevels.map(level => `<option value="${level}" ${level === normalizeLevel(student.englishLevel) ? 'selected' : ''}>${level}</option>`).join('')}</select></div><div class="select-shell" role="cell"><select class="cell-select language-select" style="color:${getLanguage(student.languageId).color}" data-inline-field="languageId" data-type="language" data-id="${student.id}" aria-label="Idioma do aluno">${languages().map(lang => `<option value="${lang.id}" ${lang.id === student.languageId ? 'selected' : ''}>${escapeHtml(lang.name)}</option>`).join('')}</select></div><div class="select-shell plan-shell" role="cell"><select class="cell-select plan-select" data-inline-field="planId" data-type="plan" data-id="${student.id}" aria-label="Plano do aluno">${activePlans().map(p => `<option value="${p.id}" ${p.id === student.planId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div><div class="money-shell" role="cell"><input class="cell-input cell-money ${isCustomPlan(student.planId) ? 'custom-value' : 'locked-value'}" type="number" min="0" step="0.01" data-inline-field="value" data-type="money" data-id="${student.id}" value="${Number(student.value || 0)}" ${isCustomPlan(student.planId) ? '' : 'readonly'} aria-label="Valor mensal"></div><div class="select-shell" role="cell"><select class="cell-select status-select status-${String(student.status || 'Pendente').toLowerCase()}" data-inline-field="status" data-type="status" data-id="${student.id}" aria-label="Status do pagamento">${statuses.map(status => `<option value="${status}" ${status === student.status ? 'selected' : ''}>${escapeHtml(status)}</option>`).join('')}</select></div><div class="select-shell" role="cell"><select class="cell-select" data-inline-field="teacherId" data-type="teacher" data-id="${student.id}" aria-label="Professor responsável">${compatibleTeachersForStudent(student).map(t => `<option value="${t.id}" ${t.id === student.teacherId ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}</select></div><input class="cell-input cell-number" type="number" min="1" max="31" data-inline-field="dueDay" data-type="number" data-id="${student.id}" value="${Number(student.dueDay || 1)}" aria-label="Dia de vencimento" role="cell"><input class="cell-input cell-phone" data-inline-field="phone" data-type="phone" data-id="${student.id}" value="${escapeHtml(student.phone || '')}" placeholder="Sem WhatsApp" aria-label="WhatsApp do aluno" role="cell"><input class="cell-input cell-notes" data-inline-field="notes" data-type="textarea" data-id="${student.id}" value="${escapeHtml(student.notes || '')}" placeholder="Sem notas" title="${escapeHtml(student.notes || '')}" aria-label="Notas do aluno" role="cell"><div class="row-actions" aria-label="Ações do aluno" role="cell"><button class="icon-btn" onclick="openStudentModal('${student.id}')" title="Editar cadastro completo"><i class="ri-pencil-line"></i></button><button class="icon-btn danger" onclick="deleteStudent('${student.id}')" title="Excluir aluno"><i class="ri-delete-bin-line"></i></button></div></div>
`;
}).join('');
}
function renderTable() {
const rows = $('#studentsRows');
if (!rows) return;
rows.innerHTML = buildStudentRows(filteredStudents());
}
function previousMonthKey(key = currentMonthKey()) {
const [year, month] = key.split('-').map(Number);
const d = new Date(year, month - 2, 1);
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthStudents(key) {
return state.months?.[key]?.students || [];
}
function sumStudents(list, predicate = () => true) {
return list.filter(predicate).reduce((sum, student) => sum + Number(student.value || 0), 0);
}
function renderRevenueBars(target, items, formatter = value => value, classGetter = () => '') {
const el = $(target);
if (!el) return;
if (!items.length) { el.innerHTML = '<div class="empty">Sem dados para exibir.</div>'; return; }
const max = Math.max(...items.map(item => Number(item.value) || 0), 1);
el.innerHTML = items.map(item => `
<div class="teacher-chart-row"><div class="teacher-chart-top"><span>${escapeHtml(item.label)}</span><strong>${formatter(item.value)}</strong></div><div class="teacher-chart-bar"><div class="teacher-chart-fill ${classGetter(item)}" style="width:${Math.max(5, (Number(item.value) / max) * 100)}%; ${item.color ? `background:linear-gradient(135deg, ${item.color}, ${item.color}AA);` : ''}"></div></div></div>
`).join('');
}
function renderStudentsOfficial() {
const container = $('#officialStudentsRows');
if (!container) return;
container.innerHTML = buildStudentRows(students());
}
function percentText(value, total) {
return `${total ? ((Number(value) / total) * 100).toFixed(1).replace('.', ',') : '0,0'}%`;
}
function monthLabelShort(key) {
const [year, month] = key.split('-').map(Number);
return new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
}
function lastMonthKeys(amount = 6) {
const [year, month] = currentMonthKey().split('-').map(Number);
return Array.from({ length: amount }, (_, index) => {
const d = new Date(year, month - amount + index, 1);
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
});
}
function monthlySeries(amount = 6) {
return lastMonthKeys(amount).map(key => {
const list = monthStudents(key);
const active = list.filter(s => !['Pausado', 'Cancelado'].includes(s.status));
const expected = sumStudents(active);
const received = sumStudents(list, s => s.status === 'Pago');
const ticket = expected / Math.max(active.length, 1);
const newCount = list.filter(s => String(s.startDate || '').startsWith(key)).length;
return { key, label: monthLabelShort(key), list, active, expected, received, ticket, newCount };
});
}
function renderSparkline(target, values, mode = 'primary') {
const el = $(target);
if (!el) return;
const max = Math.max(...values.map(v => Number(v) || 0), 1);
el.innerHTML = values.map(v => `<span class="spark-segment ${mode}" style="height:${Math.max(15, (Number(v) / max) * 100)}%"></span>`).join('');
}
function renderTrendChart(target, rows) {
const el = $(target);
if (!el) return;
const max = Math.max(...rows.flatMap(row => [row.expected, row.received]).map(Number), 1);
const axis = [max, max * .66, max * .33, 0].map(v => `<span>${currency(v).replace(',00', '')}</span>`).join('');
el.innerHTML = `
<div class="trend-axis">${axis}</div><div><div class="trend-plot">
${rows.map(row => `
<div class="trend-month" title="${row.label}: recebida ${currency(row.received)} | prevista ${currency(row.expected)}"><div class="trend-bar" style="height:${Math.max(4, (row.received / max) * 100)}%"></div><div class="trend-bar expected" style="height:${Math.max(4, (row.expected / max) * 100)}%"></div><span>${row.label}</span></div>
`).join('')}
</div><div class="chart-legend-inline"><span><i class="dot pago"></i>Recebida</span><span><i class="dot pendente"></i>Prevista</span></div></div>
`;
}
function renderDonutSummary(target, items, totalLabel = 'Total', valueFormatter = value => value) {
const el = $(target);
if (!el) return;
const valid = items.filter(item => Number(item.value) > 0).slice(0, 6);
if (!valid.length) { el.innerHTML = '<div class="empty">Sem dados para exibir.</div>'; return; }
const total = valid.reduce((sum, item) => sum + Number(item.value || 0), 0) || 1;
let cursor = 0;
const segments = valid.map((item, index) => {
const start = cursor;
const size = (Number(item.value) / total) * 360;
cursor += size;
const color = item.color || ['#2563EB', '#F59E0B', '#7C3AED', '#22C55E', '#D30002', '#98A2B3'][index % 6];
return `${color} ${start}deg ${cursor}deg`;
}).join(', ');
el.innerHTML = `
<div class="mini-donut" style="background:conic-gradient(${segments})" data-total="${escapeHtml(totalLabel)}"></div><div class="donut-list">
${valid.map((item, index) => {
const color = item.color || ['#2563EB', '#F59E0B', '#7C3AED', '#22C55E', '#D30002', '#98A2B3'][index % 6];
return `<div class="donut-list-row"><span class="name"><i class="dot" style="background:${color}"></i>${escapeHtml(item.label)}</span><span class="percent">${percentText(item.value, total)}</span><span class="value">${valueFormatter(item.value)}</span></div>`;
}).join('')}
</div>
`;
}
function renderStudentsMonthlyPanel() {
if (!$('#studentsProfit')) return;
const list = students();
const active = list.filter(s => !['Pausado', 'Cancelado'].includes(s.status));
const gross = sumStudents(active);
const received = sumStudents(list, s => s.status === 'Pago');
const pending = list.filter(s => ['Pendente', 'Atrasado'].includes(s.status)).length;
const inactive = list.filter(s => ['Pausado', 'Cancelado'].includes(s.status)).length;
const newMonth = list.filter(s => String(s.startDate || '').startsWith(currentMonthKey())).length;
const ticket = gross / Math.max(active.length, 1);
const prevList = monthStudents(previousMonthKey());
const prevActive = prevList.filter(s => !['Pausado', 'Cancelado'].includes(s.status));
const prevReceived = sumStudents(prevList, s => s.status === 'Pago');
const diff = prevReceived ? ((received - prevReceived) / prevReceived) * 100 : 0;
const totalStudents = list.length || 0;
const series = monthlySeries(6);
$('#studentsProfit').textContent = currency(received);
$('#studentsGross').textContent = currency(gross);
$('#studentsAvgTicket').textContent = currency(ticket);
$('#studentsGrowthMonth').textContent = newMonth;
$('#studentsGrowthHint').textContent = `${active.length - prevActive.length >= 0 ? '+' : ''}${active.length - prevActive.length} ativos vs anterior`;
$('#studentsNewMonth').textContent = newMonth;
$('#studentsActiveMonth').textContent = active.length;
$('#studentsPendingMonth').textContent = pending;
$('#studentsInactiveMonth').textContent = inactive;
$('#studentsActiveRate').textContent = percentText(active.length, totalStudents);
$('#studentsNewRate').textContent = percentText(newMonth, totalStudents);
$('#studentsPendingRate').textContent = percentText(pending, totalStudents);
$('#studentsInactiveRate').textContent = percentText(inactive, totalStudents);
$('#studentsEvolution').textContent = prevReceived ? `${diff >= 0 ? '+' : ''}${diff.toFixed(1).replace('.', ',')}% vs anterior` : 'Sem mês anterior';
$('#studentsEvolution').className = `hint ${diff >= 0 ? 'success' : 'danger'}`;
renderSparkline('#studentsReceivedSpark', series.map(r => r.received), 'success');
renderSparkline('#studentsExpectedSpark', series.map(r => r.expected), 'primary');
renderSparkline('#studentsTicketSpark', series.map(r => r.ticket), 'muted');
renderSparkline('#studentsGrowthSpark', series.map(r => r.newCount), 'primary');
renderTrendChart('#studentsRevenueTrend', series);
const planLeader = state.plans.map(plan => ({ label: `Plano: ${plan.name}`, value: sumStudents(active, s => s.planId === plan.id), color: plan.color })).filter(r => r.value > 0).sort((a,b)=>b.value-a.value).slice(0, 4);
const levelRows = teacherLevels.map(level => ({ label: `Nível: ${level}`, value: active.filter(s => normalizeLevel(s.englishLevel) === level).length, color: levelColor(level) })).filter(r => r.value > 0).sort((a,b)=>b.value-a.value);
const langRows = languages().map(l => ({ label: `Idioma: ${l.name}`, value: active.filter(s => s.languageId === l.id).length, color: l.color })).filter(r => r.value > 0).sort((a,b)=>b.value-a.value);
renderRevenueBars('#studentsBaseMixChart', [...planLeader, ...levelRows, ...langRows].slice(0, 8), v => typeof v === 'number' && v > 50 ? currency(v) : `${v}`);
}
function getInitials(name) {
return String(name || 'EW')
.split(' ')
.filter(Boolean)
.slice(0, 2)
.map(part => part.charAt(0).toUpperCase())
.join('') || 'EW';
}
function escapeHtml(value) {
return String(value ?? '')
.replaceAll('&', '&amp;')
.replaceAll('<', '&lt;')
.replaceAll('>', '&gt;')
.replaceAll('"', '&quot;')
.replaceAll("'", '&#039;');
}
function normalizeInlineValue(type, value) {
if (type === 'money') return Math.max(0, Number(value || 0));
if (type === 'number') return Math.min(31, Math.max(1, Number(value || 1)));
return String(value || '').trim();
}
function refreshInlineDependentUI(control, student) {
const row = control.closest('.finance-row');
if (!row) return;
if (control.dataset.type === 'plan') {
const plan = getPlan(student.planId);
row.style.setProperty('--plan-color', plan.color);
const valueInput = row.querySelector('[data-inline-field="value"]');
if (valueInput && document.activeElement !== valueInput) valueInput.value = Number(student.value || 0);
if (valueInput) { valueInput.readOnly = !isCustomPlan(student.planId); valueInput.classList.toggle('locked-value', !isCustomPlan(student.planId)); valueInput.classList.toggle('custom-value', isCustomPlan(student.planId)); }
}
if (control.dataset.type === 'level') { control.className = `cell-select level-select ${levelClass(student.englishLevel)}`; renderTable(); renderStudentsOfficial(); }
if (control.dataset.type === 'language') { control.style.color = getLanguage(student.languageId).color; }
if (control.dataset.type === 'status') {
control.className = `cell-select status-select status-${student.status.toLowerCase()}`;
}
if (control.dataset.inlineField === 'name') {
const avatar = row.querySelector('.student-initials');
if (avatar) avatar.textContent = getInitials(student.name);
}
if (control.dataset.inlineField === 'notes') {
control.title = student.notes || '';
}
}
function saveInlineControl(control) {
if (!control || !control.dataset.inlineField) return;
const student = students().find(s => s.id === control.dataset.id);
if (!student) return;
const field = control.dataset.inlineField;
const type = control.dataset.type;
if (type === 'money' && !isCustomPlan(student.planId)) {
control.value = Number(student.value || getPlan(student.planId).price || 0);
return;
}
if (type === 'plan') {
student.planId = control.value;
if (!isCustomPlan(control.value)) student.value = getPlan(control.value).price;
} else if (type === 'teacher') {
student.teacherId = control.value;
const teacher = getTeacher(control.value);
if (teacher) {
student.englishLevel = normalizeLevel(student.englishLevel || teacher.level || 'Beginner');
student.languageId = teacher.languageId || student.languageId || '';
}
} else if (type === 'level') {
student.englishLevel = normalizeLevel(control.value);
const compatible = compatibleTeachersForStudent(student);
if (!compatible.some(t => t.id === student.teacherId)) student.teacherId = compatible[0]?.id || '';
} else if (type === 'status') {
student.status = control.value;
} else if (type === 'phone') {
student.phone = normalizeInlineValue(type, control.value);
} else {
student[field] = normalizeInlineValue(type, control.value);
}
saveState();
refreshInlineDependentUI(control, student);
renderStats();
if (!control.closest('#officialStudentsRows')) renderStudentsOfficial();
renderStudentsMonthlyPanel();
renderTeacherStats();
}
function populateStudentFormOptions() {
$('#studentPlan').innerHTML = activePlans().map(p => `
<option value="${p.id}">${p.name} — ${currency(p.price)}</option>
`).join('');
$('#studentStatus').innerHTML = statuses.map(s => `<option value="${s}">${s}</option>`).join('');
refreshStudentTeacherOptions();
$('#studentEnglishLevel').innerHTML = teacherLevels.map(level => `<option value="${level}">${level}</option>`).join('');
$('#studentLanguage').innerHTML = languages().map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('');
}
function refreshStudentTeacherOptions(selectedId = '') {
const draft = { englishLevel: $('#studentEnglishLevel')?.value || 'Beginner' };
const compatible = compatibleTeachersForStudent(draft);
$('#studentTeacher').innerHTML = compatible.length
? compatible.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('')
: '<option value="">Nenhum professor compatível</option>';
if (selectedId && compatible.some(t => t.id === selectedId)) $('#studentTeacher').value = selectedId;
}
function refreshStudentValueLock() {
const custom = isCustomPlan($('#studentPlan').value);
$('#studentValue').readOnly = !custom;
$('#studentValue').classList.toggle('locked-value', !custom);
$('#studentValue').classList.toggle('custom-value', custom);
}
function openStudentModal(studentId = null) {
populateStudentFormOptions();
$('#studentModal').classList.add('active');
$('#studentForm').reset();
const student = students().find(s => s.id === studentId);
if (student) {
$('#studentModalTitle').textContent = 'Editar aluno';
$('#studentId').value = student.id;
$('#studentName').value = student.name;
$('#studentPhone').value = student.phone || '';
$('#studentEmail').value = student.email || '';
$('#studentDueDay').value = student.dueDay;
$('#studentPlan').value = student.planId;
$('#studentValue').value = student.value;
$('#studentStatus').value = student.status;
$('#studentEnglishLevel').value = normalizeLevel(student.englishLevel || getStudentTeacher(student).level || 'Beginner');
refreshStudentTeacherOptions(student.teacherId || '');
$('#studentLanguage').value = student.languageId || getStudentTeacher(student).languageId || languages()[0]?.id || '';
refreshStudentValueLock();
$('#studentStartDate').value = student.startDate || '';
$('#studentNotes').value = student.notes || '';
} else {
const firstPlan = activePlans()[0];
$('#studentModalTitle').textContent = 'Novo aluno';
$('#studentId').value = '';
$('#studentDueDay').value = 10;
$('#studentPlan').value = firstPlan?.id || '';
$('#studentValue').value = firstPlan?.price || 0;
$('#studentStatus').value = 'Pendente';
$('#studentEnglishLevel').value = 'Beginner';
refreshStudentTeacherOptions();
$('#studentLanguage').value = getTeacher($('#studentTeacher').value)?.languageId || languages()[0]?.id || '';
refreshStudentValueLock();
$('#studentStartDate').value = `${currentMonthKey()}-01`;
}
}
function closeStudentModal() {
$('#studentModal').classList.remove('active');
}
function saveStudentForm(e) {
e.preventDefault();
const id = $('#studentId').value;
const data = {
id: id || uid(),
name: $('#studentName').value.trim(),
phone: $('#studentPhone').value.trim(),
email: $('#studentEmail').value.trim(),
dueDay: Number($('#studentDueDay').value),
planId: $('#studentPlan').value,
value: isCustomPlan($('#studentPlan').value) ? Number($('#studentValue').value) : getPlan($('#studentPlan').value).price,
status: $('#studentStatus').value,
teacherId: $('#studentTeacher').value,
englishLevel: normalizeLevel($('#studentEnglishLevel').value),
languageId: $('#studentLanguage').value,
startDate: $('#studentStartDate').value,
notes: $('#studentNotes').value.trim()
};
if (!compatibleTeachersForStudent(data).some(t => t.id === data.teacherId)) data.teacherId = compatibleTeachersForStudent(data)[0]?.id || '';
if (id) {
const index = students().findIndex(s => s.id === id);
students()[index] = data;
showToast('Aluno atualizado.');
} else {
students().push(data);
showToast('Aluno cadastrado.');
}
saveState();
closeStudentModal();
render();
}
function markAsPaid(id) {
const student = students().find(s => s.id === id);
if (!student) return;
student.status = 'Pago';
saveState();
render();
showToast('Pagamento marcado como pago.');
}
function deleteStudent(id) {
if (!confirm('Deseja excluir este aluno deste mês?')) return;
currentMonthData().students = students().filter(s => s.id !== id);
saveState();
render();
showToast('Aluno excluído.');
}
function openPlanModal(planId = null) {
$('#planModal').classList.add('active');
$('#planForm').reset();
const plan = state.plans.find(p => p.id === planId);
if (plan) {
$('#planModalTitle').textContent = 'Editar plano';
$('#planId').value = plan.id;
$('#planName').value = plan.name;
$('#planColor').value = plan.color;
$('#planPrice').value = plan.price;
$('#planDescription').value = plan.description || '';
$('#planActive').value = String(plan.active);
} else {
$('#planModalTitle').textContent = 'Novo plano';
$('#planId').value = '';
$('#planName').value = '';
$('#planColor').value = '#1C4587';
$('#planPrice').value = 0;
$('#planDescription').value = '';
$('#planActive').value = 'true';
}
}
function closePlanModal() {
$('#planModal').classList.remove('active');
}
function savePlanForm(e) {
e.preventDefault();
const id = $('#planId').value;
const data = {
id: id || uid(),
name: $('#planName').value.trim(),
color: $('#planColor').value,
price: Number($('#planPrice').value),
description: $('#planDescription').value.trim(),
active: $('#planActive').value === 'true'
};
if (id) {
const index = state.plans.findIndex(p => p.id === id);
state.plans[index] = data;
Object.values(state.months).forEach(month => {
month.students.forEach(student => {
if (student.planId === id && !data.custom && data.name !== CUSTOM_PLAN_NAME) student.value = data.price;
});
});
showToast('Plano atualizado.');
} else {
state.plans.push(data);
showToast('Plano criado.');
}
saveState();
closePlanModal();
render();
}
function deletePlan(planId) {
const hasLinkedStudents = Object.values(state.months).some(month =>
month.students.some(student => student.planId === planId)
);
if (hasLinkedStudents) {
alert('Este plano tem alunos vinculados. Desative ou edite o plano em vez de excluir.');
return;
}
if (!confirm('Deseja excluir este plano?')) return;
state.plans = state.plans.filter(p => p.id !== planId);
saveState();
render();
showToast('Plano excluído.');
}
function togglePlan(planId) {
const plan = state.plans.find(p => p.id === planId);
if (!plan) return;
plan.active = !plan.active;
saveState();
render();
showToast(plan.active ? 'Plano ativado.' : 'Plano desativado.');
}
function renderPlans() {
const grid = $('#plansGrid');
grid.innerHTML = state.plans.map(plan => {
const linkedThisMonth = students().filter(s => s.planId === plan.id).length;
const revenueThisMonth = students()
.filter(s => s.planId === plan.id && !['Pausado', 'Cancelado'].includes(s.status))
.reduce((sum, s) => sum + Number(s.value), 0);
return `
<div class="plan-card"><div class="plan-color-line" style="background:${plan.color}"></div><div class="plan-card-head"><div><h3>${plan.name}</h3><span class="badge" style="background:${hexToRgba(plan.color, .14)}; color:${plan.color}">
${plan.active ? 'Ativo' : 'Inativo'}
</span></div><label class="switch"><input type="checkbox" ${plan.active ? 'checked' : ''} onchange="togglePlan('${plan.id}')"><span class="slider"></span></label></div><div class="plan-price">${currency(plan.price)}</div><div class="plan-desc">${plan.description || 'Sem descrição cadastrada.'}</div><div class="plan-card-footer"><div><strong>${linkedThisMonth}</strong><span style="color:var(--muted); font-size:12px; font-weight: 700;"> aluno(s)</span><br><span style="color:var(--muted); font-size:12px; font-weight: 700;">${currency(revenueThisMonth)} no mês</span></div><div class="row-actions"><button class="icon-btn" onclick="openPlanModal('${plan.id}')"><i class="ri-pencil-line"></i></button><button class="icon-btn danger" onclick="deletePlan('${plan.id}')"><i class="ri-delete-bin-line"></i></button></div></div></div>
`;
}).join('');
}
const teacherLevels = ['Beginner', 'Intermediate', 'Advanced'];
function languages() { return state.languages || []; }
function teachers() { return state.teachers || []; }
function getLanguage(languageId) { return languages().find(l => l.id === languageId) || { id: '', name: 'Sem idioma', color: '#98A2B3' }; }
function teacherFilters() {
state.settings.teacherFilters ||= { search: '', language: '', level: '', page: 1, pageSize: 10, sortBy: 'name', sortDir: 'asc' };
return state.settings.teacherFilters;
}
function teacherSortValue(teacher, field) {
if (field === 'languageId') return getLanguage(teacher.languageId).name.toLowerCase();
if (field === 'trialClasses') return Number(teacher.trialClasses || 0);
return String(teacher[field] || '').toLowerCase();
}
function filteredTeachers() {
const f = teacherFilters();
const search = (f.search || '').toLowerCase();
const list = teachers().filter(t => {
const language = getLanguage(t.languageId).name;
const searchable = [t.name, t.level, t.spreadsheet, t.pix, t.notes, t.phone, t.country, language].join(' ').toLowerCase();
return searchable.includes(search) && (!f.language || t.languageId === f.language) && (!f.level || normalizeLevel(t.level) === f.level);
});
list.sort((a, b) => {
const av = teacherSortValue(a, f.sortBy);
const bv = teacherSortValue(b, f.sortBy);
if (av < bv) return f.sortDir === 'asc' ? -1 : 1;
if (av > bv) return f.sortDir === 'asc' ? 1 : -1;
return 0;
});
return list;
}
function countBy(list, getter) {
return list.reduce((acc, item) => {
const key = getter(item) || 'Não informado';
acc[key] = (acc[key] || 0) + 1;
return acc;
}, {});
}
function renderTeacherBars(target, rows, emptyText = 'Sem dados para exibir.') {
const el = $(target);
if (!el) return;
if (!rows.length) { el.innerHTML = `<div class="empty">${emptyText}</div>`; return; }
const max = Math.max(...rows.map(r => Number(r.value) || 0), 1);
el.innerHTML = rows.map(r => `
<div class="teacher-chart-row"><div class="teacher-chart-top"><span>${escapeHtml(r.label)}</span><strong>${r.value}</strong></div><div class="teacher-chart-bar"><div class="teacher-chart-fill" style="width:${Math.max(5, (Number(r.value) / max) * 100)}%"></div></div></div>
`).join('');
}
function renderTeacherStats() {
if (!$('#teachersTotal')) return;
const active = students().filter(s => !['Pausado', 'Cancelado'].includes(s.status));
const teacherRows = teachers().map(t => {
const linked = active.filter(s => s.teacherId === t.id);
return { label: t.name, id: t.id, students: linked.length, revenue: sumStudents(linked) };
}).filter(row => row.students > 0 || row.revenue > 0);
const totalLinked = active.length;
const totalRevenue = sumStudents(active);
const activeTeachers = teacherRows.filter(row => row.students > 0).length;
const avgRevenue = totalRevenue / Math.max(activeTeachers, 1);
const byLevel = teacherLevels.map((level, index) => ({ label: level, value: active.filter(s => normalizeLevel(s.englishLevel) === level).length, index })).filter(r => r.value > 0);
const byLanguage = languages().map((lang, index) => ({ label: lang.name, value: active.filter(s => s.languageId === lang.id).length, index })).filter(r => r.value > 0);
const byStatus = Object.entries(countBy(students(), s => s.status)).sort((a,b)=>b[1]-a[1]);
$('#teachersTotal').textContent = activeTeachers;
$('#teachersTrialsTotal').textContent = totalLinked;
$('#teachersAverageTrials').textContent = currency(avgRevenue);
$('#teachersTopLanguage').textContent = currency(totalRevenue);
$('#teachersTopLevel').textContent = byStatus[0]?.[0] || '-';
renderRevenueBars('#teachersRevenueChart', teacherRows.sort((a,b)=>b.revenue-a.revenue).map(r => ({ label: `${r.label} • ${r.students} aluno(s)`, value: r.revenue, color: '#2563EB' })), currency);
}
function renderTeacherFilters() {
if (!$('#teacherSearchInput')) return;
const f = teacherFilters();
$('#teacherSearchInput').value = f.search || '';
$('#teacherLanguageFilter').innerHTML = `<option value="">Todos os idiomas</option>${languages().map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('')}`;
$('#teacherLanguageFilter').value = f.language || '';
$('#teacherLevelFilter').innerHTML = `<option value="">Todos os níveis</option>${teacherLevels.map(l => `<option value="${l}">${l}</option>`).join('')}`;
$('#teacherLevelFilter').value = f.level || '';
$('#teacherPageSize').value = String(f.pageSize || 10);
}
function renderTeachersTable() {
if (!$('#teachersRows')) return;
const rows = $('#teachersRows');
const f = teacherFilters();
const list = filteredTeachers();
const pageSize = Number(f.pageSize || 10);
const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
f.page = Math.min(Math.max(1, Number(f.page || 1)), totalPages);
const start = (f.page - 1) * pageSize;
const pageItems = list.slice(start, start + pageSize);
if (!pageItems.length) rows.innerHTML = `<div class="empty">Nenhum professor encontrado.</div>`;
else rows.innerHTML = pageItems.map(t => `
<div class="teacher-row" data-teacher-row-id="${t.id}" role="row"><input class="cell-input cell-name" data-teacher-inline="name" data-type="text" data-id="${t.id}" value="${escapeHtml(t.name)}" role="cell"><div class="select-shell"><select class="cell-select level-select ${levelClass(t.level)}" data-teacher-inline="level" data-type="text" data-id="${t.id}" role="cell">${teacherLevels.map(level => `<option value="${level}" ${level === normalizeLevel(t.level) ? 'selected' : ''}>${level}</option>`).join('')}</select></div><div class="select-shell"><select class="cell-select language-select" style="color:${getLanguage(t.languageId).color}" data-teacher-inline="languageId" data-type="text" data-id="${t.id}" role="cell">${languages().map(lang => `<option value="${lang.id}" ${lang.id === t.languageId ? 'selected' : ''}>${escapeHtml(lang.name)}</option>`).join('')}</select></div><input class="cell-input" data-teacher-inline="phone" data-type="text" data-id="${t.id}" value="${escapeHtml(t.phone || '')}" placeholder="WhatsApp" role="cell"><input class="cell-input" data-teacher-inline="country" data-type="text" data-id="${t.id}" value="${escapeHtml(t.country || '')}" placeholder="País" role="cell"><input class="cell-input" data-teacher-inline="pix" data-type="text" data-id="${t.id}" value="${escapeHtml(t.pix || '')}" placeholder="Chave PIX" role="cell"><div role="cell"><button class="btn btn-ghost btn-mini-panel" type="button" onclick="openTeacherClassesPanel('${t.id}')"><i class="ri-calendar-todo-line"></i> Painel</button></div><input class="cell-input cell-number" type="number" min="0" step="1" data-teacher-inline="trialClasses" data-type="integer" data-id="${t.id}" value="${Number(t.trialClasses || 0)}" role="cell"><input class="cell-input cell-notes" data-teacher-inline="notes" data-type="text" data-id="${t.id}" value="${escapeHtml(t.notes || '')}" placeholder="Observações" role="cell"><div class="row-actions" role="cell"><button class="icon-btn" onclick="openTeacherModal('${t.id}')" title="Editar professor"><i class="ri-pencil-line"></i></button><button class="icon-btn" onclick="openPasswordModal('${t.id}')" title="Redefinir senha"><i class="ri-lock-password-line"></i></button><button class="icon-btn danger" onclick="deleteTeacher('${t.id}')" title="Excluir professor"><i class="ri-delete-bin-line"></i></button></div></div>
`).join('');
$('#teachersPaginationInfo').textContent = `${list.length} registro(s) • exibindo ${pageItems.length}`;
$('#teachersCurrentPage').textContent = `Página ${f.page} de ${totalPages}`;
$('#teachersPrevPage').disabled = f.page <= 1;
$('#teachersNextPage').disabled = f.page >= totalPages;
}
function renderTeachers() { renderTeacherStats(); renderTeacherFilters(); renderTeachersTable(); }
function populateTeacherFormOptions() {
$('#teacherLevel').innerHTML = teacherLevels.map(l => `<option value="${l}">${l}</option>`).join('');
$('#teacherLanguage').innerHTML = languages().map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('');
}
function openTeacherModal(teacherId = null) {
if (!languages().length) { alert('Cadastre pelo menos um idioma antes de criar professores.'); openPage('languages'); return; }
populateTeacherFormOptions();
$('#teacherModal').classList.add('active');
$('#teacherForm').reset();
const teacher = teachers().find(t => t.id === teacherId);
if (teacher) {
$('#teacherModalTitle').textContent = 'Editar professor';
$('#teacherId').value = teacher.id;
$('#teacherName').value = teacher.name || '';
$('#teacherLevel').value = teacher.level || 'Básico';
$('#teacherSpreadsheet').value = teacher.spreadsheet || '';
$('#teacherPix').value = teacher.pix || '';
$('#teacherNotes').value = teacher.notes || '';
$('#teacherTrials').value = Number(teacher.trialClasses || 0);
$('#teacherPhone').value = teacher.phone || '';
if ($('#teacherCountry')) $('#teacherCountry').value = teacher.country || '';
$('#teacherLanguage').value = teacher.languageId || languages()[0]?.id || '';
$('#teacherLogin').value = teacher.login || slugLogin(teacher.name);
$('#teacherPassword').value = '';
} else {
$('#teacherModalTitle').textContent = 'Novo professor';
$('#teacherId').value = '';
$('#teacherLevel').value = 'Básico';
$('#teacherTrials').value = 0;
if ($('#teacherCountry')) $('#teacherCountry').value = '';
$('#teacherLanguage').value = languages()[0]?.id || '';
$('#teacherLogin').value = '';
$('#teacherPassword').value = '';
}
}
function closeTeacherModal() { $('#teacherModal').classList.remove('active'); }
function saveTeacherForm(e) {
e.preventDefault();
const id = $('#teacherId').value;
const existingTeacher = id ? getTeacher(id) : null;
const data = { id: id || uid(), name: $('#teacherName').value.trim(), level: normalizeLevel($('#teacherLevel').value), spreadsheet: $('#teacherSpreadsheet').value.trim(), pix: $('#teacherPix').value.trim(), notes: $('#teacherNotes').value.trim(), trialClasses: Math.max(0, Number($('#teacherTrials').value || 0)), phone: $('#teacherPhone').value.trim(), country: $('#teacherCountry')?.value.trim() || '', languageId: $('#teacherLanguage').value, login: $('#teacherLogin').value.trim(), accessRole: $('#teacherAccessRole')?.value === 'admin' ? 'admin' : (existingTeacher?.accessRole || 'teacher') };
if (id) { const index = teachers().findIndex(t => t.id === id); state.teachers[index] = data; showToast('Professor atualizado.'); }
else { state.teachers.push(data); showToast('Professor cadastrado.'); }
saveState(); closeTeacherModal(); renderTeachers();
}
function saveTeacherInline(control) {
const teacher = teachers().find(t => t.id === control.dataset.id);
if (!teacher) return;
const field = control.dataset.teacherInline;
teacher[field] = control.dataset.type === 'integer' ? Math.max(0, Number(control.value || 0)) : String(control.value || '').trim();
if (field === 'level') teacher[field] = normalizeLevel(teacher[field]);
saveState(); renderTeacherStats();
if (field === 'level' || field === 'languageId') renderTeachersTable();
}
function deleteTeacher(id) {
const teacher = getTeacher(id);
const linked = Object.values(state.months || {}).some(month => (month.students || []).some(student => student.teacherId === id));
if (linked) { alert('Este professor possui alunos vinculados. Reatribua os alunos antes de excluir.'); return; }
if (!confirm('Deseja excluir este professor?')) return;
state.teachers = teachers().filter(t => t.id !== id);
saveState(); renderTeachers(); showToast('Professor excluído.');
}
function exportTeachersExcel() {
const data = filteredTeachers().map(t => ({ Nome: t.name, 'Nível de Ensino': t.level, Painel: t.spreadsheet || '', PIX: t.pix || '', Observações: t.notes || '', 'Aulas Experimentais': Number(t.trialClasses || 0), Número: t.phone || '', País: t.country || '', Idioma: getLanguage(t.languageId).name }));
if (window.XLSX) {
const ws = XLSX.utils.json_to_sheet(data);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Professores');
XLSX.writeFile(wb, 'professores.xlsx');
} else {
const header = Object.keys(data[0] || { Nome:'', 'Nível de Ensino':'', Painel:'', PIX:'', Observações:'', 'Aulas Experimentais':'', Número:'', País:'', Idioma:'' });
const csv = [header.join(';'), ...data.map(row => header.map(h => `"${String(row[h] ?? '').replaceAll('"','""')}"`).join(';'))].join('\n');
const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'professores.csv'; a.click(); URL.revokeObjectURL(a.href);
}
}
function renderLanguages() {
if (!$('#languagesList')) return;
const list = languages();
$('#languagesList').innerHTML = list.length ? list.map(l => {
const linked = teachers().filter(t => t.languageId === l.id).length;
return `<div class="language-item"><div><strong><span class="language-dot" style="background:${l.color || '#98A2B3'}"></span>${escapeHtml(l.name)}</strong><br><span style="color:var(--muted);font-size:12px;font-weight:700;">${linked} professor(es)</span></div><div class="row-actions"><button class="icon-btn" onclick="editLanguage('${l.id}')"><i class="ri-pencil-line"></i></button><button class="icon-btn danger" onclick="deleteLanguage('${l.id}')"><i class="ri-delete-bin-line"></i></button></div></div>`;
}).join('') : '<div class="empty">Nenhum idioma cadastrado.</div>';
}
function editLanguage(id) { const lang = languages().find(l => l.id === id); if (!lang) return; $('#languageId').value = lang.id; $('#languageName').value = lang.name; $('#languageColor').value = lang.color || '#2563EB'; $('#languageName').focus(); }
function saveLanguageForm(e) {
e.preventDefault();
const id = $('#languageId').value;
const name = $('#languageName').value.trim();
if (!name) return;
const color = $('#languageColor').value || '#2563EB';
if (id) { const index = languages().findIndex(l => l.id === id); state.languages[index].name = name; state.languages[index].color = color; showToast('Idioma atualizado.'); }
else { state.languages.push({ id: uid(), name, color }); showToast('Idioma cadastrado.'); }
$('#languageForm').reset(); $('#languageId').value = ''; $('#languageColor').value = '#2563EB'; saveState(); render();
}
function deleteLanguage(id) {
const linked = teachers().some(t => t.languageId === id) || Object.values(state.months || {}).some(month => (month.students || []).some(student => student.languageId === id));
if (linked) { alert('Este idioma possui professores ou alunos vinculados. Altere os vínculos antes de excluir.'); return; }
if (!confirm('Deseja excluir este idioma?')) return;
state.languages = languages().filter(l => l.id !== id);
saveState(); render(); showToast('Idioma excluído.');
}
let monthPopupYear = Number(currentMonthKey().split('-')[0]);
function renderMonthPopup() {
const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const selected = currentMonthKey();
$('#monthPopupYear').textContent = monthPopupYear;
$('#monthGrid').innerHTML = monthNames.map((name, index) => {
const key = `${monthPopupYear}-${String(index + 1).padStart(2, '0')}`;
return `<button class="month-option ${key === selected ? 'active' : ''}" type="button" data-month="${key}">${name}</button>`;
}).join('');
}
function toggleMonthPopup(force = null) {
const popup = $('#monthPopup');
monthPopupYear = Number(currentMonthKey().split('-')[0]);
renderMonthPopup();
popup.classList.toggle('active', force === null ? undefined : force);
}
const lessonStatuses = [
{ value: '', label: 'Sem registro', color: 'transparent' },
{ value: 'Presença', label: 'Presença', color: '#12B76A' },
{ value: 'Falta - Aula', label: 'Falta - Aula', color: '#D30002' },
{ value: 'Falta • Aula Pendente', label: 'Falta • Aula Pendente', color: '#F79009' },
{ value: 'Reposição - Feita', label: 'Reposição - Feita', color: '#12B76A' },
{ value: 'Reposição - Perdida', label: 'Reposição - Perdida', color: '#7C3AED' },
{ value: 'Falta - Professor', label: 'Falta - Professor', color: '#64748B' }
];
function classSettings() {
state.classSettings ||= {};
state.classSettings.month ||= currentMonthKey();
const desiredTeacherId = currentUser?.teacherId && teachers().some(t => t.id === currentUser.teacherId) ? currentUser.teacherId : '';
if (currentUser?.role === 'teacher') state.classSettings.teacherId = desiredTeacherId;
else if (!state.classSettings.teacherId || !teachers().some(t => t.id === state.classSettings.teacherId)) state.classSettings.teacherId = desiredTeacherId || teachers()[0]?.id || '';
if (state.classSettings.weekIndex === undefined || state.classSettings.weekIndex === null) {
state.classSettings.weekIndex = currentClassWeekIndex(state.classSettings.month);
}
return state.classSettings;
}
function classMonthKey() { return classSettings().month || currentMonthKey(); }
function currentClassWeekIndex(monthKey = classMonthKey()) {
const weeks = classWeeks(monthKey);
const today = new Date();
if (monthKey !== currentMonthKey()) return 0;
const todayKey = dateKey(today);
const idx = weeks.findIndex(w => w.days.some(d => dateKey(d) === todayKey));
return idx >= 0 ? idx : 0;
}
function setClassMonth(key) {
const cs = classSettings();
cs.month = key;
cs.weekIndex = currentClassWeekIndex(key);
saveState(); renderClasses();
}
function changeClassMonth(offset) {
const [year, month] = classMonthKey().split('-').map(Number);
const d = new Date(year, month - 1 + offset, 1);
setClassMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
}
function getWeekStart(date) {
const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
const day = d.getDay() || 7;
d.setDate(d.getDate() - day + 1);
return d;
}
function classWeeks(monthKey = classMonthKey()) {
const [year, month] = monthKey.split('-').map(Number);
const first = new Date(year, month - 1, 1);
const last = new Date(year, month, 0);
const weeks = [];
let cursor = getWeekStart(first);
while (cursor <= last || weeks.length === 0) {
const days = Array.from({ length: 5 }, (_, index) => new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + index));
if (days.some(d => d.getMonth() === month - 1)) weeks.push({ start: new Date(cursor), days });
cursor.setDate(cursor.getDate() + 7);
}
return weeks;
}
function activeClassWeek() {
const weeks = classWeeks();
const cs = classSettings();
cs.weekIndex = Math.min(Math.max(0, Number(cs.weekIndex || 0)), Math.max(0, weeks.length - 1));
return weeks[cs.weekIndex] || weeks[0];
}
function dateKey(date) {
return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function classTimes() {
const out = [];
for (let h = 7; h <= 23; h++) {
out.push(`${String(h).padStart(2, '0')}:00`);
if (h < 23) out.push(`${String(h).padStart(2, '0')}:30`);
}
return out;
}
function classStudents() {
const teacherId = classSettings().teacherId ;
return monthStudents(classMonthKey()).filter(s => s.teacherId === teacherId && !['Cancelado'].includes(s.status));
}
function lessonKey(teacherId, studentId, date, time) { return [teacherId, studentId, date, time].join('|'); }
function lessonRecord(teacherId, studentId, date, time) {
state.lessons ||= {};
const key = lessonKey(teacherId, studentId, date, time);
state.lessons[key] ||= { status: '', note: '', link: '' };
return state.lessons[key];
}
function lessonStatusMeta(value) { return lessonStatuses.find(s => s.value === value) || lessonStatuses[0]; }
function fixedHoliday(date) {
const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const map = {
'01-01': 'Confraternização Universal',
'04-21': 'Tiradentes',
'05-01': 'Dia do Trabalhador',
'07-02': 'Independência da Bahia',
'09-07': 'Independência do Brasil',
'10-12': 'Nossa Senhora Aparecida',
'11-02': 'Finados',
'11-15': 'Proclamação da República',
'11-20': 'Consciência Negra',
'12-25': 'Natal'
};
return map[md] || '';
}
function renderClassControls() {
if (!$('#classesTeacherFilter')) return;
const cs = classSettings();
if (!teachers().some(t => t.id === cs.teacherId)) cs.teacherId = teachers()[0]?.id || '';
if (currentUser?.role === 'teacher') cs.teacherId = currentUser.teacherId;
const availableTeachers = currentUser?.role === 'teacher' ? teachers().filter(t => t.id === currentUser.teacherId) : teachers();
$('#classesTeacherFilter').innerHTML = availableTeachers.map(t => `<option value="${t.id}" ${t.id === cs.teacherId ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('');
const [year, month] = classMonthKey().split('-').map(Number);
const monthLabel = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
$('#classesMonthLabel').textContent = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
const week = activeClassWeek();
const end = week.days[4];
$('#classesWeekLabel').textContent = `${dateKey(week.start).slice(8,10)}/${dateKey(week.start).slice(5,7)} – ${dateKey(end).slice(8,10)}/${dateKey(end).slice(5,7)}`;
}
function renderClassLegend() {
const el = $('#classStatusLegend');
if (!el) return;
el.innerHTML = lessonStatuses.filter(s => s.value).map(s => `<span class="badge"><i class="class-dot" style="background:${s.color}"></i>${escapeHtml(s.label)}</span>`).join('');
}
function renderClassesDiary() {
const target = $('#classesDiary');
if (!target) return;
const week = activeClassWeek();
const teacherId = classSettings().teacherId ||  '';
const list = classStudents();
const today = dateKey(new Date());
const dayNames = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
const head = `<div class="classes-head"><div class="classes-head-cell">Horário</div>${week.days.map((d, i) => {
const holiday = fixedHoliday(d);
const key = dateKey(d);
return `<div class="classes-head-cell ${key === today ? 'today' : ''} ${holiday ? 'holiday' : ''}" title="${holiday ? escapeHtml(holiday) : ''}"><span class="classes-day-title">${dayNames[i]}</span><span class="classes-day-date">${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}</span></div>`;
}).join('')}</div>`;
if (!list.length) { target.innerHTML = head + '<div class="classes-empty">Nenhum aluno vinculado a este professor no mês selecionado.</div>'; return; }
const studentMap = Object.fromEntries(list.map(s => [s.id, s]));
const rows = classTimes().map(time => {
const cells = week.days.map(day => {
const dayKey = dateKey(day);
const entries = Object.entries(state.lessons || {}).map(([key, rec]) => {
const [tId, studentId, date, lessonTime] = key.split('|');
return { key, teacherId: tId, studentId, date, time: lessonTime, status: rec.status, note: rec.note, link: rec.link || '' };
}).filter(e => e.teacherId === teacherId && e.date === dayKey && e.time === time && studentMap[e.studentId] && e.status);
const chips = entries.map(e => {
const student = studentMap[e.studentId];
const meta = lessonStatusMeta(e.status);
const title = `${student.name} • ${e.status}${e.note ? ' • ' + e.note : ''}${e.link ? ' • Link disponível' : ''}`;
const linkIcon = e.link ? `<a class="lesson-chip-link" href="${escapeHtml(e.link)}" target="_blank" rel="noopener" title="Abrir link da aula" onclick="event.stopPropagation()"><i class="ri-external-link-line"></i></a>` : '';
return `<button class="lesson-chip" type="button" data-lesson-edit data-student="${student.id}" data-date="${dayKey}" data-time="${time}" title="${escapeHtml(title)}"><i class="lesson-chip-dot" style="background:${meta.color}"></i><span class="lesson-chip-text">${escapeHtml(student.name)}</span>${e.note ? '<i class="ri-sticky-note-line lesson-chip-note"></i>' : ''}${linkIcon}</button>`;
}).join('');
return `<div class="classes-cell classes-slot-cell" data-lesson-slot data-date="${dayKey}" data-time="${time}" title="Clique para registrar uma aula neste horário"><div class="lesson-slot">${chips || '<span class="lesson-empty-add"><i class="ri-add-line"></i></span>'}</div></div>`;
}).join('');
return `<div class="classes-row"><div class="classes-cell classes-time">${time}</div>${cells}</div>`;
}).join('');
target.innerHTML = head + rows;
}
let activeLessonModalContext = null;
function openClassLessonModal(date, time, studentId = '') {
const teacherId = classSettings().teacherId ||  '';
const list = classStudents();
if (!list.length) { alert('Nenhum aluno vinculado a este professor no mês selecionado.'); return; }
const selectedStudentId = studentId || list[0]?.id || '';
const rec = selectedStudentId ? lessonRecord(teacherId, selectedStudentId, date, time) : { status: '', note: '' };
activeLessonModalContext = { teacherId, date, time, originalStudentId: selectedStudentId };
$('#classLessonTeacherLabel').textContent = getTeacher(teacherId)?.name || '-';
const [y,m,d] = date.split('-').map(Number);
$('#classLessonDateLabel').textContent = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
$('#classLessonTimeLabel').textContent = time;
$('#classLessonOriginalStudent').value = selectedStudentId;
$('#classLessonDate').value = date;
$('#classLessonTime').value = time;
$('#classLessonStudent').innerHTML = list.map(s => `<option value="${s.id}" ${s.id === selectedStudentId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');
$('#classLessonStatus').value = rec.status || '';
$('#classLessonNote').value = rec.note || '';
$('#classLessonLink').value = rec.link || '';
$('#classLessonDeleteBtn').style.display = selectedStudentId && (rec.status || rec.note || rec.link) ? 'inline-flex' : 'none';
$('#classLessonModal').classList.add('active');
setTimeout(() => $('#classLessonStudent')?.focus(), 0);
}
function closeClassLessonModal() { $('#classLessonModal')?.classList.remove('active'); activeLessonModalContext = null; }
function openNewLessonModal() {
const now = new Date();
const minutes = now.getMinutes() >= 30 ? '30' : '00';
const hour = Math.min(23, Math.max(7, now.getHours()));
const time = `${String(hour).padStart(2,'0')}:${minutes}`;
const date = dateKey(now);
const cs = classSettings();
cs.month = date.slice(0,7);
cs.weekIndex = currentClassWeekIndex(cs.month);
if (currentUser?.role === 'teacher') cs.teacherId = currentUser.teacherId;
openClassLessonModal(date, time);
}
async function saveClassLessonForm(e) {
e.preventDefault();
const ctx = activeLessonModalContext;
if (!ctx) return;
const newStudentId = $('#classLessonStudent').value;
const oldStudentId = $('#classLessonOriginalStudent').value;
const status = $('#classLessonStatus').value;
const note = $('#classLessonNote').value.trim();
const link = $('#classLessonLink').value.trim();
if (oldStudentId && oldStudentId !== newStudentId) delete state.lessons[lessonKey(ctx.teacherId, oldStudentId, ctx.date, ctx.time)];
const rec = lessonRecord(ctx.teacherId, newStudentId, ctx.date, ctx.time);
rec.status = status;
rec.note = note;
rec.link = link;
if (!rec.status && !rec.note && !rec.link) delete state.lessons[lessonKey(ctx.teacherId, newStudentId, ctx.date, ctx.time)];
saveState({ immediate: true, reason: 'lesson-save' });
if (typeof window.persistStateNow === 'function') await window.persistStateNow('lesson-save');
closeClassLessonModal(); renderClasses(); showToast('Aula salva.');
}
async function deleteClassLessonRecord() {
const ctx = activeLessonModalContext;
if (!ctx) return;
const studentId = $('#classLessonStudent').value || $('#classLessonOriginalStudent').value;
if (studentId) delete state.lessons[lessonKey(ctx.teacherId, studentId, ctx.date, ctx.time)];
saveState({ immediate: true, reason: 'lesson-clear' });
if (typeof window.persistStateNow === 'function') await window.persistStateNow('lesson-clear');
closeClassLessonModal(); renderClasses(); showToast('Registro de aula limpo.');
}
function classMonthLessonEntries() {
const teacherId = classSettings().teacherId || '';
const month = classMonthKey();
return Object.entries(state.lessons || {}).map(([key, rec]) => {
const [tId, studentId, date, time] = key.split('|');
return { key, teacherId: tId, studentId, date, time, status: rec.status, note: rec.note, link: rec.link || '' };
}).filter(x => x.teacherId === teacherId && x.date?.startsWith(month) && x.status);
}
function renderClassesMetrics() {
if (!$('#classDoneTotal')) return;
const week = activeClassWeek();
const weekDates = new Set(week.days.map(dateKey));
const monthEntries = classMonthLessonEntries();
const weekEntries = monthEntries.filter(e => weekDates.has(e.date));
const done = weekEntries.filter(e => ['Presença','Reposição - Feita'].includes(e.status)).length;
const pending = weekEntries.filter(e => e.status === 'Falta • Aula Pendente').length;
const studentAbsences = weekEntries.filter(e => e.status === 'Falta - Aula').length;
const teacherAbsences = weekEntries.filter(e => e.status === 'Falta - Professor').length;
const lost = weekEntries.filter(e => e.status === 'Reposição - Perdida').length;
const presentMonth = monthEntries.filter(e => ['Presença','Reposição - Feita'].includes(e.status)).length;
const absenceMonth = monthEntries.filter(e => ['Falta - Aula', 'Falta • Aula Pendente', 'Reposição - Perdida'].includes(e.status)).length;
const presence = presentMonth + absenceMonth ? Math.round((presentMonth / (presentMonth + absenceMonth)) * 100) : 0;
$('#classDoneTotal').textContent = done;
$('#classPendingTotal').textContent = pending;
$('#classStudentAbsences').textContent = studentAbsences;
$('#classPresenceRate').textContent = `${presence}%`;
$('#classDoneTotal').closest('.stat').querySelector('.hint').textContent = `Prof.: ${teacherAbsences} • Perdidas: ${lost}`;
const studentsList = classStudents();
const ranking = studentsList.map(s => {
const entries = monthEntries.filter(e => e.studentId === s.id);
const ok = entries.filter(e => ['Presença','Reposição - Feita'].includes(e.status)).length;
const misses = entries.filter(e => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(e.status)).length;
const rate = ok + misses ? Math.round((ok / (ok + misses)) * 100) : 0;
return { label: s.name, value: rate, color: rate >= 80 ? '#12B76A' : rate >= 50 ? '#F79009' : '#D30002' };
}).filter(r => r.value || monthEntries.some(e => e.studentId)).sort((a,b)=>b.value-a.value).slice(0, 8);
renderRevenueBars('#classesPresenceRanking', ranking, v => `${v}%`);
const weeks = classWeeks();
const evolution = weeks.map((w, idx) => {
const dates = new Set(w.days.map(dateKey));
const count = monthEntries.filter(e => dates.has(e.date)).length;
return { label: `Semana ${idx + 1}`, value: count, color: '#2563EB' };
});
renderRevenueBars('#classesWeeklyEvolution', evolution, v => `${v} registro(s)`);
}
function teacherDashboardStudents() {
const teacherId = currentUser?.role === 'teacher' ? currentUser.teacherId : '';
return students().filter(s => s.teacherId === teacherId && s.status !== 'Cancelado');
}
function renderTeacherDashboard() {
if (!$('#teacherDashboardStudents')) return;
const teacherId = currentUser?.role === 'teacher' ? currentUser.teacherId : '';
const list = teacherDashboardStudents();
const month = currentMonthKey();
const entries = Object.entries(state.lessons || {}).map(([key, rec]) => { const [tId, studentId, date, time] = key.split('|'); return { teacherId:tId, studentId, date, time, status:rec.status, note:rec.note, link:rec.link||'' }; }).filter(e => e.teacherId === teacherId && e.date?.startsWith(month));
const today = dateKey(new Date());
const upcoming = entries.filter(e => e.date >= today).length;
const done = entries.filter(e => ['Presença','Reposição - Feita'].includes(e.status)).length;
const miss = entries.filter(e => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(e.status)).length;
$('#dashStudentsTotal').textContent = list.length;
$('#dashUpcomingLessons').textContent = upcoming;
$('#dashMonthLessons').textContent = entries.length;
$('#dashPresenceRate').textContent = done + miss ? `${Math.round(done/(done+miss)*100)}%` : '0%';
$('#teacherDashboardStudents').innerHTML = list.length ? list.map(s => {
const lang = getLanguage(s.languageId);
const studentEntries = entries.filter(e => e.studentId === s.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
const next = studentEntries.find(e => e.date >= today);
const last = [...studentEntries].reverse()[0];
const nextText = next ? `${next.date.split('-').reverse().join('/')} ${next.time} • ${next.status || 'Sem status'}` : 'Sem próxima aula registrada';
const lastText = last ? `${last.date.split('-').reverse().join('/')} ${last.time} • ${last.status || 'Sem status'}` : 'Sem histórico';
return `<div class="teacher-student-card"><strong>${escapeHtml(s.name)}</strong><div class="teacher-student-meta"><span>${escapeHtml(s.phone || 'Sem contato')}</span><span>${escapeHtml(normalizeLevel(s.englishLevel))}</span><span style="border-color:${lang.color};color:${lang.color}">${escapeHtml(lang.name)}</span></div><div class="mini-metric"><span>Próxima aula</span><strong>${escapeHtml(nextText)}</strong></div><div class="mini-metric"><span>Histórico resumido</span><strong>${escapeHtml(lastText)}</strong></div></div>`;
}).join('') : '<div class="placeholder">Nenhum aluno vinculado a este professor no mês selecionado.</div>';
}
function renderClasses() {
renderClassControls();
renderClassLegend();
renderClassesMetrics();
renderClassesDiary();
}
function render() {
renderMonthControls();
renderStats();
renderFilters();
renderTable();
renderStudentsOfficial();
renderStudentsMonthlyPanel();
renderPlans();
renderTeachers();
renderLanguages();
renderClasses();
renderTeacherDashboard();
applyAuthMode();
}

$$('.nav button[data-page]').forEach(button => {
button.addEventListener('click', () => openPage(button.dataset.page));
});
$('#classesNewLessonBtn')?.addEventListener('click', openNewLessonModal);
$('#logoutBtn')?.addEventListener('click', logout);
$('#themeBtn').addEventListener('click', toggleTheme);
$('#newStudentBtn').addEventListener('click', () => openStudentModal());
$('#newPlanBtn').addEventListener('click', () => openPlanModal());
$('#newTeacherBtn').addEventListener('click', () => openTeacherModal());
$('#exportTeachersBtn').addEventListener('click', exportTeachersExcel);
$('#teacherForm').addEventListener('submit', saveTeacherForm);
$('#languageForm').addEventListener('submit', saveLanguageForm);
$('#studentForm').addEventListener('submit', saveStudentForm);
$('#planForm').addEventListener('submit', savePlanForm);
$('#studentPlan').addEventListener('change', e => {
const plan = getPlan(e.target.value);
if (!isCustomPlan(e.target.value)) $('#studentValue').value = plan.price;
refreshStudentValueLock();
});
$('#studentTeacher').addEventListener('change', e => {
const teacher = getTeacher(e.target.value);
if (!teacher) return;
$('#studentEnglishLevel').value = normalizeLevel(teacher.level || 'Beginner');
$('#studentLanguage').value = teacher.languageId || languages()[0]?.id || '';
});
$('#studentEnglishLevel').addEventListener('change', () => refreshStudentTeacherOptions($('#studentTeacher').value));
$('#prevMonth').addEventListener('click', () => changeMonth(-1));
$('#nextMonth').addEventListener('click', () => changeMonth(1));
$('#todayBtn').addEventListener('click', setCurrentMonth);
$('#monthDisplay').addEventListener('click', () => toggleMonthPopup());
$('#prevYear').addEventListener('click', e => {
e.stopPropagation();
monthPopupYear--;
renderMonthPopup();
});
$('#nextYear').addEventListener('click', e => {
e.stopPropagation();
monthPopupYear++;
renderMonthPopup();
});
$('#monthGrid').addEventListener('click', e => {
const btn = e.target.closest('[data-month]');
if (!btn) return;
state.settings.currentMonth = btn.dataset.month;
$('#monthPopup').classList.remove('active');
saveState();
render();
});
document.addEventListener('click', e => {
if (!e.target.closest('.month-nav')) $('#monthPopup').classList.remove('active');
});
$('#searchInput').addEventListener('input', e => {
state.settings.filters.search = e.target.value;
saveState();
renderTable();
});
$('#statusFilter').addEventListener('change', e => {
state.settings.filters.status = e.target.value;
saveState();
renderTable();
});
$('#planFilter').addEventListener('change', e => {
state.settings.filters.plan = e.target.value;
saveState();
renderTable();
});
$('#teacherSearchInput').addEventListener('input', e => {
const f = teacherFilters(); f.search = e.target.value; f.page = 1; saveState(); renderTeachersTable(); renderTeacherStats();
});
$('#teacherLanguageFilter').addEventListener('change', e => {
const f = teacherFilters(); f.language = e.target.value; f.page = 1; saveState(); renderTeachersTable();
});
$('#teacherLevelFilter').addEventListener('change', e => {
const f = teacherFilters(); f.level = e.target.value; f.page = 1; saveState(); renderTeachersTable();
});
$('#teacherPageSize').addEventListener('change', e => {
const f = teacherFilters(); f.pageSize = Number(e.target.value); f.page = 1; saveState(); renderTeachersTable();
});
$('#teachersPrevPage').addEventListener('click', () => { const f = teacherFilters(); f.page = Math.max(1, Number(f.page || 1) - 1); renderTeachersTable(); });
$('#teachersNextPage').addEventListener('click', () => { const f = teacherFilters(); f.page = Number(f.page || 1) + 1; renderTeachersTable(); });
document.querySelectorAll('[data-teacher-sort]').forEach(btn => btn.addEventListener('click', () => {
const f = teacherFilters();
if (f.sortBy === btn.dataset.teacherSort) f.sortDir = f.sortDir === 'asc' ? 'desc' : 'asc';
else { f.sortBy = btn.dataset.teacherSort; f.sortDir = 'asc'; }
renderTeachersTable();
}));
$('#teachersRows').addEventListener('input', e => { const control = e.target.closest('[data-teacher-inline]'); if (!control || control.tagName === 'SELECT') return; saveTeacherInline(control); });
$('#teachersRows').addEventListener('change', e => { const control = e.target.closest('[data-teacher-inline]'); if (!control) return; saveTeacherInline(control); });
$('#teachersRows').addEventListener('blur', e => { const control = e.target.closest('[data-teacher-inline]'); if (!control) return; if (control.dataset.type === 'integer') control.value = Math.max(0, Number(control.value || 0)); saveTeacherInline(control); }, true);
$('#teacherModal').addEventListener('click', e => { if (e.target.id === 'teacherModal') closeTeacherModal(); });
$('#studentsRows')?.addEventListener('click', e => {
const row = e.target.closest('.finance-row');
if (!row) return;
if (e.target.closest('[data-inline-field], .row-actions, button, input, select, textarea, a')) return;
openStudentModal(row.dataset.rowId);
});
$('#studentsRows')?.addEventListener('input', e => {
const control = e.target.closest('[data-inline-field]');
if (!control) return;
if (control.tagName === 'SELECT') return;
saveInlineControl(control);
});
$('#studentsRows')?.addEventListener('change', e => {
const control = e.target.closest('[data-inline-field]');
if (!control) return;
saveInlineControl(control);
});
$('#studentsRows')?.addEventListener('blur', e => {
const control = e.target.closest('[data-inline-field]');
if (!control) return;
if (control.dataset.type === 'number') control.value = normalizeInlineValue('number', control.value);
if (control.dataset.type === 'money') control.value = normalizeInlineValue('money', control.value);
saveInlineControl(control);
}, true);
$('#studentsRows')?.addEventListener('keydown', e => {
const control = e.target.closest('[data-inline-field]');
if (!control) return;
if (e.key === 'Enter') {
e.preventDefault();
control.blur();
}
});
if ($('#officialStudentsRows')) {
$('#officialStudentsRows').addEventListener('click', e => {
const row = e.target.closest('.finance-row');
if (!row) return;
if (e.target.closest('[data-inline-field], .row-actions, button, input, select, textarea, a')) return;
openStudentModal(row.dataset.rowId);
});
$('#officialStudentsRows').addEventListener('input', e => { const control = e.target.closest('[data-inline-field]'); if (!control || control.tagName === 'SELECT') return; saveInlineControl(control); });
$('#officialStudentsRows').addEventListener('change', e => { const control = e.target.closest('[data-inline-field]'); if (!control) return; saveInlineControl(control); });
$('#officialStudentsRows').addEventListener('blur', e => { const control = e.target.closest('[data-inline-field]'); if (!control) return; if (control.dataset.type === 'number') control.value = normalizeInlineValue('number', control.value); if (control.dataset.type === 'money') control.value = normalizeInlineValue('money', control.value); saveInlineControl(control); }, true);
}
$('#studentModal')?.addEventListener('click', e => {
if (e.target.id === 'studentModal') closeStudentModal();
});
$('#planModal')?.addEventListener('click', e => {
if (e.target.id === 'planModal') closePlanModal();
});
if ($('#classesTeacherFilter')) {
$('#classesTeacherFilter').addEventListener('change', e => { classSettings().teacherId = e.target.value; saveState(); renderClasses(); });
$('#classesPrevMonth').addEventListener('click', () => changeClassMonth(-1));
$('#classesNextMonth').addEventListener('click', () => changeClassMonth(1));
$('#classesPrevWeek').addEventListener('click', () => { const cs = classSettings(); cs.weekIndex = Math.max(0, Number(cs.weekIndex || 0) - 1); saveState(); renderClasses(); });
$('#classesNextWeek').addEventListener('click', () => { const cs = classSettings(); cs.weekIndex = Math.min(classWeeks().length - 1, Number(cs.weekIndex || 0) + 1); saveState(); renderClasses(); });
$('#classesDiary').addEventListener('click', e => {
const chip = e.target.closest('[data-lesson-edit]');
if (chip) { e.stopPropagation(); openClassLessonModal(chip.dataset.date, chip.dataset.time, chip.dataset.student); return; }
const slot = e.target.closest('[data-lesson-slot]');
if (!slot) return;
openClassLessonModal(slot.dataset.date, slot.dataset.time);
});
$('#classLessonForm')?.addEventListener('submit', saveClassLessonForm);
$('#classLessonDeleteBtn')?.addEventListener('click', deleteClassLessonRecord);
$('#classLessonModal')?.addEventListener('click', e => { if (e.target.id === 'classLessonModal') closeClassLessonModal(); });
}
$('#resetBtn')?.addEventListener('click', () => {
if (!confirm('Isso apagará alunos, professores cadastrados, aulas, disponibilidade, notas e registros. Planos e idiomas serão mantidos. Continuar?')) return;
state = createCleanState();
window.state = state;
saveState();
initTheme();
render();
showToast('Dados zerados.');
});
$('#exportFullDataBtn')?.addEventListener('click', exportFullData);
$('#importFullDataBtn')?.addEventListener('click', () => $('#importFullDataInput')?.click());
$('#importFullDataInput')?.addEventListener('change', e => {
const file = e.target.files?.[0];
if (!file) return;
if (!confirm('Importar este backup substituirá todos os dados atuais do sistema. Continuar?')) { e.target.value = ''; return; }
importFullDataFile(file);
e.target.value = '';
});
const selectedRows = { finances: new Set(), students: new Set(), teachers: new Set() };
window.selectedRows = selectedRows;
state.settings.tableSettings ||= {
officialStudents: { search: '', sortBy: 'name', sortDir: 'asc' },
finances: { sortBy: 'name', sortDir: 'asc' }
};
function statusRowClass(status) {
const normalized = String(status || '').toLowerCase();
if (normalized === 'pago') return 'status-row-pago';
if (normalized === 'atrasado') return 'status-row-atrasado';
return '';
}
function searchStudentHaystack(student) {
return [student.name, student.phone, student.email, student.status, normalizeLevel(student.englishLevel), getLanguage(student.languageId).name, getTeacher(student.teacherId)?.name, getPlan(student.planId).name, student.notes]
.map(v => String(v || '').toLowerCase()).join(' ');
}
function sortStudentsList(list, sortBy, sortDir) {
const dir = sortDir === 'desc' ? -1 : 1;
const getter = s => {
if (sortBy === 'code') return students().findIndex(x => x.id === s.id) + 1;
if (sortBy === 'status') return s.status || '';
if (sortBy === 'level') return normalizeLevel(s.englishLevel);
if (sortBy === 'language') return getLanguage(s.languageId).name;
if (sortBy === 'teacher') return getTeacher(s.teacherId)?.name || '';
if (sortBy === 'plan') return getPlan(s.planId).name;
if (sortBy === 'date') return s.startDate || '';
if (sortBy === 'value') return Number(s.value || 0);
return s.name || '';
};
return [...list].sort((a,b) => String(getter(a)).localeCompare(String(getter(b)), 'pt-BR', { numeric:true }) * dir);
}
const _v10FilteredStudents = filteredStudents;
filteredStudents = function() {
const list = _v10FilteredStudents();
const cfg = state.settings.tableSettings?.finances || { sortBy:'name', sortDir:'asc' };
return sortStudentsList(list, cfg.sortBy, cfg.sortDir);
};
const _v10BuildStudentRows = buildStudentRows;
buildStudentRows = function(list) {
let html = _v10BuildStudentRows(list);
html = html.replaceAll('<div class="finance-row" data-row-id=', '<div class="finance-row has-select" data-row-id=');
html = html.replace(/<div class="finance-row has-select" data-row-id="([^"]+)" style="--plan-color:([^"]+)" role="row"/g, (m,id,color) => {
const st = students().find(s => s.id === id);
return `<div class="finance-row has-select ${statusRowClass(st?.status)}" data-row-id="${id}" style="--plan-color:${color}" role="row"`;
});
html = html.replace(/(<div class="finance-row has-select[^>]*data-row-id="([^"]+)"[^>]*>)/g, (m,open,id) => `${open}<label class="sheet-select-cell"><input class="row-select" type="checkbox" data-sheet-row="${id}"></label>`);
return html;
};
function officialStudentsList() {
const cfg = state.settings.tableSettings.officialStudents;
const search = String(cfg.search || '').toLowerCase();
let list = students().filter(s => !search || searchStudentHaystack(s).includes(search));
return sortStudentsList(list, cfg.sortBy, cfg.sortDir);
}
renderStudentsOfficial = function() {
const container = $('#officialStudentsRows');
if (!container) return;
container.innerHTML = buildStudentRows(officialStudentsList());
enhanceSheet('students');
};
const _v10RenderTable = renderTable;
renderTable = function() {
_v10RenderTable();
enhanceSheet('finances');
};
function makeSheetToolbar(sheet) {
const existing = document.getElementById(`${sheet}SheetToolbar`);
if (existing) return existing;
const table = sheet === 'teachers' ? $('#teachersRows')?.closest('.finance-table') : (sheet === 'students' ? $('#officialStudentsRows')?.closest('.finance-table') : $('#studentsRows')?.closest('.finance-table'));
if (!table) return null;
const toolbar = document.createElement('div');
toolbar.className = 'sheet-toolbar';
toolbar.id = `${sheet}SheetToolbar`;
const isStudent = sheet === 'students';
const isFinance = sheet === 'finances';
const sortOptions = isStudent || isFinance ? `
<option value="name">Ordem alfabética</option><option value="code">Código</option><option value="status">Status</option><option value="level">Nível</option><option value="language">Idioma</option><option value="teacher">Professor</option><option value="plan">Plano</option><option value="date">Data de entrada</option>${currentUser?.role === 'admin' ? '<option value="value">Valor</option>' : ''}` : `
<option value="name">Ordem alfabética</option><option value="level">Nível</option><option value="languageId">Idioma</option><option value="phone">WhatsApp</option><option value="trialClasses">Aulas experimentais</option>`;
const searchValue = isStudent ? state.settings.tableSettings.officialStudents.search : '';
toolbar.innerHTML = `
<div class="sheet-toolbar-left">
${isStudent ? `<input class="field search" id="officialStudentSearch" placeholder="Buscar aluno, status, idioma, nível, professor ou plano..." value="${escapeHtml(searchValue)}">` : ''}
<select class="field" data-sheet-sort="${sheet}">${sortOptions}</select><button class="btn btn-ghost" type="button" data-sheet-dir="${sheet}"><i class="ri-arrow-up-down-line"></i> Crescente</button></div><div class="sheet-toolbar-right"><div class="bulk-actions" id="${sheet}BulkActions"><span class="bulk-count" id="${sheet}BulkCount">0 selecionado(s)</span>
${isStudent || isFinance ? `<select class="field" data-bulk-status="${sheet}"><option value="">Alterar status</option>${statuses.map(x=>`<option value="${x}">${x}</option>`).join('')}</select>` : ''}
${isStudent || isFinance ? `<select class="field" data-bulk-level="${sheet}"><option value="">Alterar nível</option>${teacherLevels.map(x=>`<option value="${x}">${x}</option>`).join('')}</select>` : ''}
${sheet === 'teachers' ? `<select class="field" data-bulk-teacher-level="teachers"><option value="">Alterar nível</option>${teacherLevels.map(x=>`<option value="${x}">${x}</option>`).join('')}</select><select class="field" data-bulk-teacher-language="teachers"><option value="">Alterar idioma</option>${languages().map(l=>`<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('')}</select>` : ''}
<button class="btn btn-danger bulk-delete-btn" type="button" data-bulk-delete="${sheet}"><i class="ri-delete-bin-line"></i> Excluir</button></div></div>`;
table.parentNode.insertBefore(toolbar, table);
return toolbar;
}
function enhanceSheet(sheet) {
const rowsEl = sheet === 'teachers' ? $('#teachersRows') : sheet === 'students' ? $('#officialStudentsRows') : $('#studentsRows');
if (!rowsEl) return;
const head = rowsEl.previousElementSibling;
if (head && !head.querySelector('.head-select')) {
head.classList.add('has-select');
head.insertAdjacentHTML('afterbegin', `<label class="sheet-select-cell"><input class="head-select" type="checkbox" data-sheet-head="${sheet}"></label>`);
}
if (sheet === 'teachers') {
rowsEl.querySelectorAll('.teacher-row').forEach(row => {
if (row.querySelector('.row-select')) return;
const id = row.dataset.teacherRowId;
row.classList.add('has-select');
row.insertAdjacentHTML('afterbegin', `<label class="sheet-select-cell"><input class="row-select" type="checkbox" data-sheet-row="${id}"></label>`);
});
}
makeSheetToolbar(sheet);
updateBulkUI(sheet);
rowsEl.querySelectorAll('.row-select').forEach(cb => { cb.checked = selectedRows[sheet]?.has(cb.dataset.sheetRow); });
const headCb = head?.querySelector('.head-select');
if (headCb) {
const cbs = [...rowsEl.querySelectorAll('.row-select')];
headCb.checked = cbs.length > 0 && cbs.every(cb => cb.checked);
}
const toolbar = $(`#${sheet}SheetToolbar`);
if (toolbar) {
const cfg = sheet === 'students' ? state.settings.tableSettings.officialStudents : sheet === 'finances' ? state.settings.tableSettings.finances : teacherFilters();
const sort = toolbar.querySelector(`[data-sheet-sort="${sheet}"]`);
const dir = toolbar.querySelector(`[data-sheet-dir="${sheet}"]`);
if (sort) sort.value = cfg.sortBy || 'name';
if (dir) dir.innerHTML = `<i class="ri-arrow-up-down-line"></i> ${cfg.sortDir === 'desc' ? 'Decrescente' : 'Crescente'}`;
}
}
function updateBulkUI(sheet) {
const bar = $(`#${sheet}BulkActions`);
const count = $(`#${sheet}BulkCount`);
if (!bar || !count) return;
const n = selectedRows[sheet]?.size || 0;
bar.classList.toggle('active', n > 0);
count.textContent = `${n} selecionado(s)`;
}
function handleSheetToolbarEvents(e) {
const head = e.target.closest('[data-sheet-head]');
if (head) {
const sheet = head.dataset.sheetHead;
const rowsEl = sheet === 'teachers' ? $('#teachersRows') : sheet === 'students' ? $('#officialStudentsRows') : $('#studentsRows');
rowsEl.querySelectorAll('.row-select').forEach(cb => { cb.checked = head.checked; head.checked ? selectedRows[sheet].add(cb.dataset.sheetRow) : selectedRows[sheet].delete(cb.dataset.sheetRow); });
updateBulkUI(sheet); return;
}
const row = e.target.closest('[data-sheet-row]');
if (row) {
const wrap = row.closest('#teachersRows,#officialStudentsRows,#studentsRows');
const sheet = wrap?.id === 'teachersRows' ? 'teachers' : wrap?.id === 'officialStudentsRows' ? 'students' : 'finances';
row.checked ? selectedRows[sheet].add(row.dataset.sheetRow) : selectedRows[sheet].delete(row.dataset.sheetRow);
updateBulkUI(sheet); return;
}
const sort = e.target.closest('[data-sheet-sort]');
if (sort) {
const sheet = sort.dataset.sheetSort;
if (sheet === 'students') state.settings.tableSettings.officialStudents.sortBy = sort.value;
else if (sheet === 'finances') state.settings.tableSettings.finances.sortBy = sort.value;
else teacherFilters().sortBy = sort.value;
saveState(); render(); return;
}
const dir = e.target.closest('[data-sheet-dir]');
if (dir) {
const sheet = dir.dataset.sheetDir;
const cfg = sheet === 'students' ? state.settings.tableSettings.officialStudents : sheet === 'finances' ? state.settings.tableSettings.finances : teacherFilters();
cfg.sortDir = cfg.sortDir === 'desc' ? 'asc' : 'desc';
saveState(); render(); return;
}
const bulkStatus = e.target.closest('[data-bulk-status]');
if (bulkStatus && bulkStatus.value) { bulkUpdateStudents(bulkStatus.dataset.bulkStatus, 'status', bulkStatus.value); bulkStatus.value=''; return; }
const bulkLevel = e.target.closest('[data-bulk-level]');
if (bulkLevel && bulkLevel.value) { bulkUpdateStudents(bulkLevel.dataset.bulkLevel, 'englishLevel', bulkLevel.value); bulkLevel.value=''; return; }
const bulkTeacherLevel = e.target.closest('[data-bulk-teacher-level]');
if (bulkTeacherLevel && bulkTeacherLevel.value) { bulkUpdateTeachers('level', bulkTeacherLevel.value); bulkTeacherLevel.value=''; return; }
const bulkTeacherLanguage = e.target.closest('[data-bulk-teacher-language]');
if (bulkTeacherLanguage && bulkTeacherLanguage.value) { bulkUpdateTeachers('languageId', bulkTeacherLanguage.value); bulkTeacherLanguage.value=''; return; }
const bulkDelete = e.target.closest('[data-bulk-delete]');
if (bulkDelete) { bulkDeleteSelected(bulkDelete.dataset.bulkDelete); return; }
}
function bulkUpdateStudents(sheet, field, value) {
const ids = selectedRows[sheet] || new Set();
students().forEach(s => {
if (!ids.has(s.id)) return;
if (currentUser?.role === 'teacher' && s.teacherId !== currentUser.teacherId) return;
if (field === 'englishLevel') {
s.englishLevel = normalizeLevel(value);
const compatible = compatibleTeachersForStudent(s);
if (!compatible.some(t => t.id === s.teacherId)) s.teacherId = compatible[0]?.id || '';
} else s[field] = value;
});
selectedRows[sheet].clear(); saveState(); render(); showToast('Registros atualizados.');
}
function bulkUpdateTeachers(field, value) {
if (currentUser?.role !== 'admin') return;
const ids = selectedRows.teachers || new Set();
teachers().forEach(t => { if (ids.has(t.id)) t[field] = field === 'level' ? normalizeLevel(value) : value; });
selectedRows.teachers.clear(); saveState(); render(); showToast('Professores atualizados.');
}
function bulkDeleteSelected(sheet) {
const ids = selectedRows[sheet] || new Set();
if (!ids.size) { showToast('Nenhum registro selecionado.'); return; }
if (!confirm(`Excluir ${ids.size} registro(s) selecionado(s)?`)) return;
if (sheet === 'teachers') {
if (currentUser?.role !== 'admin') return;
const protectedIds = new Set();
const removedIds = new Set([...ids].filter(id => !protectedIds.has(id)));
state.teachers = teachers().filter(t => !removedIds.has(t.id));
students().forEach(s => { if (removedIds.has(s.teacherId)) s.teacherId =  ''; });
Object.keys(state.lessons || {}).forEach(key => { const [teacherId] = key.split('|'); if (removedIds.has(teacherId)) delete state.lessons[key]; });
Object.keys(state.availability || {}).forEach(id => { if (removedIds.has(id)) delete state.availability[id]; });
} else {
const monthKey = currentMonthKey();
const monthData = state.months?.[monthKey];
if (monthData?.students) {
monthData.students = monthData.students.filter(s => {
if (!ids.has(s.id)) return true;
if (currentUser?.role === 'teacher' && s.teacherId !== currentUser.teacherId) return true;
return false;
});
}
Object.keys(state.lessons || {}).forEach(key => { const [, studentId] = key.split('|'); if (ids.has(studentId)) delete state.lessons[key]; });
Object.keys(state.teacherStudentNotes || {}).forEach(teacherId => { ids.forEach(studentId => { if (state.teacherStudentNotes[teacherId]) delete state.teacherStudentNotes[teacherId][studentId]; }); });
}
selectedRows[sheet].clear();
saveState();
render();
showToast('Registro(s) excluído(s).');
}
function teacherLessonEntries(teacherId) {
return Object.entries(state.lessons || {}).map(([key, rec]) => {
const [tId, studentId, date, time] = key.split('|');
return { key, teacherId:tId, studentId, date, time, status:rec.status || '', note:rec.note || '', link:rec.link || '' };
}).filter(e => e.teacherId === teacherId).sort((a,b)=>(b.date + b.time).localeCompare(a.date + a.time));
}
function openTeacherPanelModal(teacherId) {
const teacher = getTeacher(teacherId);
if (!teacher) return;
const linked = students().filter(s => s.teacherId === teacherId && !['Cancelado'].includes(s.status));
const entries = teacherLessonEntries(teacherId);
const month = currentMonthKey();
const monthEntries = entries.filter(e => e.date?.startsWith(month));
const done = monthEntries.filter(e => e.status === 'Reposição - Feita').length;
const pending = monthEntries.filter(e => e.status === 'Falta • Aula Pendente').length;
const absences = monthEntries.filter(e => ['Falta - Aula','Reposição - Perdida'].includes(e.status)).length;
$('#teacherPanelTitle').textContent = `Painel de aulas • ${teacher.name}`;
$('#teacherPanelSummary').innerHTML = `
<div class="teacher-panel-kpi"><span>Alunos vinculados</span><strong>${linked.length}</strong></div><div class="teacher-panel-kpi"><span>Aulas no mês</span><strong>${monthEntries.length}</strong></div><div class="teacher-panel-kpi"><span>Realizadas</span><strong>${done}</strong></div><div class="teacher-panel-kpi"><span>Pendências/faltas</span><strong>${pending + absences}</strong></div>`;
$('#teacherPanelLessons').innerHTML = entries.length ? entries.slice(0, 80).map(e => {
const student = getStudent(e.studentId);
const st = lessonStatuses.find(x => x.value === e.status);
const dateLabel = e.date ? e.date.split('-').reverse().join('/') : '-';
return `<div class="teacher-panel-lesson"><div><small>Data</small><br>${dateLabel} • ${escapeHtml(e.time || '-')}</div><div><small>Aluno</small><br>${escapeHtml(student?.name || 'Aluno removido')}</div><span class="status-badge-soft" style="border-color:${st?.color || 'var(--border)'};color:${st?.color || 'var(--muted)'}">${escapeHtml(e.status || 'Sem status')}</span><div title="${escapeHtml(e.note || '')}"><small>Notas</small><br>${escapeHtml(e.note || 'Sem notas')}</div><div>${e.link ? `<a class="icon-btn" href="${escapeHtml(e.link)}" target="_blank" rel="noopener" title="Abrir aula"><i class="ri-external-link-line"></i></a>` : ''}</div></div>`;
}).join('') : '<div class="placeholder">Nenhuma aula registrada para este professor.</div>';
$('#teacherPanelModal').classList.add('active');
}
function closeTeacherPanelModal() { $('#teacherPanelModal')?.classList.remove('active'); }
document.addEventListener('change', handleSheetToolbarEvents);
document.addEventListener('input', e => {
if (e.target?.id === 'officialStudentSearch') {
state.settings.tableSettings.officialStudents.search = e.target.value;
saveState(); renderStudentsOfficial();
}
});
const _v10RenderTeachersTable = renderTeachersTable;
renderTeachersTable = function() { _v10RenderTeachersTable(); enhanceSheet('teachers'); };
const _v10RenderTeacherDashboard = renderTeacherDashboard;
renderTeacherDashboard = function() {
if (!$('#teacherDashboardStudents')) return;
const teacherId = currentUser?.role === 'teacher' ? currentUser.teacherId : '';
const list = teacherDashboardStudents();
const month = currentMonthKey();
const entries = Object.entries(state.lessons || {}).map(([key, rec]) => { const [tId, studentId, date, time] = key.split('|'); return { teacherId:tId, studentId, date, time, status:rec.status, note:rec.note, link:rec.link||'' }; }).filter(e => e.teacherId === teacherId && e.date?.startsWith(month));
const today = dateKey(new Date());
const upcoming = entries.filter(e => e.date >= today).length;
const done = entries.filter(e => ['Presença','Reposição - Feita'].includes(e.status)).length;
const miss = entries.filter(e => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(e.status)).length;
$('#dashStudentsTotal').textContent = list.length;
$('#dashUpcomingLessons').textContent = upcoming;
$('#dashMonthLessons').textContent = entries.length;
$('#dashPresenceRate').textContent = done + miss ? `${Math.round(done/(done+miss)*100)}%` : '0%';
const statusItems = lessonStatuses.filter(s => s.value).map(st => ({ label: st.label, value: entries.filter(e => e.status === st.value).length, color: st.color })).filter(x=>x.value);
renderRevenueBars('#dashboardLessonStatusChart', statusItems, v => `${v}`);
const presenceItems = list.map(s => {
const e = entries.filter(x => x.studentId === s.id);
const ok = e.filter(x => x.status === 'Reposição - Feita').length;
const bad = e.filter(x => ['Falta - Aula','Falta • Aula Pendente','Reposição - Perdida'].includes(x.status)).length;
const rate = ok + bad ? Math.round(ok/(ok+bad)*100) : 0;
return { label: s.name, value: rate, color: rate >= 80 ? '#12B76A' : rate >= 50 ? '#F79009' : '#64748B' };
}).sort((a,b)=>b.value-a.value).slice(0,8);
renderRevenueBars('#dashboardPresenceByStudent', presenceItems, v => `${v}%`);
$('#teacherDashboardStudents').innerHTML = list.length ? `
<div class="teacher-dashboard-row head"><span>Aluno</span><span>Contato</span><span>Nível</span><span>Idioma</span><span>Próxima aula</span></div>
${list.map(s => {
const lang = getLanguage(s.languageId);
const studentEntries = entries.filter(e => e.studentId === s.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
const next = studentEntries.find(e => e.date >= today);
const nextText = next ? `${next.date.split('-').reverse().join('/')} ${next.time}` : 'Sem agenda';
return `<div class="teacher-dashboard-row"><strong>${escapeHtml(s.name)}</strong><span>${escapeHtml(s.phone || 'Sem contato')}</span><span class="status-badge-soft">${escapeHtml(normalizeLevel(s.englishLevel))}</span><span class="status-badge-soft" style="border-color:${lang.color};color:${lang.color}">${escapeHtml(lang.name)}</span><span>${escapeHtml(nextText)}</span></div>`;
}).join('')}` : '<div class="placeholder">Nenhum aluno vinculado neste mês.</div>';
};
const _v10ApplyAuthMode = applyAuthMode;
applyAuthMode = function() {
_v10ApplyAuthMode();
document.querySelectorAll('.nav-group-label').forEach(label => {
let node = label.nextElementSibling, hasVisible = false;
while (node && !node.classList?.contains('nav-group-label')) {
if (node.matches?.('button[data-page]') && getComputedStyle(node).display !== 'none') hasVisible = true;
node = node.nextElementSibling;
}
label.classList.toggle('hide-empty-group', !hasVisible);
});
};
function openPasswordModal(targetTeacherId = '') {
const ownTeacherId = currentUser?.teacherId || '';
const isAdminReset = currentUser?.role === 'admin' && targetTeacherId;
$('#passwordTargetTeacherId').value = isAdminReset ? targetTeacherId : ownTeacherId;
$('#passwordModalTitle').textContent = isAdminReset ? 'Redefinir senha do professor' : 'Alterar minha senha';
$('#currentPasswordGroup').style.display = isAdminReset ? 'none' : '';
$('#passwordForm').reset();
$('#passwordModal').classList.add('active');
setTimeout(() => (isAdminReset ? $('#newPasswordInput') : $('#currentPasswordInput'))?.focus(), 0);
}
function closePasswordModal() { $('#passwordModal')?.classList.remove('active'); }
function savePasswordForm(e) {
e.preventDefault();
if (typeof window.savePasswordForm === 'function' && window.savePasswordForm !== savePasswordForm) return window.savePasswordForm(e);
alert('Módulo de senha ainda não carregado. Recarregue a página.');
return false;
}


// Inicializacao segura com protecao de erro
try {
    const initApp = function() {
        // Event listeners com verificacao de existencia
        const changePassBtn = $('#changePasswordBtn');
        if (changePassBtn) changePassBtn.addEventListener('click', () => openPasswordModal());

        const passForm = $('#passwordForm');
        if (passForm) passForm.addEventListener('submit', savePasswordForm);

        const passModal = $('#passwordModal');
        if (passModal) passModal.addEventListener('click', e => { if (e.target.id === 'passwordModal') closePasswordModal(); });

        const teacherPanel = $('#teacherPanelModal');
        if (teacherPanel) teacherPanel.addEventListener('click', e => { if (e.target.id === 'teacherPanelModal') closeTeacherPanelModal(); });

        const dashNewLesson = $('#dashboardNewLessonBtn');
        if (dashNewLesson) dashNewLesson.addEventListener('click', openNewLessonModal);

        initTheme();
        render();
        startRealtimeSync();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
} catch (initErr) {
    console.error('[EWK Init Error]', initErr);
}
