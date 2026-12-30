/* core.js – felles konstanter, tilstand, lagring, hjelpere, visning og oppstart.
   Eier: agent 8 (skall). Andre moduler bruker disse navnene – ikke gi dem nytt navn. */
const D=window.DRILLS;
const CATS=[
 {k:'skf',n:'Skadefri oppvarming'},{k:'opp',n:'Oppvarming'},{k:'tek',n:'Teknikk og ballbehandling'},{k:'tid',n:'Lite tid og rom'},{k:'pos',n:'Posesjon'},
 {k:'sit',n:'Situasjonsspill'},{k:'sk',n:'Skudd og avslutning'},{k:'fo',n:'Forsvar'},{k:'ov',n:'Overganger'},{k:'sp',n:'Spill'},{k:'rol',n:'Rolletrening'},{k:'egen',n:'Egne øvelser'}
];
const PH=['A1','A2','A3','OF','OA','F1','F2','F3'];
const PHN={A1:'A1 Bearbeiding',A2:'A2 Inn i prioriterte rom',A3:'A3 Avslutning',OF:'Overgang til forsvar',OA:'Overgang til angrep',F1:'F1 Presse – lede – styre',F2:'F2 Stenge prioriterte rom',F3:'F3 Hindre mål'};
const LV=['Grunnøvelse','Situasjon','Spill'];
const NR=[['alle','Alle antall'],['s','1–6 spillere'],['m','7–12 spillere'],['l','13–18 spillere'],['x','19+ spillere']];
const catOf=k=>CATS.find(c=>c.k===k), byId=id=>D.find(d=>d.id===id), $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const LVorder={'Grunnøvelse':0,'Situasjon':1,'Spill':2};
D.forEach(d=>{
  if(d.d){const c=t=>(d.d.p||[]).filter(p=>p[0]===t).length;d.base={w:d.d.w,h:d.d.h,a:c('a'),d:c('d'),j:c('j'),k:c('k')}}
  else d.base={w:d.s.w,h:d.s.h,a:d.s.a,d:d.s.d,j:d.s.j||0,k:d.s.k||0};
});
D.sort((x,y)=>CATS.findIndex(c=>c.k===x.cat)-CATS.findIndex(c=>c.k===y.cat)||LVorder[x.lv]-LVorder[y.lv]);

/* ---------- tilstand og lagring ---------- */
const LKEY='kob-v3',COLS=['sessions','periods','mods','custom'];
const st={view:'plan',cat:'alle',ph:'alle',lv:'alle',n:'alle',q:'',sel:'t8',speed:1,day:'',month:'',pick:null};
const data={sessions:{},periods:{},mods:{},custom:{}};
/* pend[col][id] = versjonsnummer (sannhetsverdi) for endringer som ikke er bekreftet lagret i databasen ennå. */
let pend={sessions:{},periods:{},mods:{},custom:{}},db=null,synced={},failed=0,pver=0;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
function saveLocal(){try{localStorage.setItem(LKEY,JSON.stringify({data,pend}))}catch(e){}}
function loadLocal(){let v=null;
  try{v=JSON.parse(localStorage.getItem(LKEY)||'null')}catch(e){}
  if(v&&v.data)COLS.forEach(c=>{Object.assign(data[c],obj(v.data[c]));if(v.pend)for(const id in obj(v.pend[c]))if(v.pend[c][id])pend[c][id]=++pver});
  /* eldre format (kob-v2): bare tilpasninger. Flyttes bare når det aldri har vært lagret noe i kob-v3. */
  if(!v)try{const old=JSON.parse(localStorage.getItem('kob-v2')||'null');if(old&&old.mod)for(const k in obj(old.mod)){data.mods[k]=old.mod[k];pend.mods[k]=++pver}}catch(e){}
}
const timers={};
function put(col,id,o){if(!data[col]||!id)return;if(o)data[col][id]=o;else delete data[col][id];pend[col][id]=++pver;saveLocal();
  if(db&&synced[col]){clearTimeout(timers[col+id]);timers[col+id]=setTimeout(()=>write(col,id),350)}
  syncState()}
function write(col,id){if(!db)return;delete timers[col+id];const v=pend[col][id];if(!v)return;const o=data[col][id];let ref;
  try{ref=db.doc(col+'/'+id)}catch(e){return fail(col,id)}
  Promise.resolve().then(()=>o?ref.set(o):ref.delete()).then(()=>{
    /* bare fjern merket hvis det ikke har kommet en nyere endring mens vi skrev */
    if(pend[col][id]===v){delete pend[col][id];saveLocal()}failed=0;syncState()
  },()=>fail(col,id));
  syncState()}
