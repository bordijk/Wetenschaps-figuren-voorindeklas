import test from 'node:test';
import assert from 'node:assert/strict';
import { laadApp } from './laad.mjs';

const app = laadApp();
const p = app.pst;
const zet = o => { Object.assign(p, { mode: 'poly', blank: 'none', unitBox: 'off', split: 'off' }, o); app.poGen(); };
const tel = el => p.M.atoms.filter(a => a.el === el).length;
const schoon = () => { const c = app.poCheck(p.M); assert.equal(c.w.length, 0, c.w.join(' ')); assert.ok(!/NaN|undefined/.test(app.buildPO())); };

test('additie: alle monomeren, polymeren en reacties kloppen', () => {
  for (const mono of Object.keys(app.PO_ADD)) for (const show of ['mono', 'poly', 'rx']) for (const not of ['wave', 'brk']) {
    zet({ ptype: 'add', mono, show, not, units: 3 }); schoon();
  }
  zet({ ptype: 'add', mono: 'etheen', show: 'mono' });
  assert.equal(tel('C'), 2); assert.equal(tel('H'), 4);
  assert.equal(p.M.bonds.filter(b => b.o === 2).length, 1);
  zet({ ptype: 'add', mono: 'etheen', show: 'poly', not: 'wave', units: 3 });
  assert.equal(tel('C'), 6); assert.equal(tel('~'), 2); assert.equal(p.M.bonds.filter(b => b.o === 2).length, 0);
  zet({ ptype: 'add', mono: 'propeen', show: 'poly', not: 'brk' });
  assert.equal(p.M.brks.length, 2); assert.equal(tel('*'), 2); assert.equal(tel('CH3'), 1);
  assert.match(app.buildPO(), />n</);
});

test('condensatie: polyester, polyamide en uit één monomeer', () => {
  for (const [ptype, sets] of [['ester', ['diol', app.PO_DIOL]], ['amide', ['amin', app.PO_AMIN]], ['een', ['een', app.PO_EEN]]])
    for (const k of Object.keys(sets[1])) for (const show of ['mono', 'poly', 'rx']) {
      zet({ ptype, [sets[0]]: k, zuur: 'barn', show, not: 'wave', units: 2 }); schoon();
    }
  // ethaandiol + butaandizuur → polyester: per eenheid 2 esterbindingen, dus 2 C=O
  zet({ ptype: 'ester', diol: 'glycol', zuur: 'barn', show: 'poly', not: 'wave', units: 2 });
  assert.equal(tel('C'), 12); assert.equal(tel('O'), 8); assert.equal(p.M.bonds.filter(b => b.o === 2).length, 4);
  // monomeren: HO–…–OH heeft 2 H-atomen aan O
  zet({ ptype: 'ester', diol: 'glycol', zuur: 'barn', show: 'mono', split: 'on' });
  assert.equal(tel('O'), 2 + 4); assert.ok(p.M.atoms.filter(a => a.w).length === 6);   // 2× H en 2× (O + H)
  assert.ok(app.buildPO().includes('stroke-dasharray="3 3"'));
  // reactievergelijking met water
  zet({ ptype: 'ester', show: 'rx', not: 'brk' });
  assert.match(app.buildPO(), /2n/); assert.ok(p.M.texts.some(t => t.t === '2n H_2O'));
  zet({ ptype: 'een', een: 'melkzuur', show: 'rx', not: 'wave', units: 3 });
  assert.ok(p.M.texts.some(t => t.t === '3 H_2O'));
  zet({ ptype: 'amide', amin: 'hexdiam', zuur: 'adipine', show: 'poly' });
  assert.match(p.name, /nylon-6,6/);
});

test('toets: het polymeer leeg laten en de uitwerking tonen', () => {
  zet({ ptype: 'add', mono: 'chlooretheen', show: 'rx', not: 'wave', units: 2, blank: 'none' });
  const vol = app.buildPO();
  zet({ ptype: 'add', mono: 'chlooretheen', show: 'rx', not: 'wave', units: 2, blank: 'prod' });
  const leeg = app.buildPO();
  assert.ok((leeg.match(/>Cl</g) || []).length === 1, 'alleen de Cl van het monomeer');
  assert.ok((vol.match(/>Cl</g) || []).length === 3);
  assert.equal(leeg.match(/width="(\d+)"/)[1], vol.match(/width="(\d+)"/)[1], 'de lege ruimte blijft even groot');
  const uit = app.poSVG(Object.assign(app.poOpt(), { hideBl: false }));
  assert.ok((uit.match(/>Cl</g) || []).length === 3);
});

