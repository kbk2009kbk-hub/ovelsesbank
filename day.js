/* day.js – dagpanel, økt-editor (trening/kamp/fri), kopiering, utskrift og øvelsesvelgeren. Eier: agent 3.
   Økt-items kan ha valgfritt felt `del` ('opp'|'hov'|'avs') = del av økta. Mangler det, gjettes det fra øvelsens tema.
   Økter kan ha valgfritt felt `dur` (planlagt varighet i min). Mangler det, leses det fra notatet («18:00–19:00»). */
const DEL=[['opp','Oppvarming'],['hov','Hoveddel'],['avs','Avslutning']];
const DELN=Object.fromEntries(DEL);
let pickDel=null,dDrag=null,dUndo=null;

/* ---------- hjelpere: deler, tid, sted ---------- */
const delIx=k=>DEL.findIndex(d=>d[0]===k);
const delOf=it=>{if(DELN[it.del])return it.del;const c=byId(it.id)?.cat;return c==='opp'||c==='skf'?'opp':'hov'};
function norm(items){return (items||[]).map((it,i)=>({it:{...it,del:delOf(it)},i})).sort((a,b)=>delIx(a.it.del)-delIx(b.it.del)||a.i-b.i).map(x=>x.it)}
const p2=n=>String(n).padStart(2,'0');
const toMin=t=>{const m=/^(\d{1,2})[:.](\d{2})/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const hm=n=>p2(Math.floor(n/60)%24)+':'+p2(n%60);
const RX=/(\d{1,2}[:.]\d{2})\s*[–—-]\s*(\d{1,2}[:.]\d{2})/;
function nRange(s){const m=RX.exec(s.note||'');return m?[toMin(m[1]),toMin(m[2])]:null}
function startOf(s){const t=toMin(s.time);return t!=null?t:(nRange(s)?.[0]??null)}
function durOf(s){if(+s.dur>0)return +s.dur;const r=nRange(s);if(!r)return null;let d=r[1]-r[0];if(d<=0)d+=1440;return d}
function placeOf(s){return (s.note||'').split('·').map(x=>x.trim()).filter(x=>x&&!RX.test(x)).join(' · ')}
function whenOf(s){const a=startOf(s),d=durOf(s);return a==null?'':d?`${hm(a)}–${hm(a+d)}`:hm(a)}
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
function save(sid,items,render){upd(sid,{items:norm(items)},render)}

/* ---------- tekst til melding/dokument ---------- */
function sText(s,short){
  if(!s)return'';
  const head=[],a=startOf(s),dur=durOf(s),items=norm(s.items),tot=sMin(s),place=placeOf(s),w=whenOf(s);
  if(s.type==='kamp'){
    head.push(`KAMP${s.opp?' mot '+s.opp:''}`,[cap(nice(s.date)),s.time?'avspark '+s.time:'',s.ha].filter(Boolean).join(' · '));
    if(s.note)head.push('Notat: '+s.note);return head.join('\n');
  }
  if(s.type==='mote')return [(s.name||'Møte').toUpperCase(),[cap(nice(s.date)),s.time?'kl. '+s.time+(s.end?'–'+s.end:''):'',s.sted].filter(Boolean).join(' · '),s.agenda?'\nAgenda:\n'+s.agenda:''].filter(Boolean).join('\n');
  if(s.type==='fri')return `FRI – ${cap(nice(s.date))}${s.note?'\n'+s.note:''}`;
  head.push((s.name||'Trening').toUpperCase(),[cap(nice(s.date)),w,place].filter(Boolean).join(' · '));
  if(s.focus)head.push('Fokus: '+s.focus);
  if(+s.ant>0)head.push(`Spillere: ${s.ant}${+s.kee>0?' (herav '+s.kee+' keeper'+(+s.kee>1?'e':'')+')':''}`);
  head.push(`Plan: ${tot} min${dur?' av '+dur+' min':''} · ${items.length} øvelse${items.length===1?'':'r'}`);
  let t=a,n=0;const out=[head.join('\n')];
  DEL.forEach(([k,nm])=>{const L=items.filter(i=>i.del===k);if(!L.length)return;
    const sum=L.reduce((x,i)=>x+(+i.min||0),0);
    out.push(`${nm.toUpperCase()} (${sum} min)\n`+L.map(it=>{n++;const x=byId(it.id),from=t;if(t!=null)t+=(+it.min||0);
      const tid=from!=null?`${hm(from)}–${hm(t)}  `:'';
      if(!x)return `${tid}${n}. (ukjent øvelse) – ${it.min} min`;
      const m=M(x),line=`${tid}${n}. ${x.n} – ${it.min} min`,size=`${Math.round(m.w)} × ${Math.round(m.h)} m · ${who(m)}`;
      if(short)return `${line}\n    ${size}`;
      const L2=(lbl,arr)=>arr&&arr.length?`\n    ${lbl}:\n`+arr.map(v=>`      – ${v}`).join('\n'):'';
      return `${line}\n    Bane og antall: ${size}\n    Organisering: ${x.org}`+L2('Regler',x.rules)+L2('Coaching',x.coach)+L2('Progresjon',x.prog)+(x.src&&x.src[1]?`\n    Kilde: ${x.src[1]}`:'');
    }).join(short?'\n':'\n\n'));
  });
  if(!items.length)out.push('(Ingen øvelser lagt inn ennå)');
  return out.join('\n\n');
}

/* ---------- dagpanel ---------- */
function renderDay(){
  const el=$('day');if(!el)return;
  const fid=document.activeElement&&el.contains(document.activeElement)?document.activeElement.id:'';
  const k=st.day,ss=sessionsOn(k),p=periodOn(k),dd=parse(k),mon=new Date(dd);mon.setDate(dd.getDate()-((dd.getDay()+6)%7));
  const wk=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);const key=ymd(d),L=sessionsOn(key);
    return `<button type="button" data-dgo="${key}"${key===k?' aria-current="date"':''}${key===today()?' class="td"':''} aria-label="${nice(key)}${L.length?', '+L.length+' økt'+(L.length>1?'er':''):''}"><small>${WD[i]}</small><b>${d.getDate()}</b><span class="dots">${L.map(s=>`<i class="${s.type}"></i>`).join('')}</span></button>`}).join('');
  const shift=n=>{const d=new Date(dd);d.setDate(dd.getDate()+n);return ymd(d)};
  const nxt=Object.values(data.sessions).filter(s=>s.date>k).sort((a,b)=>a.date.localeCompare(b.date))[0];
  el.innerHTML=`<div class="dtop"><div class="dhd"><small>${p?esc(p.name)+(p.fokus?' · '+esc(p.fokus):''):'Ingen periode'}</small><h2>${esc(cap(nice(k)))}</h2></div>
    ${nxt?`<button class="lnk nxt" type="button" data-dgo="${nxt.date}">Neste økt: ${esc(nice(nxt.date).replace(/^\S+ /,''))} ›</button>`:''}</div>
   <div class="wk" role="group" aria-label="Uke"><button type="button" class="wkn" data-dgo="${shift(-7)}" aria-label="Forrige uke">‹</button>${wk}<button type="button" class="wkn" data-dgo="${shift(7)}" aria-label="Neste uke">›</button></div>
   ${dUndo?`<div class="undo" role="status"><span>«${esc(dUndo.name||TYPES[dUndo.type])}» er slettet.</span><button class="btn s" type="button" data-sundo="1">Angre</button><button class="lnk" type="button" data-sundo="0" aria-label="Lukk">×</button></div>`:''}
   ${ss.length?ss.map(sessCard).join(''):'<p class="empty">Ingenting planlagt denne dagen.</p>'}
   <div class="newbtn"><span>Legg til</span><button class="btn s" type="button" data-new="trening">+ Trening</button><button class="btn s" type="button" data-new="kamp">+ Kamp</button><button class="btn s" type="button" data-new="mote">+ Møte</button><button class="btn s" type="button" data-new="fri">+ Fri</button></div>`;
  if(fid){const f=$(fid);if(f)f.focus()}
}
const delBtn=s=>`<button class="lnk del" type="button" data-sdel="${s.id}">Slett</button>`;
function sessCard(s){
  if(s.type==='mote')return `<article class="sess mote" id="card-${s.id}"><div class="shead"><span class="badge">Møte</span><b class="ktitle">${esc(s.name||'Møte')}</b><span class="kmeta">${[s.time?'kl. '+s.time+(s.end?'–'+s.end:''):'',s.sted].filter(Boolean).map(esc).join(' · ')}</span>${delBtn(s)}</div>
    <div class="kf"><div class="k1"><label for="s-name-${s.id}">Type møte</label><input id="s-name-${s.id}" data-sf="name" data-sid="${s.id}" type="text" list="moteTyper" value="${esc(s.name)}"><datalist id="moteTyper">${['Foreldremøte','Spillermøte','Trenermøte','Lagmøte','Sosialt','Annet'].map(x=>`<option value="${x}">`).join('')}</datalist></div><div><label for="s-time-${s.id}">Fra</label><input id="s-time-${s.id}" data-sf="time" data-sid="${s.id}" type="time" value="${esc(s.time)}"></div><div><label for="s-end-${s.id}">Til</label><input id="s-end-${s.id}" data-sf="end" data-sid="${s.id}" type="time" value="${esc(s.end||'')}"></div>
    <div class="k4"><label for="s-sted-${s.id}">Sted</label><input id="s-sted-${s.id}" data-sf="sted" data-sid="${s.id}" type="text" value="${esc(s.sted||'')}" placeholder="F.eks. klubbhuset, Teams"></div>
    <div class="k4"><label for="s-agenda-${s.id}">Agenda og notater</label><textarea id="s-agenda-${s.id}" data-sf="agenda" data-sid="${s.id}" rows="5" placeholder="1. Velkommen&#10;2. Sesongplan&#10;3. Dugnad og kjøring&#10;4. Spørsmål">${esc(s.agenda||'')}</textarea></div></div>
    <div class="sfoot"><button class="btn s" type="button" data-scopy="${s.id}">Kopier tekst</button></div><div class="msg" id="msg-${s.id}" role="status"></div></article>`;
  if(s.type==='fri')return `<article class="sess fri" id="card-${s.id}"><div class="shead"><span class="badge">Fri</span><input class="flat" id="s-note-${s.id}" data-sf="note" data-sid="${s.id}" type="text" placeholder="Notat (f.eks. restitusjon, egentrening)" value="${esc(s.note)}" aria-label="Notat">${delBtn(s)}</div></article>`;
  if(s.type==='kamp')return `<article class="sess kamp" id="card-${s.id}"><div class="shead"><span class="badge">Kamp</span><b class="ktitle">${s.opp?'mot '+esc(s.opp):'Motstander ikke satt'}</b><span class="kmeta">${[s.ha,s.time?'kl. '+s.time:'',placeOf(s)].filter(Boolean).map(esc).join(' · ')}</span>${delBtn(s)}</div>
    <div class="kf"><div class="k1"><label for="s-opp-${s.id}">Motstander</label><input id="s-opp-${s.id}" data-sf="opp" data-sid="${s.id}" type="text" value="${esc(s.opp)}"></div><div><label for="s-time-${s.id}">Avspark</label><input id="s-time-${s.id}" data-sf="time" data-sid="${s.id}" type="time" value="${esc(s.time)}"></div><div><label for="s-ha-${s.id}">Hjemme/borte</label><select id="s-ha-${s.id}" data-sf="ha" data-sid="${s.id}"><option value="">–</option><option${s.ha==='Hjemme'?' selected':''}>Hjemme</option><option${s.ha==='Borte'?' selected':''}>Borte</option></select></div>
    <div class="k4"><label for="s-note-${s.id}">Sted og notat</label><input id="s-note-${s.id}" data-sf="note" data-sid="${s.id}" type="text" value="${esc(s.note)}" placeholder="Sted, oppmøte, tropp …"></div></div>
    <div class="sfoot"><button class="btn s" type="button" data-scopy="${s.id}">Kopier tekst</button></div><div class="msg" id="msg-${s.id}" role="status"></div></article>`;
  const items=norm(s.items),tot=sMin(s),dur=durOf(s),place=placeOf(s),w=whenOf(s),a=startOf(s);
  let t=a,n=-1;
  const parts=DEL.map(([k,nm])=>{const L=items.map((it,i)=>[it,i]).filter(([it])=>it.del===k),sum=L.reduce((x,[it])=>x+(+it.min||0),0);
    return `<section class="part" data-part="${k}" data-sid="${s.id}"><h3><span>${nm}</span><small id="pt-${s.id}-${k}">${sum?sum+' min':''}</small><button class="lnk" type="button" data-pick="${s.id}" data-part="${k}" aria-label="Legg til øvelser i ${nm.toLowerCase()}">+ Legg til</button></h3>
     ${L.length?`<ol class="items">${L.map(([it,i])=>{n++;const from=t;if(t!=null)t+=(+it.min||0);return itemRow(s,it,i,from,items.length)}).join('')}</ol>`:`<button class="ph0" type="button" data-pick="${s.id}" data-part="${k}">Tom – trykk for å velge øvelser${matchMedia('(pointer:fine)').matches?' eller dra hit':''}</button>`}</section>`}).join('');
  const over=dur&&tot>dur;
  return `<article class="sess trening" id="card-${s.id}">
   <div class="shead"><div class="stl"><input class="sname" id="s-name-${s.id}" data-sf="name" data-sid="${s.id}" type="text" value="${esc(s.name)}" aria-label="Navn på økta" placeholder="Trening">
     <div class="smeta">${w?`<b id="when-${s.id}">${w}</b>`:''}${place?`<span>${esc(place)}</span>`:''}</div></div>
     <div class="sum${over?' over':''}" id="sum-${s.id}"><b>${tot}</b><span>${dur?'/ '+dur:''} min</span></div></div>
   ${barH(s,items,tot,dur)}
   <div class="f3"><div><label for="s-time-${s.id}">Start</label><input id="s-time-${s.id}" data-sf="time" data-sid="${s.id}" type="time" value="${esc(s.time)}"></div><div><label for="s-dur-${s.id}">Varighet (min)</label><input id="s-dur-${s.id}" data-sdur="${s.id}" type="number" inputmode="numeric" min="0" max="300" value="${+s.dur>0?s.dur:''}" placeholder="${dur||'–'}"></div><div><label for="s-ant-${s.id}">Spillere</label><input id="s-ant-${s.id}" data-sf="ant" data-sid="${s.id}" type="number" inputmode="numeric" min="0" max="60" value="${+s.ant>0?s.ant:''}" placeholder="Antall"></div><div><label for="s-kee-${s.id}">Herav keepere</label><input id="s-kee-${s.id}" data-sf="kee" data-sid="${s.id}" type="number" inputmode="numeric" min="0" max="6" value="${+s.kee>0?s.kee:''}" placeholder="0"></div><div class="span2" style="grid-column:1/-1"><label for="s-focus-${s.id}">Fokus</label><input id="s-focus-${s.id}" data-sf="focus" data-sid="${s.id}" type="text" value="${esc(s.focus)}" placeholder="F.eks. rask ballbehandling, A1"></div></div>
   <div class="parts">${parts}</div>
   <button class="btn y addx" type="button" data-pick="${s.id}">+ Velg øvelser</button>
   <label for="s-note-${s.id}">Sted og notat</label><input id="s-note-${s.id}" data-sf="note" data-sid="${s.id}" type="text" value="${esc(s.note)}" placeholder="Sted · 18:00–19:00 · utstyr, grupper, fravær …">
   <div class="sfoot">${items.some(i=>byId(i.id))?`<button class="btn s" type="button" data-show="${s.id}">▶ Vis som lysbilder</button>`:''}<button class="btn s" type="button" data-scopy="${s.id}">Kopier tekst</button><button class="btn s" type="button" data-sprint="${s.id}">Skriv ut</button>
    <details class="more"><summary class="btn s">Mer …</summary><div class="menu">
     <button type="button" data-scopy="${s.id}" data-short="1">Kopier kortversjon</button>
     <div class="mrow"><label for="dup-${s.id}">Kopier økta til dato</label><span><input id="dup-${s.id}" type="date"><button class="btn s" type="button" data-sdup="${s.id}">Kopier</button></span></div>
     ${fromOpts(s)}
     <button type="button" class="dang" data-sdel="${s.id}">Slett økta</button></div></details></div>
   <div class="msg" id="msg-${s.id}" role="status"></div></article>`;
}
function barH(s,items,tot,dur){const W=Math.max(tot,dur||0);if(!W)return '';
  return `<div class="sbar${dur&&tot>dur?' over':''}" id="bar-${s.id}" aria-hidden="true">${items.map(it=>`<i class="${it.del}" style="width:${(+it.min||0)/W*100}%"></i>`).join('')}</div>`}
