/*
 * English With Kal — Comportamento do seletor mensal.
 * Arquivo extraído da versão monolítica e carregado como script clássico para manter compatibilidade entre funções globais.
 */
(function(){
const popup = document.getElementById('monthPopup');
const display = document.getElementById('monthDisplay');
const nav = popup?.closest('.month-nav');
if (!popup || !display || !nav) return;
function closeMonthPopover(){
popup.classList.remove('active');
nav.classList.remove('month-open');
document.body.classList.remove('month-popover-open');
}
function openMonthPopover(){
if (document.body.classList.contains('availability-page')) return closeMonthPopover();
popup.classList.add('active');
nav.classList.add('month-open');
document.body.classList.add('month-popover-open');
}
const oldToggle = display.onclick;
display.addEventListener('click', function(e){
setTimeout(function(){
if (popup.classList.contains('active')) openMonthPopover();
else closeMonthPopover();
}, 0);
}, true);
document.addEventListener('click', function(e){
if (!e.target.closest('.month-nav')) closeMonthPopover();
}, true);
document.addEventListener('keydown', function(e){
if (e.key === 'Escape') closeMonthPopover();
});
document.querySelectorAll('.nav button[data-page], .month-option, #todayBtn, #prevMonth, #nextMonth').forEach(function(el){
el.addEventListener('click', function(){ setTimeout(closeMonthPopover, 0); });
});
const _openPageV17 = window.openPage;
if (typeof _openPageV17 === 'function') {
window.openPage = function(page){
closeMonthPopover();
const result = _openPageV17.apply(this, arguments);
closeMonthPopover();
return result;
};
}
closeMonthPopover();
})();
