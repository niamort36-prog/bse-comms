// Inscription après le scan : indicatif + choix de l'escouade.
// La faction est imposée par le QR : le joueur ne la choisit jamais.
import { $, $$, esc } from '../../lib/dom.js';
import { previewCode, joinGame, getPlayer } from '../session.js';

/** iOS : la synthèse vocale doit être « débloquée » par un premier appui (§5 ter). */
function unlockSpeech() {
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch { /* synthèse vocale absente : sans conséquence */ }
}

export async function renderJoin(main, code, onJoined) {
  main.innerHTML = '<p class="hint">Vérification du code…</p>';
  let preview;
  try {
    preview = await previewCode(code);
  } catch (err) {
    main.innerHTML = `
      <h1 class="screen-title">Code ${esc(code)} refusé</h1>
      <p class="hint">${esc(err.message)}</p>
      <div class="actions"><a class="act act-back" href="#/scan" style="display:grid;place-items:center;text-decoration:none">Retour au scan</a></div>`;
    return;
  }

  const isOrga = preview.role === 'orga';
  const current = getPlayer();
  const squads = preview.squads || [];
  let selected = current?.gameId === preview.game.id
    ? squads.find((s) => s.id === current.squadId) ?? null
    : null;

  main.innerHTML = `
    <div class="faction-band">
      <span class="swatch" style="background:${esc(preview.faction?.color || '#111')}"></span>
      <strong>${esc(isOrga ? 'ORGA / MARSHAL' : preview.faction.name.toUpperCase())}</strong>
      <span class="hint">— ${esc(preview.game.name)}</span>
    </div>
    <form id="join" class="set-group" style="flex:1">
      <h2>Votre indicatif</h2>
      <input class="field-big" name="callsign" required maxlength="16" autocomplete="off" autocapitalize="characters"
        placeholder="${esc(preview.faction?.callsign ? `${preview.faction.callsign}-2` : 'EX. ZULU-2')}"
        value="${esc(current?.gameId === preview.game.id ? current.callsign : '')}">
      ${isOrga || !squads.length ? '' : `
        <h2>Votre escouade</h2>
        <div class="choices">${squads.map((s, i) => `
          <button type="button" class="btn-choice ${selected?.id === s.id ? 'selected' : ''}" data-squad="${s.id}">
            ${i + 1}. ${esc(s.name)}</button>`).join('')}</div>`}
      <p class="hint" id="join-msg"></p>
      <div class="actions">
        <a class="act act-cancel" href="#/scan" style="display:grid;place-items:center;text-decoration:none">Annuler</a>
        <button class="act act-ok" type="submit">Rejoindre la partie</button>
      </div>
    </form>`;

  $$('[data-squad]', main).forEach((b) => b.addEventListener('click', () => {
    navigator.vibrate?.(15);
    selected = squads.find((s) => s.id === b.dataset.squad);
    $$('[data-squad]', main).forEach((x) => x.classList.toggle('selected', x === b));
  }));

  $('#join', main).addEventListener('submit', async (e) => {
    e.preventDefault();
    unlockSpeech();
    const callsign = e.target.callsign.value.trim().toUpperCase();
    const msg = $('#join-msg', main);
    if (!isOrga && squads.length && !selected) {
      msg.textContent = 'Choisissez votre escouade.';
      return;
    }
    const btn = $('button[type=submit]', main);
    btn.disabled = true;
    try {
      await joinGame(code, callsign, selected, preview);
      navigator.vibrate?.(60);
      onJoined();
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
}
