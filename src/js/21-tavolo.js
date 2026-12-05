/* ════════ radio da tavolo ════════ */
/* Schermo intero con orologio, nome grande, stato, volume e le 6 memorie del banco scelto.
   Stili: tavolo (anni '70/'80), comodino (ambra attenuata, orologio grande), auto (tasti enormi, alto contrasto).
   Tastiera/telecomando: ←/→ radio precedente/successiva, tasti multimediali, 1–6 memorie; Tab per spostarsi tra i tasti.
   Lo schermo resta acceso solo se lo chiedi (Screen Wake Lock), e si rilascia all'uscita. */
let deskBank = prefs.deskBank && BANK_KEYS.includes(prefs.deskBank) ? prefs.deskBank : 'A';
let deskClock = 0, wakeLock = null, wantWake = false, deskFor = null;
function openDesk() {
  const d = $('#dlgDesk');
  d.dataset.v = prefs.desk || 'tavolo';
  d.querySelectorAll('.dk-var button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.dataset.v)));
  buildDeskBanks();
  openDialog(d);
  tick(); clearInterval(deskClock); deskClock = setInterval(tick, 1000);
  updateDesk();
  $('#dkToggle').focus();
}
function tick() {
  const n = new Date();
  $('#dkTime').textContent = n.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  $('#dkDate').textContent = n.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
}
function buildDeskBanks() {
  const seg = $('#dlgDesk .dk-bank');
  seg.replaceChildren(...BANK_KEYS.map(k => {
    const b = el('button', null, k); b.type = 'button'; b.setAttribute('aria-pressed', String(k === deskBank));
    b.setAttribute('aria-label', 'Banco ' + k);
    b.onclick = () => { deskBank = k; prefs.deskBank = k; savePrefs(); buildDeskBanks(); };
    return b;
  }));
  const box = $('#dkSlots');
  box.replaceChildren(...banks[deskBank].map((s, i) => {
    const b = el('button', 'dk-slot' + (s && current && s.stationuuid === current.stationuuid ? ' on' : ''));
    b.type = 'button';
    b.append(el('b', null, String(i + 1)), el('span', null, s ? s.name : (current ? '+ Memorizza' : '—')));
    b.disabled = !s && !current;
    b.setAttribute('aria-label', 'Memoria ' + (i + 1) + (s ? ': ' + s.name + '. Tieni premuto per sostituirla con la radio in ascolto' : current ? ', vuota: tocca per memorizzare ' + current.name : ', vuota'));
    // tocco: ascolta (o memorizza se vuota); pressione lunga: sostituisce con la radio in ascolto
    let hold = 0, held = false;
    b.addEventListener('pointerdown', () => { held = false; clearTimeout(hold); if (s && current) hold = setTimeout(() => { held = true; deskStore(i); }, 650); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => clearTimeout(hold)));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.onclick = () => { if (held) return; if (s) deskSlot(i); else deskStore(i); };
    return b;
  }));
}
function deskStore(i) {
  if (!current || mode !== 'live') return toast('Sintonizza prima una radio da memorizzare.');
  storeInBank(current, deskBank, i);
  if (navigator.vibrate) navigator.vibrate(30);
  buildDeskBanks(); updateDesk();
}
function deskSlot(i) {
  const s = banks[deskBank][i];
  if (s) play(s, banks[deskBank].filter(Boolean));
}
function updateDesk() {
  const d = $('#dlgDesk');
  if (!d || !d.open) return;
  const cid = current ? current.stationuuid : '';
  if (cid !== deskFor) { deskFor = cid; buildDeskBanks(); }   // le memorie vuote diventano «+ Memorizza» appena c'è una radio
  const name = mode === 'pod' && curEp ? curEp.title : current ? current.name : 'Nessuna radio';
  $('#dkName').textContent = name;
  $('#dkStatus').textContent = $('#pStatus').textContent;
  const active = mode === 'pod' ? !audio.paused : (wantPlaying || $('#player').classList.contains('playing'));
  $('#dkToggle').textContent = active ? '⏸' : '▶';
  $('#dkToggle').setAttribute('aria-label', active ? 'Pausa' : 'Riproduci');
  $('#dkVol').value = audio.volume;
  // ago della scala: posizione stabile per stazione, come una frequenza
  const id = current ? current.stationuuid : '';
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  $('#dkNeedle').style.left = (8 + (h % 840) / 10) + '%';
  d.querySelectorAll('.dk-slot').forEach((b, i) => { const s = banks[deskBank][i]; b.classList.toggle('on', !!(s && current && s.stationuuid === current.stationuuid)); });
}
async function setWake(on) {
  wantWake = on;
  $('#dkWake').setAttribute('aria-pressed', String(on));
  if (!on) { if (wakeLock) { try { await wakeLock.release(); } catch (e) { /* già rilasciato */ } } wakeLock = null; return; }
  if (!('wakeLock' in navigator)) { wantWake = false; $('#dkWake').setAttribute('aria-pressed', 'false'); return toast('Questo browser non può tenere acceso lo schermo.'); }
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
  catch (e) { wantWake = false; $('#dkWake').setAttribute('aria-pressed', 'false'); toast('Schermo acceso non concesso.'); }
}
document.addEventListener('visibilitychange', () => { if (wantWake && document.visibilityState === 'visible' && !wakeLock && $('#dlgDesk').open) setWake(true); });
$('#dlgDesk').addEventListener('close', () => { clearInterval(deskClock); setWake(false); });
$('#dkClose').addEventListener('click', () => closeDialog($('#dlgDesk')));
$('#dkWake').addEventListener('click', () => setWake(!wantWake));
$('#dkToggle').addEventListener('click', () => toggle());
$('#dkPrev').addEventListener('click', () => step(-1));
$('#dkNext').addEventListener('click', () => step(1));
$('#dkVol').addEventListener('input', e => { audio.volume = Number(e.target.value); $('#vol').value = audio.volume; prefs.vol = audio.volume; savePrefs(); });
$('#dlgDesk').querySelectorAll('.dk-var button').forEach(b => b.addEventListener('click', () => {
  prefs.desk = b.dataset.v; savePrefs();
  $('#dlgDesk').dataset.v = b.dataset.v;
  $('#dlgDesk').querySelectorAll('.dk-var button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
$('#dlgDesk').addEventListener('keydown', e => {
  if (e.target.matches('input[type=range]') && /Arrow/.test(e.key)) return;
  if (/^[1-6]$/.test(e.key)) { deskSlot(Number(e.key) - 1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && !e.target.closest('.dk-ctl,.dk-slots,.seg')) { step(-1); e.preventDefault(); }
  else if (e.key === 'ArrowRight' && !e.target.closest('.dk-ctl,.dk-slots,.seg')) { step(1); e.preventDefault(); }
  else if (e.key === 'MediaPlayPause') { toggle(); e.preventDefault(); }
  else if (e.key === 'MediaTrackNext') { step(1); e.preventDefault(); }
  else if (e.key === 'MediaTrackPrevious') { step(-1); e.preventDefault(); }
});
