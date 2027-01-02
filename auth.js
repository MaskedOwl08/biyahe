/* TMO Cuyo sign-in (Firebase Authentication, email/password).
   Staff type a username; it is turned into  username@tmocuyo.app  behind the scenes (or they can type a full email).
   Roles live in Firestore  users/{uid}.role  =  admin | staff | viewer | pending  (set by an admin in the Firebase console). */
const TMOAuth=(()=>{
const CFG={apiKey:"AIzaSyA3ix9PAsO3HzCP6eMJiXpDCMaNH4RraVY",authDomain:"biyahe-e4f9f.firebaseapp.com",projectId:"biyahe-e4f9f",appId:"1:422252815402:web:3aa2ad15743a4b71020f53"};
const HERE=(document.currentScript&&document.currentScript.src)?new URL('.',document.currentScript.src).href:'';   /* folder this file is served from, so pages in sub-folders work too */
const DOMAIN='tmocuyo.app',BASE='https://www.gstatic.com/firebasejs/10.12.2/';
let initP=null,sessP=null;
const load=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not reach the sign-in service. Check your internet connection.'));document.head.appendChild(s)});
/* Served by the office PC's server.py?  Then sign-in and data live on that PC (localfb.js) and Firebase is not used. */
const isLocal=()=>fetch(HERE+'api/ping',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>!!(j&&j.local)).catch(()=>false);
let MODE='firebase';
function init(){return initP||(initP=(async()=>{
  if(await isLocal()){MODE='local';await load(HERE+'localfb.js')}
  else{await load(BASE+'firebase-app-compat.js');await Promise.all([load(BASE+'firebase-firestore-compat.js'),load(BASE+'firebase-auth-compat.js')])}
  if(!firebase.apps.length)firebase.initializeApp(CFG);return {auth:firebase.auth(),db:firebase.firestore()}})())}
const emailOf=id=>{id=String(id||'').trim();return id.includes('@')?id:id.toLowerCase()+'@'+DOMAIN};
async function login(id,pw){const {auth}=await init();return auth.signInWithEmailAndPassword(emailOf(id),pw)}
async function logout(){try{const {auth}=await init();await auth.signOut()}catch(e){}location.href='login.html'}
const firstUser=auth=>new Promise(res=>{const un=auth.onAuthStateChanged(u=>{un();res(u)})});
async function profile(db,u){const ref=db.collection('users').doc(u.uid);let s;
  try{s=await ref.get()}catch(e){throw new Error('Signed in, but this account cannot read its profile yet (Firestore rules).')}
  if(!s.exists){const p={name:u.displayName||u.email.split('@')[0],username:u.email,role:'pending',created:Date.now()};
    try{await ref.set(p)}catch(e){}return p}
  return s.data()}
/* resolves {user,profile,db,auth}; sends signed-out visitors to login.html and never resolves in that case */
function session(){return sessP||(sessP=(async()=>{
  const {auth,db}=await init();const u=await firstUser(auth);
  if(!u){const here=location.href.slice(HERE.length).split(/[?#]/)[0];location.replace(HERE+'login.html'+(here&&here!=='login.html'?'?next='+encodeURIComponent(here):''));return new Promise(()=>{})}
  return {user:u,profile:await profile(db,u),db,auth}})())}
/* ---- MASTER LIST OF APPS. To add a new app: add one line here (key, name, page), plus its cards/menu entries.
   The "apps this person can use" checkboxes, the menu, the hub and the page checks all read this list. ---- */
const APPS=[['pr','Purchase Requests','pr.html'],['hr','HR Files','hr.html'],['sp','Supply & Property','sp.html'],
 ['budget','Budget Monitoring','budget.html'],['mpos','Daily Abstract of Collection (MPOS)','mpos-labels.html'],
 ['receipt','Receipt Labels','dac-labels.html'],['recon','Collection Reconciliation','collection-recon/index.html'],
 ['dts','Document Transmittal Slip','transmittal-slip.html'],['supinv','Supply Inventory','supply-inventory.html']];
const GROUPS={'finance.html':['mpos','receipt','recon','budget'],'tmo-admin.html':['dts','supinv']};   // landing pages: open if any app inside is allowed
const has=(p,k)=>!!p&&(p.role==='admin'||!Array.isArray(p.modules)||p.modules.indexOf(k)>=0);
function canOpen(p,path){if(!p||['admin','staff','viewer'].indexOf(p.role)<0)return false;path=String(path||location.pathname).split(/[?#]/)[0];
  const a=APPS.find(x=>path.endsWith(x[2]));if(a)return has(p,a[0]);
  const g=Object.keys(GROUPS).find(f=>path.endsWith(f));if(g)return GROUPS[g].some(k=>has(p,k));return true}
return {init,login,logout,session,emailOf,APPS,has,canOpen,get mode(){return MODE}};
})();
