// =====================================================================
// Moteur de composition des messages — pur JS, sans DOM, testé (Vitest).
//
// Un message = une suite de SEGMENTS, un par étape franchie :
//   { etape, code, texte?, label?, valeur?, pluriel? }
//   code : '1'..'8' choix · '9' saisie libre · '0' étape ignorée
//          'L03' 'B01' 'V02' 'O01' vocabulaire Custom · 'U2' escouade
//          'N7' / 'NX' molette (X = inconnu) · 'A045' azimut · 'GB3' grille · 'D150' distance (jauge, m)
// Les étapes se déduisent de arbo.json + des segments déjà choisis :
//   CATÉGORIE → SUJET → INFORMATION → listes de précision (suite) → fin
// =====================================================================
import { LIBRARY_TYPES, libraryCode } from '../lib/library.js';

export const MAX_CHOICES = 8;
export const MAX_TOUCHES = 10; // arborescence v1.0 : RENS complet = 9 touches

const CARDINAUX = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
/** 12 points cardinaux de l'écran DIRECTION (30° chacun, sens horaire depuis le nord). */
export const CARDINAUX_12 = ['N', 'NNE', 'ENE', 'E', 'ESE', 'SSE', 'S', 'SSO', 'OSO', 'O', 'ONO', 'NNO'];
const CARD_ORAL = { N: 'nord', S: 'sud', E: 'est', O: 'ouest' };
/** Point cardinal (12 points) le plus proche d'un azimut. */
export const cardinal12 = (deg) => CARDINAUX_12[Math.round((((deg % 360) + 360) % 360) / 30) % 12];
const cardOral = (c) => [...c].map((l) => CARD_ORAL[l]).join(' ');