function itemRow(s,it,i,from,len){const x=byId(it.id),mn=+it.min||0;
  const tm=`<span class="tm" id="tm-${s.id}-${i}">${from!=null?`${hm(from)}<small>${hm(from+mn)}</small>`:''}</span>`;
  const ctl=`<span class="ctl"><span class="step"><button type="button" data-istep="${i}" data-v="-1" data-sid="${s.id}" aria-label="Ett minutt mindre">−</button><input id="min-${s.id}-${i}" type="number" inputmode="numeric" min="1" max="90" value="${mn}" data-imin="${i}" data-sid="${s.id}" aria-label="Minutter"><button type="button" data-istep="${i}" data-v="1" data-sid="${s.id}" aria-label="Ett minutt mer">+</button></span><span class="mv"><button type="button" data-imv="${i}" data-dir="-1" data-sid="${s.id}"${i?'':' disabled'} aria-label="Flytt opp">↑</button><button type="button" data-imv="${i}" data-dir="1" data-sid="${s.id}"${i<len-1?'':' disabled'} aria-label="Flytt ned">↓</button><button type="button" class="rm" data-irm="${i}" data-sid="${s.id}" aria-label="Fjern${x?' '+esc(x.n):''}">×</button></span></span>`;
  if(!x)return `<li data-ix="${i}" data-sid="${s.id}">${tm}<span class="th"></span><span class="t"><b>Ukjent øvelse</b><small>Øvelsen finnes ikke lenger</small></span>${ctl}</li>`;
  const m=M(x);
  return `<li data-ix="${i}" data-sid="${s.id}">${tm}<button class="th" type="button" data-show="${s.id}" data-did="${esc(x.id)}" aria-label="Vis tegningen stor: ${esc(x.n)}" title="Trykk for å se stor og animert${matchMedia('(pointer:fine)').matches?' · dra for å flytte':''}">${thumb(x)}</button><span class="t"><button class="lnk tn" type="button" data-view="${x.id}" data-sid="${s.id}">${esc(x.n)}</button><small>${esc(catOf(x.cat)?.n||'')} · ${Math.round(m.w)}×${Math.round(m.h)} m · ${esc(who(m))}</small><span class="needw" id="need-${s.id}-${i}">${needH(s,x)}</span></span>${ctl}</li>`}
