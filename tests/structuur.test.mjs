import test from 'node:test';
import assert from 'node:assert/strict';
import { laadApp } from './laad.mjs';

const app = laadApp();

test('voorbeelden krijgen de juiste molecuulformule en kloppende bindingen', () => {
  const verwacht = {
    methaan: 'CH_{4}', ethaan: 'C_{2}H_{6}', methylpropaan: 'C_{4}H_{10}', dimethylpropaan: 'C_{5}H_{12}',
    etheen: 'C_{2}H_{4}', ethyn: 'C_{2}H_{2}', ethanol: 'C_{2}H_{6}O', propaan2ol: 'C_{3}H_{8}O', glycerol: 'C_{3}H_{8}O_{3}',
    dichloormethaan: 'CH_{2}Cl_{2}', ethaanzuur: 'C_{2}H_{4}O_{2}', ethylethanoaat: 'C_{4}H_{8}O_{2}',
    methaanamine: 'CH_{5}N', propanon: 'C_{3}H_{6}O', water: 'H_{2}O', ammoniak: 'NH_{3}', co2: 'CO_{2}',
  };
  for (const [id, f] of Object.entries(verwacht)) {
    app.stLoad(id);
    assert.equal(app.stFormulas(), f, id);
    assert.equal(app.stCheck().w.length, 0, `${id}: ${app.stCheck().w}`);
    assert.ok(!/NaN|undefined/.test(app.buildST()), id);
  }
});

test('etheen: de H-atomen staan schuin, niet in een rechte hoek', () => {
  app.stLoad('etheen');
  const hs = app.sst.atoms.filter(a => a.el === 'H');
  assert.equal(hs.length, 4);
  for (const h of hs) {
    const b = app.sst.bonds.find(b => b.a === h.id || b.b === h.id);
    const c = app.sst.atoms.find(a => a.id === (b.a === h.id ? b.b : b.a));
    assert.ok(Math.abs(c.x - h.x) === 1 && Math.abs(c.y - h.y) === 1, 'H schuin naast zijn eigen C-atoom');
  }
});

test('tekenen met klikken: atoom, binding en dubbele binding', () => {
  const s = app.sst;
  s.atoms = []; s.bonds = []; s.marks = []; s.sel = null; s.tool = 'draw';
  s.el = 'C'; app.stClick(null, null, { x: 3, y: 3 });
  app.stClick(null, null, { x: 4, y: 3 });            // naast het gekozen C-atoom: binding erbij
  assert.equal(s.bonds.length, 1);
  app.stClick(null, s.bonds[0], null);                // klik op de binding: dubbel
  assert.equal(s.bonds[0].o, 2);
  assert.equal(app.stFillH(), 0);
  assert.equal(app.stFormulas(), 'C_{2}H_{4}');
  s.el = 'O'; app.stClick(null, null, { x: 9, y: 3 }); // los molecuul
  assert.equal(app.stFormulas(), 'C_{2}H_{4}, O');
  assert.ok(app.stCheck().w.some(t => t.includes('te weinig')));
});

test('te veel bindingen geeft een melding', () => {
  app.stLoad('methaan');
  app.sst.bonds[0].o = 2;
  assert.ok(app.stCheck().w.some(t => t.includes('te veel')));
});

test('weergaven: gegroepeerd, lege H-plekken en editor tekenen zonder fouten', () => {
  app.stLoad('ethanol');
  for (const [view, hMode, lp] of [['grouped', 'show', 'line'], ['full', 'blank', 'dot'], ['full', 'hide', 'none']]) {
    Object.assign(app.sst, { view, hMode, lp, label: 'formula' });
    const svg = app.buildST();
    assert.ok(!/NaN|undefined/.test(svg), view + hMode);
    if (view === 'grouped') assert.match(svg, /H<\/tspan><tspan[^>]*>3/);
  }
  assert.ok(!/NaN|undefined/.test(app.stView()));
  Object.assign(app.sst, { view: 'full', hMode: 'show', lp: 'none', label: 'none' });
});

