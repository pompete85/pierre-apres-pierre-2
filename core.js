/* Ma petite maison — noyau : données, sauvegarde (avec copies de secours), reprise des anciennes versions, calcul des économies et des pierres. */
(()=>{
'use strict';
const P=window.PPP={};
const $=P.$=id=>document.getElementById(id);
const p2=P.p2=n=>String(n).padStart(2,'0');
P.IT=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
P.SC=Object.fromEntries(SCENES.map(s=>[s.id,s]));
P.KEY='pierreApresPierreV6';      // nouvelle clé : l'ancienne (V5) n'est jamais modifiée
P.OLDKEY='pierreApresPierreV5';
const B1=P.KEY+'_backup',B2=P.KEY+'_backup2';
P.today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
P.dn=s=>{const a=s.split('-').map(Number);return Date.UTC(a[0],a[1]-1,a[2])/864e5};
P.dayKey=x=>new Date(x*864e5).toISOString().slice(0,10);
P.money=n=>Number(n||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
let tt=0;P.toast=m=>{const e=$('toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),4200)};

/* ---------- état ---------- */
const DEFAULT=()=>({format:'V6',items:[],gone:[],start:'',perDay:20,price:12,log:{},daily:{},events:[],rewards:[],smoked:0,cravings:0,trigger:'',lastLog:'',scene:'dehors',kit:false,sosRecent:[],r19:'',r21:''});
const state=P.state=DEFAULT();
const KEEP=['start','perDay','price','log','daily','events','gone','rewards','smoked','cravings','trigger','lastLog','scene','kit','sosRecent','r19','r21'];

function validSaveData(d){
  return !!d&&typeof d==='object'&&!Array.isArray(d)
    &&(d.items===undefined||Array.isArray(d.items))
    &&(d.log===undefined||(!!d.log&&typeof d.log==='object'&&!Array.isArray(d.log)))
    &&(d.gone===undefined||Array.isArray(d.gone))
    &&(d.events===undefined||Array.isArray(d.events))
    &&(d.perDay===undefined||(Number.isFinite(+d.perDay)&&+d.perDay>=0&&+d.perDay<=200))
    &&(d.price===undefined||(Number.isFinite(+d.price)&&+d.price>=0&&+d.price<=100))
    &&(!d.start||!isNaN(Date.parse(d.start)));
}
const parse=raw=>{try{const d=JSON.parse(raw);return validSaveData(d)?d:null}catch(e){return null}};
const readValid=k=>{try{return parse(localStorage.getItem(k))}catch(e){return null}};
P.parseSave=parse;
function normalize(d){ // d peut venir de la V6, de la V88 ou de la V27 (même fond, formats de meubles différents)
  const s=DEFAULT();
  KEEP.forEach(k=>{if(d[k]!==undefined)s[k]=d[k]});
  s.perDay=Math.max(1,Math.min(200,Math.round(+s.perDay)||20));
  s.price=Math.max(0,Math.min(100,+s.price||12));
  s.gone=[...new Set((Array.isArray(s.gone)?s.gone:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<6))];
  s.events=(Array.isArray(s.events)?s.events:[]).filter(e=>e&&Number.isFinite(+e.t)&&(e.k==='cig'||e.k==='envie')).map(e=>({t:+e.t,k:e.k,id:String(e.id||Math.random().toString(36).slice(2,9))}));
  s.rewards=(Array.isArray(s.rewards)?s.rewards:[]).filter(r=>r&&typeof r.n==='string'&&Number.isFinite(+r.c)).map(r=>({n:r.n.slice(0,40),c:Math.round(+r.c),done:!!r.done}));
  if(!s.log||typeof s.log!=='object')s.log={};if(!s.daily||typeof s.daily!=='object')s.daily={};
  s.kit=!!s.kit;s.sosRecent=Array.isArray(s.sosRecent)?s.sosRecent.filter(Number.isInteger):[];
  const items=Array.isArray(d.items)?d.items.filter(o=>o&&typeof o.e==='string'):[];
  if(d.format==='V6'){s.items=items;if(Array.isArray(d.oldItems)&&d.oldItems.length)s.oldItems=d.oldItems}
  else s.oldItems=items;   // anciennes versions : conversion faite par la maison
  return s;
}
P.normalize=normalize;
function apply(d){const s=normalize(d);Object.keys(state).forEach(k=>delete state[k]);Object.assign(state,s)}

/* ---------- sauvegarde ---------- */
P.blocked=false;P.recovered=false;P.migrated=false;
function keepBackup(raw){if(!parse(raw))return;try{const b1=localStorage.getItem(B1);if(parse(b1))localStorage.setItem(B2,b1);localStorage.setItem(B1,raw)}catch(e){}}
P.keepBackup=keepBackup;
P.frozen=false; // pendant un import / une restauration : on ne réécrit rien avant le rechargement
P.save=()=>{
  if(P.frozen)return;
  const msg=$('saveStatus');
  if(P.blocked){if(msg)msg.textContent='Sauvegarde suspendue : les anciennes données sont illisibles. Importe une sauvegarde valide pour reprendre.';return}
  try{
    const old=localStorage.getItem(P.KEY);if(old)keepBackup(old);
    state._version='V89';state._savedAt=new Date().toISOString();state.format='V6';
    state.items.forEach(o=>{o.c=P.priceOf(o.e)});
    const raw=JSON.stringify(state);localStorage.setItem(P.KEY,raw);
    if(!parse(localStorage.getItem(P.KEY)))throw Error('vérification impossible');
    if(msg)msg.textContent='Sauvegarde vérifiée sur cet appareil. Deux copies précédentes sont conservées.';
  }catch(e){if(msg)msg.textContent='La sauvegarde locale a échoué. Libère de l’espace ou exporte tes données dès que possible.'}
};
window.addEventListener('pagehide',P.save);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')P.save()});
P.restorePreviousSave=()=>{
  let c=null;try{c=localStorage.getItem(B1);if(!parse(c)){c=localStorage.getItem(B2);if(!parse(c))c=null}}catch(e){}
  if(!c){P.toast('Aucune ancienne sauvegarde valide à restaurer.');return false}
  if(!confirm('Restaurer la dernière sauvegarde automatique ? La progression actuelle sera remplacée.'))return true;
  try{const cur=localStorage.getItem(P.KEY);if(parse(cur))keepBackup(cur);localStorage.setItem(P.KEY,c);if(!parse(localStorage.getItem(P.KEY)))throw Error('vérification impossible');P.frozen=true;location.reload();return true}
  catch(e){P.toast('La restauration a échoué. Les fichiers de sauvegarde n’ont pas été supprimés.');return true}
};
P.exportData=()=>{
  try{
    if(P.blocked){P.toast('Les données actuelles sont illisibles. Importe une sauvegarde valide avant de faire un nouvel export.');return}
    state.items.forEach(o=>{o.c=P.priceOf(o.e)});
    const b=new Blob([JSON.stringify(state)],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(b);a.download='ma-petite-maison-'+P.today()+'.json';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);P.toast('Copie de tes données téléchargée. Garde ce fichier en lieu sûr.');
    try{const k='pierreApresPierreBackup',o=JSON.parse(localStorage.getItem(k))||{};o.last=Date.now();localStorage.setItem(k,JSON.stringify(o))}catch(e){}
    P.afterExport&&P.afterExport();
  }catch(e){P.toast('Sauvegarde impossible sur ce navigateur.')}
};
P.importFile=file=>{
  if(!file)return;
  if(file.size>10*1024*1024){P.toast('Fichier trop volumineux : limite de 10 Mo.');return}
  const r=new FileReader();
  r.onload=()=>{
    try{
      const d=JSON.parse(r.result);
      if(!validSaveData(d)||!Array.isArray(d.items)||typeof d.log!=='object'||!d.log)throw 0;
      const old=localStorage.getItem(P.KEY);if(parse(old))keepBackup(old);
      const s=normalize(d);s.format='V6';
      if(s.oldItems){s.items=[];}
      localStorage.setItem(P.KEY,JSON.stringify(Object.assign(s,{oldItems:s.oldItems})));
      if(!parse(localStorage.getItem(P.KEY)))throw 0;
      P.blocked=false;P.frozen=true;location.reload();
    }catch(x){P.toast('Ce fichier ne semble pas être une sauvegarde valide. Tes anciennes données sont conservées.')}
  };
  r.onerror=()=>P.toast('Impossible de lire ce fichier.');
  r.readAsText(file);
};

/* ---------- chargement : V6, puis copies de secours, puis reprise de la V5 (V27…V88) ---------- */
(function load(){
  let raw=null;try{raw=localStorage.getItem(P.KEY)}catch(e){}
  if(raw){
    const d=parse(raw);
    if(d){apply(d);return}
    const b=readValid(B1)||readValid(B2);
    if(b){apply(b);P.recovered=true;return}
    P.blocked=true;return;
  }
  const b=readValid(B1)||readValid(B2);
  if(b){apply(b);P.recovered=true;return}
  let old=null;try{old=parse(localStorage.getItem(P.OLDKEY))}catch(e){}
  if(old){apply(old);P.migrated=true}
})();
if(!state.start)state.start=P.today();
for(let d=P.dn(state.start),end=P.dn(P.today());d<end;d++){const k=P.dayKey(d);if(state.log[k]===undefined)state.log[k]=0}  // les jours passés sans note sont comptés sans cigarette

/* ---------- économies et pierres ---------- */
P.priceOf=id=>{const I=P.IT[id];return I?(I.kit?0:I.c):0};
P.cntCigOn=day=>state.events.filter(e=>{if(e.k!=='cig')return false;const d=new Date(e.t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())===day}).length;
P.dayNo=()=>Math.max(1,P.dn(P.today())-P.dn(state.start)+1);
P.earned=()=>{
  let t=0;const n=P.dn(P.today()),div=Math.max(1,state.perDay||20);
  for(let d=P.dn(state.start);d<=n;d++){
    const k=P.dayKey(d),L=state.log[k];
    if(L!==undefined)t+=Math.max(0,state.perDay-L)/div*state.price;
    else if(k===P.today()){const h=new Date().getHours()+new Date().getMinutes()/60,part=Math.min(1,Math.max(0,(h-7)/16));t+=Math.max(0,state.perDay*part-P.cntCigOn(k))/div*state.price}
  }
  return Math.round(t*100)/100;
};
P.spent=()=>state.items.reduce((s,o)=>s+P.priceOf(o.e),0)+state.rewards.filter(r=>r.done).reduce((s,r)=>s+r.c,0);
P.balance=()=>Math.round((P.earned()-P.spent())*100)/100;
P.STONE_AT=[3,10,25,45,70,100];P.STONE_MAX=100;
P.cleanScore=()=>{let c=0;const pd=state.perDay;for(const d of Object.keys(state.log).sort()){if(d<state.start)continue;const n=state.log[d];if(n===0)c++;else if(n<=Math.floor(pd/2))c+=.5;else if(n>=pd)c=Math.max(0,c-1);c=Math.min(P.STONE_MAX,c)}return c};
P.credit=()=>P.STONE_AT.filter(x=>x<=P.cleanScore()).length;
P.nextIn=()=>{const t=P.STONE_AT.find(x=>x>P.cleanScore());return t?Math.ceil(t-P.cleanScore()):0};
})();
