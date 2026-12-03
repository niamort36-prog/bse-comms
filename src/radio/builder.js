// Petit « simulateur » de radio pour écrire les procédures : on décrit les appuis,
// il produit les étapes et l'écran exact après chaque appui (pur JS, testé).

const clone = (o) => JSON.parse(JSON.stringify(o));

/**
 * @param {object} model { menus: { [n]: { name, values: [...] } }, screen(state) }
 * @param {object} init état initial de la radio
 */
export function scenario(model, init) {
  const st = clone(init);
  const steps = [];
  let current = null;

  const snap = () => model.screen(st);

  const api = {
    state: st,
    /** Nouvelle étape affichée au joueur (texte d'instruction). */
    step(texte) {
      current = { texte, before: snap(), actions: [] };
      steps.push(current);
      return api;
    },
    /**
     * Appui sur une touche ; `mutate` modifie l'état de la radio.
     * press : court | long | tourner ; repeat : nombre d'appuis successifs (ex. ▼ × 5)
     */
    key(key, mutate, press = 'court', repeat = 1) {
      if (!current) api.step('');
      mutate?.(st);
      current.actions.push({ key, press, repeat, screen: snap() });
      return api;
    },
    /** Modifie l'état sans appui (ex. décrire l'écran de départ). */
    set(mutate) {
      mutate(st);
      if (current && !current.actions.length) current.before = snap();
      return api;
    },

    // ---- Menus (MENU → numéro → MENU → valeur → MENU → EXIT) ----
    /** MENU puis saisie directe du numéro de menu (raccourci clavier). */
    menuOpen(num) {
      api.key('MENU', (s) => {
        if (s.mode !== 'menu') s.prevMode = s.mode; // mode à retrouver avec EXIT
        s.mode = 'menu';
        s.menu = { num: 0, edit: false };
      });
      const digits = String(num);
      let typed = '';
      for (const d of digits) {
        typed += d;
        const n = Number(typed);
        api.key(d, (s) => { s.menu = { num: n, edit: false }; });
      }
      return api;
    },
    /** MENU : entrer dans l'élément (la flèche passe sur la ligne du bas). */
    menuEnter() {
      return api.key('MENU', (s) => { s.menu.edit = true; });
    },
    /** Change la valeur : touches ▲/▼ ou chiffres. `keys` = liste de touches, `values` = valeur après chaque touche. */
    menuValue(keys, values) {
      keys.forEach((k, i) => api.key(k, (s) => { s.settings[s.menu.num] = values[i]; }));
      return api;
    },
    /** MENU : confirmer (retour à la liste des menus). `effect` applique le réglage à la radio. */
    menuConfirm(effect) {
      return api.key('MENU', (s) => { s.menu.edit = false; effect?.(s); });
    },
    /** EXIT : quitter le menu. */
    exit() {
      return api.key('EXIT', (s) => { s.mode = s.prevMode ?? 'vfo'; s.menu = null; });
    },

    build() {
      return steps.filter((s) => s.actions.length || s.texte);
    },
  };
  return api;
}
