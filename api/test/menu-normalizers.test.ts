import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getTodayIstDate,
  normalizeBasePrepName,
  normalizePackagingCode,
  normalizeSku,
  normalizeStationName,
  parseIsoDateOnly,
  parsePrepTime,
  parseVegMark,
  rupeesToPaise,
} from '../src/modules/menu/menu.normalizers';

describe('menu.normalizers', () => {
  it('normalizes all 17 observed Excel station spellings to 7 canonical stations', () => {
    const cases: [string, string][] = [
      ['Curry station', 'CURRY'],
      ['CURRY', 'CURRY'],
      ['Curry', 'CURRY'],
      ['Gravy', 'CURRY'],
      ['Wok station', 'WOK'],
      ['WOK', 'WOK'],
      ['Wok', 'WOK'],
      ['Chinese', 'WOK'],
      ['Tawa station', 'TAWA'],
      ['BIRYANI', 'BIRYANI'],
      ['Grill', 'GRILL'],
      ['GRILL', 'GRILL'],
      ['Tandoor', 'GRILL'],
      ['Fry', 'FRY'],
      ['Fryer', 'FRY'],
      ['Cold/Assembly', 'COLD'],
      ['COLD', 'COLD'],
      ['Cold station', 'COLD'],
    ];

    for (const [input, expected] of cases) {
      assert.equal(normalizeStationName(input), expected, `station "${input}"`);
    }

    assert.throws(() => normalizeStationName('Mystery Station'), /Unrecognized station/);
    assert.throws(() => normalizeStationName('   '), /cannot be blank/);
  });

  it('parses all observed Excel prep time formats and rejects invalid values', () => {
    assert.equal(parsePrepTime(12), 12);
    assert.equal(parsePrepTime('12'), 12);
    assert.equal(parsePrepTime('12 min'), 12);
    assert.equal(parsePrepTime('12m'), 12);
    assert.equal(parsePrepTime('15 mins'), 15);
    assert.equal(parsePrepTime('0:12'), 12);
    assert.equal(parsePrepTime('1:15'), 75);
    assert.equal(parsePrepTime('10-12'), 12);
    assert.equal(parsePrepTime('12-10'), 12);
    assert.equal(parsePrepTime(18), 18);

    assert.throws(() => parsePrepTime(0), /between 1 and 120/);
    assert.throws(() => parsePrepTime(121), /between 1 and 120/);
    assert.throws(() => parsePrepTime(12.5), /whole number/);
    assert.throws(() => parsePrepTime('0:65'), /Invalid H:MM/);
    assert.throws(() => parsePrepTime('soon'), /Unrecognized prep time/);
    assert.throws(() => parsePrepTime(''), /cannot be blank/);
  });

  it('parses all observed veg/non-veg spellings strictly', () => {
    assert.equal(parseVegMark('veg'), true);
    assert.equal(parseVegMark('Veg'), true);
    assert.equal(parseVegMark('vegetarian'), true);
    assert.equal(parseVegMark('Non-Veg'), false);
    assert.equal(parseVegMark('NV'), false);
    assert.equal(parseVegMark('non veg'), false);
    assert.equal(parseVegMark('non-vegetarian'), false);

    assert.throws(() => parseVegMark(''), /Unrecognized veg/);
    assert.throws(() => parseVegMark('unknown'), /Unrecognized veg/);
  });

  it('normalizes packaging codes, SKUs, base prep names, rupees, and dates', () => {
    assert.equal(normalizePackagingCode('bowl 750ml'), 'BWL-750');
    assert.equal(normalizePackagingCode('BWL750'), 'BWL-750');
    assert.equal(normalizePackagingCode('BWL-750'), 'BWL-750');
    assert.equal(normalizePackagingCode('3 comp tray'), 'DD-3CP');
    assert.equal(normalizePackagingCode('box'), 'WS-BOX');
    assert.equal(normalizePackagingCode('foil+bag'), 'WS-FOIL');
    assert.equal(normalizePackagingCode('custom box'), 'CUSTOM-BOX');

    assert.equal(normalizeBasePrepName('  RAJMA  '), 'rajma');
    assert.equal(normalizeBasePrepName('Butter   Chicken  Gravy'), 'butter chicken gravy');
    assert.equal(normalizeSku(' bo 105 '), 'BO105');

    assert.equal(rupeesToPaise(269), 26900);
    assert.equal(rupeesToPaise(199.5), 19950);
    assert.throws(() => rupeesToPaise(-1), /non-negative/);

    // 2026-12-21T20:00:00Z is 2026-12-22T01:30:00+05:30 (next IST calendar day)
    const istNextDay = getTodayIstDate(new Date('2026-12-21T20:00:00.000Z'));
    assert.equal(istNextDay.toISOString(), '2026-12-22T00:00:00.000Z');
    assert.equal(parseIsoDateOnly('2026-12-21').toISOString(), '2026-12-21T00:00:00.000Z');
    assert.throws(() => parseIsoDateOnly('2026-02-31'), /Invalid calendar date/);
  });
});
