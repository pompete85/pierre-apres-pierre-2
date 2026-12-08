/* Ma petite maison — la maison : pièces, meubles, boutique (V89).
   Règle unique : chaque meuble a une taille réelle (cm) -> largeur à l'écran = cm × échelle de la pièce à cette profondeur.
   Une seule fonction (clampPos) garde tout dans la pièce. Rien d'autre ne touche aux positions. */
(()=>{
'use strict';
const P=window.PPP,$=P.$,state=P.state,IT=P.IT,SC=P.SC,save=()=>P.save(),toast=m=>P.toast(m),money=P.money;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const uid=()=>Math.random().toString(36).slice(2,9);
let cur='dehors', sel=null, group='maison', drag=null;
const world=$('world'), sceneEl=$('scene'), tools=$('tools');

/* ---------- géométrie ---------- */
const byId=id=>state.items.find(o=>o.id===id);
const inScene=s=>state.items.filter(o=>o.s===s);
function depthScale(S,y){const t=clamp((y-S.y1)/((S.y2-S.y1)||1),0,1);return S.s0+(S.s1-S.s0)*t}
function dims(o,k){ // largeur et hauteur en % de la scène
  const S=SC[o.s],I=IT[o.e];
  const cm=I.by==='h'?I.cm*I.iw/I.ih:I.cm;
  const yy=o.on&&byId(o.on)&&IT[byId(o.on).e].plat?eff(o).y:o.y;
  const sc=I.t==='wall'?(S.s0+S.s1)/2:depthScale(S,yy);
  const w=cm*sc*(k??(o.k||1)), h=w*(I.ih/I.iw)*(S.bw/S.bh);
  return {w,h};
}
function perchHalf(h,o){ // demi-largeur du dessus où le CENTRE de l'objet peut se poser pour qu'il reste entièrement dessus
  const dh=dims(h),ds=dims(o),inset=IT[h.e].inset??.1;
  return Math.max(0,dh.w/2-dh.w*inset-ds.w/2);
}
function eff(o){ // position réelle (un objet posé sur un meuble suit son meuble)
  if(o.on){const h=byId(o.on);if(h&&h.s===o.s&&!h.on){const e=eff(h);if(IT[h.e].plat)return{x:e.x+(o.dx||0),y:e.y+(o.dy||0)};const d=dims(h);return{x:e.x+(o.dx||0),y:e.y-d.h*IT[h.e].surf}}o.on=null}
  return{x:o.x,y:o.y};
}
function clampPos(o){ // LA seule règle : tout reste dans la pièce, rien n'est coupé
  const S=SC[o.s],I=IT[o.e];
  o.k=clamp(o.k||1,.6,I.plat?2.4:I.g==='terrasse'?2:1.5);
  for(let i=0;i<30;i++){
    const d=dims(o);
    const top=I.t==='wall'?S.wallTop:S.top;
    const yMin=I.t==='wall'?top+d.h:(I.t==='rug'?S.y1:Math.max(S.y1,top+d.h));
    const yMax=I.t==='wall'?S.y1-1.5:S.y2;
    if(d.w<=S.x2-S.x1&&yMin<=yMax){o.x=clamp(o.x,S.x1+d.w/2,S.x2-d.w/2);o.y=clamp(o.y,yMin,yMax);return}
    o.k*=.95;
  }
}
const zOf=o=>{const I=IT[o.e];if(o.on){const h=byId(o.on);if(h&&IT[h.e].plat)return 100+Math.round(eff(o).y*10);return h?zOf(h)+5:100}return I.t==='rug'?20+Math.round(o.y):I.t==='wall'?60:100+Math.round(o.y*10)};

/* ---------- affichage ---------- */
function place(n,o){
  const d=dims(o),e=eff(o);
  n.style.width=d.w+'%';n.style.left=e.x+'%';n.style.top=e.y+'%';n.style.zIndex=zOf(o);
  n.style.transform='translate(-50%,-100%)'+(o.f?' scaleX(-1)':'');
}
function drawAll(){
  const S=SC[cur];
  $('bg').src='assets/bg/'+S.bg+'.webp';sceneEl.style.aspectRatio=S.bw+' / '+S.bh;
  world.innerHTML='';
  inScene(cur).forEach(o=>{const n=document.createElement('img');n.className='obj'+(o.id===sel?' sel':'');n.src='assets/items/'+o.e+'.webp';n.alt=IT[o.e].n;n.draggable=false;n.dataset.id=o.id;world.appendChild(n);place(n,o)});
  document.querySelectorAll('#places button').forEach(b=>b.classList.toggle('on',b.dataset.s===cur));
  showTools();
}
function refresh(){ // repositionne sans tout reconstruire
  world.querySelectorAll('.obj').forEach(n=>{const o=byId(n.dataset.id);if(o)place(n,o)});showTools();
}
function showTools(){
  const o=sel&&byId(sel);if(!o||o.s!==cur){tools.hidden=true;return}
  const d=dims(o),e=eff(o);tools.hidden=false;
  const r=sceneEl.getBoundingClientRect();
  tools.style.left=clamp(e.x,12,88)+'%';
  tools.style.top=Math.max(9,e.y-d.h-1)+'%';
  void r;
}
function select(id){sel=id;world.querySelectorAll('.obj').forEach(n=>n.classList.toggle('sel',n.dataset.id===id));showTools()}

/* ---------- pose d'un nouvel objet ---------- */
const boxOf=o=>{const d=dims(o),e=eff(o);return{x:e.x,y:e.y,w:d.w}};
function freeSpot(o){ // cherche une place libre : d'abord devant, puis plus au fond
  const S=SC[o.s],t=IT[o.e].t,rows=t==='wall'?[o.y]:[.85,.55,.25].map(f=>S.y1+(S.y2-S.y1)*f);
  const others=inScene(o.s).filter(q=>q!==o&&!q.on&&IT[q.e].t===t&&t!=='rug');
  let best={x:50,y:rows[0]},bs=1e9;
  for(const y of rows){
    o.y=y;const d=dims(o),lo=S.x1+d.w/2,hi=S.x2-d.w/2,mid=(lo+hi)/2;
    for(let s=0;s<=60;s++){
      for(const sg of s?[-1,1]:[1]){
        const x=clamp(mid+sg*s*(hi-lo)/60,lo,hi);let score=0;
        for(const q of others){const b=boxOf(q),ov=(d.w+b.w)/2-Math.abs(x-b.x);if(ov>0&&Math.abs(y-b.y)<(S.y2-S.y1)*.3)score+=ov}
        if(score<bs){bs=score;best={x,y};if(score===0)return best}
      }
    }
  }
  return best;
}
function spawn(o){
  const S=SC[o.s],I=IT[o.e];o.k=1;o.on=null;o.f=0;
  if(I.t==='small'){ // sur un meuble libre s'il y en a un
    const hosts=inScene(o.s).filter(h=>IT[h.e].surf>0&&!h.on);
    for(const h of hosts){const r=perchHalf(h,o),ds=dims(o),taken=inScene(o.s).filter(q=>q.on===h.id);
      for(const f of [0,-1,1,-.5,.5]){const dx=f*r;if(!taken.some(q=>Math.abs((q.dx||0)-dx)<ds.w*.9)){o.on=h.id;o.dx=dx;o.x=h.x+dx;o.y=h.y;return}}}
  }
  if(I.t==='wall'){o.y=S.wallTop+(S.y1-S.wallTop)*.5+dims(o).h/2;o.x=50;clampPos(o);o.x=freeSpot(o).x;clampPos(o);return}
  if(I.t==='rug'){o.x=50;o.y=S.y1+(S.y2-S.y1)*.6;clampPos(o);return}
  o.x=50;o.y=S.y1+(S.y2-S.y1)*.85;clampPos(o);const p=freeSpot(o);o.x=p.x;o.y=p.y;clampPos(o);
}
function resolvePerch(o){ // objet lâché au-dessus d'un meuble (petits objets) ou d'une terrasse (tout) : il se pose dessus
  const I=IT[o.e];o.on=null;o.dy=0;
  if(I.t==='wall'||I.t==='rug')return;
  let best=null;
  if(I.t==='small'){
    for(const h of inScene(o.s)){
      if(h===o||!IT[h.e].surf||h.on)continue;
      const d=dims(h),e=eff(h);
      if(Math.abs(o.x-e.x)<=d.w/2+.5&&o.y>=e.y-d.h&&o.y<=e.y+3&&(!best||e.y>eff(best).y))best=h;
    }
    if(best){const e=eff(best),r=perchHalf(best,o);o.on=best.id;o.dx=clamp(o.x-e.x,-r,r);return}
  }
  for(const h of inScene(o.s)){
    if(h===o||!IT[h.e].plat||h.on)continue;
    const d=dims(h),e=eff(h);
    if(Math.abs(o.x-e.x)<=d.w/2&&o.y>=e.y-d.h-3&&o.y<=e.y+3)best=h;
  }
  if(best){const e=eff(best);o.on=best.id;o.dx=o.x-e.x;o.dy=o.y-e.y}
}
function keepRiders(h){ // si on déplace une terrasse/un meuble, ce qui est dessus ne doit jamais sortir de la pièce
  const S=SC[h.s];
  for(const q of inScene(h.s)){
    if(q.on!==h.id)continue;
    const e=eff(q),d=dims(q),lo=S.x1+d.w/2,hi=S.x2-d.w/2;
    if(e.x<lo)h.x+=lo-e.x;else if(e.x>hi)h.x-=e.x-hi;
  }
}

/* ---------- boutique ---------- */
const priceOf=P.priceOf,balance=P.balance;
let affordable=false;
function renderShop(){
  document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.g===group)));
  const kb=$('kitBox');kb.hidden=group!=='noel';
  if(group==='noel')kb.innerHTML=state.kit
    ?'<b>✅ Kit Noël débloqué</b><span>Ses 8 décorations sont gratuites : pose-les où tu veux.</span>'
    :`<b>🎄 Kit Noël — 8 décorations</b><span>Grand sapin, cadeaux, bonhomme de neige, traîneau, calendrier de l’Avent, guirlande lumineuse, lanterne, ours en peluche.</span><small class="kitnote">Après ton paiement sur PayPal, reviens ici : ton kit se débloque. Si ce n’est pas le cas, saisis le code que tu as reçu.</small><span class="kitrow"><b class="kp">${money(CONFIG.kitPrice)} €</b><button id="kitBuy">Obtenir le kit (PayPal)</button><input id="kitCode" placeholder="J’ai un code" autocomplete="off" maxlength="20"><button id="kitOk">Valider</button></span>`;
  $('shopItems').innerHTML=ITEMS.filter(i=>i.g===group&&(!affordable||i.kit||i.c<=balance())).sort((a,b)=>(a.kit||0)-(b.kit||0)||a.c-b.c).map(i=>{
    const locked=i.kit&&!state.kit;
    const price=i.kit?(state.kit?'Inclus':'🔒 Dans le kit'):money(i.c)+' €';
    const dis=locked||(!i.kit&&balance()<i.c);
    return `<div class="prod${locked?' locked':''}"><div class="th"><img loading="lazy" src="assets/items/${i.id}.webp" alt=""></div><b>${i.n}</b><span class="pr">${price}</span><button data-b="${i.id}" ${dis?'disabled':''}>${i.kit?'Poser':'Acheter'}</button></div>`}).join('');
}
function buy(id){
  const I=IT[id];if(!I||balance()<priceOf(id)||(I.kit&&!state.kit))return;
  const outdoorItem=I.g==='jardin'||I.g==='terrasse';let to=cur;
  if(outdoorItem&&SC[cur].indoor&&I.t!=='small')to='jardin';   // les petits pots et lanternes peuvent aussi décorer l'intérieur
  if(!outdoorItem&&I.g!=='noel'&&!SC[cur].indoor&&I.t!=='small')to='salon';   // vases, lampes, livres : aussi sur une table de jardin
  const o={id:uid(),e:id,s:to,x:50,y:90,k:1,f:0,on:null};
  state.items.push(o);spawn(o);
  go(to);select(o.id);save();P.update&&P.update();
  toast('« '+I.n+' » posé — glisse-le où tu veux.');
}
function remove(id){const i=state.items.findIndex(o=>o.id===id);if(i<0)return;state.items.forEach(q=>{if(q.on===id){const e=eff(q);q.on=null;q.x=e.x;q.y=e.y}});state.items.splice(i,1);sel=null;save();drawAll();P.update&&P.update()}

/* ---------- kit de Noël et contribution ---------- */
function payKit(){ // même formulaire que le bouton « Acheter » PayPal, ouvert dans un nouvel onglet
  if(CONFIG.kitButtonId){
    const f=document.createElement('form');f.method='post';f.action='https://www.paypal.com/cgi-bin/webscr';f.target='_blank';f.style.display='none';
    [['cmd','_s-xclick'],['hosted_button_id',CONFIG.kitButtonId],['currency_code','EUR']].forEach(([n,v])=>{const i=document.createElement('input');i.type='hidden';i.name=n;i.value=v;f.appendChild(i)});
    document.body.appendChild(f);f.submit();setTimeout(()=>f.remove(),1500);
  }else if(CONFIG.kitUrl)window.open(CONFIG.kitUrl,'_blank','noopener');
  else toast('Le lien de paiement du kit arrive bientôt.');
}
function unlockKit(raw){
  const h=hashCode(raw);
  if(!raw||!CONFIG.kitCodes.includes(h)){toast('Ce code ne fonctionne pas. Vérifie-le et réessaie.');return false}
  state.kit=true;save();P.update&&P.update();toast('Kit Noël débloqué, merci pour ton soutien ! 🎄');return true;
}
$('kitBox').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='kitCode')unlockKit(e.target.value)});
$('kitBox').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='kitBuy')payKit();
  if(b.id==='kitOk')unlockKit($('kitCode').value);
});
$('donate').href=CONFIG.donateUrl;
(function(){ // retour de paiement : l'adresse contient ?kit=CODE -> déblocage automatique, puis on nettoie l'adresse
  try{const u=new URL(location.href),c=u.searchParams.get('kit');
    if(c){u.searchParams.delete('kit');history.replaceState(null,'',u.pathname+(u.search||'')+u.hash);
      setTimeout(()=>{if(unlockKit(c)){group='noel';openShop();renderShop()}},300)}}catch(e){}
})();

/* ---------- navigation ---------- */
function go(id){if(!SC[id])return;cur=id;state.scene=id;if(sel&&byId(sel)?.s!==id)sel=null;drawAll();P.onScene&&P.onScene(id);save()}
function openShop(){$('shop').hidden=false;$('shopToggle').setAttribute('aria-expanded','true');$('shopToggle').textContent='🛍️ Fermer la boutique ▴'}
$('places').innerHTML=SCENES.map(s=>`<button data-s="${s.id}">${s.emoji} ${s.label}</button>`).join('');
$('places').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.s)});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){group=b.dataset.g;renderShop()}});
$('shopItems').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(b)buy(b.dataset.b)});
$('shopToggle').addEventListener('click',()=>{const open=$('shop').hidden;if(open){openShop();renderShop()}else{$('shop').hidden=true;$('shopToggle').setAttribute('aria-expanded','false');$('shopToggle').textContent='🛍️ Ouvrir la boutique ▾'}});
$('shopAff').addEventListener('change',e=>{affordable=e.target.checked;renderShop()});

/* ---------- boutons de l'objet choisi ---------- */
tools.addEventListener('pointerdown',e=>e.stopPropagation());
tools.addEventListener('click',e=>{
  const b=e.target.closest('button');const o=sel&&byId(sel);if(!b||!o)return;
  if(b.dataset.k==='x')return remove(o.id);
  if(b.dataset.k==='f')o.f=o.f?0:1;
  if(b.dataset.k==='+')o.k=(o.k||1)*1.12;
  if(b.dataset.k==='-')o.k=(o.k||1)/1.12;
  const e0=eff(o);if(o.on){o.on=null;o.x=e0.x;o.y=e0.y}
  clampPos(o);resolvePerch(o);
  inScene(o.s).forEach(q=>{if(q.on===o.id&&!IT[o.e].plat){const r=perchHalf(o,q);q.dx=clamp(q.dx||0,-r,r)}});
  refresh();save();
});