function needH(s,x){const N=+s.ant||0;if(!N||!x)return '';const m=M(x),t=total(m);if(t<=N)return '';
  return `<small class="need">⚠ Tegnet for ${t} spillere – økta har ${N}.</small><button type="button" class="lnk fitb" data-fit="${esc(x.id)}" data-sid="${s.id}" title="Endrer antallet i øvelsen (gjelder øvelsen i alle økter)">Tilpass til ${N} spillere</button>`}
/* fordel N spillere (herav kee keepere) på øvelsens roller, i samme forhold som originalen */
function fitMods(x,N,kee){const b=x.base,old=data.mods[x.id]||{},m={...b,...old};
  const k=b.k?Math.min(2,kee>0?kee:b.k,N-1):0;let f=Math.max(1,N-(b.k?k:Math.max(0,kee)));
  let j=Math.min(b.j,6,Math.max(0,f-2)),r=f-j,a,d;
  if(b.d&&b.a){a=Math.max(1,Math.round(r*b.a/(b.a+b.d)));d=Math.max(1,r-a);if(a+d>r)a=r-d}else if(b.d){a=0;d=r}else{a=r;d=0}
  a=Math.min(11,Math.max(0,a));d=Math.min(11,Math.max(0,d));if(!a&&!d&&!j)a=1;
  Object.assign(m,{a,d,j,k});const out={};for(const key in m)if(m[key]!==b[key])out[key]=m[key];return Object.keys(out).length?out:null}