function fail(col,id){failed++;syncState();clearTimeout(timers[col+id]);
  timers[col+id]=setTimeout(()=>write(col,id),Math.min(60000,2000*2**Math.min(failed,5)))}
function connect(){
  const c=window.claude;if(!c||!c.use){syncState();return}
  Promise.resolve().then(()=>c.use('db')).then(d=>{if(!d){syncState();return}db=d;syncState();
    COLS.forEach(col=>{
      try{d.collection(col).onSnapshot(snap=>{
        if(snap.metadata&&snap.metadata.fromCache&&!synced[col])return;
        const o={};snap.docs.forEach(s=>{o[s.id]=s.data()});
        /* lokale, ulagrede endringer vinner over databasen til de er skrevet */
        for(const id in pend[col]){if(data[col][id])o[id]=data[col][id];else delete o[id]}
        data[col]=o;
        if(!synced[col]){synced[col]=1;for(const id in pend[col])write(col,id)}
        saveLocal();syncState();refresh(col);
      },()=>{syncState()})}catch(e){}
    });
  }).catch(()=>syncState());
}
function npend(){return COLS.reduce((t,c)=>t+Object.keys(pend[c]).length,0)}
/* status i topplinja: «Bare lokalt» uten database, «Kobler til …», «Lagrer …», «Lagret», «Ikke lagret – prøver igjen» */
function syncState(){const el=$('sync');if(!el)return;let s,t,h;
  if(!db){s='local';t='Bare lokalt';h='Lagres bare i denne nettleseren på denne enheten.'}
  else if(!COLS.every(c=>synced[c])){s='wait';t='Kobler til …';h='Henter planen fra databasen.'}
  else if(failed&&npend()){s='err';t='Ikke lagret';h='Fikk ikke lagret i databasen. Endringene ligger lokalt og prøves på nytt automatisk.'}
  else if(npend()){s='busy';t='Lagrer …';h='Lagrer endringene.'}
  else{s='ok';t='Lagret';h='Alt er lagret i databasen.'}
  if(el.dataset.s!==s){el.dataset.s=s;el.querySelector('span').textContent=t;el.title=h;el.setAttribute('aria-label','Lagring: '+t+'. '+h)}}
addEventListener('beforeunload',e=>{if(db&&npend()&&!failed){COLS.forEach(c=>{for(const id in pend[c])if(timers[c+id]){clearTimeout(timers[c+id]);write(c,id)}})}});
function refresh(col){const act=document.activeElement,inside=id=>{const p=$(id);return !!p&&!!act&&p.contains(act)};
  if(col==='custom'){if(typeof syncCustom==='function')syncCustom(true);
    if(wantSel&&byId(wantSel)){const id=wantSel;wantSel=null;if(st.view==='lib'&&!st.pick)select(id,isOverlay($('det')))}
    else if(wantSel&&COLS.every(c=>synced[c]))wantSel=null;return}
  if(col==='mods'){if(st.view==='lib'||st.pick)renderListKeep();return}
  renderCal();
  if(col==='periods'&&!inside('periodPanel'))renderPeriods();
  if(!inside('day'))renderDay();
  if(st.pick)renderPickHead()}

const M=d=>({...d.base,...(data.mods[d.id]||{})});
const changed=d=>{const m=data.mods[d.id];return !!m&&Object.keys(m).some(k=>m[k]!==d.base[k])};
const total=m=>m.a+m.d+m.j+m.k;
function who(m){let s=m.d?`${m.a} mot ${m.d}`:`${m.a} spillere`;if(m.j)s+=` + ${m.j} joker${m.j>1?'e':''}`;if(m.k)s+=` + ${m.k} K`;return s}
const pad2=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>ymd(new Date());
const MON=['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'];
const WD=['man','tir','ons','tor','fre','lør','søn'];
const nice=s=>{const d=parse(s);return `${['søndag','mandag','tirsdag','onsdag','torsdag','fredag','lørdag'][d.getDay()]} ${d.getDate()}. ${MON[d.getMonth()]}`};
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- felles økt-hjelpere (brukes av plan, dag og detalj) ---------- */
const sessionsOn=day=>Object.values(data.sessions).filter(s=>s.date===day).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||(a.created||0)-(b.created||0));
const sMin=s=>(s.items||[]).reduce((t,i)=>t+(i&&byId(i.id)?(+i.min||0):0),0); // slettede (egne) øvelser telles ikke
const TYPES={trening:'Trening',kamp:'Kamp',mote:'Møte',fri:'Fri'};
function newSession(day,type,extra){const id=newId('s');const s={id,date:day,type,name:type==='kamp'?'Kamp':type==='fri'?'Fri':type==='mote'?'Foreldremøte':'Trening',time:type==='trening'?'18:00':type==='mote'?'19:00':'',focus:'',note:'',opp:'',items:[],created:Date.now(),...(extra||{})};put('sessions',id,s);return s}
function upd(id,patch,render){const s=data.sessions[id];if(!s)return;put('sessions',id,{...s,...patch});renderCal();if(render)renderDay()}
function periodOn(day){return Object.values(data.periods).filter(p=>p.from&&p.to&&p.from<=day&&day<=p.to).sort((a,b)=>a.from.localeCompare(b.from))[0]}
function addTo(sid,id){const s=data.sessions[sid],x=byId(id);if(!s||!x)return;const items=[...(s.items||[])];if(items.some(i=>i.id===id))return;items.push({id,min:x.min});put('sessions',sid,{...s,items})}

