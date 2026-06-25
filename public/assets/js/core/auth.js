/*
 * English With Kal — Autenticacao via API PHP e sessao do servidor.
 * Arquivo extraido da versao monolitica e carregado como script classico para manter compatibilidade entre funcoes globais.
 */
(function(){
 'use strict';
 const API_ENDPOINT_SECURE = './api.php';
 const AUTH_KEY_SECURE = 'ewk_auth_session_v2';
 const $s = (selector) => document.querySelector(selector);

 async function apiSecure(action, payload = {}) {
 const res = await fetch(API_ENDPOINT_SECURE, {
 method: 'POST',
 credentials: 'same-origin',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({ action, ...payload })
 });
 const data = await res.json().catch(() => ({}));
 if (!res.ok || data.ok === false) throw new Error(data.error || 'Falha na API');
 return data;
 }

 window.ewkApi = apiSecure;

 function setSession(user) {
 const session = user ? {
 role: user.role === 'admin' ? 'admin' : 'teacher',
 teacherId: user.teacherId || '',
 name: user.name || (user.role === 'admin' ? 'Admin' : 'Professor'),
 accessRole: user.role === 'admin' ? 'admin' : 'teacher'
 } : null;
 if (session) {
 sessionStorage.setItem(AUTH_KEY_SECURE, JSON.stringify(session));
 window.currentUser = session;
 } else {
 sessionStorage.removeItem(AUTH_KEY_SECURE);
 window.currentUser = null;
 }
 return session;
 }

 function applySecureAuthUI() {
 const session = (() => { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY_SECURE) || 'null'); } catch { return null; } })();
 const logged = !!session;
 const loginScreen = $s('#loginScreen');
 if (loginScreen) {
 loginScreen.classList.toggle('hidden', logged);
 loginScreen.style.display = logged ? 'none' : '';
 loginScreen.style.pointerEvents = logged ? 'none' : '';
 }
 $s('#appShell')?.classList.toggle('hidden', !logged);
 document.body.classList.toggle('auth-locked', !logged);
 document.body.classList.toggle('admin-mode', session?.role === 'admin');
 document.body.classList.toggle('teacher-mode', session?.role === 'teacher');
 if (logged) {
 if ($s('#sidebarUserName')) $s('#sidebarUserName').textContent = session.name || 'Usuario';
 if ($s('#sidebarUserRole')) $s('#sidebarUserRole').textContent = session.role === 'admin' ? 'Admin' : 'Professor';
 if ($s('#sidebarUserAvatar')) $s('#sidebarUserAvatar').textContent = (session.name || 'U').trim().slice(0,1).toUpperCase();
 }
 }

 window.handleLogin = async function(e) {
 e?.preventDefault?.();
 e?.stopImmediatePropagation?.();
 const user = String($s('#loginUser')?.value || '').trim();
 const password = String($s('#loginPass')?.value || '');
 const errorBox = $s('#loginError');
 if (errorBox) errorBox.classList.remove('show');
 try {
 const response = await apiSecure('login', { username: user, password });
 setSession(response.user);
 if ($s('#loginPass')) $s('#loginPass').value = '';
 applySecureAuthUI();
 if (typeof window.syncStateFromServer === 'function') window.syncStateFromServer(true);
 if (typeof window.openPage === 'function') window.openPage(response.user?.role === 'admin' ? 'finances' : 'classes');
 if (typeof window.render === 'function') window.render();
 } catch (err) {
 if (errorBox) errorBox.classList.add('show');
 console.warn('Login recusado pelo servidor:', err.message);
 }
 return false;
 };

 window.logout = async function(){
 try { await apiSecure('logout'); } catch(e) {}
 setSession(null);
 try { sessionStorage.removeItem('ewk_auth_session_v2'); } catch(e) {}
 window.currentUser = null;
 applySecureAuthUI();
 const loginUser = document.querySelector('#loginUser');
 if (loginUser) loginUser.focus();
 };

 window.applyAuthMode = applySecureAuthUI;

 // Toggle de visibilidade de senha no login
 function bindPasswordToggle() {
 const toggleBtn = $s('#toggleLoginPass');
 const passInput = $s('#loginPass');
 const icon = $s('#toggleLoginPassIcon');
 if (!toggleBtn || !passInput || !icon) return;

 toggleBtn.addEventListener('click', function() {
 const isPassword = passInput.type === 'password';
 passInput.type = isPassword ? 'text' : 'password';
 icon.className = isPassword ? 'ri-eye-off-line' : 'ri-eye-line';
 toggleBtn.title = isPassword ? 'Ocultar senha' : 'Mostrar senha';
 });
 }

 function bindSecureLogin() {
 const form = $s('#loginForm');
 if (form) form.onsubmit = window.handleLogin;
 const logoutButtons = document.querySelectorAll('#logoutBtn, [onclick="logout()"], .logout-btn');
 logoutButtons.forEach(btn => {
 btn.onclick = window.logout;
 btn.addEventListener('click', function(ev){ ev.preventDefault(); ev.stopImmediatePropagation(); window.logout(); }, true);
 });
 bindPasswordToggle();
 apiSecure('me').then(r => { if (r.user) setSession(r.user); else setSession(null); applySecureAuthUI(); if (r.user && typeof window.syncStateFromServer === 'function') window.syncStateFromServer(true); }).catch(() => { setSession(null); applySecureAuthUI(); });
 }

 window.savePasswordForm = async function(e) {
 e?.preventDefault?.();
 const targetId = String($s('#passwordTargetTeacherId')?.value || '').trim();
 const next = String($s('#newPasswordInput')?.value || '');
 const confirm = String($s('#confirmPasswordInput')?.value || '');
 if (next.length < 6) { alert('A nova senha precisa ter pelo menos 6 caracteres.'); return false; }
 if (next !== confirm) { alert('A confirmacao da senha nao confere.'); return false; }
 try {
 await apiSecure('users.change_password', { teacherId: targetId, password: next });
 if (typeof window.closePasswordModal === 'function') window.closePasswordModal();
 if (typeof window.showToast === 'function') window.showToast('Senha atualizada com seguranca.');
 } catch (err) {
 alert(err.message || 'Nao foi possivel alterar a senha.');
 }
 return false;
 };

 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSecureLogin);
 else bindSecureLogin();
})();