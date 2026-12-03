// Tests des calculs de fréquences UV-5R.
import { describe, it, expect } from 'vitest';
import { analyse, offset, entryDisplay } from '../src/radio/freq.js';

describe('analyse', () => {
  it('PMR446 canal 1 : 446.00625 → taper 446007, pas 6.25K', () => {
    expect(analyse('446.00625')).toMatchObject({ ok: true, main: '446.006', small: '25', typed: ['4', '4', '6', '0', '0', '7'], step: '6.25K', band: 'UHF' });
  });
  it('fréquence ronde VHF', () => {
    expect(analyse('145,500')).toMatchObject({ ok: true, main: '145.500', small: '', typed: ['1', '4', '5', '5', '0', '0'], band: 'VHF' });
  });
  it('pas 12,5 kHz (145.6875) et pas 5 kHz (145.510)', () => {
    expect(analyse('145.6875')).toMatchObject({ main: '145.687', small: '50', typed: '145688'.split(''), step: '6.25K' });
    expect(analyse('145.510')).toMatchObject({ step: '5.00K', small: '' });
  });
  it('refus hors bande ou hors pas', () => {
    expect(analyse('300.000').ok).toBe(false);
    expect(analyse('446.0061').ok).toBe(false);
    expect(analyse('abc').ok).toBe(false);
  });
});

describe('offset relais', () => {
  it('VHF -600 kHz', () => {
    expect(offset('145.600', '145.000')).toMatchObject({ ok: true, dir: '-', display: '00.600', typed: '00600'.split(''), method: 'offset' });
  });
  it('UHF +5 MHz', () => {
    expect(offset('438.000', '443.000')).toMatchObject({ dir: '+', display: '05.000', typed: '05000'.split('') });
  });
  it('décalage hors pas de 10 kHz → méthode « split »', () => {
    expect(offset('446.00625', '446.01875')).toMatchObject({ method: 'split', dir: '+' });
  });
  it('simplex', () => {
    expect(offset('446.00625', '446.00625')).toMatchObject({ dir: 'OFF' });
  });
});

it('affichage progressif de la saisie', () => {
  expect(entryDisplay(['4', '4'])).toBe('44-----');
  expect(entryDisplay(['4', '4', '6', '0'])).toBe('446.0--');
});
