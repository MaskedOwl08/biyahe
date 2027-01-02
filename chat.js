/* Office chat, Messenger style (local server only). Chat list with avatars and green "active" dots, bubbles, Seen, typing dots,
   emoji, thumbs-up, unsend. Messages stay on this PC (database + backups). Remove the <script src="chat.js"> tags to turn it off. */
(function(){
  if(window.__tmoChat)return;window.__tmoChat=1;
  const base=(function(){const s=document.currentScript&&document.currentScript.src;return s?s.replace(/[^\/]*$/,''):''})();
  const api=(m,u,b)=>fetch(base+u,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json','X-TMO':'1'},body:b?JSON.stringify(b):undefined}).then(r=>r.ok?r.json():Promise.reject(r.status));
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let me='',people=[],unread={},last={},room=null,open=false,timer=0,sig='',lastTypeSent=0,filt='',thread={messages:[],typing:[],seen_id:0,online:false},prevTotal=-1,emojiOn=false;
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
@media print{#tmoChat,#tmoChatBtn{display:none!important}}`;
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
    room=null;emojiOn=false;
    const items=[{room:'all',name:'Office (everyone)',group:true}].concat(people.map(p=>({room:p.room,name:p.name,key:p.username,online:p.online})));
    const f=filt.toLowerCase();
    items.sort((a,b)=>((last[b.room]||{}).ts||0)-((last[a.room]||{}).ts||0)||a.name.localeCompare(b.name));
    const shown=items.filter(x=>!f||x.name.toLowerCase().includes(f));
    const act=online();
    box.innerHTML=`<div class="hd"><h3>Chats</h3><button class="ib" id="cX" title="Close">&times;</button></div>
     <input class="srch" id="cS" placeholder="Search people" value="${esc(filt)}">
     ${act.length?`<div class="act">${act.map(p=>`<button data-r="${esc(p.room)}">${av(p.name,p.username,true)}<span class="t">${esc(p.name.split(' ')[0])}</span></button>`).join('')}</div>`:''}
     <div class="lst">${shown.map(x=>{const l=last[x.room],un=unread[x.room];const pre=l?((l.mine?'You: ':(x.group?(((people.find(p=>p.username===l.sender)||{}).name||l.sender).split(' ')[0]+': '):''))+l.body):(x.group?'Say hello to everyone':'Start a conversation');
      return `<button class="it${un?' un':''}" data-r="${esc(x.room)}">${x.group?grp():av(x.name,x.key,x.online)}<span class="tx"><b>${esc(x.name)}</b><small>${esc(pre)}</small></span><span class="r">${l?when(l.ts):''}${un?'<span class="dot"></span>':''}</span></button>`}).join('')||'<div class="emp">No one found.</div>'}</div>`;
    $('cX').onclick=closeAll;
    const s=$('cS');s.oninput=()=>{filt=s.value;const pos=s.selectionStart;listView();const n=$('cS');n.focus();n.setSelectionRange(pos,pos)};
    box.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>openRoom(b.dataset.r));
  }
  const $=id=>document.getElementById(id);

  /* ---------- a conversation ---------- */
  const EMO=['😀','😂','😍','🥰','😎','🤔','😅','😭','🙏','👍','👏','🎉','❤️','🔥','✅','🙌'];
  function openRoom(r){
    room=r;thread={messages:[],typing:[],seen_id:0,online:false};sig='';emojiOn=false;delete unread[r];badge();
    const isAll=r==='all',p=people.find(x=>x.room===r);
    box.innerHTML=`<div class="hd"><button class="ib" id="cB" title="Back">&#8592;</button>${isAll?grp('s'):av(p?p.name:'',p&&p.username,false,'s')}<div class="n"><b>${isAll?'Office (everyone)':esc(p?p.name:'')}</b><small id="cSub">${isAll?'All staff':''}</small></div><button class="ib" id="cX" title="Close">&times;</button></div>
     <div class="ms" id="cM"><div class="emp">Loading…</div></div>
     <div class="emo" id="cE">${EMO.map(e=>`<button type="button">${e}</button>`).join('')}</div>
     <div class="cmp"><button class="ib" id="cEm" type="button" title="Emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg></button><textarea id="cI" rows="1" placeholder="Aa" maxlength="2000"></textarea><button class="ib" id="cSend" type="button" title="Send"></button></div>`;
    $('cB').onclick=async()=>{await rooms();listView()};$('cX').onclick=closeAll;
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
    const sub=$('cSub');if(sub&&room!=='all')sub.textContent=d.online?'Active now':'';
    let h='',prev=null;const M=d.messages,lastMine=[...M].reverse().find(m=>m.sender===me&&!m.deleted);
    M.forEach((m,i)=>{
      const mine=m.sender===me,nx=M[i+1];
      if(!prev||m.ts-prev.ts>1200)h+=`<div class="ts">${stamp(m.ts)}</div>`;
      const first=!prev||prev.sender!==m.sender||m.ts-prev.ts>1200||prev.deleted!==m.deleted&&false;
      const lastInGroup=!nx||nx.sender!==m.sender||nx.ts-m.ts>1200;
      if(!mine&&first&&room==='all')h+=`<div class="who">${esc(m.name||m.sender)}</div>`;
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
    try{const r=await api('GET','api/chat/rooms');me=r.me;people=r.people;last=r.last||{};const was=total();unread=r.unread||{};if(open&&room)delete unread[room];
      const t=total();if(prevTotal>=0&&t>prevTotal&&!(open&&room&&!document.hidden))beep();prevTotal=t;badge();btn.classList.add('on');return true}catch(e){btn.classList.remove('on');return false}}
  async function tick(){if(document.hidden)return;await rooms();if(open){if(room)await load(false);else if(document.activeElement!==$('cS'))listView()}}
  function schedule(){clearInterval(timer);timer=setInterval(tick,open&&room?2500:open?5000:12000)}
  function closeAll(){open=false;box.classList.remove('on');schedule()}
  btn.onclick=async()=>{open=!open;box.classList.toggle('on',open);if(open){await rooms();room?openRoom(room):listView()}schedule()};
  rooms().then(ok=>{if(ok)schedule()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
})();