test('H-atomen bij C=O met twee buren staan recht; naam vervalt na een wijziging', () => {
  app.stLoad('ethanal');
  const c = app.sst.atoms.find(a => a.el === 'C' && app.sst.bonds.some(b => b.o === 2 && (b.a === a.id || b.b === a.id)));
  const h = app.sst.atoms.find(a => a.el === 'H' && app.sst.bonds.some(b => (b.a === a.id && b.b === c.id) || (b.b === a.id && b.a === c.id)));
  assert.ok(h.x === c.x || h.y === c.y, 'H recht naast C');
  app.sst.label = 'name';
  assert.match(app.buildST(), /ethanal/);
  app.stFillH(); app.sst.atoms.find(a => a.el === 'O').el = 'S';
  assert.doesNotMatch(app.buildST(), /ethanal/);
  assert.ok(app.lastWarn.some(t => t.includes('veranderd')));
  app.sst.label = 'none';
});

test('groepen: –OH en –COOH als één label, juiste formule en geen meldingen', () => {
  for (const [id, f] of [['ethanolG', 'C_{2}H_{6}O'], ['ethaanzuurG', 'C_{2}H_{4}O_{2}'], ['glycineG', 'C_{2}H_{5}NO_{2}'], ['ethylethanoaatG', 'C_{4}H_{8}O_{2}']]) {
    app.stLoad(id);
    assert.equal(app.stFormulas(), f, id);
    assert.equal(app.stCheck().w.length, 0, `${id}: ${app.stCheck().w}`);
  }
  app.stLoad('ethanolG');
  const svg = app.buildST();
  assert.match(svg, />OH</);                        // –OH, geen losse O en H
  assert.ok(!app.sst.atoms.some(a => a.el === 'O'));
  app.sst.gname = 'on';
  assert.match(app.buildST(), /hydroxylgroep/);
  app.sst.gname = 'off';
  // groep met de rest rechts: HO–
  app.stLoad('glycineG');
  assert.match(app.buildST(), /H<\/tspan><tspan[^>]*>2<\/tspan><tspan[^>]*>N/);
});

test('groepen uitgebreid: –COOH wordt C(=O)–OH, –COO– wordt C(=O)–O–; het model blijft compact', () => {
  app.stLoad('ethaanzuurG');
  app.sst.grp = 'expand';
  const e = app.stExpand();
  assert.deepEqual(e.atoms.map(a => a.el).filter(x => x !== 'H').sort().join(','), 'C,C,O,OH');
  assert.equal(e.bonds.filter(b => b.o === 2).length, 1);
  const svg = app.buildST();
  assert.match(svg, />OH</); assert.ok(!/COOH/.test(svg.replace(/<[^>]+>/g, '')));
  assert.ok(app.sst.atoms.some(a => a.el === 'COOH'), 'model ongewijzigd');
  app.sst.gname = 'on'; assert.match(app.buildST(), /carboxylgroep/); app.sst.gname = 'off';
  app.stLoad('ethylethanoaatG');
  const e2 = app.stExpand();
  assert.equal(e2.atoms.filter(a => a.el === 'O').length, 2);
  assert.equal(new Set(e2.atoms.map(a => a.x + ',' + a.y)).size, e2.atoms.length, 'geen atomen op elkaar');
  for (const id of ['glycineG', 'ethanalG', 'propaanzuurG', 'methylethanoaatG']) { app.stLoad(id); assert.ok(!/NaN|undefined/.test(app.buildST()), id); }
  app.sst.grp = 'compact';
});

test('eigen tekst in plaats van een atoom: CH en CH_2 als label, telt mee in de formule', () => {
  const s = app.sst;
  s.atoms = []; s.bonds = []; s.marks = []; s.sel = null; s.tool = 'draw'; s.grp = 'compact';
  s.el = 'CH_3'; app.stClick(null, null, { x: 2, y: 2 });
  s.el = 'CH_2'; app.stClick(null, null, { x: 3, y: 2 });
  s.el = 'OH'; app.stClick(null, null, { x: 4, y: 2 });
  assert.equal(s.bonds.length, 2);
  assert.equal(app.stFormulas(), 'C_{2}H_{6}O');
  assert.equal(app.stCheck().w.length, 0);
  assert.equal(app.stFillH(), 0); assert.equal(s.atoms.length, 3, 'geen H-atomen bij eigen tekst');
  const svg = app.buildST();
  assert.match(svg, />CH<\/tspan><tspan[^>]*>2</);
  s.el = 'xyz'; app.stClick(null, null, { x: 8, y: 5 });
  assert.ok(!/NaN|undefined/.test(app.buildST()));
});