/** Point cardinal (8 directions, en français) d'un azimut en degrés. */
export function cardinal(deg) {
  return CARDINAUX[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Azimut sur 3 chiffres, ex. 45 → « 045 ». */
export const pad3 = (deg) => String(Math.round(((deg % 360) + 360) % 360) % 360).padStart(3, '0');

const isNumericCode = (code) => /^[1-8]$/.test(code);
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Normalise une entrée de « suite » : "ETA" ou { liste: "LIEU", prefixe: "à" }. */
function normalizeEntry(entry) {
  return typeof entry === 'string' ? { liste: entry } : entry;
}

/**
 * Crée un moteur pour une partie.
 * @param {object} arbo contenu de arbo.json
 * @param {object} [ctx] { library: entrées Custom visibles, squads: escouades de la faction }
 */
export function createEngine(arbo, ctx = {}) {
  const library = ctx.library ?? [];
  const squads = [...(ctx.squads ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));

  /** Définition d'une liste fusionnée avec les surcharges de l'entrée de suite. */
  function listDef(entry) {
    const base = arbo.listes[entry.liste];
    if (!base) throw new Error(`Liste inconnue : ${entry.liste}`);
    const { liste, ...overrides } = entry;
    return { id: liste, type: 'choix', choix: [], ...base, ...overrides };
  }

  /** Choix dynamiques : vocabulaire Custom de la partie ou escouades. */
  function dynamicChoices(name, prefix) {
    if (!name) return [];
    // UNITÉ : unités Custom créées par l'ORGA ; à défaut, les escouades de la faction
    if (name === 'UNITE' && !library.some((e) => (e.branches ?? LIBRARY_TYPES[e.type]?.branches ?? []).includes('UNITE'))) {
      return squads.map((s, i) => ({ code: `U${i + 1}`, bouton: s.name.toUpperCase(), texte: s.name, dynamique: true }));
    }
    return library
      .filter((e) => (e.branches ?? LIBRARY_TYPES[e.type]?.branches ?? []).includes(name))
      .sort((a, b) => a.type.localeCompare(b.type) || a.num - b.num)
      .map((e) => ({
        code: libraryCode(e),
        bouton: e.label,
        texte: (prefix ? `${prefix} ` : '') + e.text + (e.grid ? ` (${e.grid})` : ''),
        dynamique: true,
      }));
  }

  /**
   * Rejoue les segments et renvoie la liste des étapes rencontrées.
   * Le dernier élément est l'étape suivante à remplir, ou { fin: true }.
   */
  function walk(segments) {
    const steps = [];
    let i = 0;
    const visit = (step) => {
      step.index = steps.length;
      step.seg = segments[i++];
      steps.push(step);
      return step.seg;
    };

    // 1. Catégorie
    let seg = visit({
      etape: 'CATEGORIE', titre: 'CATÉGORIE', type: 'choix', canSkip: false, canFree: false,
      // URGENCE (bouton triangle rouge) et CUSTOM (bouton Saisie) ne sont pas proposés à l'étape 1
      choices: arbo.categories.filter((c) => !c.urgence && !c.libre && !c.cache)
        .map((c) => ({ code: c.code, bouton: c.bouton, texte: c.texte, aide: c.aide })),
    });
    if (!seg) return steps;
    const cat = arbo.categories.find((c) => String(c.code) === seg.code);
    if (!cat) throw new Error(`Catégorie inconnue : ${seg.code}`);

    // Catégorie libre (9. CUSTOM) : un seul champ texte
    if (cat.libre) {
      seg = visit({ etape: 'TEXTE', titre: 'MESSAGE LIBRE', type: 'texte', canSkip: false, canFree: true, choices: [] });
      if (seg) steps.push({ fin: true });
      return steps;
    }

    // 2. Sujet
    let holder = cat;
    if (cat.sujets) {
      seg = visit({
        etape: 'SUJET', titre: cat.bouton, type: 'choix', canSkip: false, canFree: true,
        choices: cat.sujets.map((s) => ({ code: s.code, bouton: s.bouton })),
      });
      if (!seg) return steps;
      // Sujet en saisie libre (9) : le texte est le message, plus d'étape après
      if (seg.code === '9') {
        steps.push({ fin: true });
        return steps;
      }
      holder = cat.sujets.find((s) => String(s.code) === seg.code);
      if (!holder) throw new Error(`Sujet inconnu : ${seg.code}`);
    }

    // 3. Information (choix du sujet, précédés des choix dynamiques)
    seg = visit({
      etape: 'INFO', titre: holder.bouton, type: 'choix', canSkip: true, canFree: true,
      choices: [...dynamicChoices(holder.dynamique, holder.prefixe_dynamique), ...(holder.choix ?? [])],
    });
    if (!seg) return steps;
    const infoChoice = isNumericCode(seg.code) ? holder.choix?.find((c) => String(c.code) === seg.code) : null;

    // 4. Listes de précision (le choix peut surcharger la suite ; [] = fin)
    let queue = (infoChoice?.suite ?? holder.suite ?? []).map(normalizeEntry);
    while (queue.length) {
      const entry = queue.shift();
      const def = listDef(entry);
      seg = visit({
        etape: def.id, titre: def.titre, type: def.type, liste: def, canSkip: true, canFree: true,
        choices: [...dynamicChoices(def.dynamique), ...def.choix],
      });
      if (!seg) return steps;
      const chosen = isNumericCode(seg.code) ? def.choix.find((c) => String(c.code) === seg.code) : null;
      // Branchement : la suite du choix s'insère avant le reste (ou le remplace si « remplace »)
      if (chosen?.suite) queue = [...chosen.suite.map(normalizeEntry), ...(chosen.remplace ? [] : queue)];
    }
    steps.push({ fin: true });
    return steps;
  }

  const engine = {
    arbo,

    /** Étape à remplir après ces segments, ou null si le message est complet. */
    step(segments) {
      const last = walk(segments).at(-1);
      return last.fin ? null : last;
    },

    /** Étapes déjà franchies (avec leur segment). */
    path(segments) {
      return walk(segments).filter((s) => !s.fin && s.seg);
    },

    // ---- Construction des segments (un par type de saisie) ----
    choice(step, choice) {
      return {
        etape: step.etape, code: String(choice.code), label: choice.bouton,
        texte: choice.texte ?? choice.bouton, ...(choice.pluriel ? { pluriel: choice.pluriel } : {}),
      };
    },
    free(step, text) {
      return { etape: step.etape, code: '9', label: `« ${text} »`, texte: text };
    },
    skip(step) {
      return { etape: step.etape, code: '0', label: '—' };
    },
    number(step, n) {
      const unknown = n === null || n === undefined;
      const unite = step.liste?.unite ? ` ${step.liste.unite}` : '';
      return {
        etape: step.etape, code: unknown ? 'NX' : `N${n}`, valeur: unknown ? null : n,
        label: unknown ? 'INCONNU' : `${n}${unite}`.toUpperCase(),
        texte: unknown ? 'nombre inconnu' : `${n}${unite}`,
      };
    },
    azimut(step, deg) {
      const d = pad3(deg);
      return { etape: step.etape, code: `A${d}`, valeur: Number(d), label: `${d}° ${cardinal(deg)}`, texte: `${d}° (${cardinal(deg)})` };
    },
    distance(step, m) {
      const u = step.liste?.unite ?? 'm';
      return { etape: step.etape, code: `D${m}`, valeur: m, label: `${m} ${u}`.toUpperCase(), texte: `${m} ${u}`,
        oral: `${m} ${u === 'm' ? 'mètres' : u}` };
    },
    /** Écran DIRECTION : secteur horaire (1 à 12 H) ou point cardinal (12 points). */
    direction(step, v) {
      if (v && typeof v === 'object') { // boussole du téléphone : azimut + point cardinal (12 points, comme le cadran)
        const d = pad3(v.azimut);
        const c = cardinal12(v.azimut);
        return { etape: step.etape, code: `A${d}`, valeur: Number(d), label: `${d}° ${c}`, texte: `${d}° (${c})`, oral: `${Number(d)} degrés, ${cardOral(c)}` };
      }
      if (typeof v === 'number') {
        return { etape: step.etape, code: `H${String(v).padStart(2, '0')}`, valeur: v, label: `${v}H`, texte: `${v}H`, oral: `${v} heures` };
      }
      return { etape: step.etape, code: `C${v}`, valeur: v, label: v, texte: v, oral: cardOral(v) };
    },
    /** Écran HEURE : heure et minutes. */
    heure(step, h, m) {
      const t = `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
      return { etape: step.etape, code: `T${t.replace('h', '')}`, valeur: h * 60 + m, label: t, texte: t,
        oral: `${h} heures${m ? ` ${m}` : ''}` };
    },
    grid(step, letter, digit) {
      const ref = `${letter}${digit}`.toUpperCase();
      return { etape: step.etape, code: `G${ref}`, label: ref, texte: ref };
    },

    /** Le message contient-il déjà une localisation (lieu, objectif ou grille) ? */
    hasLocation(segments) {
      return segments.some((s) => /^(G|L|B)/.test(s.code) || (s.etape === 'LIEU' && s.code !== '0'));
    },

    /** Nombre de touches (une référence de grille = 2 touches). */
    touches(segments) {
      return segments.reduce((n, s) => n + (/^G[A-Z]/.test(s.code) ? 2 : 1), 0);
    },

    /**
     * Rendu complet. `extras.grid` = référence de grille ajoutée sur l'écran de validation.
     * `opts.oral` : utilise les champs « oral » / « oral_prefixe » de arbo.json (lecture vocale).
     * @returns {{category:number, categoryText:string, code:string, text:string, breadcrumb:string[], done:boolean}}
     */
    render(segments, extras = {}, opts = {}) {
      // Texte d'un segment (version orale si demandée et disponible)
      const say = (step, seg) => {
        if (opts.oral && seg.oral) return seg.oral;
        if (!opts.oral || !isNumericCode(seg.code)) return seg.texte;
        return step.choices?.find((c) => String(c.code) === seg.code)?.oral ?? seg.texte;
      };
      const steps = walk(segments);
      const done = Boolean(steps.at(-1)?.fin);
      const path = steps.filter((s) => !s.fin && s.seg);
      const segs = path.map((s) => s.seg);
      if (!segs.length) return { category: null, categoryText: '', code: '', text: '', breadcrumb: [], done };

      const cat = arbo.categories.find((c) => String(c.code) === segs[0].code);
      // Arborescence v1.0 : la phrase complète du choix le plus profond, « X » remplacé par les valeurs saisies
      let phrase = null;
      const values = [];
      for (const step of path.slice(1)) {
        const seg = step.seg;
        if (seg.code === '0' || step.etape === 'SUJET' || step.etape === 'TEXTE') continue;
        const c = isNumericCode(seg.code) ? step.choices?.find((x) => String(x.code) === seg.code) : null;
        if (c?.phrase) { phrase = c.phrase; continue; }
        if (c && !step.liste) continue;
        values.push({ texte: say(step, seg), prefixe: (opts.oral && step.liste?.oral_prefixe) || step.liste?.prefixe });
      }
      let body = '';
      let infoText = '';
      let infoPlural = '';
      for (const step of path.slice(1)) {
        const seg = step.seg;
        if (step.etape === 'SUJET') { if (seg.code === '9') body = seg.texte; continue; }
        if (step.etape === 'TEXTE') { body = seg.texte; continue; }
        if (step.etape === 'INFO') {
          if (seg.code !== '0') { infoText = say(step, seg); infoPlural = seg.pluriel ?? ''; body = infoText; }
          continue;
        }
        if (seg.code === '0') continue;
        const def = step.liste;
        // Molette avec gabarit : le nombre s'intègre à l'information (« 7 adversaires »)
        if (def.type === 'molette' && def.gabarit && seg.code !== '9') {
          const n = seg.valeur;
          const info = (n === null || n > 1) && infoPlural ? infoPlural : infoText;
          const tpl = n === null ? (def.gabarit_inconnu ?? def.gabarit) : def.gabarit;
          body = tpl.replace('{n}', n ?? '?').replace('{info}', info).replace(/\s+/g, ' ').trim();
          continue;
        }
        const prefixe = (opts.oral && def.oral_prefixe) || def.prefixe;
        const piece = (prefixe ? `${prefixe} ` : '') + say(step, seg);
        body = body ? body + (def.jonction ?? ', ') + piece : piece;
      }

      if (phrase) {
        body = phrase;
        for (const v of values) {
          if (/\bX\b/.test(body)) body = body.replace(/\bX\b/, v.texte);
          else body += `, ${v.prefixe ? `${v.prefixe} ` : ''}${v.texte}`;
        }
        body = body.replace(/\bX\b/g, '?');
      }
      const codeSegs = segs.map((s) => s.code);
      if (extras.grid && !engine.hasLocation(segs)) {
        body = body ? `${body}, ${extras.grid}` : extras.grid;
        codeSegs.push(`G${extras.grid}`);
      }
      body = capitalize(body.trim());
      const text = body && !/[.!?]$/.test(body) ? `${body}.` : body;

      return {
        category: cat ? cat.code : null,
        categoryText: cat?.texte ?? '',
        code: codeSegs.join('-'),
        text,
        breadcrumb: path.map((s) => s.seg.label ?? s.seg.code),
        done,
      };
    },
  };
  return engine;
}
