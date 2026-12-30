/* plan.js – kalender (måned / uke / liste), årslinje og perioder. Eier: agent 2.
   Kontrakt: renderCal(), renderPeriods(). Klikk på dag setter st.day og kaller renderDay() (agent 3). */

/* ---------- tilstand for kalenderen (bare UI, ikke lagret data) ---------- */
const CAL={mode:null,wk:'',weeks:6,edit:{},win:'',lastDay:'',pUndo:null,wUndo:null};
try{CAL.mode=localStorage.getItem('kob-calmode')}catch(e){}
function calMode(){if(!['mnd','uke','liste'].includes(CAL.mode))CAL.mode=innerWidth<700?'uke':'mnd';return CAL.mode}
function setMode(m){CAL.mode=m;try{localStorage.setItem('kob-calmode',m)}catch(e){}if(m==='uke')CAL.wk=pMon(st.day||today());renderCal()}

/* ---------- små dato-hjelpere ---------- */
const pMS=MON.map(m=>m.slice(0,3));
const pAdd=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return ymd(d)};
const pMon=k=>pAdd(k,-((parse(k).getDay()+6)%7));
const pAddM=(ym,n)=>{const [y,m]=ym.split('-').map(Number);return ymd(new Date(y,m-1+n,1)).slice(0,7)};
function pWeek(k){const d=parse(k),t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+3-((d.getDay()+6)%7)),y1=new Date(t.getFullYear(),0,4);return 1+Math.round(((t-y1)/864e5-3+((y1.getDay()+6)%7))/7)}
const pDShort=k=>{const d=parse(k);return `${d.getDate()}. ${pMS[d.getMonth()]}`};
const pDLong=k=>{const d=parse(k);return `${d.getDate()}. ${pMS[d.getMonth()]} ${d.getFullYear()}`};
const pCap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function pRange(a,b){const x=parse(a),y=parse(b);if(x.getFullYear()!==y.getFullYear())return `${pDLong(a)} – ${pDLong(b)}`;if(x.getMonth()===y.getMonth())return `${x.getDate()}.–${y.getDate()}. ${pMS[y.getMonth()]} ${y.getFullYear()}`;return `${pDShort(a)} – ${pDShort(b)} ${y.getFullYear()}`}

/* ---------- økt-info: tid, sted og status ---------- */
const pDEF={trening:'Trening',kamp:'Kamp',mote:'Møte',fri:'Fri'};
function pMeta(s){
  const re=/^(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})$/,rest=[];let rg='';
  String(s.note||'').split(/\s+·\s+/).forEach(x=>{x=x.trim();const m=x.match(re);if(m&&!rg)rg=`${pad2(m[1])}:${m[2]}–${pad2(m[3])}:${m[4]}`;else if(x)rest.push(x)});
  const tid=rg&&(!s.time||rg.startsWith(s.time))?rg:(s.time||'');
  const sted=rg&&rest.length&&rest.length<=2?rest[rest.length-1]:'';
  let navn=s.type==='kamp'?(s.opp?(/turnering|cup/i.test(s.opp)?s.opp:'Kamp mot '+s.opp):(s.name||'Kamp')):s.type==='fri'?'Fri':s.type==='mote'?(s.name||'Møte'):(s.name||'Trening');
  const n=(s.items||[]).length,min=sMin(s),tom=s.type==='trening'&&!n;
  const status=s.type!=='trening'?'':n?`${n} øv · ${min}′`:'Tom';
  return {tid,start:(tid||'').slice(0,5),sted,navn,n,min,tom,status,
    kort:s.type==='kamp'?(s.opp||'Kamp'):s.type==='fri'?'Fri':s.type==='mote'?(s.name||'Møte'):(s.name&&s.name!==pDEF.trening&&!/^trening\b/i.test(s.name)?s.name:(sted||'Trening'))};
}
function pTitle(s,m){return [m.navn,m.tid,m.sted,+s.ant>0?s.ant+' spillere':'',m.status==='Tom'?'Ingen øvelser ennå':m.status&&m.status.replace('øv','øvelser').replace('′',' min')].filter(Boolean).join(' · ')}
function pStats(list){const tr=list.filter(s=>s.type==='trening');return {tr:tr.length,pl:tr.filter(s=>(s.items||[]).length).length,ka:list.filter(s=>s.type==='kamp').length,min:tr.reduce((t,s)=>t+sMin(s),0)}}
const pAll=(a,b)=>Object.values(data.sessions).filter(s=>s.date>=a&&s.date<=b).sort((x,y)=>x.date.localeCompare(y.date)||(x.time||'').localeCompare(y.time||''));

