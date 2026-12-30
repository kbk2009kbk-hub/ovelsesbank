/* detail.js – øvelsesdetalj, animasjonskontroller, tilpass bane/antall, legg i plan, lignende øvelser. Eier: agent 5. */
/* ---------- øvelsesdetalj ---------- */
const tagH=p=>`<span class="tag" title="${PHN[p]}">${PHN[p]}</span>`;
const STEP=[['w','Bredde (m)',5,80,5],['h','Lengde (m)',5,110,5],['a','Angrep (gul)',0,11,1],['d','Forsvar (rød)',0,11,1],['j','Jokere (hvit)',0,6,1],['k','Keepere',0,2,1]];
const DT_N={w:'Bredde',h:'Lengde',a:'Angrep',d:'Forsvar',j:'Jokere',k:'Keepere'},DT_U={w:' m',h:' m'};
const DT_M11=357;
/* tilstand som bare gjelder detaljpanelet (lagres ikke) */
const dUI={tp:null,ap:false,apDate:'',apSid:'',apMsg:null};
const dtMob=()=>matchMedia('(max-width:900px)').matches;
const dtLvN=l=>l==='Situasjon'?'Situasjonsøvelse':l;
const dtShortD=s=>{const d=parse(s);return `${WD[(d.getDay()+6)%7]} ${d.getDate()}. ${MON[d.getMonth()].slice(0,3)}`};
const dtArea=m=>{const o=m.a+m.d+m.j;return o?m.w*m.h/o:0};
function dtAreaTxt(a){if(!a)return'Ingen utespillere';if(a<40)return'Svært lite tid og rom – rask ballbehandling og mange touch under press';if(a<100)return'Lite tid og rom – raske beslutninger og orientering før mottak';if(a<200)return'Middels rom – posisjonsspill med litt tid på ballen';if(a<300)return'Mye rom – lengre pasninger, dybde og løp';return`Kamplikt rom – 11 mot 11 på full bane gir ≈ ${DT_M11} m²`}
const dtMPos=a=>Math.min(100,Math.sqrt(Math.max(0,a)/500)*100);

/* ---------- rekkefølge i lista (forrige/neste) ---------- */
function dtListIds(){if(typeof libVisible==='function'){const v=libVisible();if(Array.isArray(v))return v}return [...document.querySelectorAll('#list .row')].map(r=>r.dataset.sel).filter(Boolean)}
function dtNavInfo(){const L=dtListIds(),i=L.indexOf(st.sel);return {L,i,prev:i>0?L[i-1]:null,next:i<0?(L[0]||null):(L[i+1]||null)}}
function dtNavHTML(){const n=dtNavInfo();return `<button class="btn s nb" type="button" id="dPrev" aria-label="Forrige øvelse"${n.prev?'':' disabled'}>‹<span> Forrige</span></button>${n.i<0?'':`<span class="npos">${n.i+1} / ${n.L.length}</span>`}<button class="btn s nb" type="button" id="dNext" aria-label="${n.i<0?'Første øvelse i lista':'Neste øvelse'}"${n.next?'':' disabled'}><span>${n.i<0?'Første':'Neste'} </span>›</button>`}
function dtUpdNav(){const e=$('dNav');if(e)e.innerHTML=dtNavHTML()}
function dtGo(id){if(!id||!byId(id))return;dUI.ap=false;dUI.apMsg=null;select(id,true);
  const r=document.querySelector(`#list .row[data-sel="${id}"]`);if(r&&!dtMob())r.scrollIntoView({block:'nearest'});
  if(!dtMob()){const t=$('det');if(t.getBoundingClientRect().top<70||(st.pick&&$('pickBody').scrollTop>0))t.scrollIntoView({block:'start'})}}