/* ---------- toucher seulement ce qui est visible (pas le vide autour d'un parasol) ---------- */
const maskCache={};
function mask(I){if(!maskCache[I.id]){const bin=atob(I.mb),bits=new Uint8Array(I.mw*I.mh);for(let k=0;k<bits.length;k++)bits[k]=(bin.charCodeAt(k>>3)>>(7-(k&7)))&1;maskCache[I.id]=bits}return maskCache[I.id]}
function solidAt(n,x,y){
  const o=byId(n.dataset.id),I=o&&IT[o.e];if(!I||!I.mb)return !!o;
  const r=n.getBoundingClientRect();let u=(x-r.left)/r.width;const v=(y-r.top)/r.height;if(o.f)u=1-u;
  const m=mask(I),cx=Math.floor(clamp(u,0,.999)*I.mw),cy=Math.floor(clamp(v,0,.999)*I.mh);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const px=cx+dx,py=cy+dy;if(px>=0&&py>=0&&px<I.mw&&py<I.mh&&m[py*I.mw+px])return true}
  return false;
}
const hitAt=(x,y)=>document.elementsFromPoint(x,y).find(n=>n.classList&&n.classList.contains('obj')&&solidAt(n,x,y))||null;

/* ---------- glisser libre ---------- */
world.addEventListener('pointerdown',e=>{
  const n=hitAt(e.clientX,e.clientY);
  if(!n){sel=null;select(null);return}
  const o=byId(n.dataset.id);if(!o)return;
  select(o.id);const p=eff(o),r=world.getBoundingClientRect();
  drag={o,n,sx:e.clientX,sy:e.clientY,ox:p.x,oy:p.y,r,moved:false,id:e.pointerId};
  try{n.setPointerCapture(e.pointerId)}catch(_){}
  e.preventDefault();
});
window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=(e.clientX-drag.sx)/drag.r.width*100,dy=(e.clientY-drag.sy)/drag.r.height*100,o=drag.o;
  if(!drag.moved){if(Math.hypot(dx,dy)<.6)return;drag.moved=true;o.on=null;drag.n.classList.add('dragging')}
  o.x=drag.ox+dx;o.y=drag.oy+dy;clampPos(o);keepRiders(o);refresh();
});
function endDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  const{o,n,moved}=drag;n.classList.remove('dragging');drag=null;
  if(moved){resolvePerch(o);clampPos(o);keepRiders(o);refresh();save()}
}
window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
window.addEventListener('keydown',e=>{if((e.key==='Delete'||e.key==='Backspace')&&sel&&document.activeElement===document.body){e.preventDefault();remove(sel)}});
window.addEventListener('resize',showTools);

