/* theme.js – farger til banetegningene. Eier: agent 1 (farger).
   engine.js henter alle farger fra THEME og MK. Hold fargene i samsvar med :root i theme.css.

   To varianter: mørk (standard) og lys («Sollys», <html data-theme="lys">).
   THEME og MK har «getters»: THEME.pitch osv. gir alltid riktig verdi for gjeldende tema,
   så engine.js trenger ikke gjøre noe spesielt – bare les THEME/MK hver gang det tegnes (pal() gjør det).
   Ved temabytte tømmes miniatyr-cachen og lister/dagkort tegnes på nytt (se nederst).

   Spillere (begrunnelse):
   - Angrep  = lys gul fylt sirkel med mørk navy kant.
   - Forsvar = dyp klubbrød fylt sirkel med HVIT kant. Rødtonen er gjort mørkere enn før (#c8363a → #b3283d),
     slik at gul/rød skilles på lyshet også ved rød/grønn-fargeblindhet (simulert deuteranopi 3,4:1, protanopi 4,7:1).
     Den hvite kanten skiller forsvar fra gresset og er et ekstra kjennetegn utover farge (lys kant vs mørk kant).
   - Joker   = hvit med navy kant.  Keeper = lys lilla med navy kant + «K» (blå/gul-aksen bevares ved fargeblindhet).
   - Trener  = navy med lys kant. */
const THEME_MORK={
  pitch:'#2a5a40',      // gress
  stripe:'#2f6347',     // annenhver klippestripe (synlig, men rolig)
  line:'#f2f5f0',       // kritt-hvite banelinjer (brukes med opacity .7–.8)
  accent:'#efc23a',     // gul aksent: mållinjer o.l. (= --ac)
  cone:'#f07a2a',       // kjegler (oransje, litt dypere enn gul så de ikke forveksles med angripere)
  outline:'#13233f',    // mørk navy kant rundt spillere, mål, kjegler, ball
  ball:'#ffffff',
  shadow:'rgba(0,0,0,.32)', // skygge under spillere/ball (engine bruker i dag outline med opacity .3)
  zone:{y:'#efc23a',r:'#b3283d',w:'#ffffff',b:'#5b8fe0'},
  arrow:'#ffffff',      // pasning (heltrukken) og føring (bølget)
  arrowRun:'#efc23a',   // løp uten ball (stiplet) og skudd (tykk)
  text:'#ffffff',       // tekst på banen
  textHalo:'#2a5a40',   // stroke bak tekst (= pitch)
  goal:'#ffffff',       // store mål
  goalSmall:'#efc23a',  // småmål
  zoneFill:{y:'rgba(239,194,58,.14)',r:'rgba(179,40,61,.22)',w:'rgba(255,255,255,.07)',b:'rgba(91,143,224,.18)'},
  zoneEdge:{y:'#efc23a',r:'#f08a8c',w:'rgba(255,255,255,.7)',b:'#9dbdf0'}
};
/* Lys/sollys: lysere, friskere gress som ikke blir en tung, mørk flate på lys side. Linjer og kanter like. */
const THEME_LYS={
  pitch:'#3b7f54',
  stripe:'#428a5c',
  textHalo:'#3b7f54',
  shadow:'rgba(0,20,10,.30)',
  zoneFill:{y:'rgba(239,194,58,.18)',r:'rgba(179,40,61,.24)',w:'rgba(255,255,255,.10)',b:'rgba(91,143,224,.22)'}
};
/* MK[type] = [fyll, tekst, kant]. */
const MK_MORK={
  a:['#efc23a','#13233f','#13233f'], // angrep: gul, navy tekst/kant
  d:['#b3283d','#ffffff','#ffffff'], // forsvar: dyp klubbrød, hvit tekst og HVIT kant
  j:['#f4f6f9','#13233f','#13233f'], // joker: hvit
  k:['#b9a6e8','#13233f','#13233f'], // keeper: lys lilla + «K»
  t:['#13233f','#ffffff','#c9d3e3']  // trener: navy med lys kant
};
const MK_LYS={};

function themeMode(){try{return document.documentElement.dataset.theme==='lys'?'lys':'mork'}catch(e){return 'mork'}}
function themed(base,lys){const o={};
  Object.keys(base).forEach(k=>Object.defineProperty(o,k,{enumerable:true,get(){return themeMode()==='lys'&&k in lys?lys[k]:base[k]}}));
  return Object.freeze(o)}
const THEME=themed(THEME_MORK,THEME_LYS);
const MK=themed(MK_MORK,MK_LYS);

/* Temabytte: tøm miniatyr-cachen (engine.js) og tegn lister/dagkort på nytt. Detaljen tegnes av setTheme() i core.js. */
try{new MutationObserver(()=>{try{
  if(typeof thumbCache!=='undefined'&&thumbCache.clear)thumbCache.clear();
  if(typeof st==='undefined')return;
  if((st.view==='lib'||st.pick)&&typeof renderListKeep==='function')renderListKeep();
  if(st.view==='plan'&&typeof renderDay==='function')renderDay();
}catch(e){}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})}catch(e){}
