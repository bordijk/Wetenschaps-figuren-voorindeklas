/* ---------- Polymeer- en mechanisme-editor ---------- */
// Drie manieren om te beginnen: een polymeer opbouwen uit monomeren (additie, polyester, polyamide),
// een stap uit een reactiemechanisme (met halve pijlen/vishaken en volle pijlen) of vrij tekenen.
// Alles komt in hetzelfde model terecht en is daarna met de hand te bewerken door op de figuur te klikken.
// Gebruikt van structuur.js: ST_VAL, ST_VE, ST_GRP, stExpB, gPos, gNbs, gAdj, gAng, gNear, gFill, HX, ST_SIZE, ST_LET, angSep, combos, segDist, stGrpBtn; van lewis.js: freeDirs.
const PO_E=40,PO_M=24;                       // roosterafstand en marge in de editor
const PO_ELS=['C','H','O','N','Cl','Br','F','S','R','~','*'];
const PO_ELNAAM={'~':'golfje','*':'open eind (voor haakjes)',R:'R (rest)'};

// Zijgroepen per C-atoom: [boven, onder]; '=O' is een dubbel gebonden O-atoom, andere sleutels zijn atomen of groepen uit ST_GRP
const PO_ADD={
  etheen:['etheen','polyetheen (PE)',['H','H'],['H','H']],
  propeen:['propeen','polypropeen (PP)',['H','H'],['H','CH3']],
  chlooretheen:['chlooretheen (vinylchloride)','polychlooretheen (PVC)',['H','H'],['H','Cl']],
  styreen:['fenyletheen (styreen)','polyfenyletheen (polystyreen, PS)',['H','H'],['H','C6H5']],
  tfe:['tetrafluoretheen','polytetrafluoretheen (PTFE, teflon)',['F','F'],['F','F']],
  nitril:['propeennitril (acrylonitril)','polypropeennitril',['H','H'],['H','CN']],
  dichloor:['1,1-dichlooretheen','poly(1,1-dichlooretheen)',['H','H'],['Cl','Cl']],
  buteen:['but-2-een','poly(but-2-een)',['H','CH3'],['H','CH3']],
  mma:['methyl-2-methylpropenoaat','polymethylmethacrylaat (PMMA, perspex)',['H','H'],['CH3','COOCH3']],
};
// Ketens als 'El boven onder|…' (een lege plek is '-')
const PO_DIOL={glycol:['ethaan-1,2-diol','O|C H H|C H H|O'],propdiol:['propaan-1,3-diol','O|C H H|C H H|C H H|O'],butdiol:['butaan-1,4-diol','O|C H H|C H H|C H H|C H H|O']};
const PO_ZUUR={oxaal:['ethaandizuur','C =O|C =O'],malon:['propaandizuur','C =O|C H H|C =O'],barn:['butaandizuur','C =O|C H H|C H H|C =O'],
  adipine:['hexaandizuur','C =O|C H H|C H H|C H H|C H H|C =O'],tere:['benzeen-1,4-dicarbonzuur','C =O|C6H4|C =O']};
const PO_AMIN={etdiam:['ethaan-1,2-diamine','N H|C H H|C H H|N H'],hexdiam:['hexaan-1,6-diamine','N H|C H H|C H H|C H H|C H H|C H H|C H H|N H']};
const PO_EEN={glycolzuur:['hydroxyethaanzuur','O|C H H|C =O','polyhydroxyethaanzuur (polyester)'],melkzuur:['2-hydroxypropaanzuur (melkzuur)','O|C H CH3|C =O','polymelkzuur (PLA)'],
  glycine:['aminoethaanzuur (glycine)','N H|C H H|C =O','polypeptide (eiwit)'],alanine:['2-aminopropaanzuur (alanine)','N H|C H CH3|C =O','polypeptide (eiwit)'],
  aminohex:['6-aminohexaanzuur','N H|C H H|C H H|C H H|C H H|C H H|C =O','nylon-6']};
const poNodes=s=>s.split('|').map(t=>{const[el,up='-',dn='-']=t.trim().split(/\s+/);return{el,up:up==='-'?'':up,dn:dn==='-'?'':dn}});

// Mechanismen. at: [El, x, y, {rad, chg}], b: bindingen 'i-j' / 'i=j', t: [x, y, tekst, klein?], ar: [van, naar, 'h'|'f', kant]
// Eindpunten van pijlen: 'a3' atoom, 'b2-3' binding, 'p4,2' roosterpunt. fill: H-atomen aanvullen.
// Pijlkant: 1 = bocht links van de looprichting (van links naar rechts dus boven), −1 = andersom. {to:i}: enkele binding naar atoom i.
const PO_MECH={
  init:{n:'Initiatie: R–R splitst in twee radicalen',at:[['R',2,2],['R',3,2],['R',8,2,{rad:1}],['R',10,2,{rad:1}]],b:'0-1',
    t:[[5.5,2,'→'],[5.5,1.35,'licht of warmte',1],[9,2,'+']],ar:[['b0-1','a0','h',-1],['b0-1','a1','h',1]]},
  prop1:{n:'Propagatie: een radicaal reageert met etheen',
    at:[['R',1,2,{rad:1}],['C',3,2],['C',4,2],['H',3,1,{to:1}],['H',3,3,{to:1}],['H',5,1,{to:2}],['H',5,3,{to:2}],
      ['R',9,2],['C',10,2],['C',11,2,{rad:1}],['H',10,1,{to:8}],['H',10,3,{to:8}],['H',11,1,{to:9}],['H',11,3,{to:9}]],b:'1=2,7-8,8-9',
    t:[[7,2,'→']],ar:[['a0','p2,2','h',-1],['b1-2','p2,2','h',-1],['b1-2','a2','h',1]]},
  groei:{n:'Ketengroei: het radicaal aan het eind van de keten reageert met het volgende monomeer',
    at:[['~',1,2],['C',2,2],['C',3,2,{rad:1}],['H',2,1,{to:1}],['H',2,3,{to:1}],['H',3,1,{to:2}],['H',3,3,{to:2}],
      ['C',5,2],['C',6,2],['H',5,1,{to:7}],['H',5,3,{to:7}],['H',7,1,{to:8}],['H',7,3,{to:8}],
      ['~',10,2],['C',11,2],['C',12,2],['C',13,2],['C',14,2,{rad:1}],
      ['H',11,1,{to:14}],['H',11,3,{to:14}],['H',12,1,{to:15}],['H',12,3,{to:15}],['H',13,1,{to:16}],['H',13,3,{to:16}],['H',14,1,{to:17}],['H',14,3,{to:17}]],
    b:'0-1,1-2,7=8,13-14,14-15,15-16,16-17',t:[[8.5,2,'→']],ar:[['a2','p4,2','h',-1],['b7-8','p4,2','h',-1],['b7-8','a8','h',1]]},
  term:{n:'Terminatie: twee radicalen vormen samen een binding',
    at:[['~',1,2],['C',2,2,{rad:1}],['H',2,1,{to:1}],['H',2,3,{to:1}],['C',4,2,{rad:1}],['~',5,2],['H',4,1,{to:4}],['H',4,3,{to:4}],
      ['~',8,2],['C',9,2],['C',10,2],['~',11,2],['H',9,1,{to:9}],['H',9,3,{to:9}],['H',10,1,{to:10}],['H',10,3,{to:10}]],
    b:'0-1,4-5,8-9,9-10,10-11',t:[[6.5,2,'→']],ar:[['a1','p3,2','h',1],['a4','p3,2','h',-1]]},
  clhomo:{n:'Homolyse: Cl₂ splitst onder invloed van licht',at:[['Cl',2,2],['Cl',3,2],['Cl',8,2,{rad:1}],['Cl',10,2,{rad:1}]],b:'0-1',
    t:[[5.5,2,'→'],[5.5,1.35,'licht',1],[9,2,'+']],ar:[['b0-1','a0','h',-1],['b0-1','a1','h',1]]},
  clsub:{n:'Substitutie: een Cl-radicaal haalt een H-atoom weg uit methaan',
    at:[['C',2,2],['H',3,2,{to:0}],['Cl',5,2,{rad:1}],['H',1,2,{to:0}],['H',2,1,{to:0}],['H',2,3,{to:0}],
      ['C',10,2,{rad:1}],['H',9,2,{to:6}],['H',10,1,{to:6}],['H',10,3,{to:6}],['H',13,2],['Cl',14,2,{to:10}]],
    t:[[7.5,2,'→'],[11.5,2,'+']],ar:[['a2','p4,2','h',-1],['b0-1','p4,2','h',-1],['b0-1','a0','h',-1]]},
  hetero:{n:'Heterolyse: het elektronenpaar gaat naar Cl (volle pijl)',at:[['H',2,2],['Cl',3,2],['H',7,2,{chg:'+'}],['Cl',9,2,{chg:'−'}]],b:'0-1',
    t:[[5,2,'→'],[8,2,'+']],ar:[['b0-1','a1','f',1]]},
};

