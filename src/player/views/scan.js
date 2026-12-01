// Écran « Scanner le QR code de connexion » (caméra arrière) + saisie de secours.
import { Html5Qrcode } from 'html5-qrcode';
import { $ } from '../../lib/dom.js';
import { extractCode } from '../code.js';

let scanner = null;

export function stopScan() {
  if (scanner?.isScanning) scanner.stop().catch(() => {});
  scanner = null;
}

export function renderScan(main) {
  main.innerHTML = `
    <h1 class="screen-title">Scanner le QR code de connexion</h1>
    <div class="scan-wrap">
      <div id="qr-reader"></div>
      <div class="scan-side">
        <p class="hint" id="scan-msg">Visez le QR code fourni par l'organisation.</p>
        <button class="btn-choice" id="start">Activer la caméra</button>
        <form id="manual" class="set-group">
          <p class="hint">Ou saisissez le code imprimé sous le QR :</p>
          <input class="field-big" name="code" maxlength="8" autocomplete="off" autocapitalize="characters"
            placeholder="CODE (8 CARACTÈRES)">
          <button class="act act-ok" type="submit">Valider le code</button>
        </form>
      </div>
    </div>`;

  const msg = $('#scan-msg', main);
  const start = async () => {
    $('#start', main).hidden = true;
    try {
      // Détecteur natif du navigateur (BarcodeDetector) si disponible : plus fiable sur Android
      scanner = new Html5Qrcode('qr-reader', {
        verbose: false,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      });
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          aspectRatio: 1, // flux caméra carré (si l'appareil le permet)
          // Cadre de visée carré : 80 % du plus petit côté de l'image
          qrbox: (w, h) => {
            const side = Math.floor(Math.min(w, h) * 0.8);
            return { width: side, height: side };
          },
        },
        (text) => {
          const code = extractCode(text);
          if (!code) {
            msg.textContent = "Ce QR code n'est pas un QR BSE COMMS.";
            return;
          }
          navigator.vibrate?.(60);
          stopScan();
          location.hash = `#/join?code=${code}`;
        },
        () => {}, // aucune détection sur cette image : normal
      );
      msg.textContent = 'Visez le QR code…';
    } catch (err) {
      console.warn(err);
      msg.textContent = 'Caméra indisponible ou refusée : saisissez le code ci-contre.';
      $('#start', main).hidden = false;
    }
  };
  $('#start', main).addEventListener('click', start);
  start(); // tentative directe ; certains navigateurs exigent un appui → bouton ci-dessus

  $('#manual', main).addEventListener('submit', (e) => {
    e.preventDefault();
    const code = extractCode(e.target.code.value);
    if (!code) {
      msg.textContent = 'Le code fait 8 caractères (lettres et chiffres).';
      return;
    }
    stopScan();
    location.hash = `#/join?code=${code}`;
  });
}
