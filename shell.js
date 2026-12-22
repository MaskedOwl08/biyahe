/* TMO Cuyo shared module shell: icon rail, header, tabs, storage (Firestore + offline fallback), print, modal */
const TMO=(()=>{
const FIREBASE_CONFIG={apiKey:"AIzaSyA3ix9PAsO3HzCP6eMJiXpDCMaNH4RraVY",authDomain:"biyahe-e4f9f.firebaseapp.com",projectId:"biyahe-e4f9f",appId:"1:422252815402:web:3aa2ad15743a4b71020f53"};
const MODS=[['dash','▦','Dashboard','tmo-hub.html'],['pr','🛒','Purchase Requests','pr.html'],['hr','🪪','HR Files','hr.html'],['sp','🗄️','Supply & Property','sp.html'],['bd','💰','Budget Monitoring','budget.html']];
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peso=n=>'₱'+(+n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString('en-CA');
const who=()=>localStorage.getItem('adminName')||'Administrator';
const fmtDate=d=>d?new Date(d+'T00:00').toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'}):'';
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);

/* ---- Firestore (loaded once) ---- */
let fbp=null;
function fb(){ if(fbp)return fbp; fbp=new Promise(res=>{
  const a=document.createElement('script');a.src='https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';a.onerror=()=>res(null);
  a.onload=()=>{const b=document.createElement('script');b.src='https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js';b.onerror=()=>res(null);
    b.onload=()=>{try{firebase.initializeApp(FIREBASE_CONFIG);res(firebase.firestore())}catch(e){res(null)}};document.head.appendChild(b)};
  document.head.appendChild(a);});return fbp;}
let liveCount=0,total=0;
function status(){const el=$('sync');if(!el)return;el.textContent=liveCount===total&&total?'⚡ Live · synced':'💾 Offline mode — saved on this device only';}
function store(doc,field,def){
  total++;const LS='tmo_'+doc+'_'+field;let val;
  try{val=JSON.parse(localStorage.getItem(LS))}catch(e){}
  if(val==null)val=JSON.parse(JSON.stringify(def));
  let db=null;const subs=[];const emit=()=>subs.forEach(f=>f(val));
  const api={get:()=>val,
   set(v){val=v;if(db)db.collection('office').doc(doc).set({[field]:v,updated:Date.now()},{merge:true}).catch(e=>alert('Save failed: '+e.message));else localStorage.setItem(LS,JSON.stringify(v));emit()},
   on(f){subs.push(f);f(val)}};
  fb().then(d=>{if(!d)return status();
    d.collection('office').doc(doc).onSnapshot(snap=>{
      if(!db){db=d;liveCount++;
        if(!snap.exists&&localStorage.getItem(LS)){localStorage.removeItem(LS);api.set(val);status();return}}
      const data=snap.exists?snap.data():{};val=data[field]!==undefined?data[field]:JSON.parse(JSON.stringify(def));status();emit();
    },()=>{db=null;status()});});
  return api;}

/* ---- page ---- */
let cfg,cur,stores=[];
function page(c){
  cfg=c;
  document.title=c.title+' · TMO Cuyo';
  document.body.innerHTML=`
   <div class="gate" id="gate"><div><h1>🔒 Admin access</h1><p>Unlock with the admin PIN to open ${esc(c.title)}.</p><a class="btn" href="admin.html?next=${location.pathname.split('/').pop()}">Unlock with PIN</a></div></div>
   <nav class="rail"><div class="lg">⚓</div>${MODS.map(m=>`<a class="i ${m[0]===c.mod?'on':''}" href="${m[3]}" title="${m[2]}">${m[1]}</a>`).join('')}<div class="sp"></div><div class="av" title="${esc(who())}">${esc(who()[0].toUpperCase())}</div></nav>
   <div class="main"><div class="shell">
     <div class="hd"><h1>${esc(c.title)}</h1><span class="sync" id="sync">Connecting…</span><span id="actions">${c.actions||''}</span></div>
     <div class="tabs" id="tabs"></div><div class="body" id="body"></div></div></div>
   <div class="mbg" id="mbg"><div class="modal" id="modal"></div></div><div id="printArea"></div><div class="toast" id="toast"></div>`;
  if(sessionStorage.getItem('adminUnlocked')!=='1'&&!new URLSearchParams(location.search).has('demo'))$('gate').classList.add('show');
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
return {$,esc,peso,today,who,fmtDate,uid,store,page,modal,closeModal,toast,print,kpi,bind,refresh,go};
})();
