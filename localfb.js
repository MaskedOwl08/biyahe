/* TMO Cuyo local mode: a tiny stand-in for the Firebase SDK that talks to server.py on this office PC.
   auth.js loads this instead of Firebase when the page is served by server.py (GET api/ping answers {local:true}). */
(function(){
 const ROOT=document.currentScript&&document.currentScript.src?new URL('.',document.currentScript.src).href:'';
 const DOMAIN='tmocuyo.app',POLL=3000;
 async function call(method,url,body){
  let r;
  try{r=await fetch(ROOT+url,{method,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-TMO':'1'},body:body?JSON.stringify(body):undefined})}
  catch(e){const x=new Error('Cannot reach the TMO server. Check that the server PC is on.');x.code='auth/network-request-failed';throw x}
  let j={};try{j=await r.json()}catch(e){}
  if(!r.ok){const x=new Error(j.error||('Error '+r.status));x.code=j.code||('http/'+r.status);x.status=r.status;throw x}
  return j}
 const toUser=m=>m?{uid:m.username,email:m.username+'@'+DOMAIN,displayName:m.name}:null;
 let cur,listeners=[];
 const me=()=>call('GET','api/me').then(toUser,e=>{if(e.status===401)return null;throw e});
 const notify=u=>{cur=u;listeners.slice().forEach(f=>f(u))};
 const auth={
  onAuthStateChanged(cb){listeners.push(cb);(cur!==undefined?Promise.resolve(cur):me().then(u=>{cur=u;return u})).then(u=>{if(listeners.includes(cb))cb(u)},()=>{if(listeners.includes(cb))cb(null)});return()=>{listeners=listeners.filter(f=>f!==cb)}},
  async signInWithEmailAndPassword(email,pw){const m=await call('POST','api/login',{username:String(email).split('@')[0],password:pw});const u=toUser(m);notify(u);return{user:u}},
  async signOut(){try{await call('POST','api/logout')}catch(e){}notify(null)}};
 const pollers=[];
 function snap(id,j){return{id,exists:!!j.exists,data:()=>j.data}}
 const db={collection(c){return{doc(i){const url='api/doc/'+c+'/'+i;return{
  async get(){return snap(i,await call('GET',url))},
  async set(v,opt){const r=await call('PUT',url,{data:v,merge:!!(opt&&opt.merge)});pollers.forEach(p=>p.key===url&&p.now());return r},
  onSnapshot(cb,err){let rev=null,dead=false,t=null;
   const tick=async()=>{if(dead)return;try{const j=await call('GET',url);if(dead)return;if(j.rev!==rev||rev===null){rev=j.rev;cb(snap(i,j))}}catch(e){if(err)err(e)}
    if(!dead)t=setTimeout(tick,document.hidden?POLL*4:POLL)};
   const p={key:url,now(){clearTimeout(t);tick()}};pollers.push(p);tick();
   return()=>{dead=true;clearTimeout(t);const k=pollers.indexOf(p);if(k>=0)pollers.splice(k,1)}}}}}}};
 window.firebase={apps:[],initializeApp(){this.apps.push(1)},auth:()=>auth,firestore:()=>db,local:true};
})();
