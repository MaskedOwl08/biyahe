/* TMO Cuyo shared module shell: icon rail, header, tabs, storage (Firestore + offline fallback), print, modal */
(function(){const x=document.createElement('script');x.src='sea.js';document.head.appendChild(x)})();
(function(){const x=document.createElement('script');x.src='chat.js';document.head.appendChild(x)})();
(function(){if(!document.querySelector('link[rel~=icon]')){const l=document.createElement('link');l.rel='icon';l.href='tmo-mark.png';document.head.appendChild(l)}})();
const TMO=(()=>{
const FIREBASE_CONFIG={apiKey:"AIzaSyA3ix9PAsO3HzCP6eMJiXpDCMaNH4RraVY",authDomain:"biyahe-e4f9f.firebaseapp.com",projectId:"biyahe-e4f9f",appId:"1:422252815402:web:3aa2ad15743a4b71020f53"};
const ICON={
dash:'<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
pr:'<path d="M3 4h2.2l2.3 11h10.3l2.2-8H6.1"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
hr:'<rect x="3" y="5" width="18" height="14" rx="2.4"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.6-1.6 1.9-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 9.5H18M14.5 12.5H18"/>',
sp:'<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3.3 8.2L12 13l8.7-4.8M12 13v8"/>',
fin:'<path d="M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18"/>',
adm:'<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>',
bd:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.8c-.8-.9-2-1.3-3.5-1.3-1.9 0-3.2.9-3.2 2.4 0 3.2 6.6 1.6 6.6 4.8 0 1.5-1.4 2.4-3.4 2.4-1.5 0-2.6-.5-3.4-1.3M12 5.5V7.5M12 16.5v2"/>',
users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2"/><circle cx="17.3" cy="9" r="2.5"/><path d="M17.3 14.6c2.3.1 3.7 1.6 3.7 4"/>',
out:'<path d="M9 4H5a2 2 0 00-2 2v12a2 2 0 002 2h4M16 8l4 4-4 4M20 12H9"/>'};
ICON.menu='<path d="M4 6.5h16M4 12h16M4 17.5h16"/>';
/* full menu (same apps as the dashboard). href:null => shown as Soon */
const MENU=[
 ['',[['Dashboard','tmo-hub.html']]],
 ['Daily office work',[['Purchase Requests','pr.html'],['Requisition & Issue Slips',null],['Job Orders',null],['Travel Orders',null]]],
 ['TMO Finance',[['Finance home','finance.html'],['Daily Abstract of Collection (MPOS)','mpos-labels.html'],['Receipt Labels','dac-labels.html'],['Collection Reconciliation','collection-recon/index.html'],['Budget Monitoring','budget.html'],['Terminal Fees & Dues',null]]],
 ['TMO Admin',[['Admin home','tmo-admin.html'],['Document Transmittal Slip','transmittal-slip.html'],['Supply Inventory','supply-inventory.html'],['Incoming / Outgoing Documents',null],['Memos & Certificates',null]]],
 ['Port modules',[['HR Files','hr.html'],['Supply & Property','sp.html']]],
 ['Account',[['Users & Backup','users.html']]]];
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const MODS=[['dash','dash','Dashboard','tmo-hub.html'],['pr','pr','Purchase Requests','pr.html'],['hr','hr','HR Files','hr.html'],['sp','sp','Supply & Property','sp.html'],['fin','fin','TMO Finance','finance.html'],['adm','adm','TMO Admin','tmo-admin.html'],['bd','bd','Budget Monitoring','budget.html'],['users','users','Users & Backup','users.html']];
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peso=n=>'₱'+(+n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString('en-CA');
let USER=null;
const who=()=>USER?.name||'Administrator';
const fmtDate=d=>d?new Date(d+'T00:00').toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'}):'';
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);

/* ---- Firestore via signed-in session ---- */
let liveCount=0,total=0;
function status(){const el=$('sync');if(!el)return;el.textContent=liveCount===total?(total?'⚡ Live · synced':'⚡ Connected'):'💾 Offline mode — saved on this device only';}
const dbP=()=>TMOAuth.session().then(s=>s.db);
function store(doc,field,def){
  total++;const LS='tmo_'+doc+'_'+field;let val;
  try{val=JSON.parse(localStorage.getItem(LS))}catch(e){}
  if(val==null)val=JSON.parse(JSON.stringify(def));
  let db=null;const subs=[];const emit=()=>subs.forEach(f=>f(val));
  const api={get:()=>val,
   set(v){val=v;if(db)db.collection('office').doc(doc).set({[field]:v,updated:Date.now(),updatedBy:who()},{merge:true}).catch(e=>alert('Save failed: '+e.message));else localStorage.setItem(LS,JSON.stringify(v));emit()},
   on(f){subs.push(f);f(val)}};
  dbP().then(d=>{
    d.collection('office').doc(doc).onSnapshot(snap=>{
      if(!db){db=d;liveCount++;
        if(!snap.exists&&localStorage.getItem(LS)){localStorage.removeItem(LS);api.set(val);status();return}}
      const data=snap.exists?snap.data():{};val=data[field]!==undefined?data[field]:JSON.parse(JSON.stringify(def));status();emit();
    },()=>{db=null;status()});},()=>status());
  return api;}

/* ---- page ---- */
let cfg,cur,stores=[];
function page(c){
  cfg=c;
  document.title=c.title+' · TMO Cuyo';
  document.body.innerHTML=`
   <div class="gate show" id="gate"><div><h1>⚓ TMO Cuyo</h1><p id="gateMsg">Checking sign-in…</p><span id="gateAct"></span></div></div>
   <nav class="rail"><div class="lg"><img src="tmo-mark.png" alt="TMO Cuyo"></div><a class="i" href="#" id="mt" title="Show / hide the full menu" onclick="TMO.menu();return false">${svg('menu')}</a>${MODS.map(m=>`<a class="i ${m[0]===c.mod?'on':''}" href="${m[3]}" title="${m[2]}">${svg(m[1])}</a>`).join('')}<div class="sp"></div><div class="av" id="av" title="">A</div><a class="i" href="#" id="lo" title="Log out" onclick="TMOAuth.logout();return false">${svg('out')}</a></nav>
   <aside class="menu" id="menu">${MENU.map(([g,items])=>(g?`<div class="mg">${esc(g)}</div>`:'')+items.map(([t,h])=>{const on=h&&location.pathname.split('/').pop()===h;return h?`<a class="mi ${on?'on':''}" href="${h}">${esc(t)}</a>`:`<span class="mi soon">${esc(t)} <em>Soon</em></span>`}).join('')).join('')}</aside>
   <div class="main"><div class="shell">
     <div class="hd"><h1>${esc(c.title)}</h1><span class="sync" id="sync">Connecting…</span><span id="actions">${c.actions||''}</span></div>
     <div class="tabs" id="tabs"></div><div class="body" id="body"></div></div><div class="credit">Developed by ROI CHRISTIAN ABALLA&trade;</div></div>
   <div class="mbg" id="mbg"><div class="modal" id="modal"></div></div><div id="printArea"></div><div class="toast" id="toast"></div>`;
  try{if(localStorage.getItem('tmo_menu')==='1'&&innerWidth>860)document.body.classList.add('menu-open')}catch(e){}
  TMOAuth.session().then(({profile})=>{
    USER=profile;if(profile.role!=='admin'&&c.mod!=='users'){const a=document.querySelector('.rail a[href="users.html"]');if(a)a.style.display='none';document.querySelectorAll('.menu a[href="users.html"]').forEach(x=>x.style.display='none')}$('av').textContent=(profile.name||'A')[0].toUpperCase();$('av').title=profile.name+' · '+profile.role;
    document.querySelectorAll('.rail a.i[href$=".html"],.menu a.mi').forEach(a=>{if(!TMOAuth.canOpen(profile,a.getAttribute('href')))a.style.display='none'});
    if(['admin','staff','viewer'].includes(profile.role)&&!TMOAuth.canOpen(profile,location.pathname)){$('gateMsg').textContent='Your account does not have access to this app. Ask your TMO administrator if you need it.';$('gateAct').innerHTML='<a class="btn s" href="tmo-hub.html">Back to the hub</a>'}
    else if(['admin','staff','viewer'].includes(profile.role)){$('gate').classList.remove('show');if(cur)refresh()}
    else{$('gateMsg').textContent='Your account is waiting for an administrator to assign a role. Please contact your TMO administrator.';$('gateAct').innerHTML='<a class="btn s" href="#" onclick="TMOAuth.logout();return false">Log out</a>'}
  }).catch(e=>{$('gateMsg').textContent=e.message||'Could not verify your sign-in.';$('gateAct').innerHTML='<button class="btn" onclick="location.reload()">Retry</button> <a class="btn s" href="login.html">Sign-in page</a>'});
  $('mbg').addEventListener('mousedown',e=>{if(e.target.id==='mbg')closeModal()});
  window.addEventListener('hashchange',()=>go(location.hash.slice(1)));
  go(location.hash.slice(1)||c.tabs[0].id);
  status();
}
function go(id){
  const t=cfg.tabs.find(x=>x.id===id)||cfg.tabs[0];cur=t;
  $('tabs').innerHTML=cfg.tabs.map(x=>`<button class="${x.id===t.id?'on':''}${x.print?' pr':''}" onclick="location.hash='${x.id}'">${x.label}</button>`).join('');
  draw(true);
}
function draw(force){
  const a=document.activeElement,b=$('body');
  if(!force&&a&&b.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return; // don't wipe typing on a live update
  cur.render(b);
}
const refresh=()=>cur&&draw(false);
function bind(...ss){ss.forEach(s=>s.on(()=>{if(cur)refresh()}))}
/* ---- helpers ---- */
function modal(html){$('modal').innerHTML=html;$('mbg').classList.add('open')}
function closeModal(){$('mbg').classList.remove('open')}
function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(e._t);e._t=setTimeout(()=>e.style.display='none',2200)}
function print(html){$('printArea').innerHTML=html;window.print()}
const kpi=(l,v,c,n,ic)=>`<div class="k" style="--c:var(${c})"><span class="ic">${ic||''}</span><small>${l}</small><b>${v}</b><i>${n||''}</i></div>`;
function menu(){const o=document.body.classList.toggle('menu-open');try{localStorage.setItem('tmo_menu',o?'1':'0')}catch(e){}}
return {get user(){return USER},menu,$,esc,peso,today,who,fmtDate,uid,store,page,modal,closeModal,toast,print,kpi,bind,refresh,go};
})();
