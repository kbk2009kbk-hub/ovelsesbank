/* engine.js – scene, SVG-tegning og animasjon. Eier: agent 6. Alle farger kommer fra THEME/MK i theme.js (med reserveverdier). */
/* ---------- tilfeldig, men fast per øvelse ---------- */
function rng(seed){let h=1779033703;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),3432918353),h=h<<13|h>>>19;return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296}}

/* ---------- scene: alt i meter ---------- */
function gridPts(n,x0,y0,x1,y1){const rw=x1-x0,rh=y1-y0,out=[];if(n<=0)return out;const cols=Math.max(1,Math.min(n,Math.round(Math.sqrt(n*rw/Math.max(rh,.1)))||1)),rows=Math.ceil(n/cols);
  for(let i=0;i<n;i++){const r=Math.floor(i/cols),c=i%cols,rc=r===rows-1?n-r*cols:cols;out.push([x0+(c+.5)/rc*rw,y0+(r+.5)/rows*rh])}return out}
function ringPts(n,x0,y0,x1,y1){const w=x1-x0,h=y1-y0,P=2*(w+h),out=[];for(let i=0;i<n;i++){let t=((i/n)*P+w/2)%P;let p;if(t<w)p=[x0+t,y0];else if((t-=w)<h)p=[x1,y0+t];else if((t-=h)<w)p=[x1-t,y1];else{t-=w;p=[x0,y1-t]}out.push(p)}return out}
const JP=[[.5,.5],[.5,.03],[.5,.97],[.03,.5],[.97,.5],[.25,.5],[.75,.5]];
function jokerFr(n){const o={1:[0],2:[1,2],3:[1,2,0],4:[1,2,3,4],5:[1,2,3,4,0]}[n]||Array.from({length:n},(_,i)=>i%JP.length);return o.map(i=>JP[i])}
function distribute(groups,N){const B=groups.reduce((s,g)=>s+g[1],0);if(!groups.length)return[];if(!B){const r=groups.map(g=>0);r[0]=N;return r}
  const raw=groups.map(g=>g[1]/B*N),fl=raw.map(Math.floor);let rest=N-fl.reduce((a,b)=>a+b,0);raw.map((v,i)=>[v-fl[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{if(rest>0){fl[i]++;rest--}});return fl}

function goalsFrom(gl,w,h){const out=[],big=Math.min(7.32,w*.3),sm=Math.min(3,w*.14),T=(gl||'').split(/\s+/).filter(Boolean),lines=[];
  T.forEach(t=>{if(t==='T')out.push({x:w/2,y:0,len:big,o:'h',sm:0,top:1});else if(t==='B')out.push({x:w/2,y:h,len:big,o:'h',sm:0});
    else if(/^[lr][123]$/.test(t)){const sv=Math.min(3,h*.14),n=+t[1],ys={1:[.5],2:[.25,.75],3:[.2,.5,.8]}[n];ys.forEach(f=>out.push({x:t[0]==='l'?0:w,y:f*h,len:sv,o:'v',sm:1,top:0}))}
    else if(t==='tl')lines.push([0,.6,w,.6]);else if(t==='bl')lines.push([0,h-.6,w,h-.6]);
    else{const top=t[0]==='t',n=+t[1],xs={1:[.5],2:[.25,.75],3:[.2,.5,.8]}[n]||[.5];xs.forEach(f=>out.push({x:f*w,y:top?0:h,len:sm,o:'h',sm:1,top:top?1:0}))}});
  return {goals:out,goalLines:lines}}

function autoScene(d,m){
  const s=d.s,w=m.w,h=m.h,{goals,goalLines}=goalsFrom(s.gl,w,h),sc={w,h,box:s.box||'',zones:[],lines:[],circles:[],goals,goalLines,cones:[],texts:[],players:[],arrows:[]};
  (s.zs||[]).forEach(([x,y,a,b,t,l])=>sc.zones.push([x*w,y*h,a*w,b*h,t,l]));
  (s.ls||[]).forEach(([a,b,c,e])=>sc.lines.push([a*w,b*h,c*w,e*h]));
  (s.c||[]).forEach(([x,y])=>sc.cones.push([x*w,y*h]));
  const G=s.g||[],noGoal=!goals.length,hasTop=goals.some(g=>g.top);
  const DEF={a:noGoal?[.08,.08,.92,.92,'ring']:hasTop?[.12,.5,.88,.9]:[.1,.52,.9,.9],d:noGoal?[.3,.3,.7,.7]:hasTop?[.18,.14,.82,.46]:[.12,.12,.88,.48]};
  ['a','d','j'].forEach(t=>{
    const N=m[t],gs=G.filter(g=>g[0]===t&&g.length>=6);
    if(!N)return;
    if(!gs.length){ if(t==='j'){jokerFr(N).forEach(([fx,fy])=>sc.players.push({t,x:fx*w,y:fy*h}));return}
      const r=DEF[t];(r[4]==='ring'?ringPts:gridPts)(N,r[0]*w,r[1]*h,r[2]*w,r[3]*h).forEach(p=>sc.players.push({t,x:p[0],y:p[1]}));return}
    const ns=distribute(gs,N);
    gs.forEach((g,i)=>{const f=g[6]==='ring'?ringPts:gridPts;f(ns[i],g[2]*w,g[3]*h,g[4]*w,g[5]*h).forEach(p=>sc.players.push({t,x:p[0],y:p[1]}))});
  });
  placeKeepers(sc,m.k);
  return sc;
}
function placeKeepers(sc,k){
  const big=sc.goals.filter(g=>!g.sm),slots=big.map(g=>({x:g.x,y:g.y===0?1.4:sc.h-1.4}));
  for(let i=0;i<k;i++){const s=slots[i]||{x:sc.w/2,y:i%2?sc.h-1.4:1.4};sc.players.push({t:'k',x:s.x,y:s.y})}
}
function customScene(d,m){
  const c=d.d,b=d.base,sx=m.w/b.w,sy=m.h/b.h,X=x=>x*sx,Y=y=>y*sy;
  const sc={w:m.w,h:m.h,box:c.box||'',zones:(c.z||[]).map(([x,y,a,e,t,l])=>[X(x),Y(y),a*sx,e*sy,t,l]),lines:(c.l||[]).map(([a,e,f,g])=>[X(a),Y(e),X(f),Y(g)]),
    circles:(c.o||[]).map(([x,y,r])=>[X(x),Y(y),r*Math.min(sx,sy)]),goals:[...(c.g||[]).map(([x,y,len,o])=>({x:X(x),y:Y(y),len,o,sm:0,top:y<b.h/2?1:0})),...(c.s||[]).map(([x,y,len,o])=>({x:X(x),y:Y(y),len,o,sm:1,top:y<b.h/2?1:0}))],
    goalLines:[],cones:(c.c||[]).map(([x,y])=>[X(x),Y(y)]),texts:(c.t||[]).map(([x,y,s])=>[X(x),Y(y),s]),
    players:(c.p||[]).map(([t,x,y,lab])=>({t,x:X(x),y:Y(y),lab})),arrows:(c.a||[]).map(([a,e,f,g,k])=>[X(a),Y(e),X(f),Y(g),k])};
  const cnt=['a','d','j','k'].some(t=>m[t]!==b[t]);
  if(cnt){
    ['a','d','j','k'].forEach(t=>{let L=sc.players.filter(p=>p.t===t);
      while(L.length>m[t]){const p=L.pop();sc.players.splice(sc.players.lastIndexOf(p),1)}
      for(let i=L.length;i<m[t];i++)sc.players.push(addSpot(sc,t))});
    sc.arrows=[];sc.adjusted=true;
  }
  return sc;
}
function addSpot(sc,t){
  const {w,h}=sc,hasTop=sc.goals.some(g=>g.top&&!g.sm);
  if(t==='k'){const ex=sc.players.filter(p=>p.t==='k').length;const big=sc.goals.filter(g=>!g.sm);const g=big[ex];return {t,x:g?g.x:w/2,y:g?(g.y<h/2?1.4:h-1.4):(ex%2?h-1.4:1.4)}}
  const R=t==='a'?[.1,.45,.9,.92]:t==='d'?[.12,hasTop?.12:.1,.88,.5]:[.05,.05,.95,.95];
  let best=null,bd=-1;
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){const x=(R[0]+(R[2]-R[0])*i/8)*w,y=(R[1]+(R[3]-R[1])*j/8)*h;let md=1e9;sc.players.forEach(p=>md=Math.min(md,Math.hypot(p.x-x,p.y-y)));if(md>bd){bd=md;best={t,x,y}}}
  return best;
}
/* ---------- farger (fra theme.js, med reserve hvis en nøkkel mangler) ---------- */
const isLys=()=>typeof document!=='undefined'&&document.documentElement?.dataset?.theme==='lys';
function pal(){const T0=typeof THEME!=='undefined'?THEME:{},lys=isLys(),T=lys&&T0.light?{...T0,...T0.light}:T0,Z=T.zone||{};
  return {lys,pitch:T.pitch??'#2c5a42',stripe:T.stripe??T.pitch??'#30614a',line:T.line??'#ffffff',accent:T.accent??'#efc23a',cone:T.cone??'#f08a2c',
    outline:T.outline??'#13233f',ball:T.ball??'#ffffff',arrow:T.arrow??T.line??'#ffffff',run:T.arrowRun??T.accent??'#efc23a',
    text:T.text??T.line??'#ffffff',halo:T.textHalo??T.pitch??'#2c5a42',goal:T.goal??T.line??'#ffffff',goalSm:T.goalSmall??T.accent??'#efc23a',shadow:T.shadow??'rgba(0,0,0,.3)',
    zf:k=>(T.zoneFill||{})[k],ze:k=>(T.zoneEdge||{})[k]??Z[k]??Z.w??'#ffffff',zc:k=>Z[k]??Z.w??'#ffffff'}}
const mk=t=>{const c=(typeof MK!=='undefined'&&(MK[t]||MK.a))||['#efc23a','#13233f'];return [c[0],c[1]??'#13233f',c[2]]};

/* ---------- geometri: viewBox, skala og «enhet» (u) for strektykkelse/størrelser ---------- */
function geom(sc,thumb){
  const VW=600,S0=(VW-52)/sc.w,VH0=sc.h*S0+52;
  /* u: hvor mange viewBox-enheter én «normal» piksel er. Høye baner vises nedskalert (maks-høyde), så alt må bli tykkere.
     Miniatyrer (72×52 px) får egen, mye større enhet slik at spillerne blir synlige prikker. */
  const u=thumb?Math.max(VW/72,VH0/52):clamp(VH0/700,1,2.4),pad=thumb?Math.max(4,u*2.5):26*Math.min(u,1.6);
  const S=(VW-2*pad)/sc.w,VH=Math.round(sc.h*S+2*pad);return {VW,VH,S,pad,u}}

/* spillerradius i viewBox-enheter: 12–16 «px» etter antall (få spillere = større), miniatyr 2,6–3,4 px */
function pRad(sc,thumb){const g=geom(sc,thumb),n=sc.players.length;return (thumb?(n<=8?3.4:n<=16?3:2.6):clamp(16-Math.max(0,n-6)*.4+(sc.w*sc.h<=400?1:0)+(Math.max(sc.w,sc.h)>=50?1.5:0),12,17.5))*g.u}
function scene(d,m){const sc=d.d?customScene(d,m):autoScene(d,m);spread(sc);return sc}
function spread(sc){const g=geom(sc),r=pRad(sc),min=(2*r+3*g.u)/g.S,cmin=(r+7*g.u)/g.S;
  for(let it=0;it<30;it++){let moved=0;
    /* hold avstand til kjegler (kjeglene står fast) */
    sc.players.forEach(p=>{if(p.t==='k')return;sc.cones.forEach(([cx,cy])=>{const dx=p.x-cx,dy=p.y-cy,dd=Math.hypot(dx,dy);if(dd<cmin){const f=cmin-dd,ux=dd?dx/dd:0,uy=dd?dy/dd:1;p.x+=ux*f;p.y+=uy*f;moved=1}})});for(let i=0;i<sc.players.length;i++)for(let j=i+1;j<sc.players.length;j++){const p=sc.players[i],q=sc.players[j],dx=q.x-p.x,dy=q.y-p.y,dd=Math.hypot(dx,dy);
    if(dd<min){const f=(min-dd)/2,ux=dd?dx/dd:1,uy=dd?dy/dd:0;if(p.t!=='k'){p.x-=ux*f;p.y-=uy*f}if(q.t!=='k'){q.x+=ux*f;q.y+=uy*f}moved=1}}
    sc.players.forEach(p=>{p.x=clamp(p.x,.3,sc.w-.3);p.y=clamp(p.y,.3,sc.h-.3)});if(!moved)break}}

/* ---------- piler: pasning (heltrukken), løp (stiplet), føring (bølget), skudd (tykk) ---------- */
const f1=v=>+v.toFixed(1);
function arrowEl(x1,y1,x2,y2,k,u,C,thumb){
  const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,nx=-uy,ny=ux;
  const col=k==='r'||k==='s'?C.run:C.arrow,sw=(k==='s'?4.6:k==='d'?2.6:2.8)*u*(thumb?.5:1),hl=Math.min(L*.45,(thumb?4.5:k==='s'?15:12)*u),hw=hl*.5;
  const bx=x2-ux*hl*.8,by=y2-uy*hl*.8;let body;
  if(k==='d'&&!thumb&&L>hl*2.5){const A=3.8*u,n=Math.max(2,Math.round((L-hl)/(14*u))),seg=(L-hl)/(2*n);let p=`M${f1(x1)} ${f1(y1)}`;
    for(let j=0;j<2*n;j++){const s=j%2?-1:1,cx=x1+ux*seg*(j+.5)+nx*A*s,cy=y1+uy*seg*(j+.5)+ny*A*s,ex=x1+ux*seg*(j+1),ey=y1+uy*seg*(j+1);p+=`Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}`}
    body=`<path d="${p}L${f1(bx)} ${f1(by)}" fill="none" stroke="${col}" stroke-width="${f1(sw)}" stroke-linecap="round" stroke-linejoin="round"/>`}
  else{const da=thumb?'':k==='r'?` stroke-dasharray="${f1(8*u)} ${f1(6*u)}"`:k==='d'?` stroke-dasharray="${f1(2*u)} ${f1(5*u)}"`:'';
    body=`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${col}" stroke-width="${f1(sw)}" stroke-linecap="round"${da}/>`}
  const head=`<path d="M${f1(x2)} ${f1(y2)}L${f1(x2-ux*hl+nx*hw)} ${f1(y2-uy*hl+ny*hw)}L${f1(x2-ux*hl-nx*hw)} ${f1(y2-uy*hl-ny*hw)}Z" fill="${col}"/>`;
  return body+head}

/* ---------- tegning ---------- */
function svg(sc,o={}){
  const T=!!o.thumb,PR=!!o.print,C=pal(),{VW,VH,S,pad,u}=geom(sc,T),X=x=>f1(pad+x*S),Y=y=>f1(pad+y*S),W=f1(sc.w*S),H=f1(sc.h*S),ol=C.outline;
  let s=`<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(o.label||'Banetegning')}" preserveAspectRatio="xMidYMid meet"><rect width="${VW}" height="${VH}" fill="${C.pitch}"/>`;
  /* gressstriper (ikke i miniatyr) */
  if(!T&&!PR){const L=Math.max(sc.w,sc.h),stp=L>60?8:L>30?5:L>15?3:2,vert=sc.h>=sc.w,len=vert?sc.h:sc.w;
    for(let i=0;i*stp<len;i+=2){const a=i*stp,b=Math.min(stp,len-a);s+=vert?`<rect x="${X(0)}" y="${Y(a)}" width="${W}" height="${f1(b*S)}" fill="${C.stripe}"/>`:`<rect x="${X(a)}" y="${Y(0)}" width="${f1(b*S)}" height="${H}" fill="${C.stripe}"/>`}}
  const lo=PR?1:C.lys?(T?.8:.95):T?.55:.75,LS=`stroke="${C.line}" stroke-opacity="${lo}" stroke-width="${f1((T?1.1:PR?3:2)*u)}" fill="none"`;
  s+=`<rect x="${X(0)}" y="${Y(0)}" width="${W}" height="${H}" fill="none" stroke="${C.line}" stroke-opacity="${PR?1:C.lys?.95:T?.6:.75}" stroke-width="${f1((T?1.3:PR?3.5:2.5)*u)}"/>`;
  if(sc.box&&sc.w>=40&&sc.h>=20){const bx=(sc.w-40.3)/2,gx=(sc.w-18.32)/2,bw=f1(40.3*S),bh=f1(16.5*S),gw=f1(18.32*S),gh=f1(5.5*S),dot=T?'':`<circle cx="${X(sc.w/2)}" cy="CY" r="${f1(2.5*u)}" fill="${C.line}" fill-opacity="${lo}"/>`;
    if(sc.box.includes('t'))s+=`<rect x="${X(bx)}" y="${Y(0)}" width="${bw}" height="${bh}" ${LS}/>`+(T?'':`<rect x="${X(gx)}" y="${Y(0)}" width="${gw}" height="${gh}" ${LS}/>`+dot.replace('CY',Y(11)));
    if(sc.box.includes('b'))s+=`<rect x="${X(bx)}" y="${Y(sc.h-16.5)}" width="${bw}" height="${bh}" ${LS}/>`+(T?'':`<rect x="${X(gx)}" y="${Y(sc.h-5.5)}" width="${gw}" height="${gh}" ${LS}/>`+dot.replace('CY',Y(sc.h-11)))}
  /* soner */
  sc.zones.forEach(([x,y,a,b,t,l])=>{const k=t in{y:1,r:1,w:1,b:1}?t:'w',zf=C.zf(k),edge=C.ze(k),fill=zf?`fill="${zf}"`:`fill="${C.zc(k)}" fill-opacity="${k==='w'?.08:.17}"`;
    s+=`<rect x="${X(x)}" y="${Y(y)}" width="${f1(a*S)}" height="${f1(b*S)}" ${fill}${T?'':` stroke="${edge}" stroke-width="${f1(2*u)}" stroke-dasharray="${f1(7*u)} ${f1(5*u)}"`}/>`;
    if(l&&!T)s+=`<text x="${f1(X(x)+8*u)}" y="${f1(Y(y)+18*u)}" fill="${edge}" font-size="${f1(15*u)}" font-family="Barlow,Arial" font-weight="600" paint-order="stroke" stroke="${C.halo}" stroke-width="${f1(3*u)}" stroke-opacity=".6">${esc(l)}</text>`});
  sc.lines.forEach(([a,b,c,e])=>s+=`<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(e)}" stroke="${C.line}" stroke-opacity="${T?.5:.7}" stroke-width="${f1((T?1:2.5)*u)}"${T?'':` stroke-dasharray="${f1(10*u)} ${f1(7*u)}"`}/>`);
  sc.goalLines.forEach(([a,b,c,e])=>s+=`<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(e)}" stroke="${C.accent}" stroke-width="${f1((T?2:5)*u)}" stroke-dasharray="${f1(12*u)} ${f1(8*u)}"/>`);
  sc.circles.forEach(([x,y,r])=>s+=`<circle cx="${X(x)}" cy="${Y(y)}" r="${f1(r*S)}" ${LS}/>`);
  /* mål */
  sc.goals.forEach(g=>{const lw=Math.max(g.len*S,(T?6:14)*u),th=(g.sm?(T?2.6:7):(T?3.2:9))*u,f=g.sm?C.goalSm:C.goal,sw=f1((T?.6:1.5)*u);
    s+=g.o==='h'?`<rect x="${f1(X(g.x)-lw/2)}" y="${f1(Y(g.y)-th/2)}" width="${f1(lw)}" height="${f1(th)}" rx="${f1(2*u)}" fill="${f}" stroke="${ol}" stroke-width="${sw}"/>`:`<rect x="${f1(X(g.x)-th/2)}" y="${f1(Y(g.y)-lw/2)}" width="${f1(th)}" height="${f1(lw)}" rx="${f1(2*u)}" fill="${f}" stroke="${ol}" stroke-width="${sw}"/>`});
  /* kjegler */
  const cs=(T?1.5:1)*u;sc.cones.forEach(([x,y])=>s+=T?`<path d="M${X(x)} ${f1(Y(y)-2.2*u)}l${f1(2*u)} ${f1(3.6*u)}h${f1(-4*u)}z" fill="${C.cone}"/>`:`<path d="M${X(x)} ${f1(Y(y)-8*cs)}l${f1(7*cs)} ${f1(13*cs)}h${f1(-14*cs)}z" fill="${C.cone}" stroke="${ol}" stroke-width="${f1(1.2*u)}" stroke-linejoin="round"/>`);
  /* piler */
  s+=`<g class="arw">`;sc.arrows.forEach(([a,b,c,e,k],i)=>s+=`<g data-a="${i}">${arrowEl(+X(a),+Y(b),+X(c),+Y(e),k,u,C,T)}</g>`);s+=`</g>`;
  if(!T)sc.texts.forEach(([x,y,t])=>s+=`<text x="${X(x)}" y="${Y(y)}" text-anchor="middle" fill="${C.text}" font-size="${f1(15*u)}" font-family="Barlow,Arial" font-weight="600" paint-order="stroke" stroke="${C.halo}" stroke-width="${f1(4*u)}">${esc(t)}</text>`);
  /* spillere og ball (i én gruppe så «reset» kan tone ut/inn) */
  /* spor etter siste pasning (blekner) */
  if(o.ball)s+=`<line class="trl" x1="0" y1="0" x2="0" y2="0" stroke="${C.ball}" stroke-width="${f1(2.2*u)}" stroke-linecap="round" stroke-dasharray="${f1(1*u)} ${f1(6*u)}" opacity="0"/>`;
  const r=pRad(sc,T);s+=`<g class="mov">`;
  /* lys ring rundt ballfører */
  if(o.ball)s+=`<circle class="hl" r="${f1(r+5*u)}" fill="none" stroke="${C.ball}" stroke-width="${f1(2.2*u)}" stroke-opacity=".85" cx="-80" cy="-80" opacity="0"/>`;
  sc.players.forEach((p,i)=>{const c=mk(p.t),lab=T?'':(p.lab||(p.t==='k'?'K':'')),fs=(lab.length>1?11:13)*r/(12*u);
    s+=`<g class="pl" data-i="${i}" data-t="${p.t}" transform="translate(${X(p.x)},${Y(p.y)})">${T||PR?'':`<ellipse cx="${f1(1.5*u)}" cy="${f1(3*u)}" rx="${f1(r)}" ry="${f1(r*.75)}" fill="${C.shadow}"/>`}<circle r="${f1(p.t==='d'?r-(T?.15:.3)*u:r)}" fill="${c[0]}" stroke="${c[2]||ol}" stroke-width="${f1((p.t==='d'?(T?1.1:2.6):(T?.8:2))*u)}"/>${lab?`<text y="${f1(fs*.36*u)}" text-anchor="middle" fill="${c[1]}" font-size="${f1(fs*u)}" font-weight="700" font-family="Barlow,Arial">${esc(lab)}</text>`:''}${o.multi&&p.t==='a'?`<circle class="mb" cx="${f1(r*.85)}" cy="${f1(-r*.8)}" r="${f1(5.5*u)}" fill="${C.ball}" stroke="${ol}" stroke-width="${f1(1.5*u)}"/>`:''}</g>`});
  /* ball: mindre enn spillerne, navy kant og mørk prikk, så den ikke forveksles med hvite jokere */
  if(o.ball)s+=`<g id="ballg" pointer-events="none"><ellipse class="bsh" rx="${f1(5.5*u)}" ry="${f1(3.5*u)}" fill="${C.shadow}" cx="-50" cy="-50"/><circle id="ball" r="${f1(5.5*u)}" fill="${C.ball}" stroke="${ol}" stroke-width="${f1(1.8*u)}" cx="-50" cy="-50"/><circle class="bdot" r="${f1(1.9*u)}" fill="${ol}" cx="-50" cy="-50"/></g>`;
  return {html:s+'</g></svg>',S,pad,u,r};
}
/* miniatyr med cache: nøkkel = id + tilpasset bane/antall */
const thumbCache=new Map();
function thumb(d){const m=M(d),key=d.id+JSON.stringify(m)+(isLys()?'L':'');let h=thumbCache.get(key);
  if(h===undefined){h=svg(scene(d,m),{thumb:1,label:d.n}).html;if(thumbCache.size>600)thumbCache.clear();thumbCache.set(key,h)}return h}

/* liten forklaring til pilene – bruker currentColor, så den passer på lys og mørk bakgrunn */
function legendSVG(){const C={arrow:'currentColor',run:(typeof THEME!=='undefined'&&(THEME.arrowRun||THEME.accent))||'#efc23a'},it=[['p','Pasning'],['r','Løp'],['d','Føring'],['s','Skudd']];
  let x=0,s='';it.forEach(([k,t])=>{s+=arrowEl(x,9,x+30,9,k,.75,C,false)+`<text x="${x+35}" y="13" font-size="12" font-family="Barlow,Arial" fill="currentColor">${t}</text>`;x+=35+t.length*6.6+14});
  return `<svg class="arrowlegend" viewBox="0 0 ${Math.ceil(x)} 18" width="${Math.ceil(x)}" height="18" role="img" aria-label="Forklaring: heltrukken pil er pasning, stiplet er løp, bølget er føring, tykk er skudd">${s}</svg>`}

/* ---------- animasjon («video») ----------
   frames() gir en liste tilstander F[i] = {P:[[x,y]…] spillere i meter, B:[x,y]|null ball, dur: sekunder for overgangen INN til denne,
   hold: pause, cut: tone ut/inn (ny runde), ar: indekser til pilene som utføres}. */
function frames(d,sc){const R=framesRaw(d,sc);try{const F=R.F;for(let k=1;k<F.length;k++){const a=F[k-1],b=F[k];let mp=0,mb=0;const f0=F[k-2]||a,f3=F[k+1]||b;(b.P||[]).forEach((p,j)=>{const q=a.P&&a.P[j];if(!q)return;const p0=f0.P&&f0.P[j]||q,p3=f3.P&&f3.P[j]||p;mp=Math.max(mp,Math.hypot(p[0]-q[0],p[1]-q[1]),.3*Math.hypot(p3[0]-p0[0],p3[1]-p0[1]))});if(a.B&&b.B)mb=Math.hypot(b.B[0]-a.B[0],b.B[1]-a.B[1]);const need=Math.max(mp/3.4,mb/(b.shot?12.5:11));if(need>b.dur)b.dur=+need.toFixed(2)}}catch(_){}try{sepFrames(R.F,sc)}catch(_){}return R}
function sepFrames(F,sc){const g=geom(sc,false),md=1.4*12*g.u/g.S,w=sc.w,h=sc.h,seen=new Set();
  F.forEach(f=>{const P=f.P;if(!P||seen.has(P))return;seen.add(P);const hb=f.B?P.findIndex(p=>Math.abs(p[0]-f.B[0])<.05&&Math.abs(p[1]-f.B[1])<.05):-1;
    for(let it=0;it<4;it++){let mv=0;for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){let dx=P[j][0]-P[i][0],dy=P[j][1]-P[i][1],dd=Math.hypot(dx,dy);if(dd>=md)continue;if(dd<1e-3){dx=((i*7+j*3)%5-2)||1;dy=1;dd=Math.hypot(dx,dy)}const s=(md-dd)/2/dd;P[i][0]-=dx*s;P[i][1]-=dy*s;P[j][0]+=dx*s;P[j][1]+=dy*s;mv=1}
      P.forEach(p=>{p[0]=clamp(p[0],.5,w-.5);p[1]=clamp(p[1],.5,h-.5)});if(!mv)break}
    if(hb>=0&&f.B){f.B[0]=P[hb][0];f.B[1]=P[hb][1]}})}