/* ---------- reprise automatique d'une ancienne sauvegarde (V27 … V88) ---------- */
function convertOld(list){
  const out=[];let dropped=0;
  for(const it of list){
    if(!IT[it.e]){dropped++;continue}        // objet qui n'existe plus : il est remboursé automatiquement
    const indoor=IT[it.e].g==='maison';
    let s=it.s&&SC[it.s]?it.s:(indoor?'salon':'dehors');
    if(indoor&&!SC[s].indoor)s='salon';
    if(!indoor&&IT[it.e].g!=='noel'&&SC[s].indoor&&IT[it.e].t!=='small')s='jardin';
    const o={id:uid(),e:it.e,s,x:+it.x||50,y:+it.y||90,k:1,f:it.m?1:0,on:null};
    clampPos(o);out.push(o);
  }
  state.items=out;
  for(const S of SCENES){ // éviter les piles : on redistribue les meubles qui se chevauchent
    const placed=[];
    for(const o of inScene(S.id)){
      if(IT[o.e].t==='floor'){const b=boxOf(o);if(placed.some(q=>{const c=boxOf(q);return Math.abs(b.x-c.x)<Math.min(b.w,c.w)*.45&&Math.abs(b.y-c.y)<3})){const p=freeSpot(o);o.x=p.x;o.y=p.y;clampPos(o)}}
      placed.push(o);
    }
  }
  return{kept:out.length,dropped};
}

/* ---------- démarrage ---------- */
if(Array.isArray(state.oldItems)){P.convertInfo=convertOld(state.oldItems);delete state.oldItems;save()}
state.items=state.items.filter(o=>o&&IT[o.e]&&SC[o.s]&&typeof o.id==='string');
state.items.forEach(o=>{o.k=+o.k||1;clampPos(o)});
cur=SC[state.scene]?state.scene:'dehors';
P.house={go,renderShop,buy,select,drawAll,payKit,unlockKit,dims,eff,clampPos,hitAt,openShop};
P.go=go;P.unlockKit=unlockKit;
drawAll();P.onScene&&P.onScene(cur);
})();