function fromOpts(s){const L=Object.values(data.sessions).filter(o=>o.id!==s.id&&o.type==='trening'&&(o.items||[]).length).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40);
  if(!L.length)return '';
  return `<div class="mrow"><label for="from-${s.id}">Hent øvelser fra en annen økt</label><select id="from-${s.id}" data-sfrom="${s.id}"><option value="">Velg økt …</option>${L.map(o=>`<option value="${o.id}">${esc(nice(o.date))} – ${esc(o.name||'Trening')} (${o.items.length} øv., ${sMin(o)} min)</option>`).join('')}</select></div>`}

/* oppdater tider og summer uten å bygge kortet på nytt (beholder fokus) */
function refreshCard(sid){const s=data.sessions[sid];if(!s||s.type!=='trening')return;
  const items=norm(s.items),tot=sMin(s),dur=durOf(s);let t=startOf(s);
  items.forEach((it,i)=>{const e=$(`tm-${sid}-${i}`),mn=+it.min||0;if(e)e.innerHTML=t!=null?`${hm(t)}<small>${hm(t+mn)}</small>`:'';if(t!=null)t+=mn});
  DEL.forEach(([k])=>{const e=$(`pt-${sid}-${k}`);if(e){const v=items.filter(i=>i.del===k).reduce((x,i)=>x+(+i.min||0),0);e.textContent=v?v+' min':''}});
  const su=$('sum-'+sid);if(su){su.classList.toggle('over',!!dur&&tot>dur);su.innerHTML=`<b>${tot}</b><span>${dur?'/ '+dur:''} min</span>`}
  const w=$('when-'+sid);if(w)w.textContent=whenOf(s);
  items.forEach((it,i)=>{const e=$(`need-${sid}-${i}`);if(e){const h=needH(s,byId(it.id));if(e.innerHTML!==h)e.innerHTML=h}});
  const b=$('bar-'+sid);if(b){const tmp=document.createElement('div');tmp.innerHTML=barH(s,items,tot,dur);b.replaceWith(tmp.firstChild||document.createTextNode(''))}
}

