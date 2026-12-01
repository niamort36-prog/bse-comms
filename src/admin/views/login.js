// Écran de connexion organisateur (email / mot de passe Supabase).
import { $, attempt } from '../../lib/dom.js';
import { auth } from '../api.js';

export function renderLogin(main, onSuccess) {
  main.innerHTML = `
    <form class="login card">
      <h1>Connexion organisateur</h1>
      <label class="field">Email<input name="email" type="email" autocomplete="username" required></label>
      <label class="field">Mot de passe<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn btn-ok" type="submit">Se connecter</button>
      <p class="hint">Les comptes organisateurs sont créés dans le tableau de bord Supabase.</p>
    </form>`;
  $('form', main).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(e.target));
    const ok = await attempt(() => auth.login(email, password));
    if (ok) onSuccess();
  });
}
