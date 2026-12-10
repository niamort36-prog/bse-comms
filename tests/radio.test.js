// Tests des procédures radio (UV-5R) : chaque étape a un texte, chaque appui
// une touche existante, et l'écran final correspond au résultat attendu.
import { describe, it, expect } from 'vitest';
import { UV5R } from '../src/radio/models/uv5r.js';
import { lcdSvg } from '../src/radio/lcd.js';

const keyIds = new Set(UV5R.keys.map((k) => k.id));
const last = (steps) => steps.at(-1).actions.at(-1)?.screen ?? steps.at(-1).before;

describe('UV-5R', () => {
  it('toutes les procédures sont cohérentes', () => {
    for (const a of UV5R.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(keyIds.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(act.screen.lines).toHaveLength(2);
          for (const l of act.screen.lines) expect(String(l.text).length, `${a.id} : ${l.text}`).toBeLessThanOrEqual(7);
          expect(lcdSvg(act.screen)).toContain('<svg');
        }
      }
    }
  });

  it('pas 6.25K : MENU 1 MENU ▲▲ MENU EXIT', () => {
    const steps = UV5R.actions.find((a) => a.id === 'pas').steps();
    const keys = steps.flatMap((s) => s.actions.map((a) => a.key));
    expect(keys).toEqual(['MENU', '1', 'MENU', '▲', '▲', 'MENU', 'EXIT']);
    const valueAfterUp = steps.flatMap((s) => s.actions).filter((a) => a.key === '▲').map((a) => a.screen.lines[1].text);
    expect(valueAfterUp).toEqual(['5.00K', '6.25K']);
  });

  it('saisie 446007 → 446.006 + « 25 »', () => {
    const fin = last(UV5R.actions.find((a) => a.id === 'frequence').steps());
    expect(fin.lines[0]).toMatchObject({ text: '446.006', small: '25', arrow: true });
  });

  it('canal PMR446 complet : icônes N, L, CT et canal 1 en mode MR', () => {
    const fin = last(UV5R.actions.find((a) => a.id === 'pmr446').steps({ tone: '88.5' }));
    expect(fin.icons).toEqual(expect.arrayContaining(['N', 'L', 'CT']));
    expect(fin.lines[0]).toMatchObject({ text: '446.006', small: '25', ch: '1' });
  });

  it('menu : nom et numéro en haut, valeur en bas', () => {
    const steps = UV5R.actions.find((a) => a.id === 'memch').steps();
    const s = steps.flatMap((x) => x.actions).find((a) => a.screen.lines[0].text === 'MEM-CH').screen;
    expect(s.lines[0]).toMatchObject({ text: 'MEM-CH', ch: '27' });
  });

  const keysOf = (steps) => steps.flatMap((s) => s.actions.map((a) => a.key));

  it('paramètres : fréquence libre VHF → BAND absent si déjà en VHF, 6 chiffres tapés', () => {
    const steps = UV5R.actions.find((a) => a.id === 'frequence').steps({ freq: '145.500' });
    expect(keysOf(steps)).toEqual(['1', '4', '5', '5', '0', '0']);
    expect(last(steps).lines[0]).toMatchObject({ text: '145.500', small: '' });
  });

  it('relais : offset calculé (SFT-D « - », OFFSET 00600) puis MEM-CH', () => {
    const steps = UV5R.actions.find((a) => a.id === 'relais').steps({ rx: '145.600', tx: '145.000', ch: 10 });
    const screens = steps.flatMap((s) => s.actions.map((a) => a.screen));
    expect(screens.some((sc) => sc.lines[0].text === 'SFT-D' && sc.lines[1].text === '-')).toBe(true);
    expect(screens.some((sc) => sc.lines[0].text === 'OFFSET' && sc.lines[1].text === '00.600')).toBe(true);
    expect(last(steps).lines[0]).toMatchObject({ text: '145.600', ch: '10' });
    expect(last(steps).icons).toContain('-');
  });

  it('relais hors pas de 10 kHz : méthode split (deux MEM-CH)', () => {
    const steps = UV5R.actions.find((a) => a.id === 'relais').steps({ rx: '446.00625', tx: '446.01875', ch: 5 });
    const mem = steps.flatMap((s) => s.actions).filter((a) => a.screen.lines[0].text === 'MEM-CH' && a.key === 'MENU' && !a.screen.lines[1].arrow);
    expect(mem.length).toBeGreaterThanOrEqual(2);
  });

  it('nom du canal affiché après MDF-A = NAME', () => {
    const steps = UV5R.actions.find((a) => a.id === 'memch').steps({ name: 'ALPHA', ch: 2 });
    expect(last(steps).lines[0]).toMatchObject({ text: 'ALPHA', ch: '2' });
  });
});

