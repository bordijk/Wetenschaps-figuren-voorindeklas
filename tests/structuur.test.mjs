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

test('zeshoekig rooster: buren, benzeenring en zigzag', () => {
  // elk punt heeft 6 buren, allemaal op afstand 1
  for (const [x, y] of [[4, 3], [5, 3]]) {
    const p = app.gPos('hex', x, y); let n = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      const q = app.gPos('hex', x + dx, y + dy), d = Math.hypot(q.x - p.x, q.y - p.y);
      if (app.gAdj('hex', { x, y }, { x: x + dx, y: y + dy })) { n++; assert.ok(Math.abs(d - 1) < 1e-9); }
    }
    assert.equal(n, 6);
  }
  const g = app.gNear('hex', app.gPos('hex', 7, 2).x + .1, app.gPos('hex', 7, 2).y - .1);
  assert.equal(g.x, 7); assert.equal(g.y, 2);
  for (const [id, f] of [['benzeen', 'C_{6}H_{6}'], ['methylbenzeen', 'C_{7}H_{8}'], ['fenol', 'C_{6}H_{6}O'], ['benzeenzuur', 'C_{7}H_{6}O_{2}']]) {
    app.stLoad(id);
    assert.equal(app.sst.grid, 'hex');
    assert.equal(app.stFormulas(), f, id);
    assert.equal(app.stCheck().w.length, 0, `${id}: ${app.stCheck().w}`);
    // alle bindingen even lang (1 roostereenheid): een echte zeshoek
    for (const b of app.sst.bonds) { const A = app.sst.atoms.find(a => a.id === b.a), B = app.sst.atoms.find(a => a.id === b.b);
      const p = app.gPos('hex', A.x, A.y), q = app.gPos('hex', B.x, B.y); assert.ok(Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - 1) < 1e-9, id); }
    assert.ok(!/NaN|undefined/.test(app.buildST()));
  }
  // propaan op het zeshoekige rooster: zigzag met kloppende H-atomen; terug naar recht werkt ook
  app.stLoad('propaan'); app.stSetGrid('hex');
  assert.equal(app.stFormulas(), 'C_{3}H_{8}'); assert.equal(app.stCheck().w.length, 0);
  app.sst.grp = 'expand'; app.stLoad('propaanzuurG'); app.stSetGrid('hex'); assert.ok(!/NaN|undefined/.test(app.buildST())); app.sst.grp = 'compact';
  assert.ok(!/NaN|undefined/.test(app.stView()));
  app.stSetGrid('square'); app.stLoad('propaan');
  assert.equal(app.stCheck().w.length, 0);
});

test('ladingen en radicalen in de structuurformule-editor', () => {
  app.stLoad('methanol');
  const s = app.sst, o = s.atoms.find(a => a.el === 'O'), h = s.atoms.find(a => a.el === 'H' && s.bonds.some(b => (b.a === a.id && b.b === o.id) || (b.b === a.id && b.a === o.id)));
  s.tool = 'erase'; app.stClick(h, null, null);
  s.tool = 'chg'; app.stClick(o, null, null); app.stClick(o, null, null);   // + → −
  assert.equal(o.chg, '−');
  assert.equal(app.stCheck().w.length, 0, 'methanolaat-ion: O⁻ met één binding klopt');
  assert.match(app.buildST(), />−</);
  s.tool = 'rad'; const c = s.atoms.find(a => a.el === 'C'); app.stClick(c, null, null);
  assert.ok(app.stCheck().w.some(t => t.includes('te veel')));
  s.tool = 'draw';
});

test('zeshoekig rooster gegroepeerd: de ring blijft een regelmatige zeshoek (niet platgedrukt)', () => {
  app.stLoad('benzeen'); app.sst.view = 'grouped';
  const svg = app.buildST(); app.sst.view = 'full';
  // de zes C-labels (CH) liggen op een cirkel: alle afstanden tot het midden gelijk
  const pts = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*text-anchor="start"[^>]*><tspan[^>]*>CH</g)].map(m => [+m[1], +m[2]]);
  assert.equal(pts.length, 6);
  const cx = pts.reduce((s, p) => s + p[0], 0) / 6, cy = pts.reduce((s, p) => s + p[1], 0) / 6;
  const r = pts.map(p => Math.hypot(p[0] - cx, p[1] - cy));
  assert.ok(Math.max(...r) - Math.min(...r) < 2, r.join(' '));
  app.stSetGrid('square');
});
