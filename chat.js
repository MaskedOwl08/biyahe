/* Office chat, Messenger style (local server only). Chat list with avatars and green "active" dots, bubbles, Seen, typing dots,
   emoji, thumbs-up, unsend. Messages stay on this PC (database + backups). Remove the <script src="chat.js"> tags to turn it off. */
(function(){
  if(window.__tmoChat)return;window.__tmoChat=1;
  const base=(function(){const s=document.currentScript&&document.currentScript.src;return s?s.replace(/[^\/]*$/,''):''})();
  const api=(m,u,b)=>fetch(base+u,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json','X-TMO':'1'},body:b?JSON.stringify(b):undefined}).then(r=>r.ok?r.json():Promise.reject(r.status));
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let view='list',groups=[],httpsPort=0,me='',people=[],unread={},last={},room=null,open=false,timer=0,sig='',lastTypeSent=0,filt='',thread={messages:[],typing:[],seen_id:0,online:false},prevTotal=-1,emojiOn=false;
  const COLORS=['#3B4EF0','#F0568F','#2DD4A7','#FB923C','#A78BFA','#22D3EE','#E5484D','#0EA5A4'];
  const col=s=>{let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))|0;return COLORS[Math.abs(h)%COLORS.length]};
  const ini=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
  const av=(name,key,on,size)=>`<span class="av${size?' '+size:''}" style="background:${col(key||name)}">${esc(ini(name))}${on?'<u></u>':''}</span>`;
  const grp=size=>`<span class="av${size?' '+size:''}" style="background:linear-gradient(135deg,#3B4EF0,#2DD4A7)"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="55%" height="55%"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg></span>`;
  const hm=t=>new Date(t*1000).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
  const when=t=>{if(!t)return'';const d=new Date(t*1000),n=new Date(),day=86400000;if(d.toDateString()===n.toDateString())return hm(t);if(n-d<6*day)return d.toLocaleDateString('en-PH',{weekday:'short'});return d.toLocaleDateString('en-PH',{month:'short',day:'numeric'})};
  const stamp=t=>{const d=new Date(t*1000),n=new Date();return (d.toDateString()===n.toDateString()?'Today':d.toLocaleDateString('en-PH',{month:'short',day:'numeric'}))+' '+hm(t)};

  const css=`#tmoChatBtn{position:fixed;right:108px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(8,14,50,.72);color:#fff;display:none;place-items:center;cursor:pointer;backdrop-filter:blur(6px);padding:0;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#tmoChatBtn.on{display:grid}#tmoChatBtn:hover{transform:scale(1.08)}#tmoChatBtn svg{width:19px;height:19px}
[data-theme=light] #tmoChatBtn{background:rgba(255,255,255,.85);color:#15305a;border-color:rgba(20,48,90,.25)}
#tmoChatBtn b{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#F0568F;color:#fff;font:700 11px/18px -apple-system,Segoe UI,sans-serif;text-align:center;display:none}
#tmoChatBtn b.on{display:block}
#tmoChatBtn i{position:absolute;bottom:-1px;right:-1px;width:11px;height:11px;border-radius:50%;background:#31d66b;border:2px solid #0b1245;display:none}#tmoChatBtn i.on{display:block}
#tmoChat{position:fixed;right:16px;bottom:62px;z-index:62;width:min(370px,calc(100vw - 24px));height:min(560px,calc(100vh - 90px));display:none;flex-direction:column;border-radius:18px;overflow:hidden;background:#0d1347;color:#eef2ff;border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:-apple-system,"Segoe UI",Roboto,sans-serif}
#tmoChat.on{display:flex}#tmoChat *{box-sizing:border-box}
#tmoChat .av{position:relative;flex:0 0 auto;display:inline-grid;place-items:center;width:42px;height:42px;border-radius:50%;color:#fff;font-weight:700;font-size:15px}
#tmoChat .av.s{width:30px;height:30px;font-size:11.5px}#tmoChat .av.xs{width:26px;height:26px;font-size:10.5px}
#tmoChat .av u{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#31d66b;border:2px solid #0d1347}
#tmoChat .hd{display:flex;align-items:center;gap:10px;padding:12px 14px;min-height:58px}
#tmoChat .hd h3{flex:1;margin:0;font-size:20px;font-weight:800}#tmoChat .hd .n{flex:1;min-width:0}
#tmoChat .hd .n b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tmoChat .hd .n small{font-size:12px;opacity:.7}
#tmoChat .ib{border:0;background:rgba(255,255,255,.1);color:inherit;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:18px;line-height:1;display:grid;place-items:center;padding:0}
#tmoChat .ib:hover{background:rgba(255,255,255,.2)}
#tmoChat .srch{margin:0 12px 6px;padding:9px 14px;border-radius:99px;border:0;background:rgba(255,255,255,.1);color:inherit;font:13.5px -apple-system,"Segoe UI",sans-serif;width:calc(100% - 24px)}
#tmoChat .srch::placeholder{color:inherit;opacity:.6}
#tmoChat .act{display:flex;gap:14px;padding:6px 14px 10px;overflow-x:auto;scrollbar-width:none}
#tmoChat .act button{flex:0 0 auto;width:58px;border:0;background:none;color:inherit;cursor:pointer;text-align:center;font:600 11px -apple-system,"Segoe UI",sans-serif;padding:0}
#tmoChat .act button span.t{display:block;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tmoChat .sec{display:flex;align-items:center;gap:7px;padding:4px 14px 2px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.85}
#tmoChat .sec u{width:9px;height:9px;border-radius:50%;background:#31d66b;box-shadow:0 0 6px #31d66b}#tmoChat .sec.lite{opacity:.55;padding-top:6px}
#tmoChat .none{padding:4px 14px 8px;font-size:13px;opacity:.6}
#tmoChat .lst{flex:1;overflow-y:auto}
#tmoChat .it{display:flex;align-items:center;gap:11px;padding:8px 14px;cursor:pointer;width:100%;border:0;background:none;color:inherit;text-align:left;font-family:inherit}
#tmoChat .it:hover{background:rgba(255,255,255,.07)}
#tmoChat .it .tx{flex:1;min-width:0}#tmoChat .it .tx b{display:block;font-size:14.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tmoChat .it .tx small{display:block;font-size:12.5px;opacity:.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
#tmoChat .it.un .tx b,#tmoChat .it.un .tx small{font-weight:800;opacity:1}
#tmoChat .it .r{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:11.5px;opacity:.75}
#tmoChat .it .dot{width:10px;height:10px;border-radius:50%;background:#4f7cff}
#tmoChat .emp{margin:auto;opacity:.6;text-align:center;font-size:13px;padding:30px}
#tmoChat .ms{flex:1;overflow-y:auto;padding:8px 10px 6px;display:flex;flex-direction:column}
#tmoChat .rw{display:flex;align-items:flex-end;gap:6px;margin-top:2px;position:relative}
#tmoChat .rw.me{justify-content:flex-end}#tmoChat .rw.first{margin-top:9px}
#tmoChat .sp{width:26px;flex:0 0 26px}
#tmoChat .rw,#tmoChat .ts,#tmoChat .seen,#tmoChat .typing,#tmoChat .who{border:0!important;padding:0!important;background:none}
#tmoChat .bb{max-width:74%;padding:8px 12px;font-size:14px;line-height:1.38;word-wrap:break-word;overflow-wrap:anywhere;white-space:pre-wrap;background:rgba(255,255,255,.13);border-radius:18px}
#tmoChat .rw.me .bb{background:linear-gradient(135deg,#4b5cf5,#3B4EF0);color:#fff}
#tmoChat .rw:not(.me):not(.first) .bb{border-top-left-radius:5px}#tmoChat .rw:not(.me):not(.last) .bb{border-bottom-left-radius:5px}
#tmoChat .rw.me:not(.first) .bb{border-top-right-radius:5px}#tmoChat .rw.me:not(.last) .bb{border-bottom-right-radius:5px}
#tmoChat .bb.big{font-size:34px;background:none!important;padding:0 2px}
#tmoChat .bb.un{background:none!important;border:1px dashed rgba(255,255,255,.3);opacity:.7;font-style:italic;font-size:12.5px}
#tmoChat .who{font-size:11px;opacity:.65;margin:8px 0 1px 34px}
#tmoChat .ts{text-align:center;font-size:11px;opacity:.6;margin:12px 0 4px}
#tmoChat .unsend{position:absolute;top:50%;transform:translateY(-50%);left:0;opacity:0;border:0;background:rgba(255,255,255,.14);color:inherit;border-radius:99px;font-size:11px;padding:3px 9px;cursor:pointer}
#tmoChat .rw.me:hover .unsend{opacity:1}
#tmoChat .seen{align-self:flex-end;font-size:11px;opacity:.65;margin:2px 4px 0}
#tmoChat .typing{display:flex;align-items:center;gap:6px;margin:8px 0 2px}
#tmoChat .typing .bb{display:flex;gap:4px;padding:11px 14px}#tmoChat .typing i{width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.5;animation:tcDot 1.2s infinite}
#tmoChat .typing i:nth-child(2){animation-delay:.2s}#tmoChat .typing i:nth-child(3){animation-delay:.4s}
@keyframes tcDot{0%,60%,100%{transform:none;opacity:.35}30%{transform:translateY(-4px);opacity:.95}}
#tmoChat .cmp{display:flex;align-items:flex-end;gap:8px;padding:8px 10px 10px;position:relative}
#tmoChat textarea{flex:1;resize:none;height:38px;max-height:96px;border-radius:20px;border:0;background:rgba(255,255,255,.12);color:inherit;padding:9px 14px;font:14px -apple-system,"Segoe UI",sans-serif;outline:none}
#tmoChat .cmp .ib{width:36px;height:36px;background:none;color:#7f93ff}#tmoChat .cmp .ib svg{width:22px;height:22px}
#tmoChat .emo{position:absolute;left:10px;right:10px;bottom:56px;background:#141b5a;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:8px;display:none;grid-template-columns:repeat(8,1fr);gap:2px;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#tmoChat .emo.on{display:grid}#tmoChat .emo button{border:0;background:none;font-size:21px;cursor:pointer;border-radius:8px;padding:3px}#tmoChat .emo button:hover{background:rgba(255,255,255,.12)}
[data-theme=light] #tmoChat{background:#fff;color:#10203c;border-color:rgba(20,48,90,.2)}
[data-theme=light] #tmoChat .av u{border-color:#fff}
[data-theme=light] #tmoChat .ib{background:rgba(16,40,80,.08)}[data-theme=light] #tmoChat .ib:hover{background:rgba(16,40,80,.16)}
[data-theme=light] #tmoChat .srch,[data-theme=light] #tmoChat textarea{background:#eef3f8;color:#10203c}
[data-theme=light] #tmoChat .it:hover{background:rgba(16,40,80,.06)}
[data-theme=light] #tmoChat .bb{background:#e9eef5}[data-theme=light] #tmoChat .rw.me .bb{color:#fff}
[data-theme=light] #tmoChat .unsend{background:rgba(16,40,80,.12)}[data-theme=light] #tmoChat .bb.un{border-color:rgba(16,40,80,.3)}
[data-theme=light] #tmoChat .emo{background:#fff;border-color:rgba(16,40,80,.18)}
#onlineNow .chip{display:inline-flex;align-items:center;gap:7px}#onlineNow .chip u{width:9px;height:9px;border-radius:50%;background:#31d66b;box-shadow:0 0 6px #31d66b}
#tmoCall{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:80;display:none;align-items:center;gap:12px;padding:10px 14px 10px 10px;border-radius:99px;background:#0d1347;color:#fff;border:1px solid rgba(255,255,255,.22);box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:-apple-system,"Segoe UI",Roboto,sans-serif;max-width:calc(100vw - 20px)}
#tmoCall.on{display:flex}#tmoCall .av{position:relative;flex:0 0 auto;display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;color:#fff;font-weight:700;font-size:15px}
#tmoCall.ring .av{animation:tcRing 1s ease-in-out infinite}
@keyframes tcRing{0%,100%{box-shadow:0 0 0 0 rgba(49,214,107,.6)}50%{box-shadow:0 0 0 12px rgba(49,214,107,0)}}
#tmoCall .t{min-width:110px}#tmoCall .t b{display:block;font-size:14.5px}#tmoCall .t small{font-size:12.5px;opacity:.75}
#tmoCall button{border:0;border-radius:50%;width:42px;height:42px;cursor:pointer;color:#fff;display:grid;place-items:center;padding:0;background:rgba(255,255,255,.16)}
#tmoCall button svg{width:20px;height:20px}#tmoCall .ok{background:#1fae52}#tmoCall .no{background:#e5484d}#tmoCall .mt.on{background:#fff;color:#0d1347}
#tmoCall .lnk{display:block;font-size:12px;color:#ffd27a;margin-top:2px}
@media print{#tmoChat,#tmoChatBtn,#tmoCall{display:none!important}}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  const btn=document.createElement('button');btn.id='tmoChatBtn';btn.type='button';btn.title='Office chat';
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/></svg><b></b><i></i>';
  const box=document.createElement('div');box.id='tmoChat';
  document.documentElement.appendChild(btn);document.documentElement.appendChild(box);

  const total=()=>Object.values(unread).reduce((a,b)=>a+b,0);
  const online=()=>people.filter(p=>p.online);
  function badge(){const n=total(),b=btn.querySelector('b');b.textContent=n>99?'99+':n;b.classList.toggle('on',n>0);btn.querySelector('i').classList.toggle('on',online().length>0);
    btn.title=online().length?('Office chat – online now: '+online().map(p=>p.name).join(', ')):'Office chat';
    const o=document.getElementById('onlineNow');if(o){const L=online();o.style.display='flex';o.innerHTML=L.length?'<span class="chip" style="background:none;border:0;padding-left:0">Online now</span>'+L.map(p=>`<span class="chip"><u></u>${esc(p.name)}</span>`).join(''):'<span class="chip" style="opacity:.7">Nobody else is online right now</span>'}}
  function beep(){try{const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=880;g.gain.setValueAtTime(.0001,a.currentTime);g.gain.exponentialRampToValueAtTime(.12,a.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.35);o.start();o.stop(a.currentTime+.4)}catch(e){}}

  /* ---------- chat list ---------- */
  function listView(){
    room=null;emojiOn=false;view='list';
    const items=[{room:'all',name:'Office (everyone)',group:true}].concat(groups.map(g=>({room:g.room,name:g.name,group:true,custom:true,n:g.members.length}))).concat(people.map(p=>({room:p.room,name:p.name,key:p.username,online:p.online})));
    const f=filt.toLowerCase();
    items.sort((a,b)=>((last[b.room]||{}).ts||0)-((last[a.room]||{}).ts||0)||a.name.localeCompare(b.name));
    const shown=items.filter(x=>f?x.name.toLowerCase().includes(f):(x.group||last[x.room]));   // people you have not talked to only appear when you search or when they are online
    const act=online();
    box.innerHTML=`<div class="hd"><h3>Chats</h3><button class="ib" id="cNG" title="New group chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="17" height="17"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg></button><button class="ib" id="cX" title="Close">&times;</button></div>
     <input class="srch" id="cS" placeholder="Search people" value="${esc(filt)}">
     <div class="sec"><u></u>Online now · ${act.length}</div>${act.length?`<div class="act">${act.map(p=>`<button data-r="${esc(p.room)}" title="${esc(p.name)}">${av(p.name,p.username,true)}<span class="t">${esc(p.name.split(' ')[0])}</span></button>`).join('')}</div>`:'<div class="none">Nobody else is online right now</div>'}<div class="sec lite">All chats</div>
     <div class="lst">${shown.map(x=>{const l=last[x.room],un=unread[x.room];const pre=l?((l.mine?'You: ':(x.group?(((people.find(p=>p.username===l.sender)||{}).name||l.sender).split(' ')[0]+': '):''))+l.body):(x.group?'Say hello to everyone':'Start a conversation');
      return `<button class="it${un?' un':''}" data-r="${esc(x.room)}">${x.group?grp():av(x.name,x.key,x.online)}<span class="tx"><b>${esc(x.name)}</b><small>${esc(pre)}</small></span><span class="r">${l?when(l.ts):''}${un?'<span class="dot"></span>':''}</span></button>`}).join('')||'<div class="emp">No one found.</div>'}${f?'':'<div class="none" style="padding-top:10px">To start a new chat, search a name or tap someone who is online.</div>'}</div>`;
    $('cX').onclick=closeAll;$('cNG').onclick=newGroupView;
    const s=$('cS');s.oninput=()=>{filt=s.value;const pos=s.selectionStart;listView();const n=$('cS');n.focus();n.setSelectionRange(pos,pos)};
    box.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>openRoom(b.dataset.r));
  }
  const $=id=>document.getElementById(id);


  /* ---------- group chats ---------- */
  function newGroupView(){
    view='new';room=null;
    box.innerHTML=`<div class="hd"><button class="ib" id="cB" title="Back">&#8592;</button><h3 style="font-size:17px">New group</h3><button class="ib" id="cX" title="Close">&times;</button></div>
     <input class="srch" id="gN" placeholder="Group name (e.g. Finance team)" maxlength="60">
     <div class="sec lite">Add people</div><div class="lst">${people.map(p=>`<label class="it" style="cursor:pointer">${av(p.name,p.username,p.online)}<span class="tx"><b>${esc(p.name)}</b></span><input type="checkbox" class="gm" value="${esc(p.username)}" style="width:18px;height:18px"></label>`).join('')||'<div class="emp">No other people yet.</div>'}</div>
     <div id="gE" class="none" style="color:#ff8aa8"></div><div class="cmp"><button class="ib" id="gGo" style="width:auto;border-radius:20px;padding:0 18px;background:#FFB454;color:#1b1030;font-weight:800;font-size:14px">Create group</button></div>`;
    $('cB').onclick=()=>listView();$('cX').onclick=closeAll;
    $('gGo').onclick=async()=>{const name=$('gN').value.trim(),m=[...box.querySelectorAll('.gm:checked')].map(x=>x.value);
      if(!name){$('gE').textContent='Give the group a name.';return}if(!m.length){$('gE').textContent='Choose at least one person.';return}
      try{const r=await api('POST','api/chat/groups',{name,members:m});await rooms();openRoom(r.room)}catch(e){$('gE').textContent='Could not create the group.'}};
  }
  function groupInfo(G){
    if(!G)return;view='info';
const mem=new Set(G.members.map(m=>m.username));const others=people.filter(p=>!mem.has(p.username));
    box.innerHTML=`<div class="hd"><button class="ib" id="cB" title="Back">&#8592;</button><h3 style="font-size:17px">${esc(G.name)}</h3><button class="ib" id="cX" title="Close">&times;</button></div>
     <div class="sec lite">${G.members.length} members</div><div class="lst">${G.members.map(m=>`<div class="it" style="cursor:default">${av(m.name,m.username,(people.find(p=>p.username===m.username)||{}).online)}<span class="tx"><b>${esc(m.name)}${m.username===me?' (you)':''}</b></span></div>`).join('')}
     ${others.length?`<div class="sec lite">Add people</div>${others.map(p=>`<label class="it" style="cursor:pointer">${av(p.name,p.username,p.online)}<span class="tx"><b>${esc(p.name)}</b></span><input type="checkbox" class="gm" value="${esc(p.username)}" style="width:18px;height:18px"></label>`).join('')}`:''}</div>
     <div class="cmp" style="gap:10px">${others.length?'<button class="ib" id="gAdd" style="width:auto;border-radius:20px;padding:0 16px;background:#3B4EF0;color:#fff;font-weight:700;font-size:13.5px">Add selected</button>':''}<button class="ib" id="gLv" style="width:auto;border-radius:20px;padding:0 16px;background:#e5484d;color:#fff;font-weight:700;font-size:13.5px">Leave group</button></div>`;
    $('cB').onclick=()=>openRoom(G.room);$('cX').onclick=closeAll;
    if($('gAdd'))$('gAdd').onclick=async()=>{const m=[...box.querySelectorAll('.gm:checked')].map(x=>x.value);if(!m.length)return;await api('POST','api/chat/groups/'+G.id+'/add',{members:m}).catch(()=>{});await rooms();openRoom(G.room)};
    $('gLv').onclick=async()=>{if(!confirm('Leave "'+G.name+'"?'))return;await api('POST','api/chat/groups/'+G.id+'/leave').catch(()=>{});room=null;await rooms();listView()};
  }

  /* ---------- a conversation ---------- */
  const EMO=['😀','😂','😍','🥰','😎','🤔','😅','😭','🙏','👍','👏','🎉','❤️','🔥','✅','🙌'];
  function openRoom(r){
    view='room';room=r;thread={messages:[],typing:[],seen_id:0,online:false};sig='';emojiOn=false;delete unread[r];badge();
    const isAll=r==='all',G=groups.find(x=>x.room===r),isG=!!G,p=people.find(x=>x.room===r);
    box.innerHTML=`<div class="hd"><button class="ib" id="cB" title="Back">&#8592;</button>${isAll||isG?grp('s'):av(p?p.name:'',p&&p.username,false,'s')}<div class="n"><b>${isAll?'Office (everyone)':isG?esc(G.name):esc(p?p.name:'')}</b><small id="cSub">${isAll?'All staff':isG?G.members.length+' members':''}</small></div>${isG?'<button class="ib" id="cInfo" title="Group members">&#9432;</button>':''}${isAll||isG||!window.RTCPeerConnection?'':'<button class="ib" id="cCall" title="Voice call"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></button>'}<button class="ib" id="cX" title="Close">&times;</button></div>
     <div class="ms" id="cM"><div class="emp">Loading…</div></div>
     <div class="emo" id="cE">${EMO.map(e=>`<button type="button">${e}</button>`).join('')}</div>
     <div class="cmp"><button class="ib" id="cEm" type="button" title="Emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg></button><textarea id="cI" rows="1" placeholder="Aa" maxlength="2000"></textarea><button class="ib" id="cSend" type="button" title="Send"></button></div>`;
    $('cB').onclick=async()=>{await rooms();listView()};$('cX').onclick=closeAll;
    if($('cCall')&&p)$('cCall').onclick=()=>startCall(p.username,p.name,p.room);
    if($('cInfo'))$('cInfo').onclick=()=>groupInfo(G);
    const I=$('cI');
    const sendIcon=()=>{$('cSend').innerHTML=I.value.trim()?'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5v-6.2l11-2.3-11-2.3V3.5L22 12z"/></svg>':'<span style="font-size:22px">👍</span>'};sendIcon();
    I.oninput=()=>{I.style.height='38px';I.style.height=Math.min(96,I.scrollHeight)+'px';sendIcon();if(Date.now()-lastTypeSent>2500){lastTypeSent=Date.now();api('POST','api/chat/'+encodeURIComponent(room)+'/typing').catch(()=>{})}};
    I.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};
    $('cSend').onclick=()=>send();
    $('cEm').onclick=()=>{emojiOn=!emojiOn;$('cE').classList.toggle('on',emojiOn)};
    $('cE').onclick=e=>{const b=e.target.closest('button');if(!b)return;I.value+=b.textContent;I.focus();sendIcon()};
    load(true);setTimeout(()=>I.focus(),50);
  }
  async function send(){const I=$('cI');if(!I)return;const t=I.value.trim()||'👍';I.value='';I.style.height='38px';$('cSend').innerHTML='<span style="font-size:22px">👍</span>';$('cE').classList.remove('on');emojiOn=false;
    try{await api('POST','api/chat/'+encodeURIComponent(room),{body:t});await load(true)}catch(x){I.value=t}}
  function render(force){
    const ms=$('cM');if(!ms)return;const d=thread,s=JSON.stringify([d.messages.map(m=>[m.id,m.deleted]),d.typing,d.seen_id,d.online]);
    if(s===sig&&!force)return;sig=s;
    const atEnd=ms.scrollHeight-ms.scrollTop-ms.clientHeight<80||force;
    const sub=$('cSub');if(sub&&room.startsWith('dm:'))sub.textContent=d.online?'Active now':'';
    let h='',prev=null;const M=d.messages,lastMine=[...M].reverse().find(m=>m.sender===me&&!m.deleted);
    M.forEach((m,i)=>{
      const mine=m.sender===me,nx=M[i+1];
      if(!prev||m.ts-prev.ts>1200)h+=`<div class="ts">${stamp(m.ts)}</div>`;
      const first=!prev||prev.sender!==m.sender||m.ts-prev.ts>1200||prev.deleted!==m.deleted&&false;
      const lastInGroup=!nx||nx.sender!==m.sender||nx.ts-m.ts>1200;
      if(!mine&&first&&(room==='all'||room.startsWith('g:')))h+=`<div class="who">${esc(m.name||m.sender)}</div>`;
      const big=!m.deleted&&/^(\p{Extended_Pictographic}|\u200d|\ufe0f|\s){1,6}$/u.test(m.body);
      h+=`<div class="rw${mine?' me':''}${first?' first':''}${lastInGroup?' last':''}">${mine?'':(lastInGroup?av(m.name||m.sender,m.sender,false,'xs'):'<span class="sp"></span>')}${mine&&!m.deleted?`<button class="unsend" data-u="${m.id}" title="Unsend">Unsend</button>`:''}<div class="bb${big?' big':''}${m.deleted?' un':''}">${m.deleted?(mine?'You unsent a message':'Message unsent'):esc(m.body)}</div></div>`;
      if(lastMine&&m.id===lastMine.id&&room!=='all'&&d.seen_id>=m.id)h+='<div class="seen">Seen</div>';
      prev=m;
    });
    if(!M.length)h='<div class="emp">No messages yet.<br>Say hello 👋</div>';
    if(d.typing.length)h+=`<div class="typing"><span class="sp"></span><div class="bb"><i></i><i></i><i></i></div></div>`;
    ms.innerHTML=h;if(atEnd)ms.scrollTop=ms.scrollHeight;
    ms.querySelectorAll('[data-u]').forEach(b=>b.onclick=async()=>{if(confirm('Unsend this message for everyone?')){await api('DELETE','api/chat/msg/'+b.dataset.u).catch(()=>{});load(false)}});
  }
  async function load(force){if(!room)return;try{const r=await api('GET','api/chat/'+encodeURIComponent(room));if(room){thread=r;if(r.messages.length){delete unread[room];badge()}render(force)}}catch(e){}}
  async function rooms(){
    try{const r=await api('GET','api/chat/rooms');me=r.me;httpsPort=r.https_port||0;people=r.people;groups=r.groups||[];last=r.last||{};const was=total();unread=r.unread||{};if(open&&room)delete unread[room];
      const t=total();if(prevTotal>=0&&t>prevTotal&&!(open&&room&&!document.hidden))beep();prevTotal=t;badge();btn.classList.add('on');return true}catch(e){btn.classList.remove('on');return false}}
  async function tick(){if(document.hidden)return;await rooms();if(open){if(room)await load(false);else if(view==='list'&&document.activeElement!==$('cS'))listView()}}
  function schedule(){clearInterval(timer);timer=setInterval(tick,open&&room?2500:open?5000:12000)}
  function closeAll(){open=false;box.classList.remove('on');schedule()}
  btn.onclick=async()=>{open=!open;box.classList.toggle('on',open);if(open){await rooms();room?openRoom(room):listView()}schedule()};

  /* ---------- voice calls (WebRTC between the two browsers; the server only relays the hello messages) ---------- */
  const PH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
  const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>';
  const cbox=document.createElement('div');cbox.id='tmoCall';document.documentElement.appendChild(cbox);
  const audio=document.createElement('audio');audio.autoplay=true;document.documentElement.appendChild(audio);
  let call=null,ringT=0,callPoll=0;
  const mmss=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const nameOf=u=>(people.find(p=>p.username===u)||{}).name||u;
  const sendSig=(to,kind,callId,sdp)=>api('POST','api/call/signal',{to,kind,callId,sdp}).catch(()=>{});
  function needSecure(){
    if(window.isSecureContext&&navigator.mediaDevices)return false;
    const url=httpsPort?('https://'+location.hostname+':'+httpsPort+location.pathname):'';
    alert('Voice calls need the secure copy of this site.\n'+(url?'Open it at:\n'+url+'\n\n(Your browser will show a one-time warning. Choose Advanced, then Continue.)':'Ask the administrator to set up the secure copy (make-cert.py).'));
    return true}
  function ui(){
    if(!call){cbox.classList.remove('on');cbox.classList.remove('ring');clearInterval(ringT);return}
    cbox.classList.add('on');cbox.classList.toggle('ring',call.state==='ringing'||call.state==='calling');
    const n=call.name,a=av(n,call.peer,false);
    const st={calling:'Calling…',ringing:'Incoming voice call',live:'<span id="cTm">'+mmss(call.secs||0)+'</span> · connected<br><span id="cDg" style="font-size:11.5px;opacity:.85">checking sound…</span>',connecting:'Connecting…'}[call.state]||'';
    let btns='';
    if(call.state==='ringing')btns=`<button class="ok" id="kOk" title="Answer">${PH}</button><button class="no" id="kNo" title="Decline">${PH}</button>`;
    else if(call.state==='live')btns=`<button class="mt${call.muted?' on':''}" id="kMt" title="Mute">${MIC}</button><button class="no" id="kNo" title="Hang up">${PH}</button>`;
    else btns=`<button class="no" id="kNo" title="Cancel">${PH}</button>`;
    cbox.innerHTML=a+`<div class="t"><b>${esc(n)}</b><small>${st}</small></div>`+btns;
    const ok=document.getElementById('kOk');if(ok)ok.onclick=acceptCall;
    const no=document.getElementById('kNo');if(no)no.onclick=()=>endCall(call.state==='ringing'?'decline':'hangup');
    const mt=document.getElementById('kMt');if(mt)mt.onclick=()=>{call.muted=!call.muted;call.stream.getAudioTracks().forEach(t=>t.enabled=!call.muted);ui()};
  }
  function gathered(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const f=()=>{if(pc.iceGatheringState==='complete'){pc.removeEventListener('icegatheringstatechange',f);res()}};pc.addEventListener('icegatheringstatechange',f);setTimeout(res,3500)})}
  function mkPc(){
    const pc=new RTCPeerConnection({iceServers:[]});
    pc.ontrack=e=>{audio.srcObject=e.streams[0];audio.play().catch(()=>{})};
    pc.onconnectionstatechange=()=>{if(!call)return;const s=pc.connectionState;
      if(s==='connected'&&call.state!=='live'){call.state='live';call.secs=0;call.t0=Date.now();clearInterval(call.tm);call.tm=setInterval(()=>{call.secs=Math.round((Date.now()-call.t0)/1000);const e=document.getElementById('cTm');if(e)e.textContent=mmss(call.secs);diag()},1000);ui()}
      else if(s==='failed'||s==='closed'||(s==='disconnected'&&call.state==='live'))setTimeout(()=>{if(call&&pc===call.pc&&['failed','closed','disconnected'].includes(pc.connectionState))endCall('lost')},2500)};
    return pc}
  const bar=v=>{const n=Math.min(5,Math.round(Math.sqrt(v||0)*9));return '▮'.repeat(n)+'▯'.repeat(5-n)};
  async function diag(){
    const c=call,el=document.getElementById('cDg');if(!c||!c.pc||!el)return;
    try{const st=await c.pc.getStats();let mine=0,theirs=0,bytes=0,pairs='';st.forEach(r=>{
        if(r.type==='media-source'&&r.kind==='audio')mine=r.audioLevel||0;
        if(r.type==='inbound-rtp'&&(r.kind==='audio'||r.mediaType==='audio')){theirs=r.audioLevel||0;bytes=r.bytesReceived||0}
        if(r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated)pairs=r.currentRoundTripTime!=null?Math.round(r.currentRoundTripTime*1000)+' ms':''});
      c.peak=Math.max(c.peak||0,mine);c.tpeak=Math.max(c.tpeak||0,theirs);
      let w='';if(c.secs>=5&&!c.peak)w=' ⚠ your microphone is silent';else if(c.secs>=5&&!bytes)w=' ⚠ no sound is arriving';else if(c.secs>=5&&bytes&&!c.tpeak)w=' ⚠ they seem silent';if(audio.paused&&audio.srcObject)w=' ⚠ click anywhere on the page to turn the sound on';
      el.innerHTML='You '+bar(mine)+' · Them '+bar(theirs)+w}catch(e){}
    if(audio.paused&&audio.srcObject)audio.play().catch(()=>{});
  }
  async function mic(){try{return await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch(e){alert('The microphone is not available. Please allow the microphone for this site and try again.');return null}}
  async function startCall(peer,name,roomId){
    if(call){alert('You are already in a call.');return}
    if(needSecure())return;
    const stream=await mic();if(!stream)return;
    const id=Math.random().toString(36).slice(2,12);
    call={id,peer,name,room:roomId,state:'calling',mine:true,stream,pc:mkPc()};
    stream.getTracks().forEach(t=>call.pc.addTrack(t,stream));ui();
    try{const o=await call.pc.createOffer();await call.pc.setLocalDescription(o);await gathered(call.pc);
      if(!call)return;await sendSig(peer,'offer',id,call.pc.localDescription.sdp)}catch(e){endCall('hangup');return}
    call.to=setTimeout(()=>{if(call&&call.state==='calling')endCall('hangup','noanswer')},45000);
  }
  function ringIn(m){
    if(call){sendSig(m.from,'busy',m.callId);return}
    call={id:m.callId,peer:m.from,name:m.name||nameOf(m.from),state:'ringing',mine:false,offer:m.sdp,room:(people.find(p=>p.username===m.from)||{}).room};ui();
    beep();clearInterval(ringT);ringT=setInterval(()=>{if(call&&call.state==='ringing')beep();else clearInterval(ringT)},2200);
    call.to=setTimeout(()=>{if(call&&call.state==='ringing')endCall('decline','missed')},45000);
  }
  async function acceptCall(){
    if(!call||call.state!=='ringing')return;
    if(needSecure())return;
    const stream=await mic();if(!stream)return;
    clearInterval(ringT);clearTimeout(call.to);call.stream=stream;call.state='connecting';call.pc=mkPc();stream.getTracks().forEach(t=>call.pc.addTrack(t,stream));ui();
    try{await call.pc.setRemoteDescription({type:'offer',sdp:call.offer});const a=await call.pc.createAnswer();await call.pc.setLocalDescription(a);await gathered(call.pc);
      await sendSig(call.peer,'answer',call.id,call.pc.localDescription.sdp)}catch(e){endCall('hangup')}
  }
  function endCall(kind,why){
    const c=call;if(!c)return;call=null;clearInterval(ringT);clearTimeout(c.to);clearInterval(c.tm);
    if(kind&&['hangup','decline','busy'].includes(kind))sendSig(c.peer,kind,c.id);
    try{c.pc&&c.pc.close()}catch(e){}try{c.stream&&c.stream.getTracks().forEach(t=>t.stop())}catch(e){}audio.srcObject=null;ui();
    if(c.mine&&c.room){const txt=c.secs!=null&&c.t0?('📞 Voice call · '+mmss(c.secs)):'📞 Missed voice call';api('POST','api/chat/'+encodeURIComponent(c.room),{body:txt}).then(()=>{if(open&&room===c.room)load(true)}).catch(()=>{})}
    if(why==='noanswer')alert(c.name+' did not answer.');
    else if(kind==='busy')alert(c.name+' is on another call.');
  }
  function onSignal(m){
    if(m.kind==='offer')return ringIn(m);
    if(!call||m.callId!==call.id)return;
    if(m.kind==='answer'&&call.mine&&call.state==='calling'){clearTimeout(call.to);call.state='connecting';ui();call.pc.setRemoteDescription({type:'answer',sdp:m.sdp}).catch(()=>endCall('hangup'))}
    else if(m.kind==='hangup'){const wasRing=call.state==='ringing';const c=call;endCall(null);if(wasRing)try{}catch(e){}}
    else if(m.kind==='decline'){const c=call;endCall(null);alert(c.name+' declined the call.')}
    else if(m.kind==='busy'){endCall(null);alert(((people.find(p=>p.username===m.from)||{}).name||'The person')+' is on another call.')}
  }
  async function pollCalls(){try{const r=await api('GET','api/call/poll');(r.signals||[]).forEach(onSignal)}catch(e){}}
  function startCallPoll(){clearInterval(callPoll);callPoll=setInterval(pollCalls,1500)}

  rooms().then(ok=>{if(ok){schedule();if(window.RTCPeerConnection)startCallPoll()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
})();