/* ---------- utskrift (én økt) ---------- */
/* svart-hvitt-vennlig tegning: grønn bane → hvit, hvite linjer/piler/tekst → svart, gul → mørkere gul */
function printSVG(x){const m=M(x),h=svg(scene(x,m),{label:x.n}).html,T=typeof THEME!=='undefined'?THEME:{},map={},lc=v=>String(v||'').toLowerCase();
  [T.pitch,T.stripe,T.textHalo].forEach(v=>{if(v)map[lc(v)]='white'});
  [T.line,T.arrow,T.text,T.goal,T.ball,'#ffffff','#fff'].forEach(v=>{if(v&&!map[lc(v)])map[lc(v)]='black'});
  [T.accent,T.arrowRun,T.goalSmall].forEach(v=>{if(v&&!map[lc(v)])map[lc(v)]='goldenrod'});
  return h.replace(/(fill|stroke)="(#[0-9a-fA-F]{3,8})"/g,(all,k,v)=>map[lc(v)]?`${k}="${map[lc(v)]}"`:all)}
function printSess(s){
  let el=$('printSheet');if(!el){el=document.createElement('div');el.id='printSheet';document.body.appendChild(el)}
  const items=norm(s.items),dur=durOf(s),place=placeOf(s),li=a=>a&&a.length?`<ul>${a.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:'';let t=startOf(s),n=0;
  const mk=k=>{const c=(typeof MK!=='undefined'&&MK[k])||['gray'];return `<i style="background:${c[0]}"></i>`};
  el.innerHTML=`<div class="phd"><div><h1>${esc(s.name||'Trening')}</h1><p>${[esc(cap(nice(s.date))),whenOf(s),esc(place)].filter(Boolean).join(' · ')}</p>${s.focus?`<p><b>Fokus:</b> ${esc(s.focus)}</p>`:''}</div><div class="pfacts"><b>${sMin(s)} min</b>${dur?`<span>av ${dur} min</span>`:''}<span>${items.length} øvelser</span>${+s.ant>0?`<span>${s.ant} spillere${+s.kee>0?' · '+s.kee+' K':''}</span>`:''}</div></div>
   <div class="plg"><span>${mk('a')}Angrep</span><span>${mk('d')}Forsvar</span><span>${mk('j')}Joker</span><span>${mk('k')}Keeper</span>${typeof legendSVG==='function'?legendSVG():''}</div>`+
   DEL.map(([k,nm])=>{const L=items.filter(i=>i.del===k);if(!L.length)return '';const sum=L.reduce((a,i)=>a+(+i.min||0),0);return `<h2>${nm} <small>${sum} min</small></h2>`+L.map(it=>{n++;const x=byId(it.id),from=t;if(t!=null)t+=(+it.min||0);if(!x)return '';const m=M(x);
     return `<section class="pi"><div class="pth">${printSVG(x)}</div><div class="ptx"><h3><span class="pn0">${n}</span>${esc(x.n)}</h3><p class="pm">${from!=null?`<b>${hm(from)}–${hm(t)}</b> · `:''}${it.min} min · ${Math.round(m.w)} × ${Math.round(m.h)} m · ${esc(who(m))}</p>${x.org?`<p>${esc(x.org)}</p>`:''}${x.coach&&x.coach.length?`<h4>Coaching</h4>${li(x.coach)}`:''}${x.rules&&x.rules.length?`<h4>Regler</h4>${li(x.rules)}`:''}${x.prog&&x.prog.length?`<h4>Progresjon</h4>${li(x.prog.slice(0,2))}`:''}</div></section>`}).join('')}).join('')+
   `<div class="pnotes"><h4>Notater</h4><i></i><i></i><i></i></div>`;
  document.body.classList.add('pr');
  const off=()=>{document.body.classList.remove('pr');removeEventListener('afterprint',off)};addEventListener('afterprint',off);
  try{window.print()}catch(e){}setTimeout(()=>{if(!matchMedia('print').matches)off()},1500);
}

/* ---------- vis stor / lysbilder (øvelsene i økta etter hverandre, med animasjon) ---------- */
let show=null;
function showList(s){let t=startOf(s);const out=[];norm(s.items).forEach(it=>{const from=t;if(t!=null)t+=(+it.min||0);if(byId(it.id))out.push({it,from})});return out}
function openShow(sid,did){const s=data.sessions[sid];if(!s)return;const L=showList(s);if(!L.length)return;
  const i=Math.max(0,L.findIndex(o=>o.it.id===did));show={sid,i,from:show?show.from:document.activeElement,play:true};
  let el=$('dShow');if(!el){el=document.createElement('div');el.id='dShow';el.className='dshow';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','dsT');document.body.appendChild(el)}
  el.hidden=false;document.body.classList.add('modal');renderShow();el.querySelector('[data-dsgo="1"]:not(:disabled),[data-dsclose]')?.focus({preventScroll:true})}
function closeShow(){const el=$('dShow');if(!el||el.hidden)return;stopAnim();el.hidden=true;el.innerHTML='';if(!st.pick)document.body.classList.remove('modal');
  if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});const f=show&&show.from;show=null;if(f&&document.contains(f))f.focus({preventScroll:true})}
function renderShow(){const el=$('dShow'),s=show&&data.sessions[show.sid];if(!el||!s){closeShow();return}
  const L=showList(s);if(!L.length){closeShow();return}show.i=clamp(show.i,0,L.length-1);
  const {it,from}=L[show.i],x=byId(it.id),m=M(x),sc=scene(x,m),info=svg(sc,{ball:1,multi:1,label:x.n}),li=a=>a&&a.length?`<ul>${a.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:'';
  const N=+s.ant||0,need=N&&total(m)>N;
  el.innerHTML=`<div class="dsin">
   <div class="dsh"><div class="dsk"><small>${esc(s.name||'Trening')} · ${DELN[it.del]} · ${show.i+1} av ${L.length}</small><h2 id="dsT">${esc(x.n)}</h2>
     <p>${from!=null?`<b>${hm(from)}–${hm(from+(+it.min||0))}</b> · `:''}${it.min} min · ${Math.round(m.w)}×${Math.round(m.h)} m · ${esc(who(m))}${need?` · <span class="dneed">økta har ${N}</span>`:''}</p></div>
     <button class="btn s g dsx" type="button" data-dsclose="1" aria-label="Lukk visningen">×</button></div>
   <div class="dsb"><div class="dsp" id="dsPitch">${info.html}</div>
     <div class="dst">${x.org?`<p>${esc(x.org)}</p>`:''}${x.coach&&x.coach.length?`<h3>Coaching</h3>${li(x.coach)}`:''}${x.rules&&x.rules.length?`<h3>Regler</h3>${li(x.rules)}`:''}
     <button class="lnk" type="button" data-view="${esc(x.id)}" data-sid="${s.id}">Tilpass bane og antall →</button></div></div>
   <div class="dsf"><button class="btn s" type="button" data-dsgo="-1"${show.i?'':' disabled'} aria-label="Forrige øvelse">‹<span> Forrige</span></button>
     <button class="btn s" type="button" id="dsPlay" data-dsplay="1" aria-pressed="false">▶ Spill av</button><button class="btn s g" type="button" data-dsrst="1" aria-label="Start animasjonen på nytt">↺</button>
     <span class="dsdots" role="group" aria-label="Øvelser i økta">${L.map((o,j)=>`<button type="button" data-dsto="${j}"${j===show.i?' aria-current="step"':''} aria-label="${j+1}. ${esc(byId(o.it.id).n)}"></button>`).join('')}</span>
     ${document.fullscreenEnabled?`<button class="btn s g dsfull" type="button" data-dsfull="1">⛶<span> Fullskjerm</span></button>`:''}
     <button class="btn s${show.i<L.length-1?' y':''}" type="button" data-dsgo="1"${show.i<L.length-1?'':' disabled'} aria-label="Neste øvelse"><span>Neste </span>›</button></div></div>`;
  startAnim($('dsPitch'),x,sc,info,show.play);showPlayBtn()}
function showPlayBtn(){const b=$('dsPlay');if(!b)return;const on=!!(anim&&anim.play);b.textContent=on?'❚❚ Pause':'▶ Spill av';b.setAttribute('aria-pressed',on)}
function showGo(d,abs){if(!show)return;const s=data.sessions[show.sid];if(!s)return closeShow();const n=showList(s).length,j=abs!=null?abs:show.i+d;if(j<0||j>=n)return;show.i=j;
  const f=document.activeElement&&document.activeElement.dataset;const key=f&&f.dsgo?`[data-dsgo="${f.dsgo}"]`:f&&f.dsto!=null?`[data-dsto="${j}"]`:null;renderShow();
  if(key){const b=document.querySelector('#dShow '+key);(b&&!b.disabled?b:document.querySelector('#dShow [data-dsgo]:not(:disabled)'))?.focus({preventScroll:true})}}
document.addEventListener('keydown',e=>{const el=$('dShow');if(!el||el.hidden||!show)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeShow();return}
  if(e.target.matches&&e.target.matches('input,select,textarea'))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();showGo(1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();showGo(-1)}
  else if(e.key===' '&&!(e.target.tagName==='BUTTON')){e.preventDefault();anim?.toggle();show.play=!!anim?.play;showPlayBtn()}
  else if(e.key==='Tab'){const f=[...el.querySelectorAll('button:not(:disabled)')];if(!f.length)return;const a=f[0],z=f[f.length-1];
    if(!el.contains(document.activeElement)){e.preventDefault();a.focus()}else if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}},true);