import { DM32 } from '../src/radio/models/dm32.js';
import { tftSvg } from '../src/radio/tft.js';

describe('DM-32', () => {
  const ids = new Set(DM32.keys.map((k) => k.id));
  const lastScreen = (steps) => steps.at(-1).actions.at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of DM32.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(tftSvg(act.screen)).toContain('<svg');
        }
      }
    }
  });

  it('Color Code : MENU > Settings > Channel Set > Color Code, valeur appliquée', () => {
    const steps = DM32.actions.find((a) => a.id === 'cc').steps({ cc: '5' });
    const fin = lastScreen(steps);
    expect(fin.view).toBe('home');
    expect(fin.a.cc).toBe(5);
    const downs = steps.flatMap((s) => s.actions).filter((a) => a.key === '▼').map((a) => a.repeat);
    expect(downs).toEqual([5, 1, 4, 5]); // Settings, Channel Set, Color Code, valeur 5
  });

  it('nouveau canal : nom saisi en multi-appui, relais détecté, ajouté à la zone', () => {
    const steps = DM32.actions.find((a) => a.id === 'nouveau').steps({ name: 'RELAIS', rx: '438.500', tx: '431.100', zone: 'RELAIS' });
    const texts = steps.map((s) => s.texte).join(' ');
    expect(texts).toContain('décalage - 07.400 MHz');
    const fin = lastScreen(steps);
    expect(fin.a).toMatchObject({ name: 'RELAIS', zone: 'RELAIS', freq: '438.50000' });
    // « R » = touche 7, 3 appuis
    expect(steps.flatMap((s) => s.actions).find((a) => a.key === '7')).toMatchObject({ repeat: 3 });
  });

  it('appel de groupe par ID', () => {
    const fin = lastScreen(DM32.actions.find((a) => a.id === 'appel').steps({ kind: 'Groupe', id: '2208' }));
    expect(fin.popup).toBe('Group Call 2208');
  });
});

import { AR152 } from '../src/radio/models/ar152.js';

describe('AR-152', () => {
  const ids = new Set(AR152.keys.map((k) => k.id));
  const lastScreen = (steps) => steps.at(-1).actions.at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of AR152.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(AR152.nested(act.screen)).toContain('<svg');
        }
      }
    }
  });

  it('fréquence en 8 chiffres (manuel §5.5)', () => {
    const steps = AR152.actions.find((a) => a.id === 'frequence').steps({ freq: '436.61250' });
    expect(steps.flatMap((s) => s.actions).map((a) => a.key).join('')).toBe('43661250');
    expect(lastScreen(steps).a).toMatchObject({ freq: '436.612', small: '50' });
  });

  it('relais : décalage + 5 MHz calculé (exemple du manuel 432.550 → 437.550)', () => {
    const steps = AR152.actions.find((a) => a.id === 'relais').steps({ rx: '432.550', tx: '437.550' });
    expect(steps[0].texte).toContain('décalage + 05.000 MHz');
    expect(lastScreen(steps).a.dir).toBe('+');
  });
});

import { PRC152 } from '../src/radio/models/prc152.js';

