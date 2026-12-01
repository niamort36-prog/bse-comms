// Tests du format d'affichage des messages (§5).
import { describe, it, expect } from 'vitest';
import { messageLine, formatTime } from '../src/lib/format.js';

const at = (h, m) => new Date(2026, 11, 20, h, m).toISOString();
const ctx = {
  channelsById: {
    c1: { id: 'c1', type: 'squad', name: 'Alpha' },
    c2: { id: 'c2', type: 'faction', name: 'Canal Faction' },
  },
  playersById: { p2: { id: 'p2', callsign: 'ZULU-2' } },
};

describe('format des messages', () => {
  it('heure au format radio', () => {
    expect(formatTime(at(9, 5))).toBe('09h05');
  });

  it('« destinataire de émetteur » + code + catégorie', () => {
    const msg = {
      created_at: at(14, 12), channel_id: 'c1', sender_callsign: 'ZULU-2', category: 1,
      code: '1-2-1-L03-4-1', text: 'En mouvement vers Objectif, ETA 10 mn, opérationnel 100 %.',
    };
    expect(messageLine(msg, ctx)).toBe(
      '> 14h12 / ALPHA de ZULU-2 [1-2-1-L03-4-1] — SITREP : En mouvement vers Objectif, ETA 10 mn, opérationnel 100 %.');
  });

  it('code masquable, canal faction et message direct', () => {
    const msg = { created_at: at(8, 0), channel_id: 'c2', sender_callsign: 'X-1', category: 9, code: '9', text: 'ok' };
    expect(messageLine(msg, { ...ctx, showCode: false })).toBe('> 08h00 / FACTION de X-1 — CUSTOM : ok');
    const direct = { created_at: at(8, 1), recipient_player_id: 'p2', sender_callsign: 'X-1', category: 9, code: '9', text: 'reçu' };
    expect(messageLine(direct, ctx)).toBe('> 08h01 / ZULU-2 de X-1 [9] — CUSTOM : reçu');
  });
});