let dsX=null;
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#dsPitch'))dsX=[e.clientX,e.clientY];else dsX=null});
document.addEventListener('pointerup',e=>{if(!dsX||!show)return;const dx=e.clientX-dsX[0],dy=e.clientY-dsX[1];dsX=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)showGo(dx<0?1:-1)});
document.addEventListener('click',e=>{if(e.target.id==='dShow')closeShow()});

/* ---------- velger (legg til øvelser) ---------- */
function openPick(sid,part){const s=data.sessions[sid];if(!s)return;
  if((s.items||[]).some(i=>!DELN[i.del]))upd(sid,{items:norm(s.items)});
  st.pick=sid;pickDel=DELN[part]?part:null;$('pickBody').appendChild($('libBox'));$('pick').hidden=false;document.body.style.overflow='hidden';
  renderPickHead();renderFilters();renderList();renderDetail(true);if(matchMedia('(pointer:fine)').matches)$('q2').focus()}
function closePick(){st.pick=null;pickDel=null;stopAnim();$('det').classList.remove('on');$('libHome').appendChild($('libBox'));$('pick').hidden=true;document.body.style.overflow='';renderDay();renderCal()}
function renderPickHead(){const s=data.sessions[st.pick];if(!s){if(st.pick)closePick();return}
  if((s.items||[]).some(i=>!DELN[i.del]))put('sessions',s.id,{...s,items:(s.items||[]).map(i=>DELN[i.del]?i:{...i,del:pickDel||delOf(i)})});
  const S=data.sessions[s.id],items=norm(S.items),tot=sMin(S),dur=durOf(S),w=whenOf(S);
  $('pickTitle').textContent=`Legg til i: ${S.name||'Trening'}`;
  $('pickInfo').textContent=[cap(nice(S.date)),w,placeOf(S)].filter(Boolean).join(' · ');
  const c=$('pickCart');if(!c)return;
  c.innerHTML=`<div class="pseg" role="group" aria-label="Legg nye øvelser i"><span>Nye øvelser i:</span>${DEL.map(([k,nm])=>`<button type="button" data-ppart="${k}" aria-pressed="${(pickDel||'auto')===k}">${nm}</button>`).join('')}<button type="button" data-ppart="auto" aria-pressed="${!pickDel}" title="Oppvarmingsøvelser havner i oppvarming, resten i hoveddel">Automatisk</button></div>
   <div class="cart"><span class="ctot${dur&&tot>dur?' over':''}"><b>${items.length}</b> valgt · <b>${tot}</b>${dur?' / '+dur:''} min</span>
   <div class="chips">${items.length?items.map((it,i)=>{const x=byId(it.id);return `<span class="chip"><button type="button" class="cn" data-csel="${esc(it.id)}" title="${esc(DELN[it.del])}"><i class="${it.del}"></i>${esc(x?x.n:'Ukjent øvelse')}<small>${it.min}′</small></button><button type="button" class="cx" data-cdel="${i}" aria-label="Fjern ${esc(x?x.n:'')}">×</button></span>`}).join(''):'<span class="none">Ingen øvelser ennå – trykk på en øvelse og «Legg til i økta».</span>'}</div></div>`;
}

