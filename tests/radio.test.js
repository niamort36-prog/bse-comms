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
    const fin = last(UV5R.actions.find((a) => a.id === 'pmr446').steps());
    expect(fin.icons).toEqual(expect.arrayContaining(['N', 'L', 'CT']));
    expect(fin.lines[0]).toMatchObject({ text: '446.006', small: '25', ch: '1' });
  });

  it('menu : nom et numéro en haut, valeur en bas', () => {
    const steps = UV5R.actions.find((a) => a.id === 'memch').steps();
    const s = steps.flatMap((x) => x.actions).find((a) => a.key === '7').screen;
    expect(s.lines[0]).toMatchObject({ text: 'MEM-CH', ch: '27' });
  });
});
