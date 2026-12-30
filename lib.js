/* lib.js – øvelsesliste, tema, filter, søk og sortering. Eier: agent 4.
   Offentlig kontrakt: renderFilters(), renderList(), renderListKeep(). inTarget(id) brukes også av detail.js. */

/* egen tilstand (ligger på st, men lagres ikke) */
st.dur=st.dur||'alle';st.lview=st.lview==='grid'?'grid':'list';
try{const v=localStorage.getItem('kob-lview');if(v==='grid'||v==='list')st.lview=v}catch(e){}
st.vid=!!st.vid;st.int=st.int||'alle';st.lsort=st.lsort||'tema';
const libUI={open:null,col:new Set(),tema:false};
const DUR=[['alle','Varighet'],['k','Kort (≤ 10 min)'],['m','12–15 min'],['l','16 min +']];
const INT=[['alle','Intensitet'],['lav','Lav / middels'],['mh','Middels–høy'],['h','Høy']];
const SORT=[['tema','Sorter: tema'],['rel','Sorter: beste treff'],['min','Sorter: kortest først'],['nlo','Sorter: færrest spillere'],['nhi','Sorter: flest spillere'],['az','Sorter: A–Å']];
const LVN=l=>l==='Situasjon'?'Situasjonsøvelse':l;