describe('PRC-152A', () => {
  const ids = new Set(PRC152.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const lastScreen = (steps) => keysOf(steps).at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of PRC152.actions.filter((x) => x.supports.includes('radio'))) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(PRC152.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(PRC152.figure(lastScreen(PRC152.actions[0].steps()))).toContain('lcd-slot');
  });

  it('fréquence 446.00625 → 8 chiffres', () => {
    const steps = PRC152.actions.find((a) => a.id === 'frequence').steps({ freq: '446.00625' });
    expect(keysOf(steps).map((a) => a.key).join('')).toBe('44600625');
    expect(lastScreen(steps).top.freq).toBe('446.00625');
  });

  it('menu 16 STEP : ENT, PRE+ ×15, ENT', () => {
    const steps = PRC152.actions.find((a) => a.id === 'pas').steps({ step: '25' });
    const k = keysOf(steps);
    expect(k[0].key).toBe('ENT');
    expect(k[1]).toMatchObject({ key: 'PRE+', repeat: 15 });
    expect(k.at(-1).key).toBe('CLR');
  });

  it('relais : sens + et valeur 05.000 dans OPT', () => {
    const steps = PRC152.actions.find((a) => a.id === 'relais').steps({ rx: '430.75000', tx: '435.75000' });
    expect(lastScreen(steps)).toMatchObject({ dir: '+', offset: '05.000' });
  });

  it('mémoire : canal choisi puis mode canal', () => {
    const steps = PRC152.actions.find((a) => a.id === 'memoire').steps({ freq: '446.00625', ch: 4, tone: '88.5' });
    expect(lastScreen(steps)).toMatchObject({ mode: 'canal', tone: '88.5', top: { ch: 4 } });
  });
});

import { PRC117 } from '../src/radio/models/prc117.js';

