/* ════════ player grande ════════ */
/* Si apre toccando il nome nel player in basso. Per la diretta: stato, radio precedente/successiva, azioni;
   per le puntate: barra di avanzamento, −15 s / +30 s, velocità. */
const fmtTime = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

function openFull() {
  if (!current && !curEp) return;
  buildFull();
  openDialog($('#dlgPlayer'));
}
function fpButton(label, fn) { const b = el('button', 'btn small', label); b.type = 'button'; b.addEventListener('click', fn); return b; }
function buildFull() {
  const art = $('#fpArt');
  if (mode === 'pod' && curEp) {
    $('#fpKind').textContent = 'Podcast';
    art.replaceChildren(artNode(curEp.art, curEp.title));
    $('#fpTitle').textContent = curEp.title;
    $('#fpSub').textContent = curEp.show;
    $('#fpSeekBox').hidden = false;
    $('#fpBackLbl').textContent = '−15'; $('#fpBack').setAttribute('aria-label', 'Indietro di 15 secondi');
    $('#fpFwdLbl').textContent = '+30'; $('#fpFwd').setAttribute('aria-label', 'Avanti di 30 secondi');
    $('#fpActions').replaceChildren(
      fpButton('Velocità ' + rateLabel(audio.playbackRate), e => { cycleRate(); e.target.textContent = 'Velocità ' + rateLabel(audio.playbackRate); }),
      fpButton('Tutte le puntate', () => { const id = curEp.showId; closeDialog($('#dlgPlayer')); afterBack(() => openShowById(id)); }),
      fpButton('Timer', () => { sleepText(); openDialog($('#dlgSleep')); }));
  } else if (current) {
    $('#fpKind').textContent = 'In diretta';
    art.replaceChildren(logoNode(current));
    $('#fpTitle').textContent = current.name;
    const place = [current.state, countryName(current.countrycode, current.country)].filter(Boolean).join(', ');
    $('#fpSub').textContent = (flag(current.countrycode) + ' ' + place).trim() + (current.bitrate ? ' · ' + current.bitrate + ' kbps ≈ ' + mbHour(current.bitrate) + ' MB/ora' : '');
    $('#fpSeekBox').hidden = true;
    $('#fpBackLbl').textContent = '⏮'; $('#fpBack').setAttribute('aria-label', 'Radio precedente');
    $('#fpFwdLbl').textContent = '⏭'; $('#fpFwd').setAttribute('aria-label', 'Radio successiva');
    const acts = [
      fpButton('📍 Sul mappamondo', () => { closeDialog($('#dlgPlayer')); showOnMap(current); }),
      fpButton('♪ Che brano è?', () => $('#pSong').click()),
      fpButton('🎙 Podcast', () => { closeDialog($('#dlgPlayer')); afterBack(() => podcastsForStation(current)); }),
      fpButton('☾ Timer', () => { sleepText(); openDialog($('#dlgSleep')); })];
    if (typeof openDesk === 'function') acts.push(fpButton('🕰 Radio da tavolo', () => { closeDialog($('#dlgPlayer')); openDesk(); }));
    $('#fpActions').replaceChildren(...acts);
  }
  $('#fpVol').value = audio.volume;
  updateFull();
}
function artNode(src, name) {
  src = safeUrl(src);
  if (/^https:/i.test(src)) {
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = src;
    img.onerror = () => img.replaceWith(logoNode({ name: name || '♪', stationuuid: name || '' , favicon: '' }));
    return img;
  }
  return logoNode({ name: name || '♪', stationuuid: name || '', favicon: '' });
}
/* aggiorna stato e icona del player grande (chiamata da setStatus e dai tempi delle puntate) */
function updateFull() {
  updateDesk();
  const d = $('#dlgPlayer');
  if (!d || !d.open) return;
  $('#fpStatus').textContent = $('#pStatus').textContent;
  const active = mode === 'pod' ? !audio.paused : (wantPlaying || $('#player').classList.contains('playing'));
  $('#fpIcon').innerHTML = active ? PAUSE_ICON : PLAY_ICON;
  $('#fpToggle').setAttribute('aria-label', active ? 'Pausa' : 'Riproduci');
  if (mode === 'pod') {
    const dur = audio.duration;
    $('#fpPos').textContent = fmtTime(audio.currentTime);
    $('#fpDur').textContent = isFinite(dur) && dur > 0 ? fmtTime(dur) : (curEp && curEp.dur ? fmtTime(curEp.dur) : '—');
    if (!seeking && isFinite(dur) && dur > 0) $('#fpSeek').value = Math.round(audio.currentTime / dur * 1000);
  }
}
let seeking = false;
$('#fpSeek').addEventListener('input', () => {
  seeking = true;
  const dur = audio.duration;
  if (isFinite(dur) && dur > 0) $('#fpPos').textContent = fmtTime($('#fpSeek').value / 1000 * dur);
});
$('#fpSeek').addEventListener('change', () => {
  const dur = audio.duration;
  if (isFinite(dur) && dur > 0) audio.currentTime = $('#fpSeek').value / 1000 * dur;
  seeking = false;
});
$('#fpToggle').addEventListener('click', () => { toggle(); setTimeout(updateFull, 50); });
$('#fpBack').addEventListener('click', () => { step(-1); if (mode === 'live') setTimeout(buildFull, 50); });
$('#fpFwd').addEventListener('click', () => { step(1); if (mode === 'live') setTimeout(buildFull, 50); });
$('#fpClose').addEventListener('click', () => closeDialog($('#dlgPlayer')));
$('#fpInfo').addEventListener('click', () => {
  if (mode === 'pod') { closeDialog($('#dlgPlayer')); openShowById(curEp.showId); return; }
  if (current) openStation(current, queue);
});
$('#fpVol').addEventListener('input', e => { audio.volume = Number(e.target.value); $('#vol').value = audio.volume; prefs.vol = audio.volume; savePrefs(); });