/* ---------- kalender ---------- */
function renderCal(){
  const mode=calMode(),td=today();
  if(st.day&&st.day!==CAL.lastDay){CAL.lastDay=st.day;st.month=st.day.slice(0,7);if(!CAL.wk||st.day<CAL.wk||st.day>pAdd(CAL.wk,6))CAL.wk=pMon(st.day)}
  document.querySelectorAll('#calMode [data-cmode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cmode===mode));
  $('grid').hidden=mode!=='mnd';$('calLegend').hidden=mode!=='mnd';$('calAlt').hidden=mode==='mnd';
  $('prev').hidden=$('next').hidden=mode==='liste';
  $('prev').setAttribute('aria-label',mode==='uke'?'Forrige uke':'Forrige måned');$('next').setAttribute('aria-label',mode==='uke'?'Neste uke':'Neste måned');
  if(mode==='mnd')renderMonth(td);else if(mode==='uke')renderWeek(td);else renderUpcoming(td);
  renderBar(mode,td);renderStrip();
}
function pChip(s,k){const m=pMeta(s);return `<span class="ch ${s.type}${m.tom?' tom':''}" title="${esc(pTitle(s,m))}"><span class="c1">${m.start?`<b>${esc(m.start)}</b>`:''}${s.type==='trening'?`<em>${m.tom?'Tom':m.min+'′'}</em>`:`<em>${s.type==='kamp'?'Kamp':s.type==='mote'?'Møte':'Fri'}</em>`}</span><span class="c2">${esc(m.kort)}</span></span>`}
function renderMonth(td){
  const [y,mo]=st.month.split('-').map(Number),first=new Date(y,mo-1,1),start=ymd(new Date(y,mo-1,1-((first.getDay()+6)%7)));
  $('mTitle').textContent=`${pCap(MON[mo-1])} ${y}`;
  const selIn=st.day&&st.day.slice(0,7)===st.month;
  let h='<div class="wn wh" aria-hidden="true">uke</div>'+WD.map(w=>`<div class="wd" aria-hidden="true">${w}</div>`).join('');
  for(let i=0;i<42;i++){const k=pAdd(start,i),d=parse(k);if(i===35&&d.getMonth()!==mo-1)break;
    if(i%7===0)h+=`<div class="wn" aria-hidden="true">${pWeek(k)}</div>`;
    const out=d.getMonth()!==mo-1,ss=sessionsOn(k),p=periodOn(k),showP=p&&(k===p.from||(!out&&d.getDate()===1)),foc=selIn?k===st.day:(!out&&d.getDate()===1);
    const lab=`${nice(k)}${k===td?', i dag':''}${p?', '+p.name:''}${ss.length?': '+ss.map(s=>pTitle(s,pMeta(s))).join('; '):', ingenting planlagt'}`;
    h+=`<button type="button" class="cell${out?' out':''}${p?' inp':''}${k===st.day?' sel':''}${k===td?' td':''}${k<td?' past':''}" data-day="${k}" tabindex="${foc?0:-1}" aria-label="${esc(lab)}"${k===st.day?' aria-current="date"':''}><span class="dn">${d.getDate()}</span>${showP?`<span class="pn">${esc(p.name)}</span>`:''}${ss.map(s=>pChip(s,k)).join('')}</button>`}
  $('grid').innerHTML=h;
}
function pItem(s){const m=pMeta(s);return `<span class="wi ${s.type}${m.tom?' tom':''}"><span class="wt">${esc(m.tid)}</span><span class="wn2"><b>${esc(m.navn)}</b>${m.sted||+s.ant>0?`<small>${esc([m.sted,+s.ant>0?s.ant+' spillere':''].filter(Boolean).join(' · '))}</small>`:''}</span>${s.type==='trening'?`<span class="pill${m.tom?' tom':''}">${esc(m.status)}</span>`:`<span class="pill ${s.type}">${TYPES[s.type]}</span>`}</span>`}
function renderWeek(td){
  if(!CAL.wk)CAL.wk=pMon(st.day||td);
  const a=CAL.wk;
  $('mTitle').textContent=`Uke ${pWeek(a)}`;
  let h=`<div class="wlist">`;
  for(let i=0;i<7;i++){const k=pAdd(a,i),d=parse(k),ss=sessionsOn(k),p=periodOn(k);
    h+=`<button type="button" class="wrow${k===st.day?' sel':''}${k===td?' td':''}${k<td?' past':''}" data-day="${k}" aria-label="${esc(nice(k)+(ss.length?': '+ss.map(s=>pTitle(s,pMeta(s))).join('; '):', ingenting planlagt'))}"${k===st.day?' aria-current="date"':''}><span class="wdl"><small>${WD[i]}</small><b>${d.getDate()}</b><small>${pMS[d.getMonth()]}</small></span><span class="wss">${ss.length?ss.map(pItem).join(''):`<span class="wfree">${p?'Ingenting planlagt':'–'}</span>`}</span></button>`}
  $('calAlt').innerHTML=h+'</div>';
}
function renderUpcoming(td){
  $('mTitle').textContent='Kommende økter';
  const from=pMon(td),all=Object.values(data.sessions).filter(s=>s.date>=from).sort((x,y)=>x.date.localeCompare(y.date)||(x.time||'').localeCompare(y.time||''));
  const groups=[];all.forEach(s=>{const w=pMon(s.date);let g=groups[groups.length-1];if(!g||g.w!==w)groups.push(g={w,ss:[]});g.ss.push(s)});
  if(!groups.length){$('calAlt').innerHTML='<p class="empty">Ingen kommende økter. Velg en dag i måneds- eller ukevisningen og legg til en trening.</p>';return}
  let h='';
  groups.slice(0,CAL.weeks).forEach(g=>{const s2=pStats(g.ss);
    h+=`<section class="lwk"><h3>Uke ${pWeek(g.w)} <small>${pRange(g.w,pAdd(g.w,6))} · ${s2.pl} av ${s2.tr} planlagt</small></h3>`+
      g.ss.map(s=>{const d=parse(s.date);return `<button type="button" class="lrow${s.date===st.day?' sel':''}${s.date===td?' td':''}${s.date<td?' past':''}" data-day="${s.date}" aria-label="${esc(nice(s.date)+': '+pTitle(s,pMeta(s)))}"><span class="ld"><small>${WD[(d.getDay()+6)%7]}</small><b>${d.getDate()}</b><small>${pMS[d.getMonth()]}</small></span>${pItem(s)}</button>`}).join('')+'</section>'});
  if(groups.length>CAL.weeks)h+=`<button type="button" class="btn s lmore" id="lmore">Vis flere uker (${groups.length-CAL.weeks} til)</button>`;
  $('calAlt').innerHTML=h;
}

/* ---------- linje under toppen: oppsummering, neste tomme økt, kopier uke ---------- */
const pPl=s=>(s.items||[]).length>0;
function pNextEmpty(){const td=today(),c=Object.values(data.sessions).filter(s=>s.type==='trening'&&!pPl(s)&&s.date>=td).sort((x,y)=>x.date.localeCompare(y.date)||(x.time||'').localeCompare(y.time||''));
  const from=st.day&&st.day>=td?st.day:'';return c.find(s=>s.date>from)||c[0]||null}
function renderBar(mode,td){
  let a,b,lab;
  if(mode==='mnd'){const [y,m]=st.month.split('-').map(Number);a=st.month+'-01';b=ymd(new Date(y,m,0));lab=pCap(MON[m-1])}
  else if(mode==='uke'){a=CAL.wk;b=pAdd(a,6);lab=pRange(a,b)}
  else{a=td;b='9999-12-31';lab='Fra i dag'}
  const S=pStats(pAll(a,b)),nx=pNextEmpty(),u=CAL.wUndo;
  const canCopy=mode==='uke'&&pAll(a,b).some(s=>s.type==='trening'&&pPl(s));
  $('calBar').innerHTML=`<span class="cbs"><span class="cbl">${esc(lab)}:</span> ${S.tr?`<b>${S.pl}</b> av ${S.tr} treninger planlagt`:'ingen treninger'}${S.ka?` · ${S.ka} kamp${S.ka>1?'er':''}`:''}${mode==='uke'&&S.min?` · ${S.min} min`:''}</span>
   <span class="cbb">${canCopy?`<button type="button" class="btn s" id="wcopy" title="Kopier øvelsene i denne uka til samme dager neste uke">Kopier uka →</button>`:''}${nx?`<button type="button" class="btn s" id="nxEmpty" data-nx="${nx.date}" aria-label="Gå til neste tomme økt: ${esc(nice(nx.date))}">Neste tomme: ${esc(pDShort(nx.date))} →</button>`:S.tr?'<span class="cbok">Alle kommende treninger er planlagt</span>':''}</span>
   ${u?`<div class="cundo" role="status"><span>${esc(u.msg)}</span>${u.go?`<button type="button" class="btn s" id="wgo">Vis uke ${pWeek(u.go)}</button>`:''}${u.prev.length?'<button type="button" class="btn s" id="wundo">Angre</button>':''}<button type="button" class="lnk" id="wclose" aria-label="Lukk melding">×</button></div>`:''}`;
}
function copyWeek(){
  const a=CAL.wk,src=pAll(a,pAdd(a,6)).filter(s=>s.type==='trening'&&pPl(s)),prev=[];let n=0,skip=0,made=0;
  src.forEach(s=>{const to=pAdd(s.date,7),cand=sessionsOn(to).filter(x=>x.type==='trening'),t=cand.find(x=>x.time===s.time)||cand.find(x=>!pPl(x))||cand[0];
    const items=JSON.parse(JSON.stringify(s.items||[]));
    if(t&&pPl(t)){skip++;return}
    if(t){const nt={...t,items};if(!nt.focus&&s.focus)nt.focus=s.focus;if(!(+nt.ant>0)&&+s.ant>0){nt.ant=s.ant;if(+s.kee>0)nt.kee=s.kee}prev.push({id:t.id,o:t,it:JSON.stringify(items)});put('sessions',t.id,nt);n++}
    else{const id=newId('s');prev.push({id,o:null,it:JSON.stringify(items)});put('sessions',id,{...s,id,date:to,items,created:Date.now()});made++;n++}});
  const w=pWeek(pAdd(a,7));
  CAL.wUndo={prev,go:n?pAdd(a,7):'',msg:n?`Kopierte ${n} økt${n>1?'er':''} til uke ${w}${made?` (${made} ny${made>1?'e':''})`:''}${skip?`. ${skip} hoppet over – hadde øvelser fra før`:''}.`:`Ingenting kopiert – øktene i uke ${w} har øvelser fra før.`};
  renderCal();renderPeriods();
}

/* ---------- årslinje: 12 måneder som flytter seg bare når du går utenfor ---------- */
function renderStrip(){
  const cur=calMode()==='uke'?pAdd(CAL.wk,3).slice(0,7):st.month;
  if(!CAL.win||cur<CAL.win||cur>pAddM(CAL.win,11))CAL.win=pAddM(cur,-2);
  const w0=CAL.win,s=parse(w0+'-01'),e=parse(pAddM(w0,12)+'-01'),T=e-s,a0=w0+'-01',b0=ymd(new Date(e-864e5));
  const pos=k=>clamp((parse(k)-s)/T*100,0,100),td=today();
  const ps=Object.values(data.periods).filter(p=>p.from&&p.to&&p.from<=p.to&&p.to>=a0&&p.from<=b0).sort((a,b)=>a.from.localeCompare(b.from));
  const lanes=[];ps.forEach(p=>{let l=lanes.findIndex(x=>x<p.from);if(l<0){l=lanes.length;lanes.push('')}lanes[l]=p.to;p._l=l});
  const ms=[];for(let i=0;i<12;i++){const ym=pAddM(w0,i),mi=+ym.slice(5)-1;ms.push(`<button type="button" data-month="${ym}"${cur===ym?' aria-current="true"':''} aria-label="${pCap(MON[mi])} ${ym.slice(0,4)}">${pMS[mi]}${mi===0||i===0?`<small>${ym.slice(2,4)}</small>`:''}</button>`)}
  const tdm=td>=a0&&td<=b0?`<i class="tdl" style="left:${pos(td)}%" title="I dag"></i>`:'';
  $('strip').innerHTML=`<div class="shd"><h3>Årslinje</h3><button class="lnk" type="button" data-wshift="-6" aria-label="Vis tidligere måneder">‹ tidligere</button><button class="lnk" type="button" data-wshift="6" aria-label="Vis senere måneder">senere ›</button></div><div class="months">${ms.join('')}</div><div class="bars" style="height:${Math.max(1,lanes.length)*26+6}px">${ps.map(p=>{const a=pos(p.from),b=pos(pAdd(p.to,1));return `<button type="button" class="yrbar${p.from<=td&&td<=p.to?' now':''}" data-pgo="${p.id}" style="left:${a}%;width:${Math.max(b-a,1.5)}%;top:${3+p._l*26}px" title="${esc(p.name)}: ${pRange(p.from,p.to)}"><span>${esc(p.name)}</span></button>`}).join('')||`<span class="snone">Ingen perioder i dette tidsrommet</span>`}${tdm}</div>`;
}

/* ---------- perioder ---------- */
function renderPeriods(){
  const ae=document.activeElement,fid=ae&&$('plist').contains(ae)?ae.id:'',sel=fid&&ae.type==='text'?[ae.selectionStart,ae.selectionEnd]:null;
  const ps=Object.values(data.periods).sort((a,b)=>(a.from||'').localeCompare(b.from||'')),td=today();
  const u=CAL.pUndo;
  $('plist').innerHTML=(u?`<div class="cundo pundo" role="status"><span>Perioden «${esc(u.name||'Uten navn')}» er slettet.</span><button type="button" class="btn s" id="pundo">Angre</button><button type="button" class="lnk" id="pclose" aria-label="Lukk melding">×</button></div>`:'')+(ps.length?ps.map(p=>pCard(p,td)).join(''):`<p class="empty">Ingen perioder ennå. Legg til en selv, eller start med et forslag til sesongen ${sugYear()} som du justerer.</p>`);
  $('psug').hidden=ps.length>0;
  if(fid&&$(fid)){$(fid).focus();if(sel)try{$(fid).setSelectionRange(sel[0],sel[1])}catch(e){}}
}
function pCls(p,td){const ok=p.from&&p.to&&p.from<=p.to;return `pcard${ok&&p.from<=td&&td<=p.to?' now':''}${ok&&p.to<td?' done':''}${CAL.edit[p.id]?' ed':''}`}
function pSum(p,td){
  const ok=p.from&&p.to&&p.from<=p.to,ss=ok?pAll(p.from,p.to):[],S=pStats(ss),wk=ok?Math.round((parse(p.to)-parse(p.from))/864e5/7+1/7):0;
  const now=ok&&p.from<=td&&td<=p.to,done=ok&&p.to<td,pct=S.tr?Math.round(S.pl/S.tr*100):0,ed=CAL.edit[p.id];
  const next=ss.find(s=>s.date>=td&&s.type==='trening'&&!(s.items||[]).length);
  return `<div class="ptop"><button type="button" class="pname" data-pgo="${p.id}" title="Vis i kalenderen">${esc(p.name||'Uten navn')}</button>${now?'<span class="ptag">Pågår</span>':done?'<span class="ptag mu">Ferdig</span>':''}<button class="lnk" type="button" data-pedit="${p.id}" aria-expanded="${!!ed}">${ed?'Lukk':'Rediger'}</button></div>
   <div class="pmeta">${ok?`${pRange(p.from,p.to)} · ${wk} uke${wk===1?'':'r'}`:'<span class="warn">Sjekk datoene – til-dato er før fra-dato</span>'}</div>
   ${p.fokus?`<div class="pfok">${esc(p.fokus)}</div>`:''}
   ${ok?`<div class="pst">${S.tr?`<div class="pbar" role="img" aria-label="${S.pl} av ${S.tr} treninger planlagt"><i style="width:${pct}%"></i></div>`:''}<span>${S.tr?`<b>${S.pl}</b> av ${S.tr} treninger planlagt`:'Ingen treninger lagt inn'}${S.ka?` · ${S.ka} kamp${S.ka>1?'er':''}`:''}</span></div>`:''}
   ${next&&!ed?`<button type="button" class="lnk pnext" data-day="${next.date}">Neste tomme økt: ${esc(nice(next.date))} →</button>`:''}`;
}
function pSumUpd(id){const p=data.periods[id],el=$('psum-'+id);if(!p||!el)return;const td=today();el.innerHTML=pSum(p,td);el.parentNode.className=pCls(p,td);
  const bad=p.from&&p.to&&p.from>p.to;['from','to'].forEach(f=>{const i=$(`p-${f}-${id}`);if(i){if(bad)i.setAttribute('aria-invalid','true');else i.removeAttribute('aria-invalid')}})}
const pOkDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&v<='2099-12-31';
function pCard(p,td){
  return `<article class="${pCls(p,td)}"><div class="psum" id="psum-${p.id}">${pSum(p,td)}</div>
   ${CAL.edit[p.id]?`<div class="pform">
    <div class="pf2"><div><label for="p-name-${p.id}">Navn</label><input id="p-name-${p.id}" data-pf="name" data-pid="${p.id}" type="text" value="${esc(p.name)}"></div>
    <div><label for="p-fokus-${p.id}">Fokus</label><input id="p-fokus-${p.id}" data-pf="fokus" data-pid="${p.id}" type="text" value="${esc(p.fokus)}" placeholder="F.eks. teknikk og ballbehandling"></div></div>
    <div class="pf2"><div><label for="p-from-${p.id}">Fra</label><input id="p-from-${p.id}" data-pf="from" data-pid="${p.id}" type="date" min="2000-01-01" max="2099-12-31" value="${esc(p.from)}"${p.from&&p.to&&p.from>p.to?' aria-invalid="true"':''}></div>
    <div><label for="p-to-${p.id}">Til</label><input id="p-to-${p.id}" data-pf="to" data-pid="${p.id}" type="date" min="2000-01-01" max="2099-12-31" value="${esc(p.to)}"${p.from&&p.to&&p.from>p.to?' aria-invalid="true"':''}></div></div>
    <div class="pact"><button class="btn s y" type="button" data-pedit="${p.id}">Ferdig</button><button class="lnk" type="button" data-pdel="${p.id}">Slett periode</button></div></div>`:''}
  </article>`;
}
function sugYear(){return st.month.slice(0,4)*1+(st.month.slice(5)>'10'?1:0)}
function pSuggest(){const y=sugYear();
  [['Grunntrening',`${y}-01-04`,`${y}-02-28`,'Teknikk, ballbehandling, fysisk grunnlag'],['Oppkjøring',`${y}-03-01`,`${y}-04-04`,'Spillmodell A1–F3, kampnære spill, treningskamper'],['Sesong vår',`${y}-04-05`,`${y}-06-27`,'Kampuke med én kamp'],['Sommerpause',`${y}-06-28`,`${y}-07-25`,'Egentrening og hvile'],['Sesong høst',`${y}-07-26`,`${y}-10-31`,'Kampuke med én kamp'],['Overgangsperiode',`${y}-11-01`,`${y}-12-19`,'Individuell utvikling, rolletrening']]
  .forEach(([name,from,to,fokus],i)=>{const id=newId('p'+i);put('periods',id,{id,name,from,to,fokus})});renderPeriods();renderCal()}

/* ---------- hendelser ---------- */
function pickDay(k,scroll){st.day=k;if(calMode()==='mnd')st.month=k.slice(0,7);if(calMode()==='uke'&&(k<CAL.wk||k>pAdd(CAL.wk,6)))CAL.wk=pMon(k);renderCal();renderDay();if(scroll&&innerWidth<900)$('day').scrollIntoView({behavior:'smooth'});snap()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(ds.day){const inP=!!b.closest('#plist');pickDay(ds.day,true);if(inP&&innerWidth>=900)$('calPanel').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(ds.cmode){CAL.wUndo=null;setMode(ds.cmode);snap();return}
  if(ds.month){st.month=ds.month;if(calMode()!=='mnd'){CAL.mode='mnd';try{localStorage.setItem('kob-calmode','mnd')}catch(e){}}renderCal();snap();return}
  if(ds.wshift){CAL.win=pAddM(CAL.win,+ds.wshift);renderStrip();return}
  if(ds.pgo){const p=data.periods[ds.pgo];if(!p||!p.from)return;const k=p.from<=today()&&today()<=(p.to||'')?today():p.from;st.month=k.slice(0,7);if(calMode()==='uke')CAL.wk=pMon(k);if(calMode()==='liste')CAL.mode='mnd';renderCal();if(b.closest('#plist'))$('calPanel').scrollIntoView({behavior:'smooth',block:'start'});snap();return}
  if(b.id==='prev'||b.id==='next'){CAL.wUndo=null;const dir=b.id==='next'?1:-1;if(calMode()==='uke'){CAL.wk=pAdd(CAL.wk,7*dir);st.month=pAdd(CAL.wk,3).slice(0,7)}else st.month=pAddM(st.month,dir);renderCal();snap();return}
  if(b.id==='tdy'){st.day=today();st.month=st.day.slice(0,7);CAL.wk=pMon(st.day);renderCal();renderDay();snap();return}
  if(b.id==='lmore'){CAL.weeks+=6;renderCal();return}
  if(b.id==='padd'){const id=newId('p'),f=st.day||today();put('periods',id,{id,name:'Ny periode',from:f,to:pAdd(f,27),fokus:''});CAL.edit[id]=1;renderPeriods();renderCal();const n=$('p-name-'+id);if(n){n.focus();n.select()}return}
  if(b.id==='psug'){pSuggest();return}
  if(ds.pedit){CAL.edit[ds.pedit]=!CAL.edit[ds.pedit];renderPeriods();if(CAL.edit[ds.pedit])$('p-name-'+ds.pedit)?.focus();return}
  if(ds.pdel){const p=data.periods[ds.pdel];if(!p)return;CAL.pUndo=p;delete CAL.edit[ds.pdel];put('periods',ds.pdel,null);renderPeriods();renderCal();$('pundo')?.focus();return}
  if(b.id==='pundo'){const p=CAL.pUndo;CAL.pUndo=null;if(p&&!data.periods[p.id])put('periods',p.id,p);renderPeriods();renderCal();return}
  if(b.id==='pclose'){CAL.pUndo=null;renderPeriods();return}
  if(b.id==='nxEmpty'){const k=ds.nx;if(!k)return;if(calMode()==='liste'){const wks=new Set(Object.values(data.sessions).filter(s=>s.date>=pMon(today())&&s.date<=k).map(s=>pMon(s.date))).size;if(wks>CAL.weeks)CAL.weeks=wks}
    pickDay(k,true);if(innerWidth>=900)document.querySelector(`#grid [data-day="${k}"],#calAlt [data-day="${k}"]`)?.scrollIntoView({block:'nearest'});$('nxEmpty')&&innerWidth>=900&&$('nxEmpty').focus();return}
  if(b.id==='wcopy'){copyWeek();return}
  if(b.id==='wundo'){const u=CAL.wUndo;CAL.wUndo=null;if(u)u.prev.slice().reverse().forEach(x=>{const c=data.sessions[x.id];if(!c||JSON.stringify(c.items||[])!==x.it)return;put('sessions',x.id,x.o)});renderCal();renderDay();renderPeriods();return}
  if(b.id==='wgo'){const u=CAL.wUndo;CAL.wUndo=null;if(u&&u.go){CAL.wk=u.go;st.month=pAdd(u.go,3).slice(0,7)}renderCal();snap();return}
  if(b.id==='wclose'){CAL.wUndo=null;renderCal();return}
});
document.addEventListener('input',e=>{const t=e.target,ds=t.dataset;
  if(ds.pf&&ds.pid&&t.type==='text'){const p=data.periods[ds.pid];if(!p)return;put('periods',p.id,{...p,[ds.pf]:t.value});renderCal();pSumUpd(p.id)}
});
document.addEventListener('change',e=>{const t=e.target,ds=t.dataset;
  if(ds.pf&&ds.pid&&t.type==='date'){const p=data.periods[ds.pid];if(!p||!pOkDate(t.value))return;put('periods',p.id,{...p,[ds.pf]:t.value});renderCal();pSumUpd(p.id)}
});
/* tømt eller ugyldig datofelt: vis lagret dato igjen når feltet forlates */
document.addEventListener('focusout',e=>{const t=e.target,ds=t.dataset||{};if(!(ds.pf&&ds.pid&&t.type==='date'))return;const p=data.periods[ds.pid];if(p&&!pOkDate(t.value))t.value=p[ds.pf]||''});
/* piltaster i månedskalenderen og ukevisningen */
document.addEventListener('keydown',e=>{const c=e.target.closest&&e.target.closest('#grid .cell,#calAlt .wrow');if(!c||e.altKey||e.ctrlKey||e.metaKey)return;
  const week=c.classList.contains('wrow'),step={ArrowLeft:-1,ArrowRight:1,ArrowUp:week?-1:-7,ArrowDown:week?1:7}[e.key]??(e.key==='Home'?-((parse(c.dataset.day).getDay()+6)%7):e.key==='End'?6-((parse(c.dataset.day).getDay()+6)%7):e.key==='PageUp'?(week?-7:-28):e.key==='PageDown'?(week?7:28):null);
  if(step==null)return;e.preventDefault();
  let k=pAdd(c.dataset.day,step);if(!week&&(e.key==='PageUp'||e.key==='PageDown')){const d=parse(c.dataset.day),n=new Date(d.getFullYear(),d.getMonth()+(step<0?-1:1),1),last=new Date(n.getFullYear(),n.getMonth()+1,0).getDate();n.setDate(Math.min(d.getDate(),last));k=ymd(n)}
  pickDay(k,false);document.querySelector(`${week?'#calAlt .wrow':'#grid .cell'}[data-day="${k}"]`)?.focus();
});