const PO0={mode:'poly',ptype:'add',mono:'etheen',diol:'glycol',zuur:'barn',amin:'hexdiam',een:'melkzuur',show:'rx',not:'wave',units:2,endSt:'tilde',endV:1,brkSt:'[',
  unitBox:'off',split:'off',mech:'prop1',
  M:null,sel:null,as:null,tool:'draw',grid:'square',el:'C',custom:'CH',arrowH:'h',txt:'+',
  view:'full',lp:'none',size:'M',hMode:'show',markStyle:'a',gname:'off',label:'none',name:'',title:'',caption:'',blank:'none',answer:'off'};
let pst;try{pst=JSON.parse(localStorage.getItem('sf.polymeer')||'null')}catch(e){}
pst=Object.assign(clone(PO0),pst||{});if(!pst.endV){pst.endSt='tilde';pst.endV=1}   // liggend golfje is nu de standaard
pst.sel=null;pst.as=null;
let poHist=[],poNote='';
const poEmpty=()=>({atoms:[],bonds:[],texts:[],arrows:[],brks:[],boxes:[],marks:[],nid:1});

/* ---------- Model (alles werkt op een model M) ---------- */
const poAt=(M,id)=>M.atoms.find(a=>a.id===id);
const poAtXY=(M,x,y)=>M.atoms.find(a=>a.x===x&&a.y===y);
const poBond=(M,a,b)=>M.bonds.find(o=>(o.a===a&&o.b===b)||(o.a===b&&o.b===a));
const poNb=(M,id)=>M.bonds.filter(o=>o.a===id||o.b===id).map(o=>({id:o.a===id?o.b:o.a,o:o.o}));
const poOrder=(M,id)=>poNb(M,id).reduce((s,n)=>s+n.o,0);
const poPseudo=el=>el==='~'||el==='*';
// Verwacht aantal bindingen, rekening houdend met een radicaal en een lading
const poExp=stExpB;   // verwacht aantal bindingen (structuur.js), met radicaal en lading
const poK=()=>pst.grid==='hex'?'hex':'square',poTX=()=>poK()==='hex'?HX:1;   // rooster; tekst en kaders schalen mee in de breedte
function poAdd(M,el,x,y,ex){const a=Object.assign({id:M.nid++,el,x,y},ex||{});M.atoms.push(a);return a}
function poLink(M,a,b,o=1){M.bonds.push({a:a.id,b:b.id,o})}
function poDel(M,id){M.atoms=M.atoms.filter(a=>a.id!==id);M.bonds=M.bonds.filter(b=>b.a!==id&&b.b!==id);M.marks=M.marks.filter(m=>m!==id);
  M.brks=M.brks.filter(k=>k.a!==id&&k.b!==id);M.arrows=M.arrows.filter(r=>![r.s,r.e].some(p=>p.id===id||p.a===id||p.b===id))}
function poDelBond(M,b){M.bonds=M.bonds.filter(x=>x!==b);M.brks=M.brks.filter(k=>!((k.a===b.a&&k.b===b.b)||(k.a===b.b&&k.b===b.a)));
  M.arrows=M.arrows.filter(r=>![r.s,r.e].some(p=>p.t==='b'&&((p.a===b.a&&p.b===b.b)||(p.a===b.b&&p.b===b.a))))}
function poTermH(M,a){if(a.el!=='H')return false;const nb=poNb(M,a.id);return nb.length===1&&poAt(M,nb[0].id).el!=='H'}
function poSave(){poHist.push(JSON.stringify(pst.M));if(poHist.length>60)poHist.shift()}
function poUndo(){const h=poHist.pop();if(h){pst.M=JSON.parse(h);pst.sel=null;pst.as=null}}

// H-atomen aanvullen (zelfde regels als de structuurformule-editor)
function poFillH(M){let short=0;
  for(const a of [...M.atoms]){if(a.el==='H'||ST_GRP[a.el]||!(a.el in ST_VAL))continue;
    const need=poExp(a)-poOrder(M,a.id);if(need<=0)continue;
    const occ=poNb(M,a.id).map(n=>gAng(poK(),a,poAt(M,n.id)));
    const best=gFill(poK(),a,need,occ,(x,y)=>x>=0&&y>=0&&!poAtXY(M,x,y)&&!M.texts.some(t=>Math.abs(t.x-x)<.6&&Math.abs(t.y-y)<.6));short+=need-best.length;
    best.forEach(q=>poLink(M,a,poAdd(M,'H',q.x,q.y)));
  }
  return short;
}

/* ---------- Polymeer opbouwen ---------- */
// Zet een zijgroep boven (dy=−1) of onder (dy=1) een atoom
function poSub(M,at,key,dy,ex){if(!key)return;const o=key==='=O'?2:1,el=key==='=O'?'O':key;poLink(M,at,poAdd(M,el,at.x,at.y+dy,ex),o)}
// Zet een rij knooppunten neer vanaf x; orders: bindingsorde tussen opeenvolgende punten (standaard 1). Geeft de atomen terug.
function poRow(M,nodes,x,y,ex,orders){const ids=[];
  nodes.forEach((n,i)=>{const a=poAdd(M,n.el,x+i,y,Object.assign({},ex,n.w?{w:n.w}:{}));poSub(M,a,n.up,-1,ex);poSub(M,a,n.dn,1,ex);
    if(i)poLink(M,ids[i-1],a,orders&&orders[i-1]||1);ids.push(a)});
  return ids}
// De monomeren en de herhalende eenheid van het gekozen polymeer
function poRecipe(){const t=pst.ptype;
  if(t==='add'){const m=PO_ADD[pst.mono]||PO_ADD.etheen;const core=[{el:'C',up:m[2][0],dn:m[2][1]},{el:'C',up:m[3][0],dn:m[3][1]}];
    return{mons:[{name:m[0],nodes:core,orders:[2],add:1}],unit:core,poly:m[1],water:0}}
  const cond=(name,core)=>({name,nodes:poNodes(core)});
  let mons,poly;
  if(t==='een'){const m=PO_EEN[pst.een]||PO_EEN.melkzuur;mons=[cond(m[0],m[1])];poly=m[2]}
  else{const a=t==='amide'?(PO_AMIN[pst.amin]||PO_AMIN.hexdiam):(PO_DIOL[pst.diol]||PO_DIOL.glycol),z=PO_ZUUR[pst.zuur]||PO_ZUUR.barn;
    mons=[cond(a[0],a[1]),cond(z[0],z[1])];
    poly=t==='amide'?(pst.amin==='hexdiam'&&pst.zuur==='adipine'?'nylon-6,6 (polyamide)':'polyamide'):(pst.diol==='glycol'&&pst.zuur==='tere'?'PET (polyester)':'polyester')}
  return{mons,unit:mons.flatMap(m=>m.nodes),poly,water:mons.length}}
// Een monomeer met zijn eindgroepen: –OH en –NH– krijgen een H, –C(=O) krijgt –O–H. w: groepje dat als water afsplitst.
let poWid=0;
function poMonoNodes(m){if(m.add)return m.nodes;
  const end=(n,side)=>{const w=++poWid;return n.el==='C'?(side<0?[{el:'H',w},{el:'O',w}]:[{el:'O',w},{el:'H',w}]):[{el:'H',w}]};
  return[...end(m.nodes[0],-1),...m.nodes,...end(m.nodes[m.nodes.length-1],1)]}