function dMsg(sid,t){const m=$('msg-'+sid);if(m){m.textContent=t;clearTimeout(m._t);m._t=setTimeout(()=>{m.textContent=''},5000)}}
function goDay(k){st.day=k;st.month=k.slice(0,7);renderCal();renderDay();snap()}
function lastLike(day){const wd=parse(day).getDay();return Object.values(data.sessions).filter(s=>s.type==='trening'&&s.date<day&&parse(s.date).getDay()===wd).sort((a,b)=>b.date.localeCompare(a.date))[0]}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(ds.dgo)return goDay(ds.dgo);
  if(ds.new){let ex;if(ds.new==='trening'){const l=lastLike(st.day);if(l)ex={name:l.name,time:l.time,note:(l.note||''),...(l.dur?{dur:l.dur}:{})}}
    const s=newSession(st.day,ds.new,ex);renderCal();renderDay();const f=$(ds.new==='mote'?'s-name-'+s.id:ds.new==='kamp'?'s-opp-'+s.id:ds.new==='fri'?'s-note-'+s.id:'card-'+s.id);
    if(f){f.scrollIntoView({block:'nearest',behavior:'smooth'});if(f.tagName==='INPUT')f.focus()}return}
  if(ds.sdel){const s=data.sessions[ds.sdel];if(!s)return;dUndo=s;put('sessions',s.id,null);renderCal();renderDay();return}
  if(ds.sundo!=null){if(ds.sundo==='1'&&dUndo)put('sessions',dUndo.id,dUndo);dUndo=null;renderCal();renderDay();return}
  if(ds.pick)return openPick(ds.pick,ds.part);
  if(b.id==='pickDone')return closePick();
  if(ds.ppart&&st.pick){pickDel=ds.ppart==='auto'?null:ds.ppart;renderPickHead();return}
  if(ds.csel&&st.pick){select(ds.csel,true);return}
  if(ds.cdel!=null&&st.pick){const s=data.sessions[st.pick],it=norm(s.items),[x]=it.splice(+ds.cdel,1);put('sessions',s.id,{...s,items:it});renderPickHead();renderListKeep();if(x&&x.id===st.sel)renderDetail(anim?.play);renderCal();return}
  if(ds.show){openShow(ds.show,ds.did);return}
  if(ds.dsclose){closeShow();return}
  if(ds.dsgo){showGo(+ds.dsgo);return}
  if(ds.dsto!=null){showGo(0,+ds.dsto);return}
  if(ds.dsplay){anim?.toggle();if(show)show.play=!!anim?.play;showPlayBtn();return}
  if(ds.dsrst){anim?.restart();anim?.toggle(true);if(show)show.play=true;showPlayBtn();return}
  if(ds.dsfull){const el=$('dShow');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else el?.requestFullscreen?.().catch(()=>{});return}
  if(ds.view){closeShow();openPick(ds.sid);select(ds.view,true);return}
  if(ds.irm!=null&&ds.sid){const s=data.sessions[ds.sid],it=norm(s.items),[x]=it.splice(+ds.irm,1);save(ds.sid,it,1);dMsg(ds.sid,`Fjernet «${byId(x?.id)?.n||'øvelse'}».`);return}
  if(ds.istep!=null){const s=data.sessions[ds.sid],it=norm(s.items),n=+ds.istep;if(!it[n])return;it[n]={...it[n],min:clamp((+it[n].min||0)+(+ds.v),1,90)};save(ds.sid,it,0);const f=$(`min-${ds.sid}-${n}`);if(f)f.value=it[n].min;refreshCard(ds.sid);return}
  if(ds.imv!=null){const s=data.sessions[ds.sid],it=norm(s.items),n=+ds.imv,d=+ds.dir,m=n+d;if(m<0||m>=it.length)return;
    const cross=it[m].del!==it[n].del;if(cross)it[n]={...it[n],del:it[m].del};else [it[n],it[m]]=[it[m],it[n]];
    save(ds.sid,it,1);const nb=document.querySelector(`[data-imv="${cross?n:m}"][data-dir="${d}"][data-sid="${ds.sid}"]`);if(nb)(nb.disabled?document.querySelector(`[data-imv="${cross?n:m}"][data-sid="${ds.sid}"]:not(:disabled)`):nb)?.focus();return}
  if(ds.scopy){const s=data.sessions[ds.scopy];if(!s)return;const t=sText(s,!!ds.short);
    Promise.resolve().then(()=>navigator.clipboard.writeText(t)).then(()=>dMsg(s.id,'Kopiert – lim inn i en melding eller et dokument.'),()=>dMsg(s.id,'Kopiering ble blokkert her. Bruk «Skriv ut» i stedet.'));b.closest('details')?.removeAttribute('open');return}
  if(ds.fit&&ds.sid){const s=data.sessions[ds.sid],x=byId(ds.fit);if(!s||!x)return;const N=+s.ant||0;if(!N)return;put('mods',x.id,fitMods(x,N,+s.kee||0));renderCal();renderDay();const m=M(x);dMsg(s.id,`«${x.n}» er tilpasset: ${who(m)}.`);return}
  if(ds.sprint){const s=data.sessions[ds.sprint];if(s)printSess(s);return}
  if(ds.sdup){const s=data.sessions[ds.sdup],to=$('dup-'+s.id).value;if(!to){dMsg(s.id,'Velg en dato først.');return}
    const id=newId('s');put('sessions',id,{...s,id,date:to,created:Date.now(),items:norm(s.items).map(i=>({...i}))});renderCal();b.closest('details')?.removeAttribute('open');dMsg(s.id,`Kopiert til ${nice(to)}.`);return}
});
document.addEventListener('input',e=>{const t=e.target,ds=t.dataset;
  if(ds.sf&&ds.sid&&t.type!=='time'&&t.tagName!=='SELECT'){upd(ds.sid,{[ds.sf]:t.value});if(ds.sf==='note'||ds.sf==='ant'||ds.sf==='kee')refreshCard(ds.sid);return}
  if(ds.imin!=null&&t.value!==''){const s=data.sessions[ds.sid],it=norm(s.items),n=+ds.imin;if(!it[n])return;const v=clamp(Math.round(+t.value)||1,1,90);if(v===+it[n].min)return;it[n]={...it[n],min:v};save(ds.sid,it,0);refreshCard(ds.sid);return}
  if(ds.sdur){const v=Math.round(+t.value);upd(ds.sdur,{dur:v>0?clamp(v,1,300):0});refreshCard(ds.sdur);return}
});
document.addEventListener('change',e=>{const t=e.target,ds=t.dataset;
  if(ds.imin!=null){const s=data.sessions[ds.sid],it=norm(s.items),n=+ds.imin;if(it[n])t.value=it[n].min;return}
  if(ds.sfrom){const s=data.sessions[ds.sfrom],o=data.sessions[t.value];if(!s||!o)return;const it=norm(s.items),have=new Set(it.map(i=>i.id));let c=0;
    norm(o.items).forEach(i=>{if(!have.has(i.id)){it.push({...i});c++}});save(s.id,it,1);dMsg(s.id,c?`Hentet ${c} øvelse${c>1?'r':''} fra ${nice(o.date)}.`:'Alle øvelsene fra den økta er allerede med.');return}
  if(ds.sf&&ds.sid&&(t.type==='time'||t.tagName==='SELECT')){upd(ds.sid,{[ds.sf]:t.value},0);const s=data.sessions[ds.sid];
    if(s.type==='trening')refreshCard(ds.sid);else renderDay();}
});
document.addEventListener('focusout',e=>{const t=e.target,ds=t.dataset;
  if(ds.sf==='opp'&&ds.sid){const s=data.sessions[ds.sid],h=document.querySelector(`#card-${ds.sid} .ktitle`);if(s&&h)h.textContent=s.opp?'mot '+s.opp:'Motstander ikke satt'}
});
/* lukk «Mer …»-menyen ved klikk utenfor */
document.addEventListener('click',e=>{document.querySelectorAll('#day details.more[open]').forEach(d=>{if(!d.contains(e.target))d.removeAttribute('open')})},true);