/* ---------- hjelpere ---------- */
function inTarget(id){if(!st.pick)return false;const s=data.sessions[st.pick];return !!s&&(s.items||[]).some(i=>i.id===id)}
/* lengdebevarende folding: å→a, ø→o, é→e … (æ beholdes). Lik lengde gjør at treff kan markeres i originalteksten. */
const FOLD={'å':'a','á':'a','à':'a','â':'a','ä':'a','ø':'o','ö':'o','ó':'o','ò':'o','ô':'o','é':'e','è':'e','ê':'e','ë':'e','ü':'u','ú':'u','í':'i','ï':'i'};
const fold=s=>String(s||'').toLowerCase().replace(/[åáàâäøöóòôéèêëüúíï]/g,c=>FOLD[c]);
/* søkeord: «3 mot 2», «3v2», «3-2» blir ett ord «3 mot 2» */
function qTerms(q){
  let s=fold(q).replace(/(\d+)\s*(?:v|vs|mot|–|-)\s*(\d+)/g,'$1\u0001mot\u0001$2');
  return s.split(/[\s,]+/).map(w=>w.replace(/\u0001/g,' ').replace(/^[«»"'().]+|[«»"'().]+$/g,'')).filter(Boolean);
}
const hay=d=>d._h||(d._h={t:fold(d.n),c:fold(catOf(d.cat).n+' '+d.lv+' '+LVN(d.lv)+' '+d.ph.map(p=>PHN[p]).join(' ')),b:fold([d.org,...(d.rules||[]),...(d.coach||[]),...(d.prog||[]),d.src&&d.src[0],d.int,d.equip,d.pl,d.area,d.age,d.custom?'egen øvelse':''].filter(Boolean).join(' '))});
/* poeng: alle ord må finnes; treff i tittel teller mest */
function score(d,T){
  if(!T.length)return 1;const h=hay(d),pl=fold(who(M(d)));let s=0;
  for(const w of T){
    const i=h.t.indexOf(w);
    if(i>=0){s+=10+(i===0||/[\s(–-]/.test(h.t[i-1])?6:0);continue}
    if(h.c.includes(w)||pl.includes(w)){s+=4;continue}
    if(h.b.includes(w)){s+=1;continue}
    return 0;
  }
  return s;
}
function nOk(d,k){if(k==='alle')return true;const n=total(M(d));return k==='s'?n<=6:k==='m'?n>=7&&n<=12:k==='l'?n>=13&&n<=18:n>=19}
function durOk(d){const v=st.dur;return v==='alle'||(v==='k'?d.min<=10:v==='m'?d.min>10&&d.min<=15:d.min>15)}
function intOk(d){const v=st.int;return v==='alle'||(v==='h'?d.int==='Høy':v==='mh'?d.int==='Middels–høy':d.int==='Middels'||d.int==='Lav–middels'||d.int==='Lav')}
const hasVid=d=>!!(d.videos&&d.videos.length);
/* match(d, ignorerTema) – brukes også til antall per tema */
function match(d,noCat){
  if(!noCat&&st.cat!=='alle'&&d.cat!==st.cat)return false;
  if(st.ph!=='alle'&&!d.ph.includes(st.ph))return false;
  if(st.lv!=='alle'&&d.lv!==st.lv)return false;
  if(!nOk(d,st.n)||!durOk(d)||!intOk(d))return false;
  if(st.vid&&!hasVid(d))return false;
  return score(d,qTerms(st.q))>0;
}
/* marker søkeord i en tekst (escaper selv) */
function mark(txt,T){
  if(!T.length)return esc(txt);const f=fold(txt),hit=new Array(txt.length).fill(0);
  T.forEach(w=>{let i=f.indexOf(w);while(i>=0&&w){for(let k=i;k<i+w.length;k++)hit[k]=1;i=f.indexOf(w,i+w.length)}});
  let o='',on=0;for(let i=0;i<txt.length;i++){if(hit[i]!==on){o+=hit[i]?'<mark>':'</mark>';on=hit[i]}o+=esc(txt[i])}
  return o+(on?'</mark>':'');
}
const effSort=()=>{const q=st.q.trim();if(!q)libUI.tema=false;return st.lsort==='rel'&&!q?'tema':st.lsort==='tema'&&q&&!libUI.tema?'rel':st.lsort};

/* ---------- filter ---------- */
const opt=(arr,cur)=>arr.map(([v,t])=>`<option value="${v}"${cur===v?' selected':''}>${t}</option>`).join('');
function renderFilters(){
  if(!$('cats'))return;
  if(libUI.open===null)libUI.open=window.innerWidth>900;
  $('cats').innerHTML=[{k:'alle',n:'Alle'},...CATS].map(c=>`<button type="button" data-cat="${c.k}" aria-pressed="${st.cat===c.k}">${c.n}<span data-cnt="${c.k}"></span></button>`).join('');
  $('fPh').innerHTML=`<option value="alle">Alle faser</option>`+PH.map(p=>`<option value="${p}"${st.ph===p?' selected':''}>${PHN[p]}</option>`).join('');
  $('fLv').innerHTML=`<option value="alle">Alle nivå</option>`+LV.map(l=>`<option value="${l}"${st.lv===l?' selected':''}>${LVN(l)}</option>`).join('');
  $('fN').innerHTML=opt(NR,st.n);
  $('fDur').innerHTML=opt(DUR,st.dur);
  $('fInt').innerHTML=opt(INT,st.int);
  $('fSort').innerHTML=opt(SORT,st.lsort);
  const a=$('cats').querySelector('[aria-pressed=true]');if(a&&a.scrollIntoView&&$('cats').scrollWidth>$('cats').clientWidth){const c=$('cats');c.scrollLeft=a.offsetLeft-c.offsetLeft-c.clientWidth/2+a.offsetWidth/2}
  syncFilterUI();
}
function activeF(){
  const f=[];
  if(st.cat!=='alle')f.push(['cat',catOf(st.cat).n]);
  if(st.ph!=='alle')f.push(['ph',PHN[st.ph]]);
  if(st.lv!=='alle')f.push(['lv',LVN(st.lv)]);
  if(st.n!=='alle')f.push(['n',NR.find(x=>x[0]===st.n)[1]]);
  if(st.dur!=='alle')f.push(['dur',DUR.find(x=>x[0]===st.dur)[1]]);
  if(st.int!=='alle')f.push(['int',INT.find(x=>x[0]===st.int)[1]]);
  if(st.vid)f.push(['vid','Har video']);
  if(st.q.trim())f.push(['q',`«${st.q.trim()}»`]);
  return f;
}
function syncFilterUI(){
  if(!$('fil'))return;
  const f=activeF(),nf=f.filter(x=>x[0]!=='cat'&&x[0]!=='q').length;
  $('fil').hidden=!libUI.open;$('fTog').setAttribute('aria-expanded',libUI.open);
  $('fNum').textContent=nf?nf:'';
  ['fPh','fLv','fN','fDur','fInt'].forEach(i=>{const s=$(i);s.classList.toggle('on',s.value!=='alle')});
  $('fSort').value=effSort();
  if($('fVid'))$('fVid').setAttribute('aria-pressed',st.vid);
  if($('fView')){const g=st.lview==='grid';$('fView').setAttribute('aria-pressed',g);$('fView').setAttribute('aria-label',g?'Vis som liste':'Vis som rutenett med store tegninger');$('fView').title=g?'Vis som liste':'Vis store tegninger';$('fView').innerHTML=g?'☰':'▦'}
  $('fAct').innerHTML=f.length?f.map(([k,t])=>`<button type="button" class="fchip" data-fclr="${k}" aria-label="Fjern filter ${esc(t)}">${esc(t)}<i aria-hidden="true">×</i></button>`).join('')+`<button type="button" class="lnk fall" data-fclr="alle">Nullstill</button>`:'';
  $('fAct').hidden=!f.length;
}
function clearF(k){
  if(k==='alle'||k==='cat')st.cat='alle';
  if(k==='alle'||k==='q'){st.q='';['q','q2'].forEach(i=>{if($(i))$(i).value=''})}
  for(const x of ['ph','lv','n','dur','int'])if(k==='alle'||k===x)st[x]='alle';
  if(k==='alle'||k==='vid')st.vid=false;
  renderFilters();renderList();snap();
}

/* ---------- miniatyr: stående baner roteres så alle får samme liggende ramme ---------- */
function thumbBox(d){const h=thumb(d),m=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(h),rot=m&&+m[2]>+m[1]*1.15;
  return `<span class="th${rot?' rot':''}" data-th="${esc(d.id)}">${h}</span>`}

/* ---------- lett animasjon av én tegning om gangen (hover/fokus i lista, forhåndsvisning i skjemaet).
   Egen løkke, så den aldri stopper animasjonen i detaljen. Bruker frames() fra engine.js hvis den finnes. */
const mini={a:null,to:0};
const reduceMotion=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function miniStop(){clearTimeout(mini.to);mini.pend=null;const a=mini.a;if(!a)return;cancelAnimationFrame(a.raf);mini.a=null;if(a.restore!=null&&a.host.isConnected)a.host.innerHTML=a.restore}
function miniAnim(host,d,o={}){
  miniStop();if(!host||typeof frames!=='function'||reduceMotion())return false;
  let info,F;
  try{const sc=scene(d,o.m||M(d));info=svg(sc,o.big?{label:o.label||d.n}:{thumb:1,label:d.n});F=((frames(d,sc)||{}).F||[]).filter(f=>f&&Array.isArray(f.P))}catch(e){return false}
  if(!info||F.length<2)return false;
  const A={host,restore:o.restore,raf:0,i:0,t:0,last:0};mini.a=A;host.innerHTML=info.html;
  const G=[...host.querySelectorAll('.pl')],X=x=>info.pad+x*info.S,Y=y=>info.pad+y*info.S,dur=f=>Math.max(.2,+f.dur||.5)*(o.slow||1),N=F.length;
  const tick=ts=>{if(mini.a!==A)return;if(!host.isConnected){miniStop();return}
    A.t+=Math.min(.05,(ts-(A.last||ts))/1000);A.last=ts;
    let n=0;while(A.t>=dur(F[(A.i+1)%N])&&n++<50){A.t-=dur(F[(A.i+1)%N]);A.i=(A.i+1)%N}
    const a=F[A.i],b=F[(A.i+1)%N],x=clamp(A.t/dur(b),0,1),k=x<.5?2*x*x:1-((-2*x+2)**2)/2;
    G.forEach((g,j)=>{const p=a.P[j],q=b.P[j];if(!p||!q)return;g.setAttribute('transform',`translate(${X(p[0]+(q[0]-p[0])*k).toFixed(1)},${Y(p[1]+(q[1]-p[1])*k).toFixed(1)})`)});
    A.raf=requestAnimationFrame(tick)};
  A.raf=requestAnimationFrame(tick);return true;
}
/* hover/fokus i lista (bare mus/styreplate) */
function miniHover(row){const th=row&&row.querySelector('.th');if(!th||(mini.a&&mini.a.host===th)||mini.pend===th)return;miniStop();mini.pend=th;
  mini.to=setTimeout(()=>{mini.pend=null;const d=byId(row.dataset.sel);if(d&&th.isConnected)miniAnim(th,d,{restore:thumb(d)})},280)}

/* ---------- liste ---------- */
function rowH(d,T){
  const m=M(d),inS=inTarget(d.id),c=changed(d);
  const meta=`<span class="mt"><b>${d.min} min</b> · ${esc(who(m))} · ${Math.round(m.w)}×${Math.round(m.h)} m${c?' <i class="mod" title="Bane eller antall er tilpasset">tilpasset</i>':''}</span>`;
  const tags=`<span class="tg">${esc([LVN(d.lv),...d.ph,d.int==='Høy'?'høy int.':'',d.videos?'▶ video':'',d.custom?'egen':''].filter(Boolean).join(' · '))}</span>`;
  const add=st.pick?(inS?`<span class="qadd done" title="Lagt til i økta" aria-label="Lagt til i økta">✓</span>`:`<button type="button" class="qadd" data-qadd="${esc(d.id)}" aria-label="Legg ${esc(d.n)} til i økta" title="Legg til i økta">+</button>`):'';
  return `<div class="li${inS?' in':''}"><button class="row" type="button" data-sel="${esc(d.id)}" aria-current="${st.sel===d.id}">${thumbBox(d)}<span class="tx"><span class="nm">${mark(d.n,T)}</span>${meta}${tags}</span></button>${add}</div>`;
}
/* rekkefølgen av øvelser slik listen viser dem nå (for Forrige/Neste i detaljen) */
function libVisible(){return libOrder.slice()}
let libOrder=[];
function renderList(){
  const L=$('list');if(!L)return;miniStop();L.classList.toggle('grid',st.lview==='grid');
  const T=qTerms(st.q),srt=effSort();
  let ds=D.filter(d=>match(d));
  const sc=new Map(ds.map(d=>[d.id,score(d,T)])),ci=k=>CATS.findIndex(c=>c.k===k);
  const by={rel:(a,b)=>sc.get(b.id)-sc.get(a.id)||ci(a.cat)-ci(b.cat),min:(a,b)=>a.min-b.min||a.n.localeCompare(b.n,'nb'),
    nlo:(a,b)=>total(M(a))-total(M(b))||a.min-b.min,nhi:(a,b)=>total(M(b))-total(M(a))||a.min-b.min,az:(a,b)=>a.n.localeCompare(b.n,'nb')}[srt];
  if(by)ds=[...ds].sort(by);
  libOrder=srt==='tema'?CATS.flatMap(c=>ds.filter(d=>d.cat===c.k)).map(d=>d.id):ds.map(d=>d.id);
  let h='';
  if(srt==='tema'){
    CATS.forEach(c=>{const G=ds.filter(d=>d.cat===c.k);if(!G.length)return;const shut=libUI.col.has(c.k)&&st.cat==='alle';
      h+=`<section class="grp"><button type="button" class="gh" data-grp="${c.k}" aria-expanded="${!shut}"><span class="ar" aria-hidden="true">▾</span>${c.n}<span class="gn">${G.length}</span></button>${shut?'':G.map(d=>rowH(d,T)).join('')}</section>`});
  }else{
    const lab={rel:'Beste treff',min:'Kortest først',nlo:'Færrest spillere',nhi:'Flest spillere',az:'A–Å'}[srt];
    h=`<section class="grp"><div class="gh flat">${lab}<span class="gn">${ds.length}</span></div>${ds.map(d=>rowH(d,T)).join('')}</section>`;
  }
  L.innerHTML=ds.length?h:`<div class="empty lempty"><p>Ingen øvelser passer.</p><button type="button" class="btn s" data-fclr="alle">Nullstill filter og søk</button></div>`;
  const pk=st.pick?D.filter(d=>inTarget(d.id)).length:0;
  $('count').innerHTML=`<b>${ds.length}</b> av ${D.length}<span class="cw"> øvelser</span>${pk?` · <span class="pk">${pk} i økta</span>`:''}`;
  /* antall per tema med gjeldende filter/søk */
  CATS.concat([{k:'alle'}]).forEach(c=>{const e=document.querySelector(`#cats [data-cnt="${c.k}"]`);if(e)e.textContent=D.filter(d=>match(d,1)&&(c.k==='alle'||d.cat===c.k)).length});
  syncFilterUI();
}
function renderListKeep(){const L=$('list');if(!L)return;const y=L.scrollTop,w=window.scrollY,p=$('pickBody'),py=p?p.scrollTop:0;renderList();L.scrollTop=y;if(p)p.scrollTop=py;if(window.scrollY!==w)window.scrollTo(0,w)}

/* vis en bestemt øvelse i listen: fjern filtre som skjuler den, og scroll den fram */
function libReveal(id){const d=byId(id);if(!d)return;
  if(!match(d)){st.cat='alle';st.q='';['q','q2'].forEach(i=>{if($(i))$(i).value=''});for(const x of ['ph','lv','n','dur','int'])st[x]='alle';st.vid=false;libUI.col.delete(d.cat);renderFilters()}
  libUI.col.delete(d.cat);renderList();const r=document.querySelector(`#list [data-sel="${CSS.escape(id)}"]`);if(r)r.scrollIntoView({block:'nearest'})}

/* ---------- tastatur: piltaster i listen ---------- */
function moveSel(dir){
  const R=[...document.querySelectorAll('#list .row')];if(!R.length)return;
  let i=R.findIndex(r=>r===document.activeElement);if(i<0)i=R.findIndex(r=>r.dataset.sel===st.sel);
  i=i<0?0:clamp(i+dir,0,R.length-1);R[i].focus();R[i].scrollIntoView({block:'nearest'});
  if(!$('det').classList.contains('on'))select(R[i].dataset.sel,false);
}

/* ---------- hendelser ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(ds.cat){st.cat=ds.cat;renderFilters();renderList();$('list').scrollTop=0;snap();return}
  if(ds.qadd){if(!st.pick)return;addTo(st.pick,ds.qadd);if(typeof renderPickHead==='function')renderPickHead();renderListKeep();if(st.sel===ds.qadd&&typeof renderDetail==='function')renderDetail(anim?.play);return}
  if(ds.grp){libUI.col.has(ds.grp)?libUI.col.delete(ds.grp):libUI.col.add(ds.grp);renderListKeep();const g=document.querySelector(`[data-grp="${ds.grp}"]`);if(g)g.focus();return}
  if(ds.fclr)return clearF(ds.fclr);
  if(b.id==='fView'){st.lview=st.lview==='grid'?'list':'grid';try{localStorage.setItem('kob-lview',st.lview)}catch(e){}renderListKeep();return}
  if(b.id==='fVid'){st.vid=!st.vid;renderList();return}
  if(b.id==='fTog'){libUI.open=!libUI.open;syncFilterUI();return}
  if(ds.sel)return select(ds.sel,true);
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='q'||t.id==='q2'){st.q=t.value;if($('q'))$('q').value=st.q;if($('q2'))$('q2').value=st.q;renderList();if($('list'))$('list').scrollTop=0}
});
document.addEventListener('change',e=>{const t=e.target,k={fPh:'ph',fLv:'lv',fN:'n',fDur:'dur',fInt:'int'}[t.id];
  if(k){st[k]=t.value;renderList();snap();return}
  if(t.id==='fSort'){st.lsort=t.value;libUI.tema=t.value==='tema';renderList();$('list').scrollTop=0}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;const t=e.target;
  if(t.closest&&t.closest('#list')){e.preventDefault();moveSel(e.key==='ArrowDown'?1:-1);return}
  if((t.id==='q'||t.id==='q2')&&e.key==='ArrowDown'){const r=document.querySelector('#list .row');if(r){e.preventDefault();r.focus();if(!$('det').classList.contains('on'))select(r.dataset.sel,false)}}
});

const finePtr=()=>window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches;
document.addEventListener('mouseover',e=>{if(!finePtr())return;const r=e.target.closest&&e.target.closest('#list .row');if(r)miniHover(r)});
document.addEventListener('mouseout',e=>{const r=e.target.closest&&e.target.closest('#list .row');if(!r||r.contains(e.relatedTarget))return;if(document.activeElement===r&&r.matches(':focus-visible'))return;miniStop()});
document.addEventListener('focusin',e=>{const r=e.target.closest&&e.target.closest('#list .row');if(r&&r.matches(':focus-visible'))miniHover(r)});
document.addEventListener('focusout',e=>{const r=e.target.closest&&e.target.closest('#list .row');if(r&&!(r.contains(e.relatedTarget)))miniStop()});