/* ---------- lignende øvelser ---------- */
/* første ord i tittelen («Keeper:», «Corner», «Skadefri») – samme prefiks gir ekstra likhet */
const dtPre=d=>{const w=(String(d.n).match(/^[A-Za-zÆØÅæøå]+/)||[''])[0].toLowerCase();return w.length>=4?w:''};
function dtSimilar(d){const pre=dtPre(d),m=M(d),n=total(m),li=LVorder[d.lv],i0=D.indexOf(d);
  return D.filter(x=>x!==d).map(x=>{let s=0;const xl=LVorder[x.lv];
    if(x.cat===d.cat)s+=4;if(pre&&dtPre(x)===pre)s+=2.5;s+=1.5*x.ph.filter(p=>d.ph.includes(p)).length;if(Math.abs(total(M(x))-n)<=2)s+=1;if(xl===li)s+=.5;if(x.cat===d.cat&&xl===li+1)s+=1;
    return {x,s,dist:Math.abs(D.indexOf(x)-i0)}}).filter(o=>o.s>=2).sort((a,b)=>b.s-a.s||a.dist-b.dist).slice(0,6).map(o=>o.x)}
function dtRelLab(d,x){const a=LVorder[d.lv],b=LVorder[x.lv];if(x.cat===d.cat&&b>a)return['up','Neste steg · '+dtLvN(x.lv)];if(x.cat===d.cat&&b<a)return['dn','Enklere · '+dtLvN(x.lv)];if(x.cat===d.cat)return['eq','Samme tema'];return['eq',catOf(x.cat).n]}
function dtSimHTML(d){const L=dtSimilar(d);if(!L.length)return'';
  return `<section class="sim"><div class="simh"><h3>Lignende øvelser</h3><small>Trykk for å åpne · samme tema, fase og antall</small></div><div class="simg">${L.map(x=>{const m=M(x),[k,t]=dtRelLab(d,x),inS=st.pick&&inTarget(x.id);
    return `<div class="sc"><button class="scb" type="button" data-go="${x.id}"><span class="th">${thumb(x)}</span><span class="tx"><em class="rl ${k}">${esc(t)}</em><b>${esc(x.n)}</b><small>${x.min} min · ${esc(who(m))} · ${Math.round(m.w)}×${Math.round(m.h)} m</small></span></button>${st.pick?`<button class="sadd" type="button" data-sadd="${x.id}" aria-label="${inS?'Lagt til':'Legg til'} ${esc(x.n)}"${inS?' disabled':''}>${inS?'✓':'+'}</button>`:''}</div>`}).join('')}</div></section>`}