/* ---------- dra og slipp (mus/pekeplate) ---------- */
document.addEventListener('pointerdown',e=>{const h=e.target.closest('#day .items li .th, #day .items li .tm');if(!h||e.pointerType==='touch')return;const li=h.closest('li');li.draggable=true});
document.addEventListener('dragstart',e=>{const li=e.target.closest&&e.target.closest('#day .items li');if(!li)return;dDrag={sid:li.dataset.sid,ix:+li.dataset.ix};li.classList.add('drag');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',li.dataset.ix)}catch(x){}});
document.addEventListener('dragend',()=>{document.querySelectorAll('#day .drag,#day .dropb,#day .dropa,#day .dropz').forEach(x=>x.classList.remove('drag','dropb','dropa','dropz'));document.querySelectorAll('#day .items li[draggable]').forEach(li=>li.removeAttribute('draggable'));dDrag=null});
function dropTarget(e){if(!dDrag)return null;const li=e.target.closest('#day .items li');if(li&&li.dataset.sid===dDrag.sid){const r=li.getBoundingClientRect();return {li,after:e.clientY>r.top+r.height/2}}
  const p=e.target.closest('#day .part');if(p&&p.dataset.sid===dDrag.sid)return {part:p};return null}
document.addEventListener('dragover',e=>{const t=dropTarget(e);if(!t)return;e.preventDefault();e.dataTransfer.dropEffect='move';
  document.querySelectorAll('#day .dropb,#day .dropa,#day .dropz').forEach(x=>x.classList.remove('dropb','dropa','dropz'));
  if(t.li)t.li.classList.add(t.after?'dropa':'dropb');else t.part.classList.add('dropz')});
document.addEventListener('drop',e=>{const t=dropTarget(e);if(!t)return;e.preventDefault();const {sid,ix}=dDrag,s=data.sessions[sid],it=norm(s.items);
  if(t.li){const j=+t.li.dataset.ix;if(j===ix)return;moveTo(sid,ix,t.after?j+1:j,it[j].del)}
  else{const k=t.part.dataset.part,last=it.map((x,i)=>x.del===k?i:-1).filter(i=>i>=0).pop();moveTo(sid,ix,last!=null?last+1:it.filter(x=>delIx(x.del)<delIx(k)).length,k)}});
function moveTo(sid,from,to,part){const s=data.sessions[sid];if(!s)return;const it=norm(s.items),[x]=it.splice(from,1);if(to>from)to--;it.splice(clamp(to,0,it.length),0,{...x,del:part||x.del});save(sid,it,1)}