/* ---------- visning ---------- */
const isOverlay=el=>!!el&&getComputedStyle(el).position==='fixed';
const detOpen=()=>{const d=$('det');return !!d&&d.classList.contains('on')&&isOverlay(d)};
let wantSel=null,detFrom=null,pickFrom=null,pickSid=null;
function view(v,focus){const was=st.view;st.view=v;$('vPlan').hidden=v!=='plan';$('vLib').hidden=v!=='lib';
  for(const [id,k] of [['tPlan','plan'],['tLib','lib']]){const b=$(id);b.setAttribute('aria-pressed',v===k);if(v===k)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
  $('q').hidden=v!=='lib';document.body.dataset.view=v;
  if(v==='lib'){renderFilters();renderList();renderDetail(true)}else{stopAnim();$('det').classList.remove('on');renderCal();renderDay();renderPeriods()}
  if(was!==v&&focus)scrollTo(0,0);
  snap()}
function select(id,open){if(!byId(id))return;st.sel=id;document.querySelectorAll('.row').forEach(r=>r.setAttribute('aria-current',r.dataset.sel===id));renderDetail(true);const det=$('det');det.scrollTop=0;
  if(open){const a=document.activeElement;if(!det.contains(a))detFrom=a;det.classList.add('on');
    if(isOverlay(det)){const t=$('back')||det;if(t===det)det.tabIndex=-1;setTimeout(()=>t.focus({preventScroll:true}),30)}}
  snap()}
function closeDet(){const det=$('det');if(!det.classList.contains('on'))return;det.classList.remove('on');stopAnim()}
/* lenkbar tilstand: #plan/2027-01-04, #ovelser, #ovelse/t8 */
function hashOf(){if(st.view==='lib'&&!st.pick){const d=$('det');return (d&&d.classList.contains('on'))||!isOverlay(d)?'#ovelse/'+st.sel:'#ovelser'}return '#plan/'+st.day}
function writeHash(){try{const h=hashOf();if(location.hash!==h)history.replaceState(null,'',h)}catch(e){}}
function readHash(){const h=decodeURIComponent(location.hash||'').replace(/^#\/?/,'').split('/');let m;
  if(h[0]==='plan'){const r={view:'plan'};if(/^\d{4}-\d{2}-\d{2}$/.test(h[1]||'')&&!isNaN(parse(h[1]))){r.day=h[1];r.month=h[1].slice(0,7)}return r}
  if(h[0]==='ovelser')return {view:'lib'};
  if(h[0]==='ovelse'&&byId(h[1]))return {view:'lib',sel:h[1],open:1};
  /* egen øvelse som ikke er hentet fra databasen ennå: husk den og åpne når «custom» kommer */
  if(h[0]==='ovelse'&&/^[\w-]{1,80}$/.test(h[1]||'')){wantSel=h[1];return {view:'lib'}}
  return null}
function snap(){writeHash();window.claude?.hot?.snapshot?.(()=>({view:st.view,cat:st.cat,ph:st.ph,lv:st.lv,n:st.n,q:st.q,sel:st.sel,speed:st.speed,day:st.day,month:st.month,dur:st.dur,int:st.int,lsort:st.lsort,vid:st.vid}))}
function flash(sid,t){const m=$('msg-'+sid);if(m)m.textContent=t}
function setFocus(el){if(!el)return;if(!el.matches('a,button,input,select,textarea,[tabindex]'))el.tabIndex=-1;el.focus({preventScroll:false})}

document.addEventListener('click',e=>{const b=e.target.closest('button,a');if(!b)return;
  if(b.id==='tSun')return setTheme(document.documentElement.dataset.theme==='lys'?'':'lys');
  if(b.id==='tPlan')return view('plan',1);if(b.id==='tLib')return view('lib',1);
  if(b.id==='skip'){e.preventDefault();const m=$(st.view==='lib'?'vLib':'vPlan');m.focus();m.scrollIntoView();return}
});
/* fokusfelle i åpne overlegg (øvelsesvelger og øvelsesdetalj på mobil) */
function topLayer(){if(detOpen())return $('det');const p=$('pick');if(p&&!p.hidden)return p;return null}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(e.defaultPrevented)return;
    if(detOpen()){e.preventDefault();closeDet()}else if(st.pick){e.preventDefault();closePick()}return}
  if(e.key==='Tab'){const L=topLayer();if(!L)return;const f=[...L.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent!==null||getComputedStyle(x).position==='fixed');if(!f.length)return;
    const a=f[0],z=f[f.length-1],cur=document.activeElement;
    if(!L.contains(cur)){e.preventDefault();a.focus();return}
    if(e.shiftKey&&cur===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&cur===z){e.preventDefault();a.focus()}}
});
/* følg med på at overlegg åpnes/lukkes (også når andre moduler gjør det) og flytt fokus tilbake */
function watchLayers(){
  const det=$('det'),pick=$('pick');
  new MutationObserver(()=>{const on=det.classList.contains('on');if(det._on===on)return;det._on=on;
    if(!on&&det.contains(document.activeElement)||!on&&document.activeElement===document.body){const back=detFrom;detFrom=null;
      if(back&&document.contains(back)&&back.offsetParent!==null)setFocus(back);
      else if(st.pick)setFocus($('q2'));
      else if(st.view==='lib'){const r=document.querySelector(`.row[data-sel="${st.sel}"]`);if(r)setFocus(r)}}
    writeHash()}).observe(det,{attributes:true,attributeFilter:['class']});
  if(pick)new MutationObserver(()=>{const open=!pick.hidden;if(pick._open===open)return;pick._open=open;document.body.classList.toggle('modal',open);
    if(open){pickSid=st.pick;if(!pickFrom)pickFrom=document.activeElement}
    else{const sid=pickSid,f=pickFrom;pickSid=pickFrom=null;
      setTimeout(()=>{const a=document.activeElement;if(a&&a!==document.body&&document.contains(a)&&!pick.contains(a))return;
        const t=(f&&document.contains(f)&&f)||document.querySelector(`[data-pick="${sid}"]`)||$('day');setFocus(t)},0)}
    writeHash()}).observe(pick,{attributes:true,attributeFilter:['hidden']});
  /* husk hvilken knapp som åpnet velgeren før den flytter fokus */
  document.addEventListener('click',e=>{const b=e.target.closest('[data-pick],[data-view]');if(b&&!st.pick)pickFrom=b},true);
}
addEventListener('hashchange',()=>{const r=readHash();if(!r)return;if(st.pick)closePick();
  if(r.day){st.day=r.day;st.month=r.month}if(r.sel)st.sel=r.sel;view(r.view);if(r.open&&!detOpen()&&isOverlay($('det')))select(r.sel,true)});
