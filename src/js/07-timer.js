/* ════════ timer di spegnimento ════════ */
let sleepAt = 0, sleepTimer = null, sleepTick = null;
function setSleep(min) {
  clearTimeout(sleepTimer); clearInterval(sleepTick);
  sleepAt = min ? Date.now() + min * 60000 : 0;
  $('#pSleep').classList.toggle('active', !!min);
  if (min) {
    sleepTimer = setTimeout(sleepCheck, min * 60000 + 50);
    sleepTick = setInterval(() => { sleepCheck(); sleepText(); }, 20000);
  }
  sleepText();
}
/* in background il sistema può rallentare i timer: al ritorno si controlla la scadenza assoluta */
function sleepCheck() { if (sleepAt && Date.now() >= sleepAt) { stop(); setSleep(0); toast('Timer scaduto: radio spenta.'); } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sleepCheck(); });
function sleepText() {
  const left = sleepAt ? Math.max(1, Math.round((sleepAt - Date.now()) / 60000)) : 0;
  $('#sleepNow').textContent = left ? 'La radio si spegnerà tra circa ' + left + ' min.' : 'La radio si ferma da sola allo scadere del tempo.';
  $('#pSleep').setAttribute('aria-label', left ? 'Timer di spegnimento: ' + left + ' minuti rimasti' : 'Timer di spegnimento');
}

