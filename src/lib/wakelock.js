// « Écran toujours allumé » (Wake Lock API), réactivé au retour au premier plan.
let lock = null;
let wanted = false;

export const wakeLockSupported = 'wakeLock' in navigator;

export async function setWakeLock(on) {
  wanted = on;
  if (!wakeLockSupported) return;
  if (on && !lock) {
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch {
      lock = null; // refus (économie d'énergie…) : sans conséquence
    }
  } else if (!on && lock) {
    await lock.release();
    lock = null;
  }
}

// Le navigateur relâche le verrou quand l'onglet passe en arrière-plan
document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') setWakeLock(true);
});
