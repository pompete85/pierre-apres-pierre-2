/* Ma petite maison — suivi : compteur en direct, bilan du soir, pierres, SOS, récompenses, sauvegarde. */
(()=>{
'use strict';
const P=window.PPP,$=P.$,state=P.state,toast=m=>P.toast(m),money=P.money,p2=P.p2,today=P.today,save=()=>P.save();
const WAKE_FROM=7,WAKE_TO=23,WAKE_H=WAKE_TO-WAKE_FROM;
const STONES=['ENVIE','STRESS','HABITUDE','MANQUE','TENSION','PEUR'];
const fr1=n=>Number(n).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
const dayOf=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const sod=day=>{const a=day.split('-').map(Number);return new Date(a[0],a[1]-1,a[2]).getTime()};
const evOn=day=>state.events.filter(e=>dayOf(e.t)===day).sort((a,b)=>a.t-b.t);
const cnt=(day,k)=>evOn(day).filter(e=>e.k===k).length;
const hhmm=ts=>{const d=new Date(ts);return p2(d.getHours())+':'+p2(d.getMinutes())};
const plural=(n,s,p)=>n>1?p:s;
const pick=a=>a[Math.floor(Math.random()*a.length)];
function dur(ms,sec){const s=Math.max(0,Math.floor(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;if(d>0)return d+' j '+h+' h '+p2(m)+' min';if(h>0)return h+' h '+p2(m)+' min'+(sec?' '+p2(x)+' s':'');return m+' min'+(sec?' '+p2(x)+' s':'')}
function shortDur(ms){const s=Math.max(0,Math.floor(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?d+' j '+h+' h':h?h+' h '+p2(m):m+' min'}

/* ---------- calculs du compteur ---------- */
function lastCig(){
  let t=0,kind='start';
  state.events.forEach(e=>{if(e.k==='cig'&&e.t>t){t=e.t;kind='event'}});
  Object.keys(state.log).forEach(d=>{if(state.log[d]>0&&!cnt(d,'cig')){const e=Math.min(sod(d)+12*36e5,Date.now());if(e>t){t=e;kind='day:'+d}}});
  if(!t){t=sod(state.start);kind='start'}
  return{t,kind};
}
const expectedBy=(day,now)=>state.perDay*Math.min(WAKE_H,Math.max(0,(now-sod(day))/36e5-WAKE_FROM))/WAKE_H;
const validated=day=>state.log[day]!==undefined;
const avoidedOn=(day,now)=>validated(day)?Math.max(0,state.perDay-state.log[day]):Math.max(0,expectedBy(day,now)-cnt(day,'cig'));
function totalAvoided(now){let t=0;const td=today();Object.keys(state.log).forEach(d=>{if(d>=state.start&&d<td)t+=Math.max(0,state.perDay-state.log[d])});return t+avoidedOn(td,now)}
function streak(){const k=P.dayKey;let c=0,d=P.dn(today());if(state.log[k(d)]===undefined)d--;else if(state.log[k(d)]>0)return 0;while(d>=P.dn(state.start)&&state.log[k(d)]===0){c++;d--}return c}
function hourData(day){const cig=Array(24).fill(0),cr=Array(24).fill(0);evOn(day).forEach(e=>{const h=new Date(e.t).getHours();(e.k==='cig'?cig:cr)[h]++});return{cig,cr}}
function hoursHTML(day,now){
  const D=hourData(day),nh=day===today()?new Date(now).getHours():24;
  return Array.from({length:24},(_,h)=>{
    const c=D.cig[h],r=D.cr[h],cls=(c?'smoked':h>nh?'future':'ok')+(h===nh?' now':'')+(r?' crav':''),lab=c?'🚬'+(c>1?c:''):(r?'🌿':'');
    const txt=h+' h–'+(h+1)+' h : '+c+' cigarette'+plural(c,'','s')+(r?', '+r+' envie'+plural(r,'','s')+' traversée'+plural(r,'','s'):'');
    return '<i class="hr '+cls+'" title="'+txt+'" aria-label="'+txt+'">'+lab+'</i>';
  }).join('');
}

/* ---------- petits effets de joie sur la scène ---------- */
function fx(list,n){
  const L=$('fxLayer');if(!L)return;
  for(let i=0;i<n;i++){const s=document.createElement('span');s.className='fx';s.textContent=list[i%list.length];s.style.left=(25+Math.random()*50)+'%';s.style.top=(55+Math.random()*25)+'%';s.style.animationDelay=(i*.12)+'s';L.appendChild(s);setTimeout(()=>s.remove(),2300)}
}

/* ---------- mise à jour générale (économies, pierres, objectif, boutique) ---------- */
function refreshHeader(){
  const b=money(P.balance());$('savings').textContent=b;$('savings2').textContent=b;$('day').textContent=P.dayNo();
  const sub=$('v30sub');if(sub)sub.textContent='Cagnotte : '+b+' euros';
}
function goal(){
  const b=P.balance(),nx=ITEMS.filter(i=>!i.kit&&i.c>b).sort((x,y)=>x.c-y.c)[0];
  $('goalLine').textContent=nx?'🎯 Prochain objectif : '+nx.n+' ('+nx.c+' €) — il te manque '+money(nx.c-b)+' €.':'🎯 Tu peux tout acheter, bravo !';
}
function update(){
  const al=P.credit();
  while(state.gone.length>al)state.gone.pop();
  const l=6-state.gone.length,s=P.cleanScore(),ready=al-state.gone.length,r=P.nextIn();
  $('wallText').textContent=l===0?'Le passage est ouvert ❤️':l+' pierre'+(l>1?'s':'')+' à retirer.';
  $('stonePile').textContent='🪨 Pierres récupérées : '+state.gone.length;
  $('progressFill').style.width=(s/P.STONE_MAX*100)+'%';
  const lbl=l===0?'Le mur est entièrement ouvert. Quel chemin parcouru !':ready>0?'Une pierre est prête : retire-la du mur ! 🪨':'Encore '+r+' jour'+(r>1?'s':'')+' sans tabac pour la prochaine pierre ('+(6-l)+'/6 retirées).';
  $('progressLabel').textContent=lbl;$('v30goal').textContent='Objectif : '+lbl;
  document.querySelectorAll('#stoneLayer .stone').forEach((b,i)=>b.classList.toggle('gone',state.gone.includes(i)));
  refreshHeader();goal();rwRender();
  P.house&&P.house.renderShop();
  save();
}
P.update=update;

/* ---------- pierres du mur (visibles devant la maison) ---------- */
$('stoneLayer').innerHTML=STONES.map((n,i)=>'<button type="button" class="stone" data-i="'+i+'" aria-label="Retirer la pierre '+n.toLowerCase()+'" style="top:'+(44.3+5.75*i)+'%">'+n+'</button>').join('');
$('stoneLayer').addEventListener('click',e=>{
  const b=e.target.closest('.stone');if(!b)return;const i=+b.dataset.i;
  if(state.gone.includes(i))return;
  if(state.gone.length>=P.credit()){toast('Encore '+P.nextIn()+' point(s) pour la prochaine pierre. Les journées non renseignées sont comptées automatiquement comme sans cigarette ; tu peux corriger un jour si besoin.');return}
  state.gone.push(i);b.classList.add('gone');toast('Une pierre de moins ! 💪');fx(['🪨','✨','💪'],5);update();
});
P.onScene=id=>{$('stoneLayer').hidden=id!=='dehors'};

/* ---------- compteur en direct ---------- */
let rk='';
function renderAll(){
  const now=Date.now(),day=today(),nh=new Date(now).getHours(),D=hourData(day);
  $('hours').innerHTML=hoursHTML(day,now);
  const rows=[];
  for(let h=0;h<=nh;h++){
    const waking=h>=WAKE_FROM&&h<WAKE_TO;if(!waking&&!D.cig[h]&&!D.cr[h])continue;
    const frac=h===nh?new Date(now).getMinutes()/60:1,av=waking?Math.max(0,state.perDay/WAKE_H*frac-D.cig[h]):0;
    rows.push('<div class="hrow"><span><b>'+h+' h – '+(h+1)+' h</b></span><span>'+(D.cig[h]?'🚬 '+D.cig[h]+' cigarette'+plural(D.cig[h],'','s'):'✅ sans fumer')+(D.cr[h]?' · 🌿 '+D.cr[h]:'')+'</span><span>+'+fr1(av)+' évitée'+plural(av,'','s')+'</span><span>+'+money(av/Math.max(1,state.perDay)*state.price)+' €</span></div>');
  }
  $('hourRows').innerHTML=rows.length?rows.join(''):'<p class="tiny">Le détail apparaîtra au fil des heures.</p>';
  const all=state.events.filter(e=>e.k==='cig').sort((a,b)=>a.t-b.t),ev=evOn(day);
  $('evtList').innerHTML=ev.length?ev.map(e=>{
    let sub='';
    if(e.k==='cig'){const i=all.findIndex(x=>x.id===e.id&&x.t===e.t);if(i>0)sub='<small>après '+dur(e.t-all[i-1].t)+' sans fumer</small>'}else sub='<small>bravo, tu as traversé cette envie</small>';
    return '<div class="evrow"><time>'+hhmm(e.t)+'</time><span class="tx">'+(e.k==='cig'?'🚬 Cigarette':'🌿 Envie traversée')+sub+'</span><button type="button" data-del="'+e.id+'" aria-label="Supprimer">🗑️</button></div>';
  }).join(''):'<p class="tiny">Rien de noté pour l’instant aujourd’hui. Quand une cigarette ou une envie arrive, touche le bouton correspondant.</p>';
  $('cCig').textContent=cnt(day,'cig');$('cCrav').textContent=cnt(day,'envie');$('cCigSub').textContent='ta moyenne d’avant : '+state.perDay+' par jour';
  $('btnUndo').disabled=!state.events.length;
}
function tickLive(){
  const now=Date.now(),day=today(),lc=lastCig(),el=now-lc.t;
  $('cSince').textContent=dur(el,true);$('sinceHdr').textContent=shortDur(el);
  let sub;
  if(lc.kind==='event'){const d=dayOf(lc.t);sub='dernière cigarette notée '+(d===day?'à '+hhmm(lc.t):'le '+new Date(lc.t).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+' à '+hhmm(lc.t))}
  else if(lc.kind.indexOf('day:')===0)sub='depuis ta dernière journée avec cigarettes ('+new Date(lc.kind.slice(4)+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+')';
  else sub='depuis le début de ton arrêt';
  $('cSinceSub').textContent=sub;
  const pd=Math.max(1,state.perDay),av=avoidedOn(day,now),ex=expectedBy(day,now),v=validated(day);
  $('cAvoid').textContent=fr1(av);$('cAvoidSub').textContent=v?'bilan du jour validé ✅':'sur '+fr1(ex)+' « habituelles » à cette heure';
  $('cMoney').textContent=money(av/pd*state.price)+' €';$('cMoneySub').textContent=v?'déjà ajouté à tes économies':'ajouté à ton bilan du soir';
  $('cStreak').textContent=streak()+' j';
  const ta=totalAvoided(now);$('cTotal').textContent=Math.round(ta);$('cTotalSub').textContent='cigarettes évitées · '+money(ta/pd*state.price)+' € de côté';
  $('eveNudge').hidden=!(new Date(now).getHours()>=19&&!v);
  const k=day+'|'+new Date(now).getHours()+'|'+state.events.length+'|'+v;if(k!==rk){rk=k;renderAll()}
  if(!document.hidden&&Math.floor(now/5000)!==tickLive.last){tickLive.last=Math.floor(now/5000);refreshHeader();goal();}
}
function bump(day){
  let ch=false;
  if(validated(day)){const c=cnt(day,'cig');if(c>state.log[day]){state.log[day]=c;ch=true}if(state.daily[day]){state.daily[day].smoked=state.log[day];const k=cnt(day,'envie');if(k>(state.daily[day].cravings||0))state.daily[day].cravings=k}}
  if(ch)update();
}
function addEvent(kind,ts){
  const e={t:ts,k:kind,id:Date.now().toString(36)+Math.random().toString(36).slice(2,5)};
  state.events.push(e);bump(dayOf(ts));save();rk='';update();tickLive();syncBilan(false);return e;
}
const CIG_MSG=['Noté, merci de l’avoir écrit. Une cigarette ne gâche pas ta journée : la prochaine heure sans fumer compte aussi. 💛','C’est noté. Tu n’as rien perdu : ta maison, tes objets et tes économies restent. On continue doucement. 🌿','Merci d’être honnête avec toi-même, c’est ça qui fait avancer. 💛'];
$('btnCig').addEventListener('click',()=>{addEvent('cig',Date.now());$('cMsg').textContent=pick(CIG_MSG);toast('Merci de l’avoir noté. 💛');fx(['💛'],3)});
$('btnEnvie').addEventListener('click',()=>{addEvent('envie',Date.now());const n=cnt(today(),'envie');$('cMsg').textContent='Bravo, envie traversée ! 🌿 '+(n>1?'C’est la numéro '+n+' aujourd’hui.':'La première d’aujourd’hui.');toast('Une envie de plus traversée ! 💪');fx(['🌿','✨','💪','🌟'],6)});
$('btnUndo').addEventListener('click',()=>{if(!state.events.length)return;const e=state.events.pop();save();rk='';update();tickLive();syncBilan(false);$('cMsg').textContent='Dernier ajout annulé ('+(e.k==='cig'?'cigarette':'envie')+' de '+hhmm(e.t)+').'});
$('evtList').addEventListener('click',ev=>{const b=ev.target.closest('[data-del]');if(!b)return;const i=state.events.findIndex(x=>x.id===b.dataset.del);if(i>=0){state.events.splice(i,1);save();rk='';update();tickLive();syncBilan(false)}});
$('evAdd').addEventListener('click',()=>{
  const v=$('evTime').value;if(!v){toast('Choisis d’abord une heure.');return}
  const a=v.split(':').map(Number),ts=sod(today())+a[0]*36e5+a[1]*6e4;
  if(ts>Date.now()){toast('Choisis une heure déjà passée.');return}
  addEvent($('evKind').value,ts);$('cMsg').textContent='Ajouté à '+v+'.';
});
$('goBilan').addEventListener('click',()=>{$('economies').scrollIntoView({behavior:'smooth',block:'start'})});

/* ---------- bilan du soir ---------- */
const TRIGGERS=['Stress','Pause','Café','Repas','Apéro','Ennui','Fatigue','Habitude'];
$('chips').innerHTML=TRIGGERS.map(t=>'<button type="button" data-chip="'+t+'">'+t+'</button>').join('');
function chipState(){const v=$('trigger').value.toLowerCase();$('chips').querySelectorAll('[data-chip]').forEach(b=>b.classList.toggle('on',v.indexOf(b.dataset.chip.toLowerCase())>=0))}
$('chips').addEventListener('click',e=>{const b=e.target.closest('[data-chip]');if(!b)return;const parts=$('trigger').value.split(/[,;]\s*/).map(s=>s.trim()).filter(Boolean),i=parts.findIndex(s=>s.toLowerCase()===b.dataset.chip.toLowerCase());if(i>=0)parts.splice(i,1);else parts.push(b.dataset.chip);$('trigger').value=parts.join(', ');chipState()});
$('trigger').addEventListener('input',chipState);
document.querySelectorAll('[data-stp]').forEach(b=>b.addEventListener('click',()=>{const i=$(b.dataset.stp);i.value=Math.max(0,(parseInt(i.value)||0)+(+b.dataset.d));preview()}));
['smoked','cravings'].forEach(id=>$(id).addEventListener('input',preview));
function preview(){
  const n=Math.max(0,parseInt($('smoked').value)||0),pd=state.perDay,av=Math.max(0,pd-n);
  $('evePreview').innerHTML='<span>🚭 <b>'+av+'</b> évitée'+plural(av,'','s')+' sur '+pd+'</span><span>🪙 <b>+'+money(av/pd*state.price)+' €</b></span>'+(n===0?'<span>🪨 <b>+1 jour</b> vers la prochaine pierre</span>':'');
}
function syncBilan(force){
  const day=$('logDate').value||today(),d=state.daily[day],evc=cnt(day,'cig'),evk=cnt(day,'envie'),has=evOn(day).length>0;
  const typing=document.activeElement&&['smoked','cravings','trigger'].indexOf(document.activeElement.id)>=0;
  if(force||!typing){let s,c;if(d){s=Math.max(d.smoked??0,evc);c=Math.max(d.cravings??0,evk)}else{s=evc;c=evk}$('smoked').value=s;$('cravings').value=c;if(d)$('trigger').value=d.trigger||''}
  const nice=new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  $('eveState').textContent=d?'✅ Le bilan du '+nice+' est déjà validé. Tu peux le modifier si besoin.':has?'📝 Pré-rempli avec ce que tu as noté dans ton compteur : '+evc+' cigarette'+plural(evc,'','s')+', '+evk+' envie'+plural(evk,'','s')+' traversée'+plural(evk,'','s')+'. Tu peux corriger.':'Dis-moi simplement comment s’est passée ta journée. 🌿';
  chipState();preview();
}
$('logDate').max=today();$('logDate').value=today();$('logDate').addEventListener('change',()=>syncBilan(true));
const TIPS=['Demain, repère l’heure où l’envie est la plus forte : tu pourras la préparer à l’avance.','Demain, un grand verre d’eau dès qu’une envie monte : ça aide vraiment.','Demain est une page blanche. Un pas à la fois suffit.','Note chaque envie traversée : tu verras à quel point tu en traverses !','Ce soir, tu peux être fier·e d’avoir pris ce moment pour toi.'];
function bilanText(n,pd,av,gain,back,canRemove){
  if(n===0)return{tone:'good',emoji:'🌟',title:pick(['Journée sans tabac, bravo !','Une journée 100 % sans cigarette !','Quelle belle journée !']),text:'Tu as évité '+av+' cigarette'+plural(av,'','s')+' et mis '+gain+' € de côté.'+(canRemove>0?' Une pierre peut maintenant être retirée du mur.':''),say:'Une belle journée ! 💪'};
  const stone=back?' '+(back>1?back+' pierres reviennent':'Une pierre revient')+' sur le mur, mais ta maison, tes objets et tes économies restent.':' Ta maison, tes objets et tes économies restent.';
  if(n<pd/2)return{tone:'soft',emoji:'🌱',title:pick(['Une belle avancée !','Tu as bien tenu aujourd’hui','Ça compte vraiment']),text:'Tu as évité '+av+' cigarette'+plural(av,'','s')+' sur '+pd+' : +'+gain+' €.'+stone,say:'Beau travail ! 🌱'};
  if(n<pd)return{tone:'warm',emoji:'🌤️',title:pick(['Une journée à ton rythme','Un pas de plus, même partiel','Tu avances, doucement']),text:av+' cigarette'+plural(av,'','s')+' évitée'+plural(av,'','s')+' sur '+pd+' : +'+gain+' €.'+stone,say:'On continue doucement. ❤️'};
  return{tone:'hug',emoji:'💛',title:pick(['Une journée difficile, et tu es là','Merci de ta franchise','Demain, on reprend ensemble']),text:'Venir faire ton bilan, c’est déjà prendre soin de toi.'+stone,say:'On reprend doucement. ❤️'};
}
$('saveLog').addEventListener('click',()=>{
  const day=$('logDate').value||today();
  if(day>today()||day<state.start){toast('Choisis un jour entre ta date de départ et aujourd’hui.');return}
  const n=Math.max(0,parseInt($('smoked').value)||0),pd=state.perDay,before=state.gone.length,cr=Math.max(0,parseInt($('cravings').value)||0);
  state.smoked=n;state.cravings=cr;state.trigger=$('trigger').value.trim();state.log[day]=n;
  state.daily[day]={smoked:n,cravings:cr,trigger:state.trigger,validatedAt:Date.now()};
  const av=Math.max(0,pd-n),gain=money(av/pd*state.price);
  update();
  const back=Math.max(0,before-state.gone.length),canRemove=Math.max(0,P.credit()-state.gone.length),r=bilanText(n,pd,av,gain,back,canRemove),st=streak(),has=evOn(day).length>0;
  $('recap').hidden=false;
  $('recap').innerHTML='<div class="recap-card '+r.tone+'"><div class="recap-emoji">'+r.emoji+'</div><h4>'+r.title+'</h4><p>'+r.text+'</p><div class="recap-tiles"><div><b>'+av+'</b><small>évitée'+plural(av,'','s')+'</small></div><div><b>+'+gain+' €</b><small>de côté</small></div><div><b>'+cr+'</b><small>envie'+plural(cr,'','s')+' traversée'+plural(cr,'','s')+'</small></div>'+(st>0?'<div><b>'+st+'</b><small>jour'+plural(st,'','s')+' d’affilée</small></div>':'<div><b>'+Math.round(totalAvoided(Date.now()))+'</b><small>évitées depuis le départ</small></div>')+'</div>'+(has?'<div class="tiny">Ta journée, heure par heure</div><div class="hours mini">'+hoursHTML(day,Date.now())+'</div>':'')+'<p class="recap-tip">🌙 '+pick(TIPS)+'</p></div>';
  setTimeout(()=>$('recap').scrollIntoView({behavior:'smooth',block:'nearest'}),60);
  state.lastLog='Dernier bilan : '+n+' cigarette'+plural(n,'','s')+', '+cr+' envie'+plural(cr,'','s')+' traversée'+plural(cr,'','s')+'.';
  $('lastLog').textContent=state.lastLog;$('logMsg').textContent='';
  if(n===0)fx(['🌟','✨','🎉','💚'],8);else fx(['💛','🌱'],4);
  renderHistory();rk='';tickLive();syncBilan(true);toast(r.title);save();
});
function renderHistory(){
  const box=$('history'),prev=box.querySelector('details'),wasOpen=prev?prev.open:false;box.replaceChildren();
  const rows=Object.keys(state.log||{}).sort().reverse().slice(0,7);
  const det=document.createElement('details');det.className='histfold';det.open=wasOpen;
  const sum=document.createElement('summary');sum.textContent='📅 Mes derniers jours'+(rows.length?' ('+rows.length+')':'');det.appendChild(sum);box.appendChild(det);
  if(!rows.length){const empty=document.createElement('p');empty.className='tiny';empty.textContent='Tes bilans enregistrés apparaîtront ici.';det.appendChild(empty);return}
  for(const d of rows){
    const v=state.daily[d]||{smoked:state.log[d]},n=v.smoked??state.log[d],pd=state.perDay,av=Math.max(0,pd-n),cr=v.cravings;
    const row=document.createElement('div');row.className='history-entry';
    const em=document.createElement('span');em.className='he-emoji';em.textContent=n===0?'🌟':n<pd/2?'🌱':n<pd?'🌤️':'💛';row.appendChild(em);
    const main=document.createElement('div');main.className='he-main';
    const date=document.createElement('strong');date.textContent=new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});main.appendChild(date);
    const detail=document.createElement('div');detail.className='tiny';
    detail.textContent=n+' cigarette'+(n>1?'s':'')+' · '+av+' évitée'+(av>1?'s':'')+' · +'+money(av/Math.max(1,pd)*state.price)+' €'+(typeof cr==='number'?' · '+cr+' envie'+(cr>1?'s':'')+' traversée'+(cr>1?'s':''):'')+(v.trigger?' · Déclencheur : '+v.trigger:'');
    main.appendChild(detail);row.appendChild(main);det.appendChild(row);
  }
}

/* ---------- SOS ---------- */
const SOS_MSGS=["Cette envie va passer, comme une vague. Reste là, je suis avec toi. 🌊","Tu n’as pas besoin de tenir toute ta vie, juste les prochaines minutes. 💪","Chaque envie traversée sans fumer compte déjà comme une victoire. 🏆","Bois un grand verre d’eau, ça aide vraiment. 💧","Tu es capable de traverser ça, une respiration à la fois. 🌿","Une envie ne dure que quelques minutes. Regarde ta maison : tu l’as construite. 🏡","Tu as déjà tenu jusqu’ici, bravo, vraiment. 👏","Change de pièce, bouge un peu : l’envie va se calmer. 🚶","Pense à ce que tu t’offriras avec tes économies. 🛋️","Tu fais ça pour toi, et c’est précieux. ❤️","Un petit pas à la fois, c’est comme ça que les murs tombent. 🧱","Croque une pomme ou mâche un chewing-gum : ça occupe la bouche. 🍎","Même si ça tire fort maintenant, ça va redescendre. 🌤️","Écris ou appelle quelqu’un : une minute de partage peut suffire. 💬","On n’est pas obligé de traverser ça sans soutien : Tabac Info Service, 39 89. 📞","Chaque jour sans tabac, ton souffle te dit merci. 🫁","Observe ton envie comme un nuage qui passe. ☁️","Tu as plus de force que tu ne le crois. ✨","Occupe tes mains : étire-toi, range, dessine. 🙌","Pense à la prochaine pierre que tu vas retirer. 🪨","Rester là, c’est déjà un acte de courage. 🌟","Une envie traversée, c’est un muscle qui se renforce. 💪","Si ça glisse un jour, ta maison reste debout. Aujourd’hui, tu peux tenir. 🏡","Respire par le nez, expire longuement. Encore une fois. 🌬️"];
function sosPick(){const r=state.sosRecent=state.sosRecent||[],pool=SOS_MSGS.map((m,i)=>i).filter(i=>!r.includes(i)),i=pool[Math.floor(Math.random()*pool.length)];r.push(i);while(r.length>10)r.shift();save();return SOS_MSGS[i]}
const ENC=['Une envie finit par redescendre. Respire, bois un verre d’eau, change de pièce.','Chaque cigarette évitée est un pas que tu as choisi pour toi.','Une journée difficile n’efface aucun des progrès déjà accomplis.','Tu n’as à traverser que les prochaines minutes.','Ton rythme t’appartient. Recommencer est aussi une forme de courage.'];
let encIdx=0;
const ov=$('sosOv'),DUR=600;let t0=0,iv=0,mv=0;
const sosMsg=()=>{$('sosMsg').textContent=sosPick()};
function sosTick(){const e=Date.now()-t0,left=Math.max(0,DUR-Math.floor(e/1000));$('sosTime').textContent=Math.floor(left/60)+':'+p2(left%60);$('sosBreath').textContent=Math.floor(e/4000)%2?'Expire…':'Inspire…';if(!left&&iv){$('sosMsg').textContent='Dix minutes sont passées : l’envie est sûrement retombée. Bravo d’être resté.';clearInterval(iv);iv=0}}
function openSOS(){t0=Date.now();ov.hidden=false;document.body.style.overflow='hidden';sosMsg();sosTick();clearInterval(iv);clearInterval(mv);iv=setInterval(sosTick,500);mv=setInterval(()=>{if(iv)sosMsg()},20000);$('sosDone').focus()}
function closeSOS(){ov.hidden=true;document.body.style.overflow='';clearInterval(iv);clearInterval(mv);iv=0}
['sosFloat','v30sos','heroSos'].forEach(id=>$(id).addEventListener('click',openSOS));
$('sosClose').addEventListener('click',closeSOS);
$('sosDone').addEventListener('click',()=>{closeSOS();$('btnEnvie').click()});
$('sosSmoked').addEventListener('click',()=>{closeSOS();$('btnCig').click()});
$('sosEncourage').addEventListener('click',()=>{$('sosEncouragement').textContent=ENC[encIdx++%ENC.length]});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)closeSOS()});

/* ---------- jour difficile ---------- */
const hardBtn=$('v30hard'),panel=$('v30hardPanel');
function setHard(on){document.body.classList.toggle('hard-day',on);panel.hidden=!on;hardBtn.textContent=on?'Revenir à la maison':'🌙 Jour difficile';if(on)window.scrollTo({top:0,behavior:'smooth'})}
hardBtn.addEventListener('click',()=>setHard(!document.body.classList.contains('hard-day')));
$('v30hardOff').addEventListener('click',()=>setHard(false));
$('v30held').addEventListener('click',()=>{$('btnEnvie').click();setHard(false)});
$('goMaison').addEventListener('click',()=>$('maison').scrollIntoView({behavior:'smooth'}));
$('goSuivi').addEventListener('click',()=>$('suivi').scrollIntoView({behavior:'smooth'}));

/* ---------- mon départ (réglages) ---------- */
function openSetup(){
  const old=document.querySelector('.v30-overlay');if(old)old.remove();
  const o=document.createElement('div');o.className='v30-overlay';
  o.innerHTML='<div class="v30-sheet"><h2>Mon départ</h2><p>Tu peux modifier ça à tout moment.</p><label>Cigarettes par jour</label><input id="sPer" type="number" min="1" max="200" value="'+state.perDay+'"><label>Prix d’un paquet</label><input id="sPrice" type="number" step="0.1" min="0" max="100" value="'+state.price+'"><label>Date de la dernière cigarette</label><input id="sStart" type="date" value="'+state.start+'" max="'+today()+'"><div class="btnrow" style="margin-top:18px"><button type="button" class="v30-btn" id="sOk" style="flex:1">C’est parti</button><button type="button" class="v30-btn ghost2" id="sNo">Plus tard</button></div><div class="btnrow" style="margin-top:12px"><button type="button" class="v30-btn ghost2" id="sBk" style="flex:1">Sauvegarder mes données</button><button type="button" class="v30-btn ghost2" id="sRs" style="flex:1">Restaurer</button><button type="button" class="v30-btn ghost2" id="sIm" style="flex:1">Importer un fichier</button></div><input type="file" id="sFile" accept=".json,application/json" hidden></div>';
  document.body.appendChild(o);
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('#sNo').onclick=()=>o.remove();
  o.querySelector('#sBk').onclick=()=>P.exportData();
  o.querySelector('#sRs').onclick=()=>{if(!P.restorePreviousSave())o.querySelector('#sIm').click()};
  o.querySelector('#sIm').onclick=()=>o.querySelector('#sFile').click();
  o.querySelector('#sFile').addEventListener('change',e=>{P.importFile(e.target.files[0]);e.target.value=''});
  o.querySelector('#sOk').onclick=()=>{
    const start=o.querySelector('#sStart').value,per=Math.max(1,Math.min(200,Math.round(+o.querySelector('#sPer').value)||20)),price=Math.max(0,Math.min(100,+o.querySelector('#sPrice').value||12));
    if(!start||isNaN(Date.parse(start))||start>today()){toast('Choisis une date de départ valide, aujourd’hui ou avant.');return}
    state.start=start;
    for(let d=P.dn(state.start),t=P.dn(today());d<t;d++){const k=P.dayKey(d);if(state.log[k]===undefined)state.log[k]=0}
    state.perDay=per;state.price=price;
    update();rk='';tickLive();syncBilan(true);renderHistory();
    toast('Départ enregistré : jour '+P.dayNo()+', économies déjà gagnées '+money(P.earned())+' € (les jours déjà passés sont comptés sans tabac). Pierres disponibles : '+P.credit()+'.');
    o.remove();
  };
}
$('v30setup').addEventListener('click',openSetup);

/* ---------- rappel de sauvegarde ---------- */
const BK='pierreApresPierreBackup',DAY=864e5;
const rb=()=>{try{return JSON.parse(localStorage.getItem(BK))||{}}catch(e){return{}}},wb=o=>{try{localStorage.setItem(BK,JSON.stringify(o))}catch(e){}};
function checkBackup(){const n=$('v34backup'),b=rb(),now=Date.now();if(!b.first){b.first=now;wb(b)}const ref=Math.max(b.last||0,b.first);n.hidden=!(now-ref>7*DAY&&now>(b.snooze||0))}
P.afterExport=checkBackup;
$('v34save').addEventListener('click',()=>P.exportData());
$('v34later').addEventListener('click',()=>{const b=rb();b.snooze=Date.now()+2*DAY;wb(b);checkBackup()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkBackup()});

/* ---------- récompenses dans la vraie vie ---------- */
function rwRender(){
  const L=$('rwList');L.textContent='';const b=P.balance();
  state.rewards.forEach((r,i)=>{
    const d=document.createElement('div');d.className='rwcard';
    const t=document.createElement('strong');t.textContent=(r.done?'✅ ':'🎁 ')+r.n+' — '+r.c+' €';d.appendChild(t);
    if(!r.done){
      const p=document.createElement('div');p.className='progress';const sp=document.createElement('span');sp.style.width=Math.min(100,Math.max(0,b/r.c*100))+'%';p.appendChild(sp);d.appendChild(p);
      const m=document.createElement('p');m.className='tiny';m.textContent=b>=r.c?'Tu as assez d’économies : tu peux te l’offrir ! 🎉':'Il te manque '+money(r.c-b)+' €.';d.appendChild(m);
      const g=document.createElement('button');g.type='button';g.className='ghost';g.textContent=b>=r.c?'🎉 Je me l’offre':'Pas encore';g.disabled=b<r.c;g.onclick=()=>{r.done=true;toast('Bravo, profite bien de ta récompense ! 🎉');update()};d.appendChild(g);
      const x=document.createElement('button');x.type='button';x.className='ghost';x.textContent='🗑️';x.setAttribute('aria-label','Supprimer');x.onclick=()=>{state.rewards.splice(i,1);update()};d.appendChild(x);
    }
    L.appendChild(d);
  });
}
$('rwAdd').addEventListener('click',()=>{
  const n=$('rwName').value.trim(),c=Math.round(+$('rwPrice').value||0);
  if(!n||c<1){toast('Écris ta récompense et son prix.');return}
  state.rewards.push({n:n.slice(0,40),c,done:false});$('rwName').value='';$('rwPrice').value='';update();
});

/* ---------- rappel du bilan (19 h puis 21 h) ---------- */
function remind(){
  if(document.hidden)return;
  const h=new Date().getHours(),day=today();if(state.log[day]!==undefined&&state.daily[day])return;
  const slot=h>=21?'r21':h>=19?'r19':null;if(!slot||state[slot]===day)return;state[slot]=day;save();
  const msg=slot==='r19'?'🌙 C’est l’heure de ton bilan du soir !':'🌙 Ton bilan du soir t’attend, quand tu veux.';
  fx(['🌙','✨'],4);toast(msg);
}

/* ---------- démarrage ---------- */
$('lastLog').textContent=state.lastLog;
$('trigger').value=state.trigger||'';
renderHistory();checkBackup();
P.onScene(state.scene);
update();syncBilan(true);tickLive();
setInterval(()=>{if(!document.hidden)tickLive()},1000);
setTimeout(remind,3000);setInterval(remind,60000);
if(P.blocked)toast('Tes anciennes données sont illisibles : la sauvegarde est suspendue. Importe une sauvegarde valide (⚙️ Mon départ).');
else if(P.recovered)toast('Une ancienne sauvegarde valide a été récupérée. Vérifie ta maison puis exporte une copie.');
else if(P.migrated){const i=P.convertInfo||{kept:0,dropped:0};toast('Bienvenue dans la nouvelle maison ! Ta progression a été reprise ('+i.kept+' objet'+(i.kept>1?'s':'')+' replacé'+(i.kept>1?'s':'')+(i.dropped?', '+i.dropped+' remboursé'+(i.dropped>1?'s':''):'')+').')}
window.__ppp={P,update,tickLive,addEvent,renderAll,openSOS,closeSOS,setHard,openSetup,rwRender};
})();