test('mechanismen: kloppende bindingen, radicalen en pijlen', () => {
  for (const k of Object.keys(app.PO_MECH)) {
    app.poLoadMech(k); schoon();
    assert.ok(p.M.arrows.length > 0, k);
  }
  app.poLoadMech('prop1');
  assert.equal(p.M.atoms.filter(a => a.rad).length, 2);
  assert.equal(p.M.arrows.filter(r => r.h === 'h').length, 3);
  const svg = app.buildPO();
  assert.ok((svg.match(/<path d="M[^"]*Q/g) || []).length >= 3, 'gebogen pijlen');
  app.poLoadMech('hetero');
  assert.match(app.buildPO(), /<polygon/);                 // volle pijlpunt
});

test('editor: atomen, golfje, radicaal, haakjes en een vishaak tekenen', () => {
  p.M = { atoms: [], bonds: [], texts: [], arrows: [], brks: [], boxes: [], marks: [], nid: 1 }; p.sel = null; p.as = null;
  p.tool = 'draw';
  for (const [el, x] of [['~', 1], ['C', 2], ['C', 3], ['~', 4]]) { p.el = el; app.poClick({ pt: { x, y: 2 } }); if (el === '~' && x === 1) p.sel = p.M.atoms[0].id; }
  assert.equal(p.M.bonds.length, 3);
  assert.equal(app.poFillH(p.M), 0);
  assert.equal(p.M.atoms.filter(a => a.el === 'H').length, 4);
  p.tool = 'rad'; app.poClick({ a: p.M.atoms[2] });
  assert.equal(p.M.atoms[2].rad, 1);
  assert.ok(app.poCheck(p.M).w.length > 0, 'C met radicaal en vier bindingen klopt niet');
  p.tool = 'arrow'; p.arrowH = 'h';
  app.poClick({ a: p.M.atoms[2] }); app.poClick({ pt: { x: 3, y: 4 } });
  assert.equal(p.M.arrows.length, 1); assert.equal(p.M.arrows[0].h, 'h');
  app.poClick({ r: p.M.arrows[0] }); assert.equal(p.M.arrows[0].side, -1);
  p.tool = 'brk'; const b = p.M.bonds.find(x => x.a === p.M.atoms[0].id || x.b === p.M.atoms[0].id);
  app.poClick({ b }); app.poClick({ b }); assert.equal(p.M.brks[0].s, 'r');
  p.tool = 'erase'; app.poClick({ a: p.M.atoms[2] });
  assert.equal(p.M.arrows.length, 0, 'pijl verdwijnt met zijn atoom');
  assert.ok(!/NaN|undefined/.test(app.poView()));
  p.tool = 'draw';
});

test('golfje: liggend naast het atoom, dwars of als golvende binding', () => {
  zet({ ptype: 'add', mono: 'propeen', show: 'poly', not: 'wave', units: 3 });
  const paden = () => (app.buildPO().match(/<path d="M[^"]*Q[^"]*"/g) || []);
  for (const endSt of ['tilde', 'cross', 'wavy']) { p.endSt = endSt; assert.equal(paden().length, 2, endSt); }
  // liggend: het golfje loopt horizontaal (begin en eind op dezelfde hoogte), zonder rechte binding naar het eind
  p.endSt = 'tilde';
  const [m] = paden(); const nums = m.match(/-?[\d.]+/g).map(Number);
  assert.equal(nums[1], nums[nums.length - 1]);
  assert.notEqual(nums[0], nums[nums.length - 2]);
  p.endSt = 'cross';
  assert.equal(paden()[0].match(/-?[\d.]+/g).map(Number)[0], paden()[0].match(/-?[\d.]+/g).map(Number).at(-2), 'dwars: verticaal');
  p.endSt = 'tilde';
});

test('eigen tekst in de polymeer-editor: ~CH_2–CH~ zonder meldingen', () => {
  p.M = { atoms: [], bonds: [], texts: [], arrows: [], brks: [], boxes: [], marks: [], nid: 1 }; p.sel = null; p.tool = 'draw';
  for (const [el, x] of [['~', 1], ['CH_2', 2], ['CH', 3], ['~', 4]]) { p.el = el; app.poClick({ pt: { x, y: 2 } }); if (x === 1) p.sel = p.M.atoms[0].id; }
  p.el = 'CH_3'; p.sel = p.M.atoms[2].id; app.poClick({ pt: { x: 3, y: 3 } });
  assert.equal(p.M.bonds.length, 4);
  assert.equal(app.poCheck(p.M).w.length, 0);
  assert.equal(app.poFillH(p.M), 0); assert.equal(p.M.atoms.filter(a => a.el === 'H').length, 0);
  const svg = app.buildPO(); assert.match(svg, />CH</); assert.ok(!/NaN|undefined/.test(svg));
});