describe('PRC-117G', () => {
  const ids = new Set(PRC117.keys.map((k) => k.id));
  it('toutes les procédures utilisent des touches du poste', () => {
    for (const a of PRC117.actions) {
      for (const s of a.steps()) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(PRC117.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(PRC117.figure(PRC117.actions[0].steps()[0].before)).toContain('lcd-slot');
  });

  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const last = (steps) => keysOf(steps).at(-1).screen;
  it('fréquence directe : 8 chiffres puis ENT', () => {
    const steps = PRC117.actions.find((a) => a.id === 'frequence').steps({ freq: '409.75000' });
    expect(keysOf(steps).map((a) => a.key).join('')).toBe('40975000ENT');
    expect(last(steps).freq).toBe('409.75000');
  });
  it('relais : R et T séparés, sous-tonalité 88.5 (► ×9)', () => {
    const steps = PRC117.actions.find((a) => a.id === 'relais').steps({ rx: '438.75000', tx: '430.75000', tone: '88.5' });
    expect(keysOf(steps).some((a) => a.key === '►' && a.repeat === 9)).toBe(true);
    expect(last(steps).set).toMatchObject({ rx: '438.75000', tx: '430.75000', txt: '88.5' });
  });
  it('squelch via PGM (8 … 8)', () => {
    const k = keysOf(PRC117.actions.find((a) => a.id === 'sql').steps({ sql: 'LEVEL2' }));
    expect([k[0].key, k.at(-1).key]).toEqual(['8', '8']);
  });
});

import { HD1 } from '../src/radio/models/hd1.js';

describe('Ailunce HD1', () => {
  const ids = new Set(HD1.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  it('toutes les procédures utilisent des touches de la radio', () => {
    for (const a of HD1.actions) {
      for (const s of a.steps()) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(HD1.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(HD1.figure(HD1.actions[0].steps()[0].before)).toContain('lcd-slot');
  });
  it('squelch : Main Set n° 01, Channel Setting puissance n° 03 (▼ ×2)', () => {
    const k = keysOf(HD1.actions.find((a) => a.id === 'puissance').steps({ power: 'Low' }));
    expect(k.some((a) => a.key === '▼' && a.repeat === 2)).toBe(true);
    expect(k.at(-1).key).toBe('EXIT');
    expect(k.at(-1).screen.power).toBe('Low');
  });
  it('enregistrer le canal 10 : fréquence puis Save Ch (▼ ×12)', () => {
    const k = keysOf(HD1.actions.find((a) => a.id === 'memoire').steps({ freq: '446.00625', ch: 10 }));
    expect(k.slice(0, 8).map((a) => a.key).join('')).toBe('44600625');
    expect(k.some((a) => a.key === '▼' && a.repeat === 12)).toBe(true);
    expect(k.at(-1).screen.msg).toContain('CH-0010');
  });
});

import { UV25 } from '../src/radio/models/uv25.js';

describe('Baofeng UV-25', () => {
  const ids = new Set(UV25.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions.map((a) => a.key));
  it('toutes les procédures utilisent des touches de la radio', () => {
    for (const a of UV25.actions) {
      for (const s of a.steps()) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(UV25.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(UV25.figure(UV25.actions[0].steps()[0].before)).toContain('lcd-slot');
  });
  it('fréquence en 8 chiffres, MEMCH = menu 30, CTCSS R = 10 / T = 12', () => {
    const f = keysOf(UV25.actions.find((a) => a.id === 'frequence').steps({ freq: '446.00625' }));
    expect(f.slice(-8).join('')).toBe('44600625');
    const m = keysOf(UV25.actions.find((a) => a.id === 'memch').steps({ freq: '446.00625', ch: 5, tone: '88.5' }));
    expect(m.join(' ')).toContain('MENU 1 0');
    expect(m.join(' ')).toContain('1 2');
    expect(m.join(' ')).toContain('MENU 3 0 MENU 0 0 5 MENU EXIT');
  });
});

import { PRC148 } from '../src/radio/models/prc148.js';

describe('PRC-148 (TCA)', () => {
  const ids = new Set(PRC148.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const lastScreen = (steps) => keysOf(steps).at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of PRC148.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(PRC148.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(PRC148.figure(lastScreen(PRC148.actions[0].steps()))).toContain('lcd-slot');
  });

  it('fréquence sans clavier : RX et TX à 446.00625', () => {
    const steps = PRC148.actions.find((a) => a.id === 'frequence').steps({ freq: '446.00625' });
    expect(keysOf(steps)[0]).toMatchObject({ key: 'ENT', press: 'long' });
    const s = lastScreen(steps);
    expect(s.a.freq).toBe('446.00625');
    expect(s.fn).toBe(null);
  });

  it('menu 32 ZONE : MODE, ▼ ×31, ENT', () => {
    const k = keysOf(PRC148.actions.find((a) => a.id === 'zone').steps({ zone: '3' }));
    expect(k[0].key).toBe('MODE');
    expect(k[1]).toMatchObject({ key: '▼', repeat: 31 });
    expect(lastScreen(PRC148.actions.find((a) => a.id === 'zone').steps({ zone: '3' })).zone).toBe(3);
  });

  it('puissance 0.5W et portée : 5 niveaux', async () => {
    const steps = PRC148.actions.find((a) => a.id === 'puissance').steps({ power: '0.5W' });
    expect(lastScreen(steps).power).toBe('0.5W');
    const { niveaux, watts } = await import('../src/radio/portee.js');
    expect(niveaux('prc148')).toEqual(['5W', '3W', '2W', '0.5W', '0.1W']);
    expect(watts('prc148', '5W', 446)).toBeLessThan(5);
  });
});

import { PRC148TRI } from '../src/radio/models/prc148tri.js';

describe('PRC-148 (TRI)', () => {
  const ids = new Set(PRC148TRI.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const lastScreen = (steps) => keysOf(steps).at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of PRC148TRI.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(PRC148TRI.nested(act.screen)).toContain('<svg');
        }
      }
    }
    const fig = PRC148TRI.figure(lastScreen(PRC148TRI.actions[0].steps()));
    expect(fig).toContain('lcd-slot');
    expect(fig).toContain('>TRI<');
  });

  it('fréquence 145.25000 → 446.00625 : chiffre par chiffre', () => {
    const steps = PRC148TRI.actions.find((a) => a.id === 'frequence').steps({ freq: '446.00625' });
    const k = keysOf(steps);
    expect(k[0]).toMatchObject({ key: 'BOUTON', repeat: 3 }); // 1 → 4
    expect(lastScreen(steps).a.freq).toBe('446.00625');
    expect(lastScreen(steps).cur).toBe(null);
  });

  it('menu 26 SQL : ALT + MODE, ▼ ×25, ENT ; puissance ALT + ▲', () => {
    const k = keysOf(PRC148TRI.actions.find((a) => a.id === 'sql').steps());
    expect(k.slice(0, 2).map((a) => a.key)).toEqual(['ALT', 'MODE']);
    expect(k[2]).toMatchObject({ key: '▼', repeat: 25 });
    const p = PRC148TRI.actions.find((a) => a.id === 'puissance').steps({ power: 'LOW' });
    expect(lastScreen(p).power).toBe('LOW');
  });
});

import { UV82 } from '../src/radio/models/uv82.js';

describe('UV-82', () => {
  const ids = new Set(UV82.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const lastScreen = (steps) => keysOf(steps).at(-1)?.screen ?? steps.at(-1).before;

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of UV82.actions) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(UV82.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(UV82.figure(lastScreen(UV82.actions[0].steps()))).toContain('lcd-slot');
  });

  it('pas de VFO/MR ni BAND : MENU maintenu à l\'allumage, fréquence tapée directement', () => {
    const k = keysOf(UV82.actions.find((a) => a.id === 'vfomr').steps()).map((a) => a.key);
    expect(k.slice(0, 3)).toEqual(['VOL', 'MENU', 'VOL']);
    const f = keysOf(UV82.actions.find((a) => a.id === 'frequence').steps({ freq: '145.500' })).map((a) => a.key);
    expect(f).not.toContain('BAND');
    expect(f.slice(-6).join('')).toBe('145500');
  });
});

import { FCS152 } from '../src/radio/models/fcs152.js';

describe('FCS PRC-152 + KDU', () => {
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const devices = { radio: FCS152, kdu: FCS152.kdu };

  it('chaque procédure est cohérente sur chaque appareil (touches, écrans)', () => {
    for (const a of FCS152.actions) {
      for (const via of a.supports) {
        const dev = devices[via];
        const ids = new Set(dev.keys.map((k) => k.id));
        const steps = a.steps(undefined, via);
        expect(steps.length, `${a.id}/${via}`).toBeGreaterThan(0);
        for (const s of steps) {
          expect(s.texte, a.id).toBeTruthy();
          for (const act of s.actions) {
            expect(ids.has(act.key), `${a.id}/${via} : touche ${act.key}`).toBe(true);
            expect(dev.nested(act.screen)).toContain('<svg');
          }
        }
        expect(dev.figure(steps[0].before)).toContain('lcd-slot');
      }
    }
  });

  it('◄ / ► de la radio deviennent le joystick sur le KDU', () => {
    const a = FCS152.actions.find((x) => x.id === 'vfochan');
    expect(keysOf(a.steps(undefined, 'radio'))[0].key).toBe('◄');
    expect(keysOf(a.steps(undefined, 'kdu'))[0].key).toBe('J◄');
    expect(a.steps(undefined, 'kdu')[0].texte).toContain('joystick');
  });

  it('fréquence rapide : 7 chiffres puis ENT', () => {
    const k = keysOf(FCS152.actions.find((x) => x.id === 'frequence').steps({ freq: '438.00000' }));
    expect(k.map((x) => x.key).join('')).toBe('4380000ENT');
    expect(k.at(-1).screen.freq).toBe('438.0000');
  });
});

import { HD2 } from '../src/radio/models/hd2.js';

describe('Ailunce HD2', () => {
  const ids = new Set(HD2.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  it('toutes les procédures utilisent des touches de la radio', () => {
    for (const a of HD2.actions) {
      for (const s of a.steps()) {
        expect(s.texte, a.id).toBeTruthy();
        for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id} : touche ${act.key}`).toBe(true);
          expect(HD2.nested(act.screen)).toContain('<svg');
        }
      }
    }
    expect(HD2.figure(HD2.actions[0].steps()[0].before)).toContain('lcd-slot');
  });
  it('puissance : Band Set n° 06 (▼ ×5 jusqu\'à l\'entrée)', () => {
    const k = keysOf(HD2.actions.find((a) => a.id === 'puissance').steps({ power: 'Low' }));
    expect(k.some((a) => a.key === '▼' && a.repeat === 5)).toBe(true);
    expect(k.at(-1).key).toBe('EXIT');
    expect(k.at(-1).screen.power).toBe('Low');
  });
  it('enregistrer le canal 6 : 8 chiffres puis Save CH (▼ ×19)', () => {
    const k = keysOf(HD2.actions.find((a) => a.id === 'memoire').steps({ freq: '144.25', ch: 6 }));
    expect(k.slice(0, 8).map((a) => a.key).join('')).toBe('14425000');
    expect(k.some((a) => a.key === '▼' && a.repeat === 19)).toBe(true);
    expect(k.at(-1).screen.msg).toContain('CH-6');
  });
});

import { DM32 as DM32G } from '../src/radio/models/dm32.js';

describe('Groupe d’appel DMR (HD1, HD2, DM-32)', () => {
  for (const r of [HD1, HD2, DM32G]) {
    it(`${r.nom} : contact « BRAVO » n° 1234, puis PTT`, () => {
      const steps = r.actions.find((a) => a.id === 'groupe').steps({ nom: 'BRAVO', id: '1234', cc: '3', slot: 'Slot 2', ts: '2' });
      const k = steps.flatMap((s) => s.actions);
      const ids = new Set(r.keys.map((x) => x.id));
      for (const a of k) expect(ids.has(a.key), a.key).toBe(true);
      expect(k.map((a) => a.key).join('')).toContain('1234');
      expect(k.at(-1).key).toBe('PTT');
      expect(JSON.stringify(k.at(-1).screen)).toContain('Group Call 1234');
    });
  }
});

import { FAQ } from '../src/radio/faq.js';
import { RADIOS } from '../src/radio/models/index.js';

describe('FAQ des radios', () => {
  it('chaque radio a une FAQ de questions / réponses non vides', () => {
    for (const r of RADIOS) {
      expect(FAQ[r.id]?.length, r.id).toBeGreaterThanOrEqual(5);
      for (const [q, a] of FAQ[r.id]) { expect(q, r.id).toBeTruthy(); expect(a, r.id).toBeTruthy(); }
    }
  });
});

describe('TCA PRC-152 + KDU', () => {
  const devices = { radio: PRC152, kdu: PRC152.kdu };
  it('chaque procédure est cohérente sur chaque appareil (touches, écrans)', () => {
    for (const a of PRC152.actions) {
      for (const via of a.supports) {
        const dev = devices[via];
        const ids = new Set(dev.keys.map((k) => k.id));
        const steps = a.steps(undefined, via);
        expect(steps.length, `${a.id}/${via}`).toBeGreaterThan(0);
        for (const s of steps) for (const act of s.actions) {
          expect(ids.has(act.key), `${a.id}/${via} : touche ${act.key}`).toBe(true);
          expect(dev.nested(act.screen)).toContain('<svg');
        }
        expect(dev.figure(steps[0].before)).toContain('lcd-slot');
      }
    }
  });
  it('les procédures au clavier se font aussi sur le KDU, pas celles du volume / PTT', () => {
    const sup = (id) => PRC152.actions.find((a) => a.id === id).supports;
    expect(sup('sql')).toEqual(['radio', 'kdu']);
    expect(sup('memoire')).toContain('kdu');
    expect(sup('allumer')).toEqual(['radio']);
    expect(sup('voie')).toEqual(['radio']);
    expect(sup('kdu')).toEqual(['kdu']);
  });
  it('sur le KDU : PRE + → PRE ▲, ◄ ► → joystick, chiffres inchangés', () => {
    const k = (id, via) => PRC152.actions.find((a) => a.id === id).steps(undefined, via);
    const flat = (s) => s.flatMap((x) => x.actions.map((a) => a.key));
    expect(flat(k('sql', 'kdu'))).toContain('PRE▲');
    expect(flat(k('sql', 'radio'))).toContain('PRE+');
    expect(k('sql', 'kdu')[0].texte).toContain('PRE ▲');
    expect(flat(k('opt', 'kdu'))).toContain('J►');
    expect(flat(k('frequence', 'kdu')).join('')).toBe('44600625');
  });
});

import { PRC152TRI } from '../src/radio/models/prc152tri.js';

describe('TRI PRC-152', () => {
  const ids = new Set(PRC152TRI.keys.map((k) => k.id));
  const keysOf = (steps) => steps.flatMap((s) => s.actions);
  const last = (steps) => keysOf(steps).at(-1)?.screen ?? steps.at(-1).before;
  const act = (id, v) => PRC152TRI.actions.find((a) => a.id === id).steps(v);

  it('toutes les procédures sont cohérentes (touches, textes, écran)', () => {
    for (const a of PRC152TRI.actions.filter((x) => x.supports.includes('radio'))) {
      const steps = a.steps();
      expect(steps.length, a.id).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.texte, a.id).toBeTruthy();
        for (const k of s.actions) {
          expect(ids.has(k.key), `${a.id} : touche ${k.key}`).toBe(true);
          expect(PRC152TRI.nested(k.screen)).toContain('<svg');
        }
      }
      expect(PRC152TRI.figure(steps[0].before)).toContain('lcd-slot');
    }
  });
  it('menu 26 SQL : ENT, ► ×25, ENT', () => {
    const k = keysOf(act('sql', { sql: '3' }));
    expect(k[0].key).toBe('ENT');
    expect(k[1]).toMatchObject({ key: '►', repeat: 25 });
    expect(last(act('sql', { sql: '3' })).sql).toBe(3);
  });
  it('puissance par ENT + 7 en boucle MOD → LOW → HIGH', () => {
    expect(keysOf(act('puissance', { power: 'LOW' })).map((a) => a.key).join(' ')).toBe('ENT 7');
    expect(keysOf(act('puissance', { power: 'HIGH' })).map((a) => a.key).join(' ')).toBe('ENT 7 ENT 7');
    expect(last(act('puissance', { power: 'HIGH' })).power).toBe('HIGH');
  });
  it('fréquence 446.00625 → 8 chiffres ; relais −8 MHz', () => {
    expect(keysOf(act('frequence', { freq: '446.00625' })).map((a) => a.key).join('')).toBe('44600625');
    expect(last(act('relais', { rx: '438.75000', tx: '430.75000' })).type).toBe('TYPE-');
  });
});

describe('TRI PRC-152 + KDU', () => {
  const devices = { radio: PRC152TRI, kdu: PRC152TRI.kdu };
  it('chaque procédure est cohérente sur chaque appareil', () => {
    for (const a of PRC152TRI.actions) {
      for (const via of a.supports) {
        const dev = devices[via];
        const ids = new Set(dev.keys.map((k) => k.id));
        const steps = a.steps(undefined, via);
        for (const s of steps) for (const k of s.actions) expect(ids.has(k.key), `${a.id}/${via} : ${k.key}`).toBe(true);
        expect(dev.figure(steps[0].before)).toContain('lcd-slot');
      }
    }
  });
  it('menu au joystick sur le KDU, MONI reste sur la radio', () => {
    const sup = (id) => PRC152TRI.actions.find((a) => a.id === id).supports;
    expect(sup('sql')).toEqual(['radio', 'kdu']);
    expect(sup('voie')).toEqual(['radio']);
    const k = PRC152TRI.actions.find((a) => a.id === 'sql').steps(undefined, 'kdu');
    expect(k.flatMap((s) => s.actions.map((a) => a.key))).toContain('J►');
    expect(k[0].texte).toContain('joystick ►');
  });
});
