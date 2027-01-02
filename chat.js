/* Office chat (local server only): an "Office" room for everyone plus one-to-one chats.
   Messages are kept in this PC's database and included in the normal backups. Remove the <script src="chat.js"> tags to turn it off. */
(function(){
  if(window.__tmoChat)return;window.__tmoChat=1;
  const base=(function(){const s=document.currentScript&&document.currentScript.src;return s?s.replace(/[^\/]*$/,''):''})();
  const api=(m,u,b)=>fetch(base+u,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json','X-TMO':'1'},body:b?JSON.stringify(b):undefined}).then(r=>r.ok?r.json():Promise.reject(r.status));
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let me='',people=[],unread={},room='all',after=0,open=false,timer=0,seen={};

  const css=`#tmoChatBtn{position:fixed;right:108px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(8,14,50,.72);color:#fff;display:none;place-items:center;cursor:pointer;backdrop-filter:blur(6px);padding:0;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#tmoChatBtn.on{display:grid}#tmoChatBtn:hover{transform:scale(1.08)}#tmoChatBtn svg{width:19px;height:19px}
[data-theme=light] #tmoChatBtn{background:rgba(255,255,255,.85);color:#15305a;border-color:rgba(20,48,90,.25)}
#tmoChatBtn b{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#F0568F;color:#fff;font:700 11px/18px -apple-system,Segoe UI,sans-serif;text-align:center;display:none}
#tmoChatBtn b.on{display:block}
#tmoChat{position:fixed;right:16px;bottom:62px;z-index:62;width:min(380px,calc(100vw - 24px));height:min(520px,calc(100vh - 90px));display:none;flex-direction:column;border-radius:18px;overflow:hidden;background:#0a1042;color:#eef2ff;border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:-apple-system,"Segoe UI",Roboto,sans-serif}
#tmoChat.on{display:flex}
#tmoChat .ch{display:flex;align-items:center;gap:8px;padding:11px 14px;background:rgba(255,255,255,.06);font-weight:700;font-size:14px}
#tmoChat .ch span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tmoChat .ch button{background:none;border:0;color:inherit;font-size:20px;cursor:pointer;line-height:1;padding:0 4px}
#tmoChat .rs{display:flex;gap:6px;padding:8px 10px;overflow-x:auto;border-bottom:1px solid rgba(255,255,255,.1);scrollbar-width:thin}
#tmoChat .rs button{flex:0 0 auto;position:relative;border:1px solid rgba(255,255,255,.18);background:none;color:inherit;border-radius:99px;padding:5px 12px;font:600 12.5px -apple-system,"Segoe UI",sans-serif;cursor:pointer;white-space:nowrap}
#tmoChat .rs button.on{background:#3B4EF0;border-color:#3B4EF0;color:#fff}
#tmoChat .rs button i{font-style:normal;background:#F0568F;color:#fff;border-radius:9px;padding:0 6px;margin-left:6px;font-size:11px}
#tmoChat .ms{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
#tmoChat .m{max-width:82%;padding:8px 11px;border-radius:14px;background:rgba(255,255,255,.1);font-size:13.5px;line-height:1.4;word-wrap:break-word;white-space:pre-wrap}
#tmoChat .m small{display:block;font-size:11px;opacity:.65;margin-bottom:2px;white-space:normal}
#tmoChat .m.me{align-self:flex-end;background:#3B4EF0;color:#fff}
#tmoChat .m.me small{text-align:right}
#tmoChat .em{margin:auto;opacity:.6;font-size:13px;text-align:center}
#tmoChat form{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(255,255,255,.1)}
#tmoChat textarea{flex:1;resize:none;height:38px;max-height:96px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:#060b34;color:#fff;padding:9px 11px;font:13.5px -apple-system,"Segoe UI",sans-serif}
#tmoChat form button{border:0;border-radius:12px;background:#FFB454;color:#1b1030;font:800 13px -apple-system,"Segoe UI",sans-serif;padding:0 16px;cursor:pointer}
[data-theme=light] #tmoChat{background:#fff;color:#10203c;border-color:rgba(20,48,90,.2)}
[data-theme=light] #tmoChat .ch{background:rgba(16,40,80,.06)}[data-theme=light] #tmoChat .rs,[data-theme=light] #tmoChat form{border-color:rgba(16,40,80,.12)}
[data-theme=light] #tmoChat .rs button{border-color:rgba(16,40,80,.22)}[data-theme=light] #tmoChat .rs button.on{color:#fff}
[data-theme=light] #tmoChat .m{background:rgba(16,40,80,.08)}[data-theme=light] #tmoChat .m.me{background:#3B4EF0;color:#fff}
[data-theme=light] #tmoChat textarea{background:#f3f7fb;color:#10203c;border-color:rgba(16,40,80,.25)}
@media print{#tmoChat,#tmoChatBtn{display:none!important}}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  const btn=document.createElement('button');btn.id='tmoChatBtn';btn.type='button';btn.title='Office chat';
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/></svg><b></b>';
  const box=document.createElement('div');box.id='tmoChat';
  box.innerHTML='<div class="ch"><span id="cT">Office chat</span><button type="button" id="cX" title="Close">&times;</button></div><div class="rs" id="cR"></div><div class="ms" id="cM"></div><form id="cF"><textarea id="cI" placeholder="Type a message…" maxlength="2000"></textarea><button>Send</button></form>';
  document.documentElement.appendChild(btn);document.documentElement.appendChild(box);
  const $=id=>document.getElementById(id);

  const total=()=>Object.values(unread).reduce((a,b)=>a+b,0);
  function badge(){const n=total(),b=btn.querySelector('b');b.textContent=n>99?'99+':n;b.classList.toggle('on',n>0)}
  const hm=t=>{const d=new Date(t*1000),n=new Date();const h=d.toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});return d.toDateString()===n.toDateString()?h:d.toLocaleDateString('en-PH',{month:'short',day:'numeric'})+' '+h};
  function tabs(){
    const all=[['all','Office']].concat(people.map(p=>[p.room,p.name]));
    $('cR').innerHTML=all.map(([r,n])=>`<button type="button" data-r="${esc(r)}" class="${r===room?'on':''}">${esc(n)}${unread[r]&&r!==room?`<i>${unread[r]}</i>`:''}</button>`).join('');
    $('cT').textContent=room==='all'?'Office chat – everyone':'Chat with '+((people.find(p=>p.room===room)||{}).name||'');
  }
  function paint(rows,reset){
    const ms=$('cM');const atEnd=ms.scrollHeight-ms.scrollTop-ms.clientHeight<60;
    if(reset){ms.innerHTML='';after=0}
    rows.forEach(m=>{if(m.id<=after)return;after=m.id;const d=document.createElement('div');d.className='m'+(m.sender===me?' me':'');
      d.innerHTML=`<small>${m.sender===me?'':esc(m.name||m.sender)+' · '}${hm(m.ts)}</small>${esc(m.body)}`;ms.appendChild(d)});
    if(!ms.children.length)ms.innerHTML='<div class="em">No messages yet.<br>Say hello 👋</div>';
    else{const e=ms.querySelector('.em');if(e)e.remove()}
    if(reset||atEnd)ms.scrollTop=ms.scrollHeight;
  }
  async function load(reset){
    try{const r=await api('GET','api/chat/'+encodeURIComponent(room)+'?after='+(reset?0:after));paint(r.messages,reset);if(r.messages.length){delete unread[room];badge();tabs()}}catch(e){}
  }
  async function rooms(){
    try{const r=await api('GET','api/chat/rooms');me=r.me;people=r.people;unread=r.unread||{};if(open)delete unread[room];badge();if(open)tabs();btn.classList.add('on');return true}catch(e){btn.classList.remove('on');return false}
  }
  async function tick(){if(document.hidden)return;await rooms();if(open)await load(false)}
  function schedule(){clearInterval(timer);timer=setInterval(tick,open?3000:12000)}
  btn.onclick=()=>{open=!open;box.classList.toggle('on',open);if(open){tabs();load(true).then(()=>$('cI').focus());delete unread[room];badge()}schedule()};
  $('cX').onclick=()=>{open=false;box.classList.remove('on');schedule()};
  $('cR').onclick=e=>{const b=e.target.closest('button');if(!b)return;room=b.dataset.r;after=0;delete unread[room];badge();tabs();load(true)};
  $('cF').onsubmit=async e=>{e.preventDefault();const t=$('cI').value.trim();if(!t)return;$('cI').value='';try{await api('POST','api/chat/'+encodeURIComponent(room),{body:t});await load(false)}catch(x){$('cI').value=t}};
  $('cI').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('cF').requestSubmit()}};
  rooms().then(ok=>{if(ok)schedule()});   // not signed in / not the local server -> button stays hidden
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
})();