function framesRaw(d,sc){
  const R=rng(d.id+sc.w+'x'+sc.h+sc.players.length),P0=sc.players.map(p=>[p.x,p.y]),an=d.s?.an,w=sc.w,h=sc.h,cl=(p)=>[clamp(p[0],.5,w-.5),clamp(p[1],.5,h-.5)];
  const F=[];
  if(an==='bev'){const pat=[[0,0],[1,-1],[0,0],[-1,-1],[0,0],[1,1],[0,0],[-1,1]];pat.forEach(o=>F.push({P:P0.map(p=>cl([p[0]+o[0]*1.3,p[1]+o[1]*1.3])),B:null,dur:.45}));return {F,multi:0,noBall:1,loop:'smooth'}}
  /* løpeløype: i par langs kjeglerekkene og tilbake på utsiden (eller over banen og tilbake uten kjegler) */
  if(an==='lop'||(an==='for'&&d.cat==='skf')||(an==='par'&&!sc.players.some(p=>p.t==='d')&&sc.cones.length>=4)){const L=lopFrames(sc);if(L)return L}
  const idx=t=>sc.players.map((p,i)=>p.t===t?i:-1).filter(i=>i>=0);
  const A=idx('a'),J=idx('j'),Dd=idx('d'),K=idx('k'),C=[...A,...J];
  const g0=geom(sc),rM=pRad(sc)/g0.S,gap=Math.max(1,rM*2.8);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),unit=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [dx/l,dy/l]};
  /* skyv spillere fra hverandre (keepere og «låste» står) */
  const sep=(P,lock)=>{for(let it=0;it<6;it++)for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const dd=dist(P[i],P[j]);if(dd>=gap)continue;const [ux,uy]=dd?unit(P[i],P[j]):[1,0],f=(gap-dd)/2,li=lock.has(i)||sc.players[i].t==='k',lj=lock.has(j)||sc.players[j].t==='k';
    if(li&&lj)continue;const fi=lj?2*f:li?0:f,fj=li?2*f:lj?0:f;P[i]=cl([P[i][0]-ux*fi,P[i][1]-uy*fi]);P[j]=cl([P[j][0]+ux*fj,P[j][1]+uy*fj])}};
  if(an==='for'||an==='par'){let cur=P0.map(p=>p.slice());sep(cur,new Set());F.push({P:cur,B:null,dur:.5});const stp=Math.max(1.2,Math.min(w,h)*.13),mg=Math.min(1.5,Math.min(w,h)*.1);
    const dirs=P0.map(()=>R()*Math.PI*2);
    for(let s=0;s<9;s++){const nx=cur.map((p,i)=>{if(sc.players[i].t!=='a')return p.slice();dirs[i]+=(R()-.5)*2.2;const x=p[0]+Math.cos(dirs[i])*stp,y=p[1]+Math.sin(dirs[i])*stp;
        if(x<mg||x>w-mg)dirs[i]=Math.PI-dirs[i];if(y<mg||y>h-mg)dirs[i]=-dirs[i];return [clamp(x,mg,w-mg),clamp(y,mg,h-mg)]});
      if(an==='par'){Dd.forEach((di,k)=>{const ai=A[k%A.length];if(ai==null)return;const [ux,uy]=unit(nx[ai],[w/2,h/2]);nx[di]=cl([nx[ai][0]+ux*gap*1.1,nx[ai][1]+uy*gap*1.1])})}
      sep(nx,new Set());F.push({P:nx,B:null,dur:1});cur=nx}
    return {F,multi:1,noBall:1,spline:1,loop:'cut'}}
  const near=(pos,pt,ex)=>{let bi=-1,bd=1e9;pos.forEach((p,i)=>{if(ex&&ex.includes(i))return;const dd=Math.hypot(p[0]-pt[0],p[1]-pt[1]);if(dd<bd){bd=dd;bi=i}});return [bi,bd]};
  /* keeper flytter seg mot skuddet (forsinket i tegningen) */
  const keeperTo=(P,pt,save)=>K.forEach(i=>{const b=P0[i],gl=sc.goals.find(g=>!g.sm&&Math.abs(g.y-b[1])<4);if(!gl||Math.abs(pt[1]-gl.y)>4)return;const half=Math.max(.3,gl.len/2-.3);P[i]=[clamp(b[0]+(pt[0]-b[0])*(save?1:.6),gl.x-half,gl.x+half),P[i][1]]});
  /* veggspill: spillerne spiller mot vegg/benk-sonen, får ballen tilbake og spiller videre til neste */
  const walls=sc.zones.some(z=>/vegg|benk/i.test(z[5]||''))?sc.zones:[];
  if((an==='vegg'||(walls.length&&!Dd.length&&!sc.arrows.length))&&walls.length&&A.length){
    const wp=(p)=>{let best=null,bd=1e9;walls.forEach(([x,y,a,b])=>{const q=[clamp(p[0],x+.3,x+a-.3),p[1]<y?y:p[1]>y+b?y+b:y+b/2],dd=dist(p,q);if(dd<bd){bd=dd;best=q}});return best};
    let cur=P0.map(p=>p.slice());sep(cur,new Set());const order=A.slice().sort((i,j)=>cur[i][0]-cur[j][0]||cur[i][1]-cur[j][1]);let o=order[0];
    F.push({P:cur,B:cur[o].slice(),dur:.5});F.push({P:cur,B:cur[o].slice(),dur:.5,hold:1});
    for(let s=0;s<Math.min(8,order.length*2);s++){const pt=wp(cur[o]);
      F.push({P:cur,B:pt,dur:clamp(.4+dist(cur[o],pt)/14,.5,1.2),curve:0});
      const nx=cur.map(p=>p.slice()),sh=(R()-.5)*2;nx[o]=cl([cur[o][0]+sh,cur[o][1]]);
      F.push({P:nx,B:nx[o].slice(),dur:clamp(.4+dist(nx[o],pt)/14,.5,1.2),curve:0});F.push({P:nx,B:nx[o].slice(),dur:.25,hold:1});cur=nx;
      if(order.length>1){const n=order[(order.indexOf(o)+1)%order.length];F.push({P:cur,B:cur[n].slice(),dur:clamp(.55+dist(cur[o],cur[n])/15,.7,1.6),curve:(R()-.5)*1.2});F.push({P:cur,B:cur[n].slice(),dur:.25,hold:1});o=n}}
    F.push({P:cur,B:cur[o].slice(),dur:.6,hold:1});return {F,multi:0,loop:'cut',spline:1}}
  /* håndtegnet med piler: løp samles og utføres sammen med neste pasning/føring/skudd */
  if(sc.arrows.length){
    let cur=P0.map(p=>p.slice());const first=sc.arrows.find(a=>a[4]!=='r')||sc.arrows[0];let ball=[first[0],first[1]];const [bi,bd]=near(cur,ball);if(bi>=0&&bd<4)ball=cur[bi].slice();
    F.push({P:cur,B:ball,dur:.5});F.push({P:cur,B:ball,dur:.6,hold:1});let pend=[];
    const apply=(ids)=>{const nx=cur.map(p=>p.slice());let nb=ball.slice();ids.forEach(n=>{const [a,b,c,e,k]=sc.arrows[n];if(k==='r'||k==='d'){const [i]=near(cur,[a,b]);if(i>=0)nx[i]=[c,e];if(k==='d')nb=[c,e]}else nb=[c,e];if(k==='s')keeperTo(nx,[c,e],0)});
      if(ids.some(n=>sc.arrows[n][4]==='p')){const [i,dd]=near(nx,nb);if(i>=0&&dd<3)nb=nx[i].slice()}return [nx,nb]};
    const used=new Set();
    sc.arrows.forEach((ar,n)=>{if(used.has(n))return;if(ar[4]==='r'){pend.push(n);return}const ids=[...pend,n];let [nx,nb]=apply(ids);
      /* pasning til fritt rom: ta med løpet som senere ender ved ballen (spilleren løper på pasningen) */
      if(ar[4]==='p'&&near(nx,nb)[1]>=1){sc.arrows.forEach((q,j)=>{if(j>n&&q[4]==='r'&&!used.has(j)&&Math.hypot(q[2]-nb[0],q[3]-nb[1])<3){used.add(j);ids.push(j)}});[nx,nb]=apply(ids)}
      pend=[];const L=Math.hypot(ar[2]-ar[0],ar[3]-ar[1]);F.push({P:nx,B:nb,dur:ar[4]==='s'?.7:ar[4]==='d'?clamp(.6+L/6,1,2.2):clamp(.6+L/16,.8,1.6),ar:ids,shot:ar[4]==='s',curve:(R()-.5)*1.4});cur=nx;ball=nb;F.push({P:cur,B:ball,dur:ar[4]==='s'?.8:.3,hold:1,ar:ids});
      /* pasning inn i vegg/benk: ballen kommer tilbake til spilleren som skal ha den videre */
      if(ar[4]==='p'&&sc.zones.some(([x,y,a,b,t,l])=>/vegg|benk/i.test(l||'')&&nb[0]>=x-.5&&nb[0]<=x+a+.5&&nb[1]>=y-.5&&nb[1]<=y+b+.5)){const nxt=sc.arrows.find((q,j)=>j>n&&q[4]!=='r'),[ri]=near(cur,nxt?[nxt[0],nxt[1]]:[ar[0],ar[1]]);
        if(ri>=0){ball=cur[ri].slice();F.push({P:cur,B:ball,dur:clamp(.4+Math.hypot(ball[0]-nb[0],ball[1]-nb[1])/14,.5,1.2),ar:ids});F.push({P:cur,B:ball,dur:.25,hold:1,ar:ids})}}});
    if(pend.length){const [nx,nb]=apply(pend);F.push({P:nx,B:nb,dur:1.1,ar:pend});cur=nx;ball=nb}
    F.push({P:cur,B:ball,dur:1.1,hold:1});return {F,multi:0,loop:'cut',spline:1}
  }
  if(!C.length)return {F:[{P:P0,B:null,dur:1}],multi:0,noBall:1};
  /* ---------- generert spill ----------
     Ballfører spiller til den mest åpne medspilleren (fri pasningslinje, helst framover). Mottaker kommer mot ballen,
     de andre angriperne søker rom bort fra forsvarerne, nærmeste forsvarer presser mottaker fra målsiden,
     nummer to dekker pasningslinjen videre, resten forskyver mot ballen. Ved mål: føring og skudd med keeperreaksjon. */
  const top=sc.goals.filter(g=>g.top),tgt=top.length?top[Math.floor(top.length/2)]:null,goalPt=tgt?[tgt.x,0]:null,mid=[w/2,h/2];
  const segD=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1,t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l2,0,1);return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)};
  const edge=i=>{const b=P0[i];return J.includes(i)&&(b[1]<1.5||b[1]>h-1.5||b[0]<1.5||b[0]>w-1.5)};
  const leash=Math.max(2.5,Math.min(w,h)*.22),step=Math.max(1.2,Math.min(w,h)*.09);
  const first=()=>A.length?A.reduce((b,i)=>P0[i][1]>P0[b][1]?i:b,A[0]):C[0];
  const defend=(nx,bp,next)=>{const order=Dd.slice().sort((a,b)=>dist(nx[a],bp)-dist(nx[b],bp)),gs=goalPt||mid,press=Math.max(gap*1.05,1.3);
    order.forEach((i,k)=>{const b=P0[i];
      if(k===0){const [ux,uy]=dist(bp,gs)<.5?[0,-1]:unit(bp,gs);nx[i]=cl([bp[0]+ux*press,bp[1]+uy*press])}
      else if(k===1&&next!=null){const q=nx[next],L=dist(bp,q)||1,t=clamp(2*gap/L,.45,.8);nx[i]=cl([bp[0]+(q[0]-bp[0])*t,bp[1]+(q[1]-bp[1])*t])}
      else nx[i]=cl([b[0]+(bp[0]-mid[0])*.35+(gs[0]-b[0])*.05,b[1]+(bp[1]-mid[1])*.25])});
    K.forEach(i=>{const b=P0[i],gl=sc.goals.find(g=>!g.sm&&Math.abs(g.y-b[1])<4),half=gl?Math.max(.3,gl.len/2-.4):2,dy=bp[1]<b[1]?-1:1;nx[i]=[clamp(b[0]+(bp[0]-b[0])*.2,b[0]-half,b[0]+half),clamp(b[1]+dy*Math.min(1.2,Math.abs(bp[1]-b[1])*.06),.4,h-.4)]})};
  const space=(nx,i,bp)=>{if(edge(i)){const b=P0[i],onY=b[1]<1.5||b[1]>h-1.5;nx[i]=cl(onY?[b[0]+(bp[0]-b[0])*.3,b[1]]:[b[0],b[1]+(bp[1]-b[1])*.3]);return}
    let best=nx[i],bs=-1e9;for(let k=0;k<9;k++){const a=k/8*Math.PI*2,c=k===8?nx[i]:cl([nx[i][0]+Math.cos(a)*step,nx[i][1]+Math.sin(a)*step]);
      let md=1e9;Dd.forEach(j=>md=Math.min(md,dist(c,nx[j])));if(!Dd.length)md=3;let s2=Math.min(md,6)-Math.max(0,dist(c,P0[i])-leash)*2+R()*.8;
      C.forEach(j=>{if(j!==i){const dd=dist(c,nx[j]);if(dd<gap*2)s2-=(gap*2-dd)}});const bd=dist(c,bp);if(bd<gap*2)s2-=2;if(bd>Math.max(w,h)*.7)s2-=1;
      if(s2>bs){bs=s2;best=c}}nx[i]=best};
  let owner=first(),prev=-1,passes=0;
  let cur=P0.map(p=>p.slice());defend(cur,cur[owner],null);sep(cur,new Set([owner]));
  F.push({P:cur,B:cur[owner].slice(),dur:.5});F.push({P:cur,B:cur[owner].slice(),dur:.6,hold:1});
  const reset=()=>{const P=P0.map(p=>p.slice());owner=first();defend(P,P[owner],null);sep(P,new Set([owner]));F.push({P,B:P[owner].slice(),dur:.9,cut:1});F.push({P,B:P[owner].slice(),dur:.5,hold:1});cur=P;prev=-1;passes=0};
  for(let s=0;s<13;s++){const op=cur[owner];
    if(tgt&&A.includes(owner)&&passes>=2&&(dist(op,goalPt)<Math.max(10,h*.45)||passes>=5)){
      /* føring mot mål og skudd */
      const nx=cur.map(p=>p.slice()),[ux,uy]=unit(op,goalPt),cd=Math.min(Math.max(2,dist(op,goalPt)*.3),6);nx[owner]=cl([op[0]+ux*cd,op[1]+uy*cd]);
      C.forEach(i=>{if(i!==owner)space(nx,i,nx[owner])});defend(nx,nx[owner],null);sep(nx,new Set([owner]));F.push({P:nx,B:nx[owner].slice(),dur:clamp(.5+cd/5,.7,1.4)});
      const gx=tgt.x+(R()-.5)*tgt.len*.8,save=K.length>0&&R()<.4;
      const sh=nx.map(p=>p.slice());keeperTo(sh,[gx,0],save);const kp=save?K.map(i=>sh[i]).find(p=>p[1]<h/2):null,bt=kp?[kp[0],kp[1]+.4]:[gx,-.3];
      F.push({P:sh,B:bt,dur:clamp(.35+dist(nx[owner],goalPt)/30,.45,.9),shot:1});F.push({P:sh,B:bt,dur:.9,hold:1});
      reset();continue}
    const cand=C.filter(i=>i!==owner);
    const nx=cur.map(p=>p.slice());
    if(!cand.length){/* alene: før ballen mot mål / i rommet */const g=goalPt||[clamp(op[0]+(R()-.5)*w*.6,1,w-1),clamp(op[1]+(R()-.5)*h*.6,1,h-1)],[ux,uy]=unit(op,g),cd=Math.min(dist(op,g)*.35,Math.max(2,Math.min(w,h)*.25));
      nx[owner]=cl([op[0]+ux*cd+(R()-.5)*1.5,op[1]+uy*cd]);defend(nx,nx[owner],null);sep(nx,new Set([owner]));F.push({P:nx,B:nx[owner].slice(),dur:clamp(.6+cd/5,.8,1.6)});cur=nx;passes++;continue}
    let recv=cand[0],bs=-1e9;cand.forEach(i=>{const q=cur[i];let open=1e9;Dd.forEach(j=>open=Math.min(open,segD(cur[j],op,q)));if(!Dd.length)open=3;
      const s2=Math.min(open,4)-(open<gap?3:0)+(goalPt?clamp((op[1]-q[1])/h*3,-1,2):0)-(dist(op,q)>Math.max(w,h)*.75?1.5:0)-(dist(op,q)<gap*1.5?1:0)-(i===prev?1.2:0)+(A.includes(i)?.6:0)-(J.includes(owner)&&J.includes(i)?1:0)+R()*1.4;if(s2>bs){bs=s2;recv=i}});
    /* mottaker kommer mot ballen og bort fra nærmeste forsvarer */
    const rp=cur[recv];if(edge(recv))space(nx,recv,op);else{const [vx,vy]=unit(rp,op);let nd=null,ndd=1e9;Dd.forEach(j=>{const dd=dist(cur[j],rp);if(dd<ndd){ndd=dd;nd=j}});
      const aw=nd!=null&&ndd<4?unit(cur[nd],rp):[0,0],mv=Math.min(2,dist(rp,op)*.2);nx[recv]=cl([rp[0]+vx*mv+aw[0]*.8,rp[1]+vy*mv+aw[1]*.8])}
    const bp=nx[recv];
    C.forEach(i=>{if(i!==recv)space(nx,i,bp)});
    let next=null,nb=1e9;C.forEach(i=>{if(i!==recv){const dd=dist(nx[i],bp);if(dd<nb){nb=dd;next=i}}});
    defend(nx,bp,next);sep(nx,new Set([recv]));
    const L=dist(op,nx[recv]);F.push({P:nx,B:nx[recv].slice(),dur:clamp(.55+L/15,.75,1.5),curve:(R()-.5)*1.6});F.push({P:nx,B:nx[recv].slice(),dur:.2,hold:1});
    prev=owner;owner=recv;cur=nx;passes++}
  F.push({P:cur,B:cur[owner].slice(),dur:.8,hold:1});
  return {F,multi:0,loop:'cut',spline:1};
}
function lopFrames(sc){
  const w=sc.w,h=sc.h,rows=[],by=new Map();
  sc.cones.forEach(([x,y])=>{const k=Math.round(y*2);if(!by.has(k))by.set(k,[]);by.get(k).push([x,y])});
  by.forEach(c=>{if(c.length>=2){const xs=c.map(p=>p[0]);rows.push({y:c.reduce((s,p)=>s+p[1],0)/c.length,x0:Math.min(...xs),x1:Math.max(...xs),n:[]})}});
  const paths=[],mov=sc.players.map((p,i)=>p.t==='k'?-1:i).filter(i=>i>=0);if(!mov.length)return null;
  const cl=v=>clamp(v,.5,w-.5),clh=v=>clamp(v,.5,h-.5);
  if(rows.length){mov.forEach(i=>{const p=sc.players[i];let r=rows[0];rows.forEach(q=>{if(Math.abs(q.y-p.y)<Math.abs(r.y-p.y))r=q});r.n.push(i)});
    rows.forEach(r=>{const out=r.y<h/2?-1:1,gap=rows.length>1?Math.min(...rows.filter(q=>q!==r).map(q=>Math.abs(q.y-r.y))):h,off=Math.max(.6,Math.min(3,gap*.3,(out<0?r.y:h-r.y)-.5)),
      xs=cl(r.x0-1.5),xe=cl(r.x1+1.5),yb=clh(r.y+out*off),pts=[[xs,r.y],[xe,r.y],[xe,yb],[xs,yb]];
      r.n.forEach((i,j)=>paths[i]={pts,ph:j/Math.max(1,r.n.length)})})}
  else mov.forEach(i=>{const p=sc.players[i],y0=p.y,yt=y0>h/2?Math.min(1.5,h*.1):Math.max(h-1.5,h*.9),x2=cl(p.x+(p.x>w-2?-1.2:1.2));paths[i]={pts:[[p.x,y0],[p.x,yt],[x2,yt],[x2,y0]],ph:0}});
  const at=(pt,f)=>{const P=pt.pts,seg=P.map((a,k)=>{const b=P[(k+1)%P.length];return Math.hypot(b[0]-a[0],b[1]-a[1])}),tot=seg.reduce((a,b)=>a+b,0)||1;let d=((f%1+1)%1)*tot;
    for(let k=0;k<P.length;k++){if(d<=seg[k]||k===P.length-1){const a=P[k],b=P[(k+1)%P.length],t=seg[k]?Math.min(1,d/seg[k]):0;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}d-=seg[k]}};
  const per=Math.max(...paths.filter(Boolean).map(q=>q.pts.reduce((s,a,k,P)=>{const b=P[(k+1)%P.length];return s+Math.hypot(b[0]-a[0],b[1]-a[1])},0))),N=36,cyc=clamp(per/6,4,10),F=[];
  for(let n=0;n<N;n++)F.push({P:sc.players.map((p,i)=>paths[i]?at(paths[i],paths[i].ph+n/N):[p.x,p.y]),B:null,dur:cyc/N});
  return {F,multi:0,noBall:1,spline:1,loop:'smooth'}}
