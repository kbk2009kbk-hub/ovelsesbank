/* custom.js – egne øvelser: lag, rediger og slett. Lagres i samlingen «custom» (samme lagring som resten).
   En egen øvelse blir en vanlig øvelse i banken (kategori valgfri, standard «Egne øvelser»), med automatisk tegning. */
const C_GOALS=[['','Ingen mål'],['T','Ett stort mål'],['T B','To store mål'],['t2 b2','Fire småmål (to i hver ende)'],['t1 b1','To småmål (ett i hver ende)'],['tl','Føringslinje i én ende'],['tl bl','Føringslinje i begge ender']];
const cLines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
/* videolenke: http:// gjøres om til https://, «www.…» får https:// foran. Annet enn https:// godtas ikke. */
function cVideo(v){v=String(v||'').trim();if(!v)return '';if(/^http:\/\//i.test(v))v='https://'+v.slice(7);else if(!/^[a-z][a-z0-9+.-]*:/i.test(v)&&/^[\w-]+(\.[\w-]+)+(\/|$)/.test(v))v='https://'+v;return /^https:\/\/[^\s/]+\.[^\s]+$/i.test(v)?v:null}
const cNum=(v,a,b,dflt)=>{v=Math.round(+v);return isNaN(v)?dflt:clamp(v,a,b)};
function customToDrill(c){
  const s={w:cNum(c.w,5,110,20),h:cNum(c.h,5,110,20),gl:c.gl||'',a:cNum(c.a,0,11,4),d:cNum(c.d,0,11,0),j:cNum(c.j,0,6,0),k:cNum(c.k,0,2,0)};
  if(!s.a&&!s.d&&!s.j)s.a=1;
  if(!s.d&&!s.k&&!s.gl)s.an='for';
  const d={id:c.id,cat:CATS.some(x=>x.k===c.cat)?c.cat:'egen',lv:LV.includes(c.lv)?c.lv:'Grunnøvelse',ph:Array.isArray(c.ph)?c.ph.filter(p=>PH.includes(p)):[],
    n:String(c.n||'Uten navn').slice(0,90),min:cNum(c.min,1,90,10),int:c.int||'Middels',src:['Egen øvelse',''],
    org:c.org||'',rules:cLines(c.rules),coach:cLines(c.coach),prog:cLines(c.prog),s,custom:true,rev:c.rev||0};
  if(c.equip)d.equip=c.equip;
  const v=String(c.video||'').trim();if(/^https:\/\//.test(v))d.videos=[['Video',v]];
  d.base={w:s.w,h:s.h,a:s.a,d:s.d,j:s.j,k:s.k};return d}
/* «Kopier som egen øvelse»: fyll skjemaet med data fra en eksisterende øvelse (med gjeldende bane/antall) */
function cFromDrill(d){const m=M(d),v=(d.videos&&d.videos[0]&&d.videos[0][1])||(/^https:\/\//.test(d.src&&d.src[1]||'')?d.src[1]:'');
  const gl=d.s&&d.s.gl!=null?d.s.gl:(d.d?(C_GOALS.find(g=>g[0]===(d.d.gl||''))||[''])[0]:'');
  return {n:(d.n+' (egen variant)').slice(0,90),cat:d.custom?d.cat:'egen',lv:d.lv,min:d.min,int:d.int,gl:C_GOALS.some(g=>g[0]===gl)?gl:'',ph:[...d.ph],
    w:Math.round(m.w),h:Math.round(m.h),a:m.a,d:m.d,j:m.j,k:m.k,org:d.org||'',rules:(d.rules||[]).join('\n'),coach:(d.coach||[]).join('\n'),prog:(d.prog||[]).join('\n'),
    equip:d.equip||'',video:v}}
function syncCustom(render){
  for(let i=D.length-1;i>=0;i--)if(D[i].custom)D.splice(i,1);
  Object.values(data.custom||{}).forEach(c=>{if(c&&c.id)D.push(customToDrill(c))});
  D.sort((x,y)=>CATS.findIndex(c=>c.k===x.cat)-CATS.findIndex(c=>c.k===y.cat)||LVorder[x.lv]-LVorder[y.lv]);
  if(typeof thumbCache!=='undefined')thumbCache.clear();
  const n=$('nLib');if(n)n.textContent=D.length;
  if(!render)return;
  if(!byId(st.sel))st.sel=D[0].id;
  if(st.view==='lib'||st.pick){renderFilters();renderListKeep();if(!document.getElementById('cEdit'))renderDetail(anim?.play)}
  if(st.view==='plan'){renderCal();const p=$('day');if(p&&!p.contains(document.activeElement))renderDay()}
}

function cForm(c){
  const v=k=>esc(c[k]??''),sel=(id,opts,val)=>`<select id="${id}">${opts.map(([k,t])=>`<option value="${esc(k)}"${String(val??'')===k?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const num=(k,l,min,max,dflt)=>`<div><label for="c-${k}">${l}</label><input id="c-${k}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${esc(c[k]??dflt)}"></div>`;
  return `<div class="cbox" role="dialog" aria-modal="true" aria-labelledby="cTitle">
   <div class="chead"><h2 id="cTitle">${c.id?'Rediger egen øvelse':'Lag egen øvelse'}</h2><button type="button" class="btn s g" id="cClose" aria-label="Lukk">✕</button></div>
   <form id="cF" class="cbody" novalidate>
    ${c.id?'':`<div class="cfrom"><label for="c-from">Start fra en eksisterende øvelse <small>(valgfritt – fyller ut skjemaet, så kan du endre)</small></label><select id="c-from"><option value="">Tomt skjema</option>${CATS.map(k=>{const L=D.filter(d=>d.cat===k.k);return L.length?`<optgroup label="${esc(k.n)}">${L.map(d=>`<option value="${esc(d.id)}">${esc(d.n)}</option>`).join('')}</optgroup>`:''}).join('')}</select></div>`}
    <label for="c-n">Navn *</label><input id="c-n" required maxlength="90" value="${v('n')}" placeholder="F.eks. Rondo 5 mot 2 med vending">
    <div class="cg3"><div><label for="c-cat">Tema</label>${sel('c-cat',CATS.map(x=>[x.k,x.n]),c.cat||'egen')}</div>
     <div><label for="c-lv">Nivå</label>${sel('c-lv',LV.map(l=>[l,l==='Situasjon'?'Situasjonsøvelse':l]),c.lv||'Grunnøvelse')}</div>
     ${num('min','Varighet (min)',1,90,12)}</div>
    <div class="cg3"><div><label for="c-int">Intensitet</label>${sel('c-int',[['Lav','Lav'],['Lav–middels','Lav–middels'],['Middels','Middels'],['Middels–høy','Middels–høy'],['Høy','Høy']],c.int||'Middels')}</div>
     <div class="span2"><label for="c-gl">Mål på banen</label>${sel('c-gl',C_GOALS,c.gl||'')}</div></div>
    <fieldset class="cph"><legend>Faser i spillmodellen</legend>${PH.map(p=>`<label class="chk"><input type="checkbox" value="${p}"${(c.ph||[]).includes(p)?' checked':''}> ${esc(PHN[p])}</label>`).join('')}</fieldset>
    <fieldset class="cnum"><legend>Bane og antall</legend><div class="cg6">
     ${num('w','Bredde (m)',5,110,20)}${num('h','Lengde (m)',5,110,25)}${num('a','Angrep (gul)',0,11,4)}${num('d','Forsvar (rød)',0,11,2)}${num('j','Jokere',0,6,0)}${num('k','Keepere',0,2,0)}</div>
     <div class="cpw"><div class="cprev" id="cPrev" aria-hidden="true"></div><div class="cpl"><b>Forhåndsvisning</b><p id="cPrevTxt"></p><p class="cplg"><span><i style="background:${(typeof MK!=='undefined'&&MK.a?MK.a[0]:'')}"></i>Angrep</span><span><i style="background:${(typeof MK!=='undefined'&&MK.d?MK.d[0]:'')}"></i>Forsvar</span><span><i style="background:${(typeof MK!=='undefined'&&MK.j?MK.j[0]:'')}"></i>Joker</span><span><i style="background:${(typeof MK!=='undefined'&&MK.k?MK.k[0]:'')}"></i>Keeper</span></p><p class="note">Tegningen lages automatisk ut fra bane, antall og mål.</p></div></div></fieldset>
    <label for="c-org">Organisering og beskrivelse</label><textarea id="c-org" rows="4" placeholder="Hvordan øvelsen settes opp og gjennomføres">${v('org')}</textarea>
    <div class="cg3t"><div><label for="c-rules">Regler <small>(én per linje)</small></label><textarea id="c-rules" rows="4">${v('rules')}</textarea></div>
     <div><label for="c-coach">Coachingpunkter <small>(én per linje)</small></label><textarea id="c-coach" rows="4">${v('coach')}</textarea></div>
     <div><label for="c-prog">Progresjon <small>(én per linje)</small></label><textarea id="c-prog" rows="4">${v('prog')}</textarea></div></div>
    <div class="cg2"><div><label for="c-equip">Utstyr</label><input id="c-equip" value="${v('equip')}" placeholder="F.eks. 8 kjegler, 2 småmål, vester"></div>
     <div><label for="c-video">Videolenke</label><input id="c-video" type="url" inputmode="url" value="${v('video')}" placeholder="https://… (YouTube, Vimeo, tiim.no)"></div></div>
    <p class="cmsg" id="cMsg" role="alert"></p>
   </form>
   <div class="cfoot">${c.id?'<button type="button" class="btn s d" id="cDel">Slett øvelsen</button>':''}<span class="grow"></span><button type="button" class="btn s" id="cCancel">Avbryt</button><button type="submit" form="cF" class="btn y" id="cSave">${c.id?'Lagre endringer':'Lagre øvelsen'}</button></div>
  </div>`;
}
let cFrom=null,cSnap='';
function cRead(){const g=id=>$(id)?.value??'';
  return {n:g('c-n').trim(),cat:g('c-cat'),lv:g('c-lv'),min:g('c-min'),int:g('c-int'),gl:g('c-gl'),ph:[...document.querySelectorAll('.cph input:checked')].map(x=>x.value),
    w:g('c-w'),h:g('c-h'),a:g('c-a'),d:g('c-d'),j:g('c-j'),k:g('c-k'),org:g('c-org').trim(),rules:g('c-rules').trim(),coach:g('c-coach').trim(),prog:g('c-prog').trim(),equip:g('c-equip').trim(),video:g('c-video').trim()}}
/* forhåndsvisning: animert (lett, egen løkke i lib.js) – statisk ved «redusert bevegelse» eller hvis animasjon ikke finnes */
function cPreview(){const p=$('cPrev');if(!p)return;const d=customToDrill({id:'c-prev',...cRead()}),m=d.base;
  const ok=typeof miniAnim==='function'&&miniAnim(p,d,{big:1,m,label:'Forhåndsvisning av '+(d.n||'øvelsen')});
  if(!ok)p.innerHTML=svg(scene(d,m),{label:'Forhåndsvisning'}).html;
  const vb=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(p.innerHTML),rot=!!vb&&+vb[2]>+vb[1]*1.15;p.classList.toggle('rot',rot);
  const t=$('cPrevTxt');if(t){const n=m.a+m.d+m.j+m.k;t.textContent=`${m.w} × ${m.h} m · ${who(m)} · ${n} spiller${n===1?'':'e'} totalt · ${Math.round(m.w*m.h/Math.max(1,m.a+m.d+m.j))} m² per utespiller${rot?' · vist liggende':''}`}}
function openCustom(id,pre){if(!$('cEdit'))cFrom=document.activeElement;if(id&&!data.custom[id])id=null;const c=id?{...(data.custom[id]||{})}:{cat:'egen',...(pre||{})};
  closeCustom(true);const w=document.createElement('div');w.id='cEdit';w.className='cwrap';w.innerHTML=cForm(c);w.dataset.id=id||'';document.body.appendChild(w);document.body.style.overflow='hidden';
  cPreview();cSnap=JSON.stringify(cRead());$('c-n').focus();if(pre)$('c-n').select()}
const cDirty=()=>!!$('cEdit')&&JSON.stringify(cRead())!==cSnap;
/* lukk med spørsmål hvis noe er endret */
function cAskClose(){if(cDirty()&&!confirm('Forkaste endringene i skjemaet?'))return;closeCustom()}
function closeCustom(silent){const w=$('cEdit');if(!w)return;if(typeof miniStop==='function'&&mini.a&&w.contains(mini.a.host))miniStop();w.remove();if(!st.pick)document.body.style.overflow='';if(!silent&&cFrom&&document.contains(cFrom))cFrom.focus()}
function saveCustom(){const w=$('cEdit');if(!w)return;const f=cRead(),msg=$('cMsg');
  if(!f.n){msg.textContent='Gi øvelsen et navn.';$('c-n').focus();$('c-n').setAttribute('aria-invalid','true');return}
  const bad=(id,t)=>{msg.textContent=t;const e=$(id);if(e){e.focus();e.setAttribute('aria-invalid','true')}};
  w.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
  const num=(k,a,b)=>{const v=f[k];return v!==''&&!isNaN(+v)&&+v>=a&&+v<=b};
  if(!num('min',1,90))return bad('c-min','Varighet må være mellom 1 og 90 minutter.');
  if(!num('w',5,110)||!num('h',5,110))return bad(num('w',5,110)?'c-h':'c-w','Bredde og lengde må være mellom 5 og 110 meter.');
  for(const [k,mx,l] of [['a',11,'Angrep'],['d',11,'Forsvar'],['j',6,'Jokere'],['k',2,'Keepere']])if(!num(k,0,mx))return bad('c-'+k,`${l} må være mellom 0 og ${mx}.`);
  if(+f.a+ +f.d+ +f.j<1)return bad('c-a','Øvelsen må ha minst én utespiller (angrep, forsvar eller joker).');
  if(f.video){const v=cVideo(f.video);if(!v)return bad('c-video','Videolenken må være en hel nettadresse, f.eks. https://www.youtube.com/…');f.video=v}
  const old=w.dataset.id&&data.custom[w.dataset.id],id=old?old.id:newId('c-');
  const rec={...f,id,created:old?.created||Date.now(),rev:(old?.rev||0)+1};
  put('custom',id,rec);closeCustom(true);syncCustom();st.sel=id;
  if(st.view!=='lib'&&!st.pick)view('lib');else{renderFilters();renderList()}
  if(typeof libReveal==='function')libReveal(id);
  select(id,innerWidth<900)}
function delCustom(){const w=$('cEdit');const id=w?.dataset.id;if(!id)return;
  const used=Object.values(data.sessions).filter(s=>(s.items||[]).some(i=>i.id===id)).length;
  if(!confirm(used?`Øvelsen ligger i ${used} økt${used>1?'er':''}. Slette den likevel? Den fjernes også fra øktene.`:'Slette øvelsen?'))return;
  Object.values(data.sessions).forEach(s=>{if((s.items||[]).some(i=>i.id===id))put('sessions',s.id,{...s,items:s.items.filter(i=>i.id!==id)})});
  put('custom',id,null);closeCustom(true);syncCustom();if(!byId(st.sel))st.sel=D[0].id;
  if(typeof closeDet==='function')closeDet();renderFilters();renderList();renderDetail(false);renderCal()}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='cNew'){e.preventDefault();return openCustom()}
  if(b.dataset.cedit){e.preventDefault();return openCustom(b.dataset.cedit)}
  if(b.id==='cClose'||b.id==='cCancel')return cAskClose();
  if(b.dataset.ccopy){e.preventDefault();const d=byId(b.dataset.ccopy);if(d)openCustom(null,cFromDrill(d));return}
  if(b.id==='cDel')return delCustom();
});
/* klikk utenfor skjemaet lukker – bare når både trykk og slipp skjer på bakgrunnen (ikke ved tekstmarkering) */
let cDown=null;document.addEventListener('mousedown',e=>{cDown=e.target});
document.addEventListener('click',e=>{if(e.target.id==='cEdit'&&cDown===e.target)cAskClose()});
document.addEventListener('submit',e=>{if(e.target.id==='cF'){e.preventDefault();saveCustom()}});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#cEdit .cnum'))cPreview()});
document.addEventListener('change',e=>{if(e.target.id==='c-gl')cPreview();
  if(e.target.id==='c-from'){const d=byId(e.target.value);if(!d)return;if(cDirty()&&!confirm('Erstatte det du har skrevet med innholdet fra «'+d.n+'»?')){e.target.value='';return}
    openCustom(null,cFromDrill(d));const f=$('c-from');if(f)f.value=d.id;cSnap=JSON.stringify(cRead())}});
document.addEventListener('keydown',e=>{const w=$('cEdit');if(!w)return;
  if(e.key==='Escape'){e.stopPropagation();e.preventDefault();cAskClose();return}
  if(e.key==='Tab'){const f=[...w.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;
    if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}}
},true);