/* Sollys: lyst tema (variablene ligger i theme.css under :root[data-theme=lys]) */
function setTheme(t){const r=document.documentElement;if(t)r.dataset.theme=t;else delete r.dataset.theme;
  try{t?localStorage.setItem('kob-theme',t):localStorage.removeItem('kob-theme')}catch(e){}syncTheme();
  if(st.view==='lib'||st.pick)renderDetail(anim?.play)}
function syncTheme(){const b=$('tSun');if(b)b.setAttribute('aria-pressed',document.documentElement.dataset.theme==='lys')}
function start(h){syncTheme();
  loadLocal();if(typeof syncCustom==='function')syncCustom();h=h||{};for(const k of ['view','cat','ph','lv','n','q','sel','speed','day','month','dur','int','lsort','vid'])if(h[k]!=null)st[k]=h[k];
  const r=readHash();if(r){st.view=r.view;if(r.day){st.day=r.day;st.month=r.month}if(r.sel)st.sel=r.sel}
  if(!st.day||isNaN(parse(st.day)))st.day=today();if(!/^\d{4}-\d{2}$/.test(st.month||''))st.month=st.day.slice(0,7);if(!byId(st.sel))st.sel=D[0].id;
  $('nLib').textContent=D.length;$('q').value=st.q;$('q2').value=st.q;
  watchLayers();syncState();
  view(st.view==='lib'?'lib':'plan');if(r&&r.open&&isOverlay($('det')))select(st.sel,true);
  connect();
}
function boot(){window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{})}