const ease=t=>t<.5?2*t*t:1-((-2*t+2)**2)/2, easeOut=t=>1-(1-t)*(1-t), c01=t=>t<0?0:t>1?1:t;
const cat=(p0,p1,p2,p3,t)=>{const t2=t*t,t3=t2*t;return .5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)};
const fin=v=>Number.isFinite(v)?v:0;
let anim=null;
function stopAnim(){if(anim){anim.play=false;cancelAnimationFrame(anim.raf);anim=null}}
/* pause når fanen er skjult, fortsett når den vises igjen */
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{const A=anim;if(!A||!A.play)return;cancelAnimationFrame(A.raf);if(!document.hidden){A.last=0;A.raf=requestAnimationFrame(A.tick)}});
/* anim-API: toggle(on?), restart(), play, seek(frac), progress()→0..1, step(±1), steps(). fr/i/t er interne, men beholdt. */
function startAnim(host,d,sc,info,autoplay,opts){
  stopAnim();
  let fr;try{fr=frames(d,sc)}catch(e){fr={F:[{P:sc.players.map(p=>[p.x,p.y]),B:null,dur:1}],noBall:1}}
  const S=info.S,pad=info.pad,u=info.u||1,X=x=>pad+x*S,Y=y=>pad+y*S,F=fr.F.map(f=>({...f,dur:Math.max(.05,f.dur||.5)}));
  /* sløyfe: tilbake til start med uttoning (cut) eller myk overgang */
  if(F.length>1)F.push({...F[0],dur:fr.loop==='smooth'?F[1].dur:.9,cut:fr.loop!=='smooth',hold:0,ar:null,shot:0,curve:0});
  const G=[...host.querySelectorAll('.pl')],ball=host.querySelector('#ball'),mov=host.querySelector('.mov'),AR=[...host.querySelectorAll('.arw [data-a]')],hl=host.querySelector('.hl'),trl=host.querySelector('.trl');
  const isD=G.map(g=>g.dataset.t==='d'||g.dataset.t==='k'),still=fr.loop==='smooth'||fr.noBall;
  const bg=host.querySelector('#ballg')||ball,bdot=host.querySelector('.bdot'),bsh=host.querySelector('.bsh');
  if(bg)bg.style.display=fr.noBall?'none':'';
  host.querySelectorAll('.mb').forEach(b=>b.style.display=fr.multi?'':'none');
  /* hvem har ballen i hver tilstand (ballen legges da ved foten) */
  F.forEach(f=>{f.o=-1;if(!f.B)return;let bd=.8;f.P.forEach((p,i)=>{const dd=Math.hypot(p[0]-f.B[0],p[1]-f.B[1]);if(dd<bd&&sc.players[i]?.t!=='k'){bd=dd;f.o=i}})});
  const r=info.r||12*u,off=[r*.6,r*.55],sway=1.6*u;
  const A={fr:F,i:0,t:0,play:false,raf:0,last:0,clock:0,trail:null};
  const setArrows=(b)=>{if(!AR.length)return;AR.forEach(g=>{const n=+g.dataset.a;g.style.opacity=!A.play?'1':b&&b.ar?(b.ar.includes(n)?'1':'.18'):'.35'})};
  const pos=(f,j)=>f.P[j]||[0,0];
  const draw=()=>{if(A.i>F.length-2)A.i=Math.max(0,F.length-2);const i=A.i,a=F[i],b=F[i+1]||a,x=c01(A.t/b.dur),cur=[];
    let op=1,src=null;
    if(b.cut){src=x<.5?a:b;op=ease(Math.abs(1-2*x))}
    const sm=fr.loop==='smooth',f0=i>0?F[i-1]:sm?F[F.length-2]:a,f3=F[i+2]||(sm?F[1]:b),c0=f0&&!a.cut&&!f0.cut?f0:a,c3=f3&&!f3.cut?f3:b;
    G.forEach((g,j)=>{const p=pos(a,j),q=pos(b,j);let px,py;
      if(src)[px,py]=pos(src,j);
      else if(fr.spline){const k=isD[j]?ease(c01((x-.15)/.85)):fr.noBall?x:x*.35+ease(x)*.65,p0=pos(c0,j),p3=pos(c3,j);px=cat(p0[0],p[0],q[0],p3[0],k);py=cat(p0[1],p[1],q[1],p3[1],k)}
      else{const k=isD[j]?ease(c01((x-.15)/.85)):ease(x);px=p[0]+(q[0]-p[0])*k;py=p[1]+(q[1]-p[1])*k}
      let sx=X(fin(px)),sy=Y(fin(py));if(A.play&&!still){sx+=Math.sin(A.clock*2.3+j*1.7)*sway;sy+=Math.cos(A.clock*1.9+j*2.1)*sway*.7}
      cur[j]=[sx,sy]});
    {const md=1.35*r,raw=cur.map(c=>c.slice()),tg=cur.map(c=>c.slice());
      for(let it=0;it<3;it++){let mv=0;for(let i2=0;i2<tg.length;i2++)for(let j2=i2+1;j2<tg.length;j2++){const P1=tg[i2],P2=tg[j2];let dx=P2[0]-P1[0],dy=P2[1]-P1[1],dd=Math.hypot(dx,dy);if(dd>=md)continue;if(dd<.01){dx=1;dy=(i2+j2)%2?1:-1;dd=Math.SQRT2}const k=(md-dd)/2/dd;P1[0]-=dx*k;P1[1]-=dy*k;P2[0]+=dx*k;P2[1]+=dy*k;mv=1}if(!mv)break}
      if(!A.cum||A.cum.length!==F.length){A.cum=[0];for(let k=1;k<F.length;k++)A.cum[k]=A.cum[k-1]+F[k].dur}
      const tot=A.cum[i]+A.t,dt=A.lastTot==null?9:Math.abs(tot-A.lastTot);A.lastTot=tot;
      const snap=dt>.6,mx=7*S*dt;if(!A.offs||A.offs.length!==cur.length)A.offs=cur.map(()=>[0,0]);
      cur.forEach((c,j)=>{const o=A.offs[j],gx=tg[j][0]-raw[j][0],gy=tg[j][1]-raw[j][1];if(snap){o[0]=gx;o[1]=gy}else{const ex=gx-o[0],ey=gy-o[1],el=Math.hypot(ex,ey),f=el>mx?mx/el:1;o[0]+=ex*f;o[1]+=ey*f}c[0]=raw[j][0]+o[0];c[1]=raw[j][1]+o[1]});
      const x0=pad+.3*S,x1=pad+(sc.w-.3)*S,y0=pad+.3*S,y1=pad+(sc.h-.3)*S;cur.forEach(c=>{c[0]=Math.min(x1,Math.max(x0,c[0]));c[1]=Math.min(y1,Math.max(y0,c[1]))})}
    G.forEach((g,j)=>g.setAttribute('transform',`translate(${cur[j][0].toFixed(1)},${cur[j][1].toFixed(1)})`));
    if(mov)mov.style.opacity=op<1?op.toFixed(2):'';
    let ring=null,ringOp=0;
    if(ball&&!fr.noBall){let bx,by;const at=(f)=>f.o>=0&&cur[f.o]?[cur[f.o][0]+off[0],cur[f.o][1]+off[1]]:f.B?[X(f.B[0]),Y(f.B[1])]:null;
      if(src){const pt=at(src);if(pt)[bx,by]=pt;if(src.o>=0){ring=src.o;ringOp=1}A.trail=null}
      else{const pa=at(a),pb=at(b);if(pa&&pb){if(a.o>=0&&a.o===b.o){[bx,by]=pb;ring=b.o;ringOp=1}
        else{const kb=b.shot?easeOut(c01(x/.8)):easeOut(c01((x-.08)/.84)),L=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]),bend=(b.curve||0)*Math.min(L*.08,22*u)*Math.sin(Math.PI*kb),nx=L?-(pb[1]-pa[1])/L:0,ny=L?(pb[0]-pa[0])/L:0;
          bx=pa[0]+(pb[0]-pa[0])*kb+nx*bend;by=pa[1]+(pb[1]-pa[1])*kb+ny*bend;
          if(L>2&&kb>0)A.trail={x1:pa[0],y1:pa[1],x2:bx,y2:by,at:A.clock};
          if(kb>.85&&b.o>=0){ring=b.o;ringOp=(kb-.85)/.15}else if(x<.15&&a.o>=0){ring=a.o;ringOp=1-x/.15}}}
        else if(pa)[bx,by]=pa}
      if(bx!=null&&Number.isFinite(bx)&&Number.isFinite(by)){const X1=bx.toFixed(1),Y1=by.toFixed(1);ball.setAttribute('cx',X1);ball.setAttribute('cy',Y1);if(bdot){bdot.setAttribute('cx',X1);bdot.setAttribute('cy',Y1)}if(bsh){bsh.setAttribute('cx',(bx+1.5*u).toFixed(1));bsh.setAttribute('cy',(by+3*u).toFixed(1))}}}
    if(hl){if(ring!=null&&cur[ring]){hl.setAttribute('cx',cur[ring][0].toFixed(1));hl.setAttribute('cy',cur[ring][1].toFixed(1));hl.setAttribute('opacity',ringOp.toFixed(2))}else hl.setAttribute('opacity','0')}
    if(trl){const T=A.trail;let o=0;if(T){o=T.at===A.clock?.6:.6*Math.max(0,1-(A.clock-T.at)/1.6);trl.setAttribute('x1',T.x1.toFixed(1));trl.setAttribute('y1',T.y1.toFixed(1));trl.setAttribute('x2',T.x2.toFixed(1));trl.setAttribute('y2',T.y2.toFixed(1))}trl.setAttribute('opacity',o.toFixed(2))}
    setArrows(b)};
  const tick=ts=>{if(anim!==A||!A.play)return;if(!host.isConnected){stopAnim();return}
    const dt=Math.min(.05,(ts-(A.last||ts))/1000)*(+st.speed||1);A.last=ts;A.clock+=dt;
    if(F.length>1){A.t+=dt;let n=0;while(A.t>=F[A.i+1].dur&&n++<200){A.t-=F[A.i+1].dur;A.i++;if(A.i>=F.length-1)A.i=0}}
    draw();A.raf=requestAnimationFrame(tick)};
  A.tick=tick;
  A.toggle=on=>{const want=on===undefined?!A.play:!!on;cancelAnimationFrame(A.raf);A.play=want&&anim===A&&F.length>1;A.last=0;if(A.play&&!document.hidden)A.raf=requestAnimationFrame(tick);
    draw();const pb=opts&&opts.playBtn,b=pb?(typeof pb==='string'?$(pb):pb):$('play');if(b){b.textContent=A.play?'❚❚ Pause':'▶ Spill av';b.setAttribute('aria-pressed',A.play)}};
  A.restart=()=>{A.i=0;A.t=0;A.last=0;A.trail=null;draw()};
  /* tidslinje */
  const total=()=>{let s=0;for(let k=1;k<F.length;k++)s+=F[k].dur;return s||1};
  A.progress=()=>{if(F.length<2)return 0;let s=0;for(let k=1;k<=A.i;k++)s+=F[k].dur;return c01((s+Math.min(A.t,F[A.i+1].dur))/total())};
  A.seek=frac=>{if(F.length<2)return;let t=c01(+frac||0)*total();A.trail=null;for(let k=1;k<F.length;k++){if(t<F[k].dur||k===F.length-1){A.i=k-1;A.t=Math.min(t,F[k].dur);break}t-=F[k].dur}A.last=0;draw()};
  /* steg = hver handling (pasning, løp, føring, skudd, ny runde); step går til sluttstillingen for neste/forrige handling */
  const keys=[0];for(let k=1;k<F.length-1;k++)if(!F[k].hold&&(F[k+1]?.hold||F[k+1]?.cut||!fr.spline||fr.noBall))keys.push(k);
  A.steps=()=>keys.length;
  A.step=dir=>{if(F.length<2)return;A.trail=null;const at=A.i+(A.t>.001?.5:0);let k;
    if(dir>0){k=keys.find(v=>v>at+.001);if(k==null)k=0}else{const lst=keys.filter(v=>v<at-.001);k=lst.length?lst[lst.length-1]:keys[keys.length-1]}
    A.i=Math.min(k,F.length-2);A.t=0;draw()};
  anim=A;draw();
  const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  A.toggle(!!(autoplay&&!reduce&&F.length>1));
  return A;
}