/* ---------- legg i plan / legg i økta ---------- */
function dtUpcoming(){const t=today(),seen=new Set();return Object.values(data.sessions).filter(s=>s.type==='trening'&&s.date>=t).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')).filter(s=>!seen.has(s.date)&&seen.add(s.date)).slice(0,5)}
function dtUsedIn(id){return Object.values(data.sessions).filter(s=>(s.items||[]).some(i=>i.id===id)).sort((a,b)=>a.date.localeCompare(b.date))}
function dtSLab(s){const n=(s.items||[]).length;return `${esc(s.name||TYPES[s.type])}${s.time?' kl. '+esc(s.time):''} · ${n} øvelse${n===1?'':'r'}`}
function dtApHTML(d){
  if(dUI.apMsg)return `<div class="apok" role="status"><b>Lagt til ✓</b><p>${esc(dUI.apMsg.t)}</p><div class="aprow"><button class="btn y s" type="button" id="apGo" data-dtday="${dUI.apMsg.day}">Gå til dagen</button><button class="btn s" type="button" id="apMore">Legg i en annen økt</button></div></div>`;
  const day=dUI.apDate||st.day||today(),ss=sessionsOn(day).filter(s=>s.type==='trening'),up=dtUpcoming(),used=dtUsedIn(d.id);
  if(!dUI.apSid||(dUI.apSid!=='new'&&!ss.some(s=>s.id===dUI.apSid)))dUI.apSid=(ss.find(s=>!(s.items||[]).some(i=>i.id===d.id))||{id:'new'}).id;
  const has=s=>(s.items||[]).some(i=>i.id===d.id),sel=ss.find(s=>s.id===dUI.apSid),dis=sel&&has(sel);
  return `<label for="apDate">Dato</label><input id="apDate" type="date" value="${day}">
   ${up.length?`<div class="apq" role="group" aria-label="Neste treninger">${up.map(s=>`<button type="button" data-apd="${s.date}" aria-pressed="${s.date===day}">${dtShortD(s.date)}</button>`).join('')}</div>`:''}
   <fieldset class="aps"><legend>Økt ${nice(day)}</legend>
    ${ss.map(s=>`<label class="apo"><input type="radio" name="apSid" value="${s.id}"${dUI.apSid===s.id?' checked':''}><span>${dtSLab(s)}${has(s)?' <em>· har øvelsen</em>':''}</span></label>`).join('')}
    <label class="apo"><input type="radio" name="apSid" value="new"${dUI.apSid==='new'?' checked':''}><span>+ Ny trening denne dagen</span></label>
   </fieldset>
   <button class="btn y apb" type="button" data-ladd="${d.id}"${dis?' disabled':''}>${dis?'Ligger allerede i økta':'Legg til'}</button>
   ${used.length?`<p class="apu">Ligger i planen: ${used.slice(-4).map(s=>`<button class="lnk" type="button" data-apgo="${s.date}">${dtShortD(s.date)}</button>`).join(', ')}</p>`:''}`;
}
function dtRenderAp(){const d=byId(st.sel),b=$('apBox');if(!d||!b)return;b.innerHTML=dtApHTML(d)}
function dtSetAp(on){dUI.ap=on;if(!on)dUI.apMsg=null;const w=$('apWrap');if(!w)return;w.classList.toggle('open',on);const t=$('apTog');if(t)t.setAttribute('aria-expanded',on);if(on){dtRenderAp();const f=$('apDate');if(f&&!dtMob())f.focus()}}
function addBtn(d){
  if(st.pick){const inS=inTarget(d.id);return `<button class="btn y" type="button" data-padd="${d.id}"${inS?' disabled':''}>${inS?'Lagt til i økta ✓':'+ Legg til i økta'}</button>`}
  return `<div class="apw${dUI.ap?' open':''}" id="apWrap"><button class="btn y" type="button" id="apTog" aria-expanded="${dUI.ap}" aria-controls="apBox">+ Legg i plan</button><div class="apbox" id="apBox" role="group" aria-label="Legg i plan">${dUI.ap?dtApHTML(d):''}</div></div>`;
}
function dtGoDay(day){st.day=day;st.month=day.slice(0,7);dUI.ap=false;dUI.apMsg=null;$('det').classList.remove('on');if(st.pick)closePick();view('plan');const p=$('day');if(p&&dtMob())p.scrollIntoView({block:'start'})}

/* ---------- tilpass ---------- */
function dtTpHTML(d,m){
  const ar=dtArea(m),ob=dtArea(d.base),ch=changed(d),open=dUI.tp??!dtMob();
  const dot=k=>({a:MK.a[0],d:MK.d[0],j:MK.j[0],k:MK.k[0]})[k];
  return `<details class="tp" id="tp"${open?' open':''}><summary><span class="tpt">Tilpass bane og antall</span><span class="tps">${Math.round(m.w)}×${Math.round(m.h)} m · ${esc(who(m))}</span>${ch?'<span class="chg">Endret</span>':''}</summary>
   <div class="steps">${STEP.map(([k,,mi,ma0])=>{const ma=dtMax(d,k,ma0),v=Math.round(m[k]),o=Math.round(d.base[k]),df=v!==o;
     return `<div class="st${df?' df':''}"><label for="e-${k}">${dot(k)?`<i class="dot" style="background:${dot(k)}"></i>`:''}${DT_N[k]}${DT_U[k]?' (m)':''}</label><div class="sb"><button type="button" data-step="${k}" data-v="-1" aria-label="Mindre ${DT_N[k].toLowerCase()}"${v<=mi?' disabled':''}>−</button><input id="e-${k}" type="number" inputmode="numeric" min="${mi}" max="${ma}" value="${v}" data-edit="${k}"><button type="button" data-step="${k}" data-v="1" aria-label="Mer ${DT_N[k].toLowerCase()}"${v>=ma?' disabled':''}>+</button></div><small>${df?`Original: ${o}`:'&nbsp;'}</small></div>`}).join('')}</div>
   <div class="area"><div class="arh"><b>${ar?Math.round(ar):'–'} m²</b><span>per utespiller${ch&&ob?` · original ${Math.round(ob)} m²`:''}</span></div>
    <div class="meter" role="img" aria-label="${ar?Math.round(ar):0} kvadratmeter per utespiller"><i style="width:${dtMPos(ar)}%"></i>${ch&&ob?`<s style="left:${dtMPos(ob)}%" title="Original"></s>`:''}<u style="left:${dtMPos(50)}%"></u><u style="left:${dtMPos(150)}%"></u><u class="k" style="left:${dtMPos(DT_M11)}%"></u></div>
    <div class="mlab"><span style="left:0">Lite tid</span><span style="left:${dtMPos(50)}%">50</span><span style="left:${dtMPos(150)}%">150</span><span style="left:${dtMPos(DT_M11)}%">Kamp ${DT_M11}</span></div>
    <p class="aex">${dtAreaTxt(ar)}.</p><p class="note">Bane (bredde × lengde) delt på antall utespillere (angrep + forsvar + jokere). Mindre bane eller flere spillere gir mindre tid på ballen.</p></div>
   ${ch?'<button class="btn s" type="button" id="reset">↺ Tilbakestill til original</button>':''}
  </details>`;
}

/* ---------- hovedvisning ---------- */
function renderDetail(auto){
  const d=byId(st.sel),host=$('det');if(!host)return;if(!d){host.innerHTML='';return}
  const c=catOf(d.cat),m=M(d),sc=scene(d,m),info=svg(sc,{ball:1,multi:1,label:d.n}),ar=dtArea(m),li=a=>`<ul>${(a||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  const fact=(l,v,s)=>`<div class="fc"><small>${l}</small><b>${v}</b>${s?`<span>${s}</span>`:''}</div>`;
  host.innerHTML=`<div class="dwrap">
   <div class="dnavbar"><button class="btn s g" type="button" id="back">← Tilbake</button><small class="dcat">${esc(c.n)} · ${dtLvN(d.lv)}</small><div class="dnav" id="dNav">${dtNavHTML()}</div></div>
   <div class="dhead"><div class="dtl"><h2>${esc(d.n)}</h2><div class="tags">${d.ph.map(tagH).join('')}</div></div><div class="dact">${addBtn(d)}${d.custom?`<button class="btn s dsec" type="button" data-cedit="${esc(d.id)}">Rediger<span> øvelsen</span></button>`:`<button class="btn s g dsec" type="button" data-ccopy="${esc(d.id)}" title="Lag en redigerbar kopi i Egne øvelser">Kopier<span> som egen øvelse</span></button>`}</div></div>
   <div class="dbody">
    <div class="dpitch"><div class="player" id="player">
     <div class="pitch" id="pitch" tabindex="0" role="group" aria-label="Animasjon av ${esc(d.n)}. Mellomrom: spill av eller pause. Piltaster: steg for steg." title="Trykk for å spille av / pause">${info.html}</div>
     <div class="dtbar">
      <button class="btn s dtpp" type="button" id="play">▶ Spill av</button>
      <span class="dtstp"><button class="btn s dtic" type="button" id="stPrev" aria-label="Forrige steg" title="Forrige steg">⏮</button><button class="btn s dtic" type="button" id="stNext" aria-label="Neste steg" title="Neste steg">⏭</button></span>
      <span class="dttl"><input id="tline" type="range" min="0" max="1000" value="0" step="1" aria-label="Tidslinje"><span class="tpos" id="tpos" aria-live="off"></span></span>
      <span class="dtpr"><button class="btn s dtic" type="button" id="rst" aria-label="Start på nytt" title="Start på nytt">↺</button>
      <span class="dtseg" id="spd" role="group" aria-label="Hastighet">${DT_SPD.map(v=>`<button type="button" data-spd="${v}" aria-pressed="${dtSpd()==v}">${String(v).replace('.',',')}×</button>`).join('')}</span>
      <button class="btn s dtic" type="button" id="zoom" aria-label="Stor bane" title="Stor bane (fullskjerm)" aria-pressed="false">⛶</button></span>
     </div>
     <div class="dtlg"><span class="lg">${[['a','Angrep'],['d','Forsvar'],['j','Joker'],['k','Keeper']].filter(([k])=>m[k]>0).map(([k,t])=>`<span><i class="dot" style="background:${MK[k][0]}"></i>${t}</span>`).join('')}</span>${typeof legendSVG==='function'?`<span class="dtlga">${legendSVG()}</span>`:''}</div>
    </div>
     ${sc.adjusted?'<p class="note">Antallet er endret, så spillerne er plassert automatisk. «Tilbakestill» henter originaltegningen.</p>':''}
    </div>
    <aside class="dside">
     <div class="facts">${fact('Tid',d.min+' min')}${fact('Spillere',total(m),who(m)===total(m)+' spillere'?'':esc(who(m)))}${fact('Bane',`${Math.round(m.w)}×${Math.round(m.h)} m`)}${fact('Per spiller',ar?Math.round(ar)+' m²':'–')}${fact('Intensitet',esc(d.int||'–'))}${fact('Nivå',esc(d.lv))}</div>
     ${dtInPlan(d)}<section class="org"><h3>Organisering</h3>${d.org?`<p>${esc(d.org)}</p>`:'<p class="note">Ingen beskrivelse ennå.</p>'}${[['Utstyr',d.equip],['Alder',d.age],['Gruppe',d.pl],['Område',d.area]].filter(x=>x[1]).map(([k,v])=>`<p class="kv"><b>${k}:</b> ${esc(v)}</p>`).join('')}</section>${dtVideos(d)}
     ${(d.coach||[]).length?`<section class="coach"><h3>Coachingpunkter</h3>${li(d.coach)}</section>`:''}
    </aside>
    <div class="dtp">${dtTpHTML(d,m)}</div>
   </div>
   ${(d.rules||[]).length||(d.prog||[]).length?`<div class="txt">${(d.rules||[]).length?`<section><h3>Regler</h3>${li(d.rules)}</section>`:''}${(d.prog||[]).length?`<section><h3>Progresjon</h3>${li(d.prog)}</section>`:''}</div>`:''}
   ${dtSimHTML(d)}
   ${d.custom?'<p class="src">Egen øvelse – trykk «Rediger øvelsen» for å endre tekst, bane og antall.</p>':`<p class="src"><b>Kilde:</b> ${d.src[1]?`<a href="${esc(d.src[1])}" target="_blank" rel="noopener">${esc(d.src[0])}</a> – video og originaltegning der`:esc(d.src[0])}. <span>Tekst skrevet om og tilpasset. Tegning og animasjon er forenklet.</span></p>`}
  </div>`;
  startAnim($('pitch'),d,sc,info,auto);dtTL();
}
/* øvre grense: STEP, men aldri under øvelsens egen originalverdi (egne øvelser kan ha bane opp til 110 m) */
const dtMax=(d,k,ma)=>Math.max(ma,Math.round(+d.base[k]||0));
function setMod(d,k,v){const s=STEP.find(x=>x[0]===k);v=clamp(Math.round(+v||0),s[2],dtMax(d,k,s[3]));const m={...(data.mods[d.id]||{})};m[k]=v;
  const t={...d.base,...m};if(t.a+t.d+t.j===0){renderDetail(anim?.play);return}
  const same=Object.keys(m).every(x=>m[x]===d.base[x]);put('mods',d.id,same?null:m);
  const y=$('det').scrollTop,wy=window.scrollY;renderDetail(anim?.play);renderListKeep();$('det').scrollTop=y;if(window.scrollY!==wy)window.scrollTo(0,wy)}

/* ---------- hendelser ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('button');
  if(dUI.ap&&!e.target.closest('#apWrap')&&e.target.isConnected){dtSetAp(false)}
  if(!b)return;const d=byId(st.sel),ds=b.dataset;
  if(b.id==='back'){$('det').classList.remove('on');stopAnim();return}
  if(b.id==='play'){anim?.toggle();dtTL();return}
  if(b.id==='rst'){anim?.restart();anim?.toggle(true);dtTL();return}
  if(b.id==='dPrev')return dtGo(dtNavInfo().prev);
  if(b.id==='dNext')return dtGo(dtNavInfo().next);
  if(ds.go)return dtGo(ds.go);
  if(ds.step&&d){const k=ds.step;setMod(d,k,M(d)[k]+(+ds.v)*STEP.find(s=>s[0]===k)[4]);const nb=document.querySelector(`[data-step="${k}"][data-v="${ds.v}"]`);if(nb&&!nb.disabled)nb.focus();return}
  if(b.id==='reset'&&d){put('mods',d.id,null);const y=$('det').scrollTop;renderDetail(true);renderListKeep();$('det').scrollTop=y;return}
  if(ds.padd&&st.pick){addTo(st.pick,ds.padd);renderPickHead();renderDetail(anim?.play);renderListKeep();return}
  if(ds.sadd&&st.pick){addTo(st.pick,ds.sadd);renderPickHead();renderListKeep();b.disabled=true;b.textContent='✓';return}
  if(b.id==='apTog')return dtSetAp(!dUI.ap);
  if(ds.apd){dUI.apDate=ds.apd;dUI.apSid='';dtRenderAp();return}
  if(ds.ladd&&d){const day=$('apDate')?.value||today();let s=dUI.apSid&&dUI.apSid!=='new'?data.sessions[dUI.apSid]:null;
    if(!s||s.date!==day)s=newSession(day,'trening');addTo(s.id,d.id);dUI.apDate=day;st.day=day;st.month=day.slice(0,7);
    dUI.apMsg={day,t:`«${byId(d.id).n}» ligger nå i ${data.sessions[s.id]?.name||'Trening'}${s.time?' kl. '+s.time:''}, ${nice(day)}.`};dUI.apSid='';dtRenderAp();const ip=$('inPlan');if(ip)ip.outerHTML=dtInPlan(byId(d.id));$('apGo')?.focus();return}
  if(b.id==='apMore'){dUI.apMsg=null;dtRenderAp();return}
  if(b.id==='apGo')return dtGoDay(ds.dtday);
  if(ds.apgo)return dtGoDay(ds.apgo);
});
document.addEventListener('change',e=>{const t=e.target,d=byId(st.sel);
  if(t.id==='spd'){st.speed=+t.value}
  else if(t.id==='apDate'){dUI.apDate=t.value||today();dUI.apSid='';dtRenderAp();$('apDate')?.focus()}
  else if(t.name==='apSid'){dUI.apSid=t.value;const k=t.value;dtRenderAp();document.querySelector(`input[name="apSid"][value="${k}"]`)?.focus()}
  else if(t.dataset.edit&&d){if(t.value.trim()===''||isNaN(+t.value))t.value=Math.round(M(d)[t.dataset.edit]);else setMod(d,t.dataset.edit,t.value)}
});
document.addEventListener('toggle',e=>{if(e.target.id==='tp')dUI.tp=e.target.open},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&dUI.ap){e.stopPropagation();dtSetAp(false);$('apTog')?.focus()}},true);
document.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'||e.altKey||e.ctrlKey||e.metaKey)return;const t=e.target;
  if(t.closest&&t.closest('input,select,textarea,[contenteditable]'))return;
  const vis=st.pick||st.view==='lib';if(!vis||!$('det').firstChild)return;
  const n=dtNavInfo(),id=e.key==='ArrowLeft'?n.prev:n.next;if(id){e.preventDefault();dtGo(id)}});
/* hold «3 / 40» oppdatert når lista filtreres */
if($('list'))new MutationObserver(dtUpdNav).observe($('list'),{childList:true});

/* video-lenker (Skadefri og egne øvelser) – åpnes i ny fane */
function dtVideos(d){const v=(d.videos||[]).filter(x=>/^https:\/\//.test(x[1]));if(!v.length)return '';
  return `<section class="vids"><h3>Video</h3>${(()=>{const A=([t,u])=>{const h=dtHost(u);return `<a class="vbtn" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(t)} – video, åpnes i ny fane hos ${h}"><span class="vth" aria-hidden="true"><i></i></span><span class="vtx">${esc(t)}<small>Åpnes hos ${h} ↗</small></span></a>`},N=6;
    return v.length>N+2?`<div class="vlist">${v.slice(0,N).map(A).join('')}</div><details class="vmore"><summary>Vis alle ${v.length} videoer</summary><div class="vlist">${v.slice(N).map(A).join('')}</div></details>`:`<div class="vlist">${v.map(A).join('')}</div>`})()}${d.cat==='skf'?'<p class="note">Videoene er laget av Skadefri (Oslo Senter for Idrettsskadeforskning) og åpnes på Vimeo.</p>':''}</section>`}

/* «Ligger i planen»: kommende økter med øvelsen, rett under nøkkeltallene */
function dtInPlan(d){const t=today(),U=dtUsedIn(d.id),F=U.filter(s=>s.date>=t),P=U.length-F.length;if(!U.length)return '<div id="inPlan"></div>';
  const tg=st.pick?'span':'button',one=s=>`<${tg} class="pin"${st.pick?'':` type="button" data-apgo="${s.date}" title="Gå til dagen"`}>${dtShortD(s.date)}<small>${esc(s.name||TYPES[s.type])}${s.time?' '+esc(s.time):''}</small></${tg}>`;
  return `<div class="inplan" id="inPlan"><small>Ligger i planen${F.length?'':' (bare tidligere økter)'}</small><div>${F.slice(0,4).map(one).join('')}${F.length>4?`<span class="pmore">+${F.length-4} til</span>`:''}${!F.length?U.slice(-2).map(one).join(''):''}${F.length&&P?`<span class="pmore">${P} tidligere</span>`:''}</div></div>`}

/* ---------- avspiller: fart, tidslinje, steg, stor bane ---------- */
const DT_SPD=[.5,1,2];
const dtSpd=()=>{const v=+st.speed||1;return DT_SPD.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a,1)};
/* motoren eksponerer (foreløpig) ingen seek – vi bruker anim.fr/i/t hvis de finnes, ellers skjules tidslinje og steg */
const dtCan=()=>!!(anim&&typeof anim.seek==='function'||anim&&Array.isArray(anim.fr)&&anim.fr.length>2&&typeof anim.i==='number'&&typeof anim.t==='number');
function dtTime(){const F=anim.fr;let tot=0,pos=0;for(let k=1;k<F.length;k++){const du=+F[k].dur||0;if(k<=anim.i)pos+=du;tot+=du}pos+=Math.min(anim.t,+(F[anim.i+1]||{}).dur||0);return {tot,pos}}
function dtSeek(fr){if(!dtCan())return;fr=clamp(fr,0,.9999);if(typeof anim.seek==='function'){anim.seek(fr);return}
  const F=anim.fr;let t=fr*dtTime().tot;for(let k=1;k<F.length;k++){const du=+F[k].dur||0;if(t<du||k===F.length-1){anim.i=k-1;anim.t=Math.min(t,du);break}t-=du}
  anim.toggle(anim.play);dtTLset()}
function dtStep(dir){if(!dtCan())return;anim.toggle(false);if(typeof anim.step==='function'){anim.step(dir);dtTLset();return}
  const F=anim.fr,last=F.length-2;
  if(dir<0){if(anim.t>.05)anim.t=0;else anim.i=anim.i>0?anim.i-1:last}else{anim.i=anim.i>=last?0:anim.i+1;anim.t=0}
  anim.toggle(false);dtTLset()}
function dtTLset(){const r=$('tline'),p=$('tpos');if(!r)return false;const ok=dtCan();
  const pl=$('player');if(pl)pl.classList.toggle('nosk',!ok);if(!ok)return true;
  if(typeof anim.progress==='function'){const f=anim.progress();if(document.activeElement!==r)r.value=Math.round(f*1000);if(p)p.textContent='';return true}
  const {tot,pos}=dtTime(),n=anim.fr.length-1;if(document.activeElement!==r||anim.play)r.value=tot?Math.round(pos/tot*1000):0;
  if(p)p.textContent=`${Math.min(n,anim.i+1)}/${n}`;return true}
let dtRaf=0;
function dtTL(){cancelAnimationFrame(dtRaf);const loop=()=>{if(!dtTLset()||!anim){dtRaf=0;return}dtRaf=requestAnimationFrame(loop)};loop()}
function dtZoom(on){const pl=$('player'),z=$('zoom');if(!pl)return;const fs=document.fullscreenElement===pl;
  if(on===undefined)on=!(fs||pl.classList.contains('zoom'));
  if(on){const go=pl.requestFullscreen&&!dtMob()?pl.requestFullscreen():null;
    if(go&&go.catch)go.catch(()=>pl.classList.add('zoom'));else if(!go)pl.classList.add('zoom');document.body.classList.toggle('dtzoom',pl.classList.contains('zoom'))}
  else{if(fs)document.exitFullscreen?.();pl.classList.remove('zoom');document.body.classList.remove('dtzoom')}
  setTimeout(()=>{const p2=$('player'),zz=$('zoom');const isOn=!!p2&&(document.fullscreenElement===p2||p2.classList.contains('zoom'));if(zz){zz.setAttribute('aria-pressed',isOn);zz.setAttribute('aria-label',isOn?'Lukk stor bane':'Stor bane');zz.textContent=isOn?'✕':'⛶'}if(p2)p2.classList.toggle('big',isOn);document.body.classList.toggle('dtzoom',!!p2&&p2.classList.contains('zoom'))},60)}
document.addEventListener('fullscreenchange',()=>{const p=$('player');if(p&&document.fullscreenElement!==p&&!p.classList.contains('zoom'))dtZoom(false)});
document.addEventListener('click',e=>{const b=e.target.closest('button');
  if(!b){if(e.target.closest('#pitch')&&anim){anim.toggle();dtTL();$('pitch').focus({preventScroll:true})}return}
  const ds=b.dataset;
  if(ds.spd){st.speed=+ds.spd;document.querySelectorAll('#spd [data-spd]').forEach(x=>x.setAttribute('aria-pressed',x===b));snap();return}
  if(b.id==='stPrev')return dtStep(-1);
  if(b.id==='stNext')return dtStep(1);
  if(b.id==='zoom')return dtZoom();
});
document.addEventListener('input',e=>{if(e.target.id==='tline'){if(anim&&anim.play)anim.toggle(false);dtSeek(+e.target.value/1000)}});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('player')&&($('player').classList.contains('zoom')||document.fullscreenElement===$('player'))){e.stopPropagation();e.preventDefault();dtZoom(false);$('zoom')?.focus();return}
  if(e.target.id!=='pitch'||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key===' '||e.key==='Enter'||e.key==='k'){e.preventDefault();e.stopPropagation();anim?.toggle();dtTL();return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();dtStep(e.key==='ArrowLeft'?-1:1);return}
  if(e.key==='f'){e.preventDefault();dtZoom()}
},true);

const dtHost=u=>{try{const h=new URL(u).hostname.replace(/^www\./,'');return /vimeo/.test(h)?'Vimeo':/youtu/.test(h)?'YouTube':/tiim/.test(h)?'tiim.no':h}catch(e){return 'nettsiden'}};