function poGen(){const M=poEmpty(),R=poRecipe(),k=pst.not==='brk'?1:Math.max(1,Math.min(4,+pst.units||2)),brk=pst.not==='brk';poWid=0;
  const coef=brk?'n':(k>1?String(k):'');const bl=pst.show==='rx'?pst.blank:'none';
  const T=(x,y,t,ex)=>M.texts.push(Object.assign({id:M.nid++,x,y,t},ex||{}));
  const monoW=m=>poMonoNodes(m).length;
  const placeMonos=(x,y,withCoef)=>{const ex=bl==='mono'?{bl:1}:{};
    R.mons.forEach((m,i)=>{if(i){T(x,y,'+',ex);x+=1}if(withCoef&&coef){T(x+.35,y,coef,ex);x+=1}
      poRow(M,poMonoNodes(m),x,y,ex,m.orders);x+=monoW(m)});return x};
  const placePoly=(x,y)=>{const ex=bl==='prod'?{bl:1}:{},u=R.unit.length;
    const st=poAdd(M,brk?'*':'~',x,y,ex);let prev=st;const all=[];
    for(let i=0;i<k;i++){const ids=poRow(M,R.unit,x+1+i*u,y,ex);poLink(M,prev,ids[0]);prev=ids[ids.length-1];all.push(...ids)}
    const en=poAdd(M,brk?'*':'~',x+1+k*u,y,ex);poLink(M,prev,en);
    if(brk){M.brks.push(Object.assign({a:st.id,b:all[0].id,s:'l',h:1.45},ex),Object.assign({a:prev.id,b:en.id,s:'r',h:1.45,n:'n'},ex))}
    if(!brk&&pst.unitBox==='on'&&pst.show!=='mono')M.boxes.push(Object.assign({x0:x+.5,y0:y-1.5,x1:x+u+.5,y1:y+1.5},ex));
    return x+2+k*u};
  const wTxt=()=>{const c=brk?(R.water>1?'2n':'n'):(R.water*k>1?String(R.water*k):'');return(c?c+' ':'')+'H_2O'};
  if(pst.show==='mono')placeMonos(1,2,false);
  else if(pst.show==='poly')placePoly(1,2);
  else{const wm=R.mons.reduce((s,m)=>s+monoW(m)+1+(coef?1:0),0)+R.mons.length-1,wp=R.unit.length*k+2+(R.water?4:0);
    if(wm+wp+2<=26){let x=placeMonos(1,2,true);T(x+1,2,'→');x=placePoly(x+2,2);if(R.water){T(x,2,'+',bl==='prod'?{bl:1}:{});T(x+.7,2,wTxt(),Object.assign({al:'s'},bl==='prod'?{bl:1}:{}))}}
    else{placeMonos(1,2,true);T(1.5,6,'→');let x=placePoly(3,6);if(R.water){T(x,6,'+',bl==='prod'?{bl:1}:{});T(x+.7,6,wTxt(),Object.assign({al:'s'},bl==='prod'?{bl:1}:{}))}}}
  // brede zijgroepen (COOCH₃, C₆H₅) passen niet tussen twee buren: dan de figuur in de breedte uitrekken
  if(R.unit.some(n=>['COOCH3','C6H5'].includes(n.up)||['COOCH3','C6H5'].includes(n.dn)))M.sx=1.6;
  pst.M=M;pst.sel=null;pst.as=null;pst.name=pst.show==='mono'?R.mons.map(m=>m.name).join(' en '):R.poly;
}
function poLoadMech(key){const m=PO_MECH[key];if(!m)return;pst.grid='square';   // de mechanismen zijn voor het rechte rooster getekend
  const M=poEmpty();
  const ids=m.at.map(([el,x,y,ex])=>{const e=ex?clone(ex):{};delete e.to;return poAdd(M,el,x,y,e).id});
  m.at.forEach(([,,,ex],i)=>{if(ex&&ex.to!=null)M.bonds.push({a:ids[ex.to],b:ids[i],o:1})});
  (m.b?m.b.split(','):[]).forEach(t=>{const r=t.trim().match(/^(\d+)([-=#])(\d+)$/);if(r)M.bonds.push({a:ids[+r[1]],b:ids[+r[3]],o:{'-':1,'=':2,'#':3}[r[2]]})});
  (m.t||[]).forEach(([x,y,t,sm])=>M.texts.push({id:M.nid++,x,y,t,sm:sm?1:0}));
  const ep=s=>s[0]==='a'?{t:'a',id:ids[+s.slice(1)]}:s[0]==='b'?(([i,j])=>({t:'b',a:ids[i],b:ids[j]}))(s.slice(1).split('-').map(Number)):(([x,y])=>({t:'p',x,y}))(s.slice(1).split(',').map(Number));
  (m.ar||[]).forEach(([s,e,h,side])=>M.arrows.push({id:M.nid++,s:ep(s),e:ep(e),h,side}));
  if(m.fill)poFillH(M);
  pst.M=M;pst.sel=null;pst.as=null;pst.name=m.n;
}
if(!pst.M)poGen();

/* ---------- Controle ---------- */
function poCheck(M){const w=[],bad=new Set();
  if(!M.atoms.length&&!M.texts.length){w.push('Er is nog niets getekend. Kies hierboven een polymeer of mechanisme, of klik op het rooster.');return{w,bad}}
  let n=0;M.atoms.forEach(a=>{if(poPseudo(a.el)){if(poOrder(M,a.id)!==1){bad.add(a.id);n++}return}
    const e=poExp(a);if(e==null)return;if(poOrder(M,a.id)!==e){bad.add(a.id);n++}});
  if(n)w.push(`${n===1?'Eén atoom heeft':n+' atomen hebben'} niet het juiste aantal bindingen (oranje omcirkeld). Tel ook radicalen (•) en ladingen mee.`);
  if(M.brks.length===1)w.push('Er staat maar één haakje. Zet ook het andere haakje op een binding.');
  return{w,bad};
}

/* ---------- Tekenen ---------- */
function poPos(M){const P=new Map(),k=poK();M.atoms.forEach(a=>P.set(a.id,gPos(k,a.x,a.y)));
  if(k==='square')M.atoms.forEach(a=>{if(!poTermH(M,a))return;const p=poAt(M,poNb(M,a.id)[0].id);
    if(a.x!==p.x&&a.y!==p.y)P.set(a.id,{x:p.x+(a.x-p.x)*.75,y:p.y+(a.y-p.y)*.75})});
  return P}
const poWave=(x1,y1,x2,y2,amp,n)=>{const L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L,nx=-uy,ny=ux;let d=`M${r1(x1)} ${r1(y1)}`;
  for(let i=0;i<n;i++){const t0=i/n,t1=(i+.5)/n,t2=(i+1)/n,s=i%2?-1:1;
    d+=` Q${r1(x1+ux*L*t1+nx*amp*s*2)} ${r1(y1+uy*L*t1+ny*amp*s*2)} ${r1(x1+ux*L*t2)} ${r1(y1+uy*L*t2)}`}return d};
// o: {S, F, grouped, hMode, lp, marks, markStyle, gname, endSt, brkSt, hideBl, ed}  → {s, B, hit}
function poDraw(M,o){
  const S=o.S,F=o.F,hx=poK()==='hex',fx=Math.max(o.grouped?(hx?1.3:1.6):1,M.sx||1),SX=S*fx,SY=hx?SX:S;   // zeshoekig: gelijk in beide richtingen uitrekken, anders wordt een ring plat
  let s='';const B={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
  const ext=(x0,y0,x1,y1)=>{B.x0=Math.min(B.x0,x0);B.y0=Math.min(B.y0,y0);B.x1=Math.max(B.x1,x1);B.y1=Math.max(B.y1,y1)};
  const P=new Map([...poPos(M)].map(([id,p])=>[id,{x:p.x*SX,y:p.y*SY}]));
  const at=id=>poAt(M,id);
  // leeg te laten delen (toets): niet tekenen, wel ruimte houden; in de editor lichter tekenen
  const hid=x=>x&&x.bl&&o.hideBl;const fade=x=>x&&x.bl&&o.ed?' opacity=".35"':'';
  const L=new Map();
  M.atoms.forEach(a=>{const we=textW(a.el,F)/2,g=stLabG(a.el);
    if(poPseudo(a.el)){L.set(a.id,{pseudo:1,left:0,right:0});return}
    if(g){const heavy=poNb(M,a.id).map(n=>at(n.id));const rev=g.v===1&&heavy.length&&heavy.every(b=>b.x>a.x);
      const txt=rev?g.r:g.t,w=textW(txt,F),plain=txt.replace(/_./g,''),wf=textW(plain[rev?plain.length-1:0],F)/2;
      L.set(a.id,g.v===2?{txt,anchor:'middle',dx:0,left:w/2,right:w/2,g}:rev?{txt,anchor:'end',dx:wf,left:w-wf,right:wf,g}:{txt,anchor:'start',dx:-wf,left:wf,right:w-wf,g});return}
    if(o.grouped){if(poTermH(M,a))return;
      const nb=poNb(M,a.id).map(n=>at(n.id));const nH=nb.filter(b=>poTermH(M,b)).length,heavy=nb.filter(b=>!poTermH(M,b));
      const hs=nH?'H'+(nH>1?'_'+nH:''):'',wh=textW(hs,F);
      const rev=nH&&heavy.length&&heavy.every(b=>b.x>a.x);
      L.set(a.id,rev?{txt:hs+a.el,anchor:'end',dx:we,left:we+wh,right:we}:{txt:a.el+hs,anchor:'start',dx:-we,left:we,right:we+wh})}
    else{const t=poTermH(M,a);if(t&&o.hMode==='hide')return;L.set(a.id,{txt:a.el,anchor:'middle',dx:0,left:we,right:we,blank:t&&o.hMode==='blank'})}});
  const H2=F*.42,sw=r1(S*.034);
  const clip=(id,ux,uy)=>{const l=L.get(id);if(l.pseudo)return 0;const ex=ux>0?l.right:l.left;
    return Math.min(Math.abs(ux)>1e-6?ex/Math.abs(ux):Infinity,Math.abs(uy)>1e-6?H2/Math.abs(uy):Infinity)+F*.2};
  // Editor: selectie, foute atomen, begin van een pijl
  if(o.ed){const sel=o.ed.sel&&at(o.ed.sel);
    if(sel){const p=P.get(sel.id);s+=`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(F*.95)}" fill="#e1ebfb" stroke="#1f5fbf" stroke-width="1.5"/>`;
      if(o.ed.tool==='draw')gNbs(poK(),sel.x,sel.y).forEach(([x,y])=>{if(x>=0&&y>=0&&!poAtXY(M,x,y)){const q=gPos(poK(),x,y);s+=`<circle cx="${r1(q.x*SX)}" cy="${r1(q.y*SY)}" r="4.5" fill="#1f5fbf" opacity=".45"/>`}})}
    o.ed.bad.forEach(id=>{const p=P.get(id);if(p)s+=`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(F*.85)}" fill="none" stroke="#d9480f" stroke-width="1.5" stroke-dasharray="3 2.5"/>`})}
  // Kaders: herhalende eenheid en het deel dat als water afsplitst
  M.boxes.forEach(b=>{if(hid(b))return;const x0=b.x0*poTX()*SX,y0=b.y0*SY,x1=b.x1*poTX()*SX,y1=b.y1*SY;
    s+=`<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1-x0)}" height="${r1(y1-y0)}" rx="6" fill="none" stroke="#000" stroke-width="1.2" stroke-dasharray="6 4"${fade(b)}/>`;ext(x0,y0,x1,y1)});
  if(o.split){const grp={};M.atoms.forEach(a=>{if(a.w&&L.has(a.id)&&!hid(a))(grp[a.w]=grp[a.w]||[]).push(a)});
    Object.values(grp).forEach(g=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      g.forEach(a=>{const p=P.get(a.id),l=L.get(a.id);x0=Math.min(x0,p.x-l.left);x1=Math.max(x1,p.x+l.right);y0=Math.min(y0,p.y-F*.62);y1=Math.max(y1,p.y+F*.62)});
      const pd=F*.22;s+=`<rect x="${r1(x0-pd)}" y="${r1(y0)}" width="${r1(x1-x0+2*pd)}" height="${r1(y1-y0)}" rx="5" fill="none" stroke="#000" stroke-width="1.1" stroke-dasharray="3 3"/>`})}
  // Haakjes staan midden op de binding, maar schuiven op als een zijgroep (COOCH₃) verder uitsteekt; de binding naar * groeit mee
  const BX=new Map();M.brks.forEach(k=>{const pa=P.get(k.a),pb=P.get(k.b);if(!pa||!pb)return;
    const ia=poPseudo(at(k.a).el)?k.b:k.a,io=ia===k.a?k.b:k.a,dir=Math.sign(P.get(io).x-P.get(ia).x)||1,inn=at(ia);let x=(pa.x+pb.x)/2;
    M.atoms.forEach(a=>{const l=L.get(a.id);if(a.x===inn.x&&a.id!==ia&&l&&!l.pseudo){const e=P.get(a.id).x+(dir>0?l.right:-l.left)+dir*F*.35;x=dir>0?Math.max(x,e):Math.min(x,e)}});
    BX.set(k,x);if(at(io).el==='*'){const q=P.get(io),need=x+dir*F*.8;if(dir*(need-q.x)>0)P.set(io,{x:need,y:q.y})}});
  // Bindingen (een binding naar een golfje krijgt een golfje aan het eind)
  M.bonds.forEach(b=>{if(!L.has(b.a)||!L.has(b.b))return;const A=at(b.a),Bb=at(b.b);const hb=hid(A)||hid(Bb);
    const pa=P.get(b.a),pb=P.get(b.b),fd=fade(A)||fade(Bb);
    const len=Math.hypot(pb.x-pa.x,pb.y-pa.y),ux=(pb.x-pa.x)/len,uy=(pb.y-pa.y)/len,nx=-uy,ny=ux;
    const ca=clip(b.a,ux,uy),cb=clip(b.b,-ux,-uy),gap=S*(b.o===3?.1:.075);
    const wv=A.el==='~'?'a':Bb.el==='~'?'b':'';
    // liggend golfje (〰) direct naast het atoom, in plaats van de binding
    if(wv&&o.endSt==='tilde'){const d=wv==='a'?-1:1,q=wv==='a'?pb:pa,c=(wv==='a'?cb:ca)-F*.05,Lw=Math.min(F*1.5,len-c);
      const x1=q.x+d*ux*c,y1=q.y+d*uy*c,x2=x1+d*ux*Lw,y2=y1+d*uy*Lw;
      if(!hb)s+=`<path d="${poWave(x1,y1,x2,y2,F*.1,4)}" fill="none" stroke="#000" stroke-width="${sw}"${fd}/>`;ext(Math.min(x1,x2),Math.min(y1,y2)-F*.3,Math.max(x1,x2),Math.max(y1,y2)+F*.3);return}
    if(wv&&o.endSt==='wavy'){const x1=pa.x+ux*ca,y1=pa.y+uy*ca,x2=pb.x-ux*cb,y2=pb.y-uy*cb;
      if(!hb)s+=`<path d="${poWave(x1,y1,x2,y2,F*.09,4)}" fill="none" stroke="#000" stroke-width="${sw}"${fd}/>`;ext(Math.min(x1,x2),Math.min(y1,y2)-F*.3,Math.max(x1,x2),Math.max(y1,y2)+F*.3);return}
    for(let k=0;k<b.o;k++){const off=(k-(b.o-1)/2)*gap;const x1=pa.x+ux*ca+nx*off,y1=pa.y+uy*ca+ny*off,x2=pb.x-ux*cb+nx*off,y2=pb.y-uy*cb+ny*off;
      if(!hb)s+=`<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="#000" stroke-width="${sw}"${fd}/>`;ext(Math.min(x1,x2),Math.min(y1,y2),Math.max(x1,x2),Math.max(y1,y2))}
    if(wv){const q=wv==='a'?pa:pb,h=F*.62;   // golfje dwars over het open eind
      if(!hb)s+=`<path d="${poWave(q.x-nx*h,q.y-ny*h,q.x+nx*h,q.y+ny*h,F*.08,3)}" fill="none" stroke="#000" stroke-width="${sw}"${fd}/>`;ext(q.x-h,q.y-h,q.x+h,q.y+h)}});
  // Haakjes met n
  M.brks.forEach(k=>{const pa=P.get(k.a),pb=P.get(k.b);if(!pa||!pb)return;const x=BX.get(k),y=(pa.y+pb.y)/2,h=(k.h||1.45)*SY,t=F*.32*(k.s==='l'?1:-1);ext(x-F*.4,y-h,x+F*.4,y+h);
    if(hid(k))return;const fd=fade(k);
    s+=pst.brkSt==='('?`<path d="M${r1(x+t)} ${r1(y-h)} Q${r1(x-t*1.1)} ${r1(y)} ${r1(x+t)} ${r1(y+h)}" fill="none" stroke="#000" stroke-width="${sw}"${fd}/>`
      :`<path d="M${r1(x+t)} ${r1(y-h)} H${r1(x)} V${r1(y+h)} H${r1(x+t)}" fill="none" stroke="#000" stroke-width="${sw}"${fd}/>`;
    if(k.n){s+=`<g${fd}>${fmt(k.n,x+F*.22,y+h+F*.28,F*.8,'start','font-style="italic"')}</g>`;ext(x,y+h-F*.4,x+F*.22+textW(k.n,F*.8),y+h+F*.45)}});
  // Atomen, vrije elektronenparen, radicalen, ladingen, letters
  const away=(l,t,extra)=>Math.abs(Math.cos(t))*(Math.cos(t)>0?l.right:l.left)+Math.abs(Math.sin(t))*H2+extra;
  const letters=ST_LET[o.markStyle||'a'],DOT=new Map();
  L.forEach((l,id)=>{const a=at(id),p=P.get(id);
    const occ=poNb(M,id).map(n=>{const q=P.get(n.id);return Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI});
    if(l.pseudo){if(o.ed&&!hid(a))s+=`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="4" fill="#fff" stroke="#1f5fbf" stroke-width="1.2"/>`;ext(p.x,p.y,p.x,p.y);return}
    ext(p.x-l.left,p.y-F*.6,p.x+l.right,p.y+F*.6);if(hid(a))return;const fd=fade(a);
    if(!l.blank)s+=fd?`<g${fd}>${fmt(l.txt,p.x+l.dx,p.y+F*.36,F,l.anchor)}</g>`:fmt(l.txt,p.x+l.dx,p.y+F*.36,F,l.anchor);
    if(l.right>l.left+2)occ.push(0);if(l.left>l.right+2)occ.push(180);
    if(a.chg)occ.push(-45);   // plek voor de lading rechtsboven vrijhouden
    let lpd=[];const ve=ST_VE[a.el];
    if(o.lp!=='none'&&!o.grouped&&ve){const e=ve-poOrder(M,id)-(a.rad||0)+(a.chg==='−'?1:a.chg==='+'?-1:0),n=Math.floor(e/2);if(n>0&&n<=4)lpd=freeDirs(occ,n,25)}
    lpd.forEach(d=>{const t=d*Math.PI/180,r=away(l,t,F*.32),cx=p.x+r*Math.cos(t),cy=p.y+r*Math.sin(t),nx=-Math.sin(t),ny=Math.cos(t);
      if(o.lp==='dot'){const q=F*.17;s+=`<circle cx="${r1(cx+nx*q)}" cy="${r1(cy+ny*q)}" r="${r1(F*.1)}"/><circle cx="${r1(cx-nx*q)}" cy="${r1(cy-ny*q)}" r="${r1(F*.1)}"/>`}
      else{const q=F*.31;s+=`<line x1="${r1(cx+nx*q)}" y1="${r1(cy+ny*q)}" x2="${r1(cx-nx*q)}" y2="${r1(cy-ny*q)}" stroke="#000" stroke-width="${sw}"/>`}
      ext(cx-F*.35,cy-F*.35,cx+F*.35,cy+F*.35)});
    const used=[...occ,...lpd];
    if(a.rad){const d=freeDirs(used,1,10)[0],t=d*Math.PI/180,r=away(l,t,F*.3),cx=p.x+r*Math.cos(t),cy=p.y+r*Math.sin(t);used.push(d);
      s+=`<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(F*.13)}"${fd}/>`;DOT.set(id,{x:cx,y:cy});ext(cx-F*.2,cy-F*.2,cx+F*.2,cy+F*.2)}
    if(a.chg){const cx=p.x+l.right+F*.08,cy=p.y-F*.42,fs=F*.72;s+=`<g${fd}>${fmt(a.chg,cx,cy,fs,'start')}</g>`;used.push(-45);ext(cx,cy-fs*.8,cx+textW(a.chg,fs),cy+fs*.2)}
    if(l.g&&l.g.n&&o.gname){const fs=F*.62,cx=p.x+(l.right-l.left)/2,down=occ.some(t=>t>45&&t<135),cy=down?p.y-F*.95:p.y+F*1.25;
      s+=`<text x="${r1(cx)}" y="${r1(cy)}" font-size="${r1(fs)}" font-style="italic" text-anchor="middle" fill="#444">${l.g.n}</text>`;const hw=textW(l.g.n,fs)/2;ext(cx-hw,cy-fs,cx+hw,cy+fs*.3)}
    const mi=o.marks?M.marks.indexOf(id):-1;
    if(mi>=0){const d=freeDirs(used,1,-10)[0],t=d*Math.PI/180,r=away(l,t,F*.62),cx=p.x+r*Math.cos(t),cy=p.y+r*Math.sin(t);
      const tx=letters?letters[mi%26]:String(mi+1),fs=F*.78;
      s+=`<text x="${r1(cx)}" y="${r1(cy+fs*.35)}" font-size="${r1(fs)}" font-style="italic" text-anchor="middle" ${HALO}>${tx}</text>`;ext(cx-fs*.5,cy-fs*.6,cx+fs*.5,cy+fs*.6)}});
  // Losse tekst: +, →, n, H₂O, licht …
  M.texts.forEach(t=>{const x=t.x*poTX()*SX,y=t.y*SY,fs=t.sm?F*.7:F;
    if(t.t==='→'){const w=S*1.25;ext(x-w/2,y-F*.4,x+w/2,y+F*.4);if(hid(t))return;
      s+=`<g${fade(t)}><line x1="${r1(x-w/2)}" y1="${r1(y)}" x2="${r1(x+w/2-F*.4)}" y2="${r1(y)}" stroke="#000" stroke-width="${sw}"/><polygon points="${r1(x+w/2)},${r1(y)} ${r1(x+w/2-F*.55)},${r1(y-F*.22)} ${r1(x+w/2-F*.55)},${r1(y+F*.22)}"/></g>`;return}
    const w=textW(t.t,fs),x0=t.al==='s'?x:x-w/2;ext(x0,y-fs*.6,x0+w,y+fs*.6);if(hid(t))return;
    s+=`<g${fade(t)}>${fmt(t.t,x,y+fs*.36,fs,t.al==='s'?'start':'middle',t.sm?'font-style="italic"':'')}</g>`});
  // Pijlen: halve pijl (vishaak, één elektron) of volle pijl (elektronenpaar)
  const hit=[];
  const ept=(e,start)=>{if(e.t==='a'){const p=P.get(e.id);if(!p)return null;if(start&&DOT.has(e.id))return{x:DOT.get(e.id).x,y:DOT.get(e.id).y,trim:F*.2};return{x:p.x,y:p.y,trim:F*.62}}
    if(e.t==='b'){const a=P.get(e.a),b=P.get(e.b);if(!a||!b)return null;return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,trim:start?F*.12:F*.2}}
    const q=gPos(poK(),e.x,e.y);return{x:q.x*SX,y:q.y*SY,trim:F*.1}};
  M.arrows.forEach(r=>{const A=ept(r.s,1),Bp=ept(r.e,0);if(!A||!Bp)return;
    const dx=Bp.x-A.x,dy=Bp.y-A.y,len=Math.hypot(dx,dy)||1,mx=(A.x+Bp.x)/2,my=(A.y+Bp.y)/2;
    const bulge=(r.side||1)*Math.max(len*.42,S*.42),cx=mx+dy/len*bulge,cy=my-dx/len*bulge;
    const mv=(p,tr)=>{const vx=cx-p.x,vy=cy-p.y,v=Math.hypot(vx,vy)||1;return{x:p.x+vx/v*tr,y:p.y+vy/v*tr}};
    const a=mv(A,A.trim),b=mv(Bp,Bp.trim);let tx=b.x-cx,ty=b.y-cy;const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
    const hl=F*.62,hw=F*.28;let nx=-ty,ny=tx;if(nx*(cx-mx)+ny*(cy-my)<0){nx=-nx;ny=-ny}
    const end=r.h==='f'?{x:b.x-tx*hl*.6,y:b.y-ty*hl*.6}:b;
    s+=`<path d="M${r1(a.x)} ${r1(a.y)} Q${r1(cx)} ${r1(cy)} ${r1(end.x)} ${r1(end.y)}" fill="none" stroke="#000" stroke-width="${r1(sw*1.05)}"/>`;
    if(r.h==='f')s+=`<polygon points="${r1(b.x)},${r1(b.y)} ${r1(b.x-tx*hl+nx*hw)},${r1(b.y-ty*hl+ny*hw)} ${r1(b.x-tx*hl-nx*hw)},${r1(b.y-ty*hl-ny*hw)}"/>`;
    else s+=`<path d="M${r1(b.x)} ${r1(b.y)} L${r1(b.x-tx*hl+nx*hw*1.1)} ${r1(b.y-ty*hl+ny*hw*1.1)}" fill="none" stroke="#000" stroke-width="${r1(sw*1.05)}" stroke-linecap="round"/>`;
    const pts=[];for(let i=0;i<=16;i++){const u=i/16;pts.push({x:(1-u)*(1-u)*a.x+2*u*(1-u)*cx+u*u*b.x,y:(1-u)*(1-u)*a.y+2*u*(1-u)*cy+u*u*b.y})}
    pts.forEach(p=>ext(p.x-2,p.y-2,p.x+2,p.y+2));hit.push({r,pts})});
  if(o.ed&&o.ed.as){const A=ept(o.ed.as,1);if(A)s+=`<circle cx="${r1(A.x)}" cy="${r1(A.y)}" r="${r1(F*.5)}" fill="none" stroke="#2f9e44" stroke-width="2"/>`}
  return{s,B,hit};
}

/* ---------- Figuur om te kopiëren ---------- */
function poSVG(opt){const M=pst.M;
  if(!M.atoms.length&&!M.texts.length)return svgWrap(220,60,'');
  const[S,F]=ST_SIZE[pst.size]||ST_SIZE.M;const D=poDraw(M,Object.assign({S,F,endSt:pst.endSt},opt));const Mg=16;
  const lab=opt.label==='name'?pst.name.trim():'';
  const w=D.B.x1-D.B.x0,h=D.B.y1-D.B.y0;
  const W=Math.max(w+2*Mg,opt.title?textW(opt.title,17)+2*Mg:0,lab?textW(lab,16)+2*Mg:0,opt.caption?textW(opt.caption,15)+2*Mg:0);
  let top=Mg,body='';if(opt.title){body+=fmt(opt.title,Mg,top+16,17,'start','font-weight="700"');top+=32}
  body+=`<g transform="translate(${r1((W-w)/2-D.B.x0)},${r1(top-D.B.y0)})">${D.s}</g>`;let y=top+h;
  if(lab){y+=26;body+=fmt(lab,W/2,y,16,'middle')}
  if(opt.caption){y+=24;body+=fmt(opt.caption,W/2,y,15,'middle')}
  return svgWrap(W,y+Mg,body);
}
const poOpt=()=>({grouped:pst.view==='grouped',hMode:pst.hMode,lp:pst.lp,marks:true,markStyle:pst.markStyle,gname:pst.gname==='on',
  split:pst.split==='on',hideBl:true,label:pst.label,title:pst.title,caption:pst.caption});
function poWarn(){const{w,bad}=poCheck(pst.M);lastWarn=w;if(poNote){lastWarn.unshift(poNote);poNote=''}return bad}
function buildPO(){poWarn();return poSVG(poOpt())}

/* ---------- Editor ---------- */
function poGrid(){const M=pst.M;let mx=0,my=0;M.atoms.forEach(a=>{mx=Math.max(mx,a.x);my=Math.max(my,a.y)});M.texts.forEach(t=>{mx=Math.max(mx,Math.ceil(t.x)+(t.al==='s'?2:0));my=Math.max(my,Math.ceil(t.y))});
  return{GX:Math.max(16,mx+3),GY:Math.max(9,my+3)}}
function poView(){const bad=poWarn(),E=PO_E,ex=pst.M.sx||1,k=poK(),ey=k==='hex'?ex:1,{GX,GY}=poGrid(),W=PO_M*2+gPos(k,GX-1,0).x*E*ex,H=PO_M*2+(GY-(k==='hex'?.5:1))*E*ey;let g='';
  for(let y=0;y<GY;y++)for(let x=0;x<GX;x++){const q=gPos(k,x,y);g+=`<circle cx="${r1(q.x*E*ex)}" cy="${r1(q.y*E*ey)}" r="1.6" fill="#c3cad5"/>`}
  const D=poDraw(pst.M,{S:E,F:15,grouped:false,hMode:'show',lp:pst.lp,marks:true,markStyle:pst.markStyle,endSt:pst.endSt,split:pst.split==='on',ed:{sel:pst.sel,bad,tool:pst.tool,as:pst.as}});
  poView.hit=D.hit;
  return svgWrap(W,H,`<g transform="translate(${PO_M},${PO_M})">${g}${D.s}</g>`).replace('<svg ','<svg style="cursor:crosshair;touch-action:manipulation" role="img" aria-label="Tekenvlak" ');
}
function poPaperClick(e){const svg=e.currentTarget.querySelector('svg');if(!svg||!svg.getScreenCTM)return false;
  const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(svg.getScreenCTM().inverse());
  const ex=pst.M.sx||1;return poClickAt((q.x-PO_M)/(PO_E*ex),(q.y-PO_M)/(PO_E*(poK()==='hex'?ex:1)))}
// Klik op roostercoördinaten (x, y): zoekt wat er ligt en geeft het door aan poClick
function poClickAt(x,y){const M=pst.M,P=poPos(M);
  let hitA=null,d0=.4;M.atoms.forEach(a=>{const p=P.get(a.id),d=Math.hypot(p.x-x,p.y-y);if(d<d0){d0=d;hitA=a}});
  let hitR=null;if(!hitA&&poView.hit){let r0=.25;poView.hit.forEach(h=>h.pts.forEach(p=>{const d=Math.hypot(p.x/(PO_E*(M.sx||1))-x,p.y/(PO_E*(poK()==='hex'?M.sx||1:1))-y);if(d<r0){r0=d;hitR=h.r}}))}
  let hitB=null;if(!hitA&&!hitR){let b0=.2;M.bonds.forEach(b=>{const d=segDist(x,y,P.get(b.a),P.get(b.b));if(d<b0){b0=d;hitB=b}})}
  let hitT=null;if(!hitA&&!hitR&&!hitB){let t0=.45;M.texts.forEach(t=>{const d=Math.hypot(t.x*poTX()-x,t.y-y);if(d<t0){t0=d;hitT=t}})}
  const n=gNear(poK(),x,y),gx=n.x,gy=n.y;
  const pt=!hitA&&!hitB&&!hitR&&!hitT&&n.d<.45&&gx>=0&&gy>=0&&!poAtXY(M,gx,gy)?{x:gx,y:gy}:null;
  return poClick({a:hitA,b:hitB,r:hitR,t:hitT,pt})}
function poClick(h){const M=pst.M,t=pst.tool;
  if(t==='erase'){poSave();if(h.a)poDel(M,h.a.id);else if(h.r)M.arrows=M.arrows.filter(x=>x!==h.r);else if(h.b)poDelBond(M,h.b);else if(h.t)M.texts=M.texts.filter(x=>x!==h.t);else{poHist.pop();return false}return}
  if(t==='mark'){if(!h.a)return false;poSave();const i=M.marks.indexOf(h.a.id);if(i<0)M.marks.push(h.a.id);else M.marks.splice(i,1);return}
  if(t==='rad'){if(!h.a||poPseudo(h.a.el))return false;poSave();h.a.rad=h.a.rad?0:1;return}
  if(t==='chg'){if(!h.a||poPseudo(h.a.el))return false;poSave();const c=['','+','−','δ+','δ−'];h.a.chg=c[(c.indexOf(h.a.chg||'')+1)%c.length];return}
  if(t==='brk'){if(!h.b)return false;poSave();const b=h.b,i=M.brks.findIndex(k=>(k.a===b.a&&k.b===b.b)||(k.a===b.b&&k.b===b.a));
    const cur=i<0?'':M.brks[i].s;if(i>=0)M.brks.splice(i,1);
    // de hoogte volgt uit hoe ver de atomen van het molecuul boven en onder de binding uitsteken
    const A=poAt(M,b.a),y=A.y;let dy=0;const seen=new Set([b.a]),qq=[b.a];while(qq.length){const id=qq.pop();const a=poAt(M,id);dy=Math.max(dy,Math.abs(a.y-y));poNb(M,id).forEach(n=>{if(!seen.has(n.id)){seen.add(n.id);qq.push(n.id)}})}
    const hh=Math.max(.7,dy+.45);
    if(cur==='')M.brks.push({a:b.a,b:b.b,s:'l',h:hh});else if(cur==='l')M.brks.push({a:b.a,b:b.b,s:'r',h:hh,n:'n'});return}
  if(t==='text'){if(h.t){poSave();M.texts=M.texts.filter(x=>x!==h.t);return}
    const gx=h.pt?h.pt.x:null;if(gx==null||!pst.txt.trim())return false;poSave();M.texts.push({id:M.nid++,x:h.pt.x,y:h.pt.y,t:pst.txt.trim()});return}
  if(t==='arrow'){
    if(!pst.as){if(h.r){poSave();h.r.side=-(h.r.side||1);return}
      if(h.a){pst.as={t:'a',id:h.a.id};return}if(h.b){pst.as={t:'b',a:h.b.a,b:h.b.b};return}return false}
    const e=h.a?{t:'a',id:h.a.id}:h.b?{t:'b',a:h.b.a,b:h.b.b}:h.pt?{t:'p',x:h.pt.x,y:h.pt.y}:null;
    if(!e){pst.as=null;return}
    if(JSON.stringify(e)===JSON.stringify(pst.as)){pst.as=null;return}
    poSave();const same=M.arrows.filter(r=>JSON.stringify(r.s)===JSON.stringify(pst.as)).length;
    M.arrows.push({id:M.nid++,s:pst.as,e,h:pst.arrowH,side:same%2?-1:1});pst.as=null;return}
  // tekenen
  if(h.r||h.t)return false;
  if(h.b){poSave();h.b.o=h.b.o%3+1;return}
  if(h.pt){poSave();const s=pst.sel&&poAt(M,pst.sel);const n=poAdd(M,pst.el,h.pt.x,h.pt.y);
    if(s&&gAdj(poK(),s,n))poLink(M,s,n);
    pst.sel=(n.el==='H'||poPseudo(n.el)||stVal(n.el)===1&&ST_GRP[n.el])&&s?s.id:n.id;return}
  if(h.a){if(pst.sel===h.a.id){pst.sel=null;return}const s=pst.sel&&poAt(M,pst.sel);
    if(s&&gAdj(poK(),s,h.a)&&!poBond(M,s.id,h.a.id)){poSave();poLink(M,s,h.a)}
    pst.sel=h.a.id;return}
  pst.sel=null;
}
// Wissel van rooster: atomen houden hun roosterpunt; losse H-atomen worden opnieuw geplaatst
function poSetGrid(g){if(g===poK())return;poSave();const M=pst.M,hs=M.atoms.filter(a=>poTermH(M,a));hs.forEach(h=>poDel(M,h.id));pst.grid=g;if(hs.length)poFillH(M);pst.sel=null;pst.as=null}
function poSetEl(el){pst.el=el;const a=pst.sel&&poAt(pst.M,pst.sel);if(a&&a.el!==el){poSave();a.el=el}}

/* ---------- Paneel ---------- */
const poSel=(k,lib,lab)=>`<div class="row"><label for="po-${k}">${lab}</label><select id="po-${k}" data-k="${k}">${Object.entries(lib).map(([id,v])=>`<option value="${id}" ${pst[k]===id?'selected':''}>${esc(v[0])}</option>`).join('')}</select></div>`;
function poPanel(){const t=pst.tool,sel=pst.sel&&poAt(pst.M,pst.sel),cond=pst.ptype!=='add';
  let h=`<div class="sec"><h3>Wat wil je tekenen?</h3>
    <div class="row">${seg('mode',[['poly','Polymeer en monomeren'],['mech','Reactiemechanisme'],['free','Vrij tekenen']],pst.mode)}</div>`;
  if(pst.mode==='poly'){h+=`
    <div class="row"><span class="lab">Soort polymerisatie</span>${seg('ptype',[['add','Additie'],['ester','Polyester'],['amide','Polyamide'],['een','Uit één monomeer']],pst.ptype)}</div>
    ${pst.ptype==='add'?poSel('mono',PO_ADD,'Monomeer'):pst.ptype==='een'?poSel('een',PO_EEN,'Monomeer (met –OH of –NH₂ én –COOH)'):
      (pst.ptype==='ester'?poSel('diol',PO_DIOL,'Diol'):poSel('amin',PO_AMIN,'Diamine'))+poSel('zuur',PO_ZUUR,'Dizuur')}
    <div class="row"><span class="lab">Laten zien</span>${seg('show',[['mono',cond&&pst.ptype!=='een'?'Monomeren':'Monomeer'],['poly','Polymeer'],['rx','Reactievergelijking']],pst.show)}</div>
    ${pst.show!=='mono'?`<div class="row"><span class="lab">Polymeer weergeven als</span>${seg('not',[['wave','Stuk keten met golfjes'],['brk','Herhalende eenheid met haakjes en n']],pst.not)}</div>
    ${pst.not==='wave'?`<div class="row"><span class="lab">Aantal eenheden in het stuk keten</span>${seg('units',[[1,'1'],[2,'2'],[3,'3'],[4,'4']],pst.units)}</div>
      <div class="row"><span class="lab">Herhalende eenheid omkaderen</span>${seg('unitBox',[['off','Nee'],['on','Ja']],pst.unitBox)}</div>`:''}`:''}
    ${cond&&pst.show!=='poly'?`<div class="row"><span class="lab">Afsplitsing van water aangeven</span>${seg('split',[['off','Nee'],['on','Ja (kader om H en OH)']],pst.split)}</div>`:''}
    <p class="hint" style="margin:0">Een wijziging hierboven tekent de figuur opnieuw. Wat je daarna met de hand aanpast, blijft staan tot je hier weer iets kiest.</p>`}
  if(pst.mode==='mech')h+=`<div class="row"><label for="po-mech">Stap</label><select id="po-mech" data-k="mech">${Object.entries(PO_MECH).map(([id,m])=>`<option value="${id}" ${pst.mech===id?'selected':''}>${esc(m.n)}</option>`).join('')}</select></div>
    <p class="hint" style="margin:0">Halve pijl (vishaak): één elektron verplaatst, zoals bij radicalen. Volle pijl: een elektronenpaar verplaatst. Teken zelf pijlen met het gereedschap ‘Pijl’.</p>`;
  if(pst.mode==='free')h+=`<p class="hint" style="margin:0">Begin met ‘Alles wissen’ hieronder, of bewerk de huidige figuur.</p>`;
  h+=`</div>`;
  const hint={draw:'Klik op een leeg punt om een atoom te zetten; ligt het naast het gekozen (blauwe) atoom, dan komt er een binding bij. Klik op een binding voor enkel, dubbel of drievoudig. Een golfje (~) zet je net als een atoom aan het eind van een keten.',
    erase:'Klik op een atoom, binding, pijl of tekst om die weg te halen.',
    arrow:'Klik eerst op het begin (een atoom, radicaal of binding), dan op het eind (een atoom, binding of een leeg punt, bijvoorbeeld tussen twee atomen waar een nieuwe binding komt). Klik op een pijl om hem naar de andere kant te laten buigen.',
    rad:'Klik op een atoom om er een ongepaard elektron (radicaal •) bij te zetten of weg te halen.',
    chg:'Klik op een atoom om te wisselen tussen geen lading, +, −, δ+ en δ−.',
    brk:'Klik op een binding: eerst een openingshaakje, nog een keer een sluithaakje met n, nog een keer weg. Zet een open eind (*) aan beide kanten van de herhalende eenheid.',
    text:'Typ hieronder een tekst en klik op een leeg punt. Gebruik _ voor subscript (H_2O). Klik op een tekst om hem weg te halen.',
    mark:'Klik op een atoom om er een letter bij te zetten. Nog een keer klikken haalt de letter weg.'}[t];
  h+=`<div class="sec"><h3>Bewerken</h3>
    <div class="row"><span class="lab">Rooster</span><div class="seg" role="group">${[['square','Recht'],['hex','Zeshoekig (zigzag, ringen)']].map(([v,l])=>`<button type="button" data-act="grid" data-val="${v}" aria-pressed="${poK()===v}">${l}</button>`).join('')}</div></div>
    <div class="row"><span class="lab">Gereedschap</span>${seg('tool',[['draw','Tekenen'],['erase','Gum'],['arrow','Pijl'],['rad','Radicaal •'],['chg','Lading'],['brk','Haakjes'],['text','Tekst'],['mark','Letters']],t)}</div>
    ${t==='draw'?`<div class="row"><span class="lab">Atoom${sel?' (verandert ook het gekozen atoom)':''}</span><div class="seg" role="group" style="flex-wrap:wrap">${PO_ELS.map(e=>`<button type="button" data-act="el" data-val="${e}" aria-pressed="${pst.el===e}" title="${PO_ELNAAM[e]||e}">${e}</button>`).join('')}</div></div>
    <div class="row"><span class="lab">Groep (in één keer, bijv. –OH)</span><div class="seg" role="group" style="flex-wrap:wrap">${Object.entries(ST_GRP).map(([k,g])=>`<button type="button" data-act="el" data-val="${k}" aria-pressed="${pst.el===k}" title="${g.n}">${stGrpBtn(k)} <small style="opacity:.75">${g.n}</small></button>`).join('')}</div></div>
    <div class="row"><label for="po-cus">Eigen tekst in plaats van een atoom (bijv. CH, CH_2, C_6H_5; _ = subscript)</label>
      <div style="display:flex;gap:6px"><input type="text" id="po-cus" data-k="custom" value="${esc(pst.custom)}" style="flex:1"><button type="button" class="btn" data-act="useCustom" aria-pressed="${pst.el===(pst.custom||'').trim()&&!!(pst.custom||'').trim()}">Gebruik</button>${pst.sel?`<button type="button" class="btn" data-act="setCustom" title="Verander het gekozen (blauwe) atoom in deze tekst">Gekozen atoom aanpassen</button>`:''}</div></div>`:''}
    ${t==='arrow'?`<div class="row"><span class="lab">Soort pijl</span>${seg('arrowH',[['h','Halve pijl (vishaak)'],['f','Volle pijl']],pst.arrowH)}</div>`:''}
    ${t==='text'?`<div class="row"><label for="po-txt">Tekst</label><input type="text" id="po-txt" data-k="txt" value="${esc(pst.txt)}"></div>
      <div class="seg" role="group" style="flex-wrap:wrap">${['+','→','n','2n H_2O','H_2O','licht','warmte'].map(x=>`<button type="button" data-set="txt" data-val="${esc(x)}" aria-pressed="${pst.txt===x}">${esc(x.replace('_2','₂'))}</button>`).join('')}</div>`:''}
    <p class="hint" style="margin:0">${hint}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn" data-act="fillH">Vul H-atomen aan</button>
      <button class="btn" data-act="undo" ${poHist.length?'':'disabled'}>Ongedaan maken</button><button class="btn" data-act="clear">Alles wissen</button></div>
    <p class="hint" style="margin:0">Toetsenbord: Delete wist het gekozen atoom, Ctrl+Z maakt ongedaan, Esc stopt een halve pijl.</p></div>
  <div class="sec"><h3>Weergave</h3>
    <div class="row"><span class="lab">Soort structuurformule</span>${seg('view',[['full','Volledig'],['grouped','Gegroepeerd (CH₂)']],pst.view)}</div>
    ${pst.view==='full'?`<div class="row"><span class="lab">Vrije elektronenparen</span>${seg('lp',[['none','Niet tonen'],['line','Streepjes'],['dot','Puntjes']],pst.lp)}</div>`:''}
    <div class="row"><span class="lab">Golfje aan het eind</span>${seg('endSt',[['tilde','Liggend (〰)'],['cross','Dwars over de binding'],['wavy','Golvende binding']],pst.endSt)}</div>
    <div class="row"><span class="lab">Haakjes</span>${seg('brkSt',[['[','[ ]'],['(','( )']],pst.brkSt)}</div>
    <div class="row"><span class="lab">Namen van groepen</span>${seg('gname',[['off','Niet tonen'],['on','Tonen']],pst.gname)}</div>
    <div class="row"><span class="lab">Grootte</span>${seg('size',[['S','Klein'],['M','Middel'],['L','Groot']],pst.size)}</div>
    <div class="row"><span class="lab">Onder de figuur</span>${seg('label',[['none','Niets'],['name','Naam']],pst.label)}</div>
    <div class="row"><label for="po-n">Naam</label><input type="text" id="po-n" data-k="name" value="${esc(pst.name)}"></div>
    <div class="row"><label for="po-t">Titel (leeg = geen)</label><input type="text" id="po-t" data-k="title" value="${esc(pst.title)}"></div>
    <div class="row"><label for="po-c">Onderschrift</label><input type="text" id="po-c" data-k="caption" value="${esc(pst.caption)}"></div></div>
  <div class="sec"><h3>Voor een toets</h3>
    ${pst.mode==='poly'&&pst.show==='rx'?`<div class="row"><span class="lab">Leeg laten</span>${seg('blank',[['none','Niets'],['prod','Het polymeer'],['mono','De monomeren']],pst.blank)}</div>
    <p class="hint" style="margin:0">Het lege deel staat licht in de editor, maar niet in de afbeelding: de leerling tekent het zelf.</p>`:''}
    ${pst.view==='full'?`<div class="row"><span class="lab">H-atomen</span>${seg('hMode',[['show','Tonen'],['blank','Lege plekken'],['hide','Weglaten']],pst.hMode)}</div>`:''}
    <div class="row"><span class="lab">Letters bij atomen</span>${seg('markStyle',[['a','a, b, c'],['A','A, B, C'],['1','1, 2, 3']],pst.markStyle)}</div>
    <div class="row"><span class="lab">Uitwerking</span>${seg('answer',[['off','Verbergen'],['on','Tonen']],pst.answer)}</div>
    <p class="hint" style="margin:0">De uitwerking (alles ingevuld) staat onder de figuur, niet in de afbeelding zelf.</p></div>`;
  return h;
}
const PO_GENKEYS=['ptype','mono','diol','zuur','amin','een','show','not','units','unitBox','blank'];
const POLY={key:'sf.polymeer',st:()=>pst,build:buildPO,view:poView,panel:poPanel,paperClick:poPaperClick,
  onChange:k=>{
    if(pst.mode==='poly'&&(PO_GENKEYS.includes(k)||k==='mode')){if(k==='units')pst.units=+pst.units;poSave();poGen()}
    if(pst.mode==='mech'&&(k==='mech'||k==='mode')){poSave();poLoadMech(pst.mech)}
    if(k==='tool'){pst.sel=null;pst.as=null}},
  act:(a,b)=>{
    if(a==='el')poSetEl(b.dataset.val);
    if(a==='grid')poSetGrid(b.dataset.val);
    if(a==='useCustom'){const t=(pst.custom||'').trim();if(!t)return false;pst.el=t}   // alleen kiezen, het gekozen atoom blijft zoals het is
    if(a==='setCustom'){const t=(pst.custom||'').trim();if(!t)return false;poSetEl(t)}
    if(a==='fillH'){poSave();const n=poFillH(pst.M);if(n)poNote=`Er was geen plek voor ${n} H-atoom${n>1?'en':''}. Zet ${n>1?'die':'dat'} zelf neer.`}
    if(a==='undo')poUndo();
    if(a==='clear'){poSave();pst.M=poEmpty();pst.sel=null;pst.as=null;pst.name='';pst.mode='free'}},
  extra:()=>{const M=pst.M;if(!M.atoms.length&&!M.texts.length)return'';
    const box=(t,svg)=>`<div class="kind"><strong style="font-size:13px">${t}</strong><div class="st-prev">${svg}</div></div>`;
    let h=box('Zo wordt de afbeelding gekopieerd',poSVG(poOpt()));
    if(pst.answer==='on')h+=box('Uitwerking',poSVG(Object.assign(poOpt(),{hMode:'show',hideBl:false,label:'name',title:'',caption:''})));
    return h}};

if(typeof document.addEventListener==='function')document.addEventListener('keydown',e=>{
  if(route()!=='polymeer'||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName||''))return;
  let done=true;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')poUndo();
  else if((e.key==='Delete'||e.key==='Backspace')&&pst.sel){poSave();poDel(pst.M,pst.sel);pst.sel=null}
  else if(e.key==='Escape'){pst.sel=null;pst.as=null}
  else done=false;
  if(done){e.preventDefault();POLY.refresh&&POLY.refresh()}});

GEN.polymeer=()=>mountGen(POLY);
