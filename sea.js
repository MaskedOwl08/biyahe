/* Harbour scene behind every page. Day = light mode (daytime photo), Night = dark mode (night photo, port lights on).
   Choice is saved per browser (localStorage "tmo_theme"); first visit follows the clock (6am-6pm day). Remove this file's <script> tags to turn it all off. */
(function(){
  if(document.getElementById('sea'))return;
  let th;try{th=localStorage.getItem('tmo_theme')}catch(e){}
  if(th!=='light'&&th!=='dark'){const h=new Date().getHours();th=(h>=6&&h<18)?'light':'dark'}
  const root=document.documentElement;root.setAttribute('data-theme',th);

  /* ---- light positions, as % of the photo (1600x900 view) ---- */
  const P=[];const L=(x,y,c,s,d)=>P.push(`<i class="l ${c||''}" style="left:${(x/16).toFixed(2)}%;top:${(y/9).toFixed(2)}%;--s:${s||1};animation-delay:${(d||0).toFixed(2)}s"></i>`);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<=9;i++)L(446+i*(440/9),432+i*(110/9),'',1,rnd()*2);            // pier lamps
  for(let i=0;i<=6;i++)L(905+i*(335/6),548+i*(96/6),'',1,rnd()*2);              // sea-wall road lamps
  [[412,410],[426,414],[440,419]].forEach(p=>L(p[0],p[1],'w',.8,rnd()*2));       // ferry deck
  L(404,404,'r',.9,0);L(447,424,'g',.9,.5);                                       // ferry red/green
  [[650,490],[662,494],[640,496],[780,525],[795,528],[808,531]].forEach(p=>L(p[0],p[1],'w',1.3,rnd()*3)); // lit windows
  [[765,383],[901,392],[430,590],[535,513],[685,552]].forEach(p=>L(p[0],p[1],'w',.7,rnd()*3));           // boat lanterns
  for(let i=0;i<46;i++)L(1290+rnd()*300,390+rnd()*420,rnd()<.25?'w':'',.8+rnd()*.6,rnd()*4);            // town
  for(let i=0;i<16;i++)L(1380+rnd()*160,300+rnd()*70,'',.7,rnd()*4);                                      // far shore road
  const stars=Array.from({length:38},()=>`<b class="sx" style="left:${(rnd()*100).toFixed(1)}%;top:${(rnd()*21).toFixed(1)}%;animation-delay:${(rnd()*5).toFixed(1)}s"></b>`).join('');
  const lh=`<i class="lh" style="left:${(815/16).toFixed(2)}%;top:${(498/9).toFixed(2)}%"><u></u><u></u><s></s></i>`;

  const css=`#sea{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:#062f3f}
#sea .ph{position:absolute;left:50%;top:50%;width:max(104vw,184.9vh);height:max(58.5vw,104vh);transform:translate(-50%,-50%);animation:seaZoom 70s ease-in-out infinite alternate}
#sea .ph>div{position:absolute;inset:0;background-size:100% 100%;transition:opacity .8s}
#sea .dy{background-image:url(sea-day.jpg)}#sea .ng{background-image:url(sea-night.jpg)}
[data-theme=light] #sea .ng,[data-theme=dark] #sea .dy{opacity:0}
#sea .lights{opacity:0;transition:opacity .8s}[data-theme=dark] #sea .lights{opacity:1}
#sea .l{position:absolute;width:calc(7px*var(--s));height:calc(7px*var(--s));margin:calc(-3.5px*var(--s)) 0 0 calc(-3.5px*var(--s));border-radius:50%;background:#ffd98a;
 box-shadow:0 0 6px 2px rgba(255,208,110,.85),0 0 16px 6px rgba(255,180,70,.38);animation:seaTw 3.6s ease-in-out infinite}
#sea .l.w{background:#fff3d2;box-shadow:0 0 6px 2px rgba(255,240,200,.9),0 0 18px 7px rgba(255,220,150,.4)}
#sea .l.r{background:#ff4b4b;box-shadow:0 0 7px 3px rgba(255,60,60,.85)}#sea .l.g{background:#3dff9a;box-shadow:0 0 7px 3px rgba(60,255,150,.8)}
#sea .lh{position:absolute;width:0;height:0}
#sea .lh s{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 0 12px 6px rgba(255,255,220,.95),0 0 40px 18px rgba(255,240,170,.45);animation:seaPulse 3s ease-in-out infinite}
#sea .lh u{position:absolute;left:0;top:-5px;width:46vmax;height:10px;transform-origin:0 50%;background:linear-gradient(90deg,rgba(255,250,210,.7),rgba(255,250,210,0));clip-path:polygon(0 42%,100% 0,100% 100%,0 58%);animation:seaSweep 9s linear infinite}
#sea .lh u+u{animation-delay:-4.5s}
#sea .sx{position:absolute;width:2px;height:2px;border-radius:50%;background:#fff;opacity:0;animation:seaStar 4.5s ease-in-out infinite}
[data-theme=dark] #sea .sx{opacity:.85}
#sea .ov{position:absolute;inset:0;transition:background .6s}
[data-theme=dark] #sea .ov{background:linear-gradient(180deg,rgba(3,8,36,.3),rgba(3,10,40,.5))}
[data-theme=light] #sea .ov{background:linear-gradient(180deg,rgba(235,245,252,.28),rgba(235,245,252,.5))}
@keyframes seaZoom{from{transform:translate(-50%,-50%) scale(1)}to{transform:translate(-50%,-50%) scale(1.05)}}
@keyframes seaTw{0%,100%{opacity:1}45%{opacity:.62}70%{opacity:.95}}
@keyframes seaPulse{0%,100%{opacity:.75;transform:scale(.9)}50%{opacity:1;transform:scale(1.12)}}
@keyframes seaSweep{0%{transform:rotate(0) scaleY(1);opacity:.9}25%{transform:rotate(90deg) scaleY(.2);opacity:.25}50%{transform:rotate(180deg) scaleY(1);opacity:.9}75%{transform:rotate(270deg) scaleY(.2);opacity:.25}100%{transform:rotate(360deg) scaleY(1);opacity:.9}}
@keyframes seaStar{0%,100%{transform:scale(1);filter:none}50%{transform:scale(1.6);filter:brightness(1.6)}}
@media(prefers-reduced-motion:reduce){#sea *{animation:none!important}}
#tmoTheme{position:fixed;right:16px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(8,14,50,.72);color:#fff;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(6px);padding:0;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#tmoTheme:hover{transform:scale(1.08)}#tmoTheme svg{width:19px;height:19px}
[data-theme=light] #tmoTheme{background:rgba(255,255,255,.85);color:#15305a;border-color:rgba(20,48,90,.25)}
#tmoTheme .sun{display:none}[data-theme=dark] #tmoTheme .sun{display:block}[data-theme=dark] #tmoTheme .moon{display:none}
@media print{#sea,#tmoTheme{display:none!important}}
/* ---- light-mode colours for the shell pages and the hub ---- */
html[data-theme=light]{--bg:#e6f1f8;--panel:#fff;--p2:#eef4f9;--panel2:#eef4f9;--line:rgba(16,40,80,.15);--tx:#10203c;--text:#10203c;--mu:#52617f;--muted:#52617f}
html[data-theme=light] body{background:transparent!important}
html[data-theme=light] .shell{background:rgba(255,255,255,.58)}
html[data-theme=light] .rail,html[data-theme=light] .menu,html[data-theme=light] aside{background:rgba(10,24,64,.9)}
html[data-theme=light] .credit{color:rgba(16,32,60,.7)}
html[data-theme=light] .tabs button:hover{background:rgba(16,40,80,.07)}html[data-theme=light] .tabs button.on{background:rgba(59,78,240,.16);color:#1a2a8a}
html[data-theme=light] .btn.s{background:rgba(16,40,80,.07)}
html[data-theme=light] tr.row2:hover td{background:rgba(16,40,80,.05)}
html[data-theme=light] .mbg{background:rgba(220,232,244,.7)}
html[data-theme=light] .tabs button{color:#2c3c66}
html[data-theme=light] .welcome{background:rgba(255,255,255,.72)}html[data-theme=light] .welcome p{color:#3a4a70}
html[data-theme=light] .chip{background:rgba(16,40,80,.07);color:#1f2f58}
html[data-theme=light] aside,html[data-theme=light] .rail,html[data-theme=light] .menu{--text:#F1F5FF;--tx:#F1F5FF;--muted:#9aa6d8;--mu:#9aa6d8;--line:rgba(255,255,255,.1)}
html[data-theme=light] .k,html[data-theme=light] .card{background:rgba(255,255,255,.86)}
html[data-theme=light] .k small{color:#2c3c66}
html[data-theme=light] aside,html[data-theme=light] .rail,html[data-theme=light] .menu{color:#F1F5FF}
html[data-theme=light] .k .ic{background:rgba(16,40,80,.07)}
html[data-theme=light]{--card:rgba(255,255,255,.88);--bd:rgba(16,40,80,.15)}
html[data-theme=light] .tool .bd{background:rgba(16,40,80,.1)}
html[data-theme=light] .tool.off{opacity:.7}
html[data-theme=light] input,html[data-theme=light] select,html[data-theme=light] textarea{background:#fff;color:#10203c;border-color:rgba(16,40,80,.28)}
html[data-theme=light] input::placeholder,html[data-theme=light] textarea::placeholder{color:#7b88a6}
html[data-theme=light] .btn.s{color:#10203c;border-color:rgba(16,40,80,.22)}
html[data-theme=light] .modal{background:#fff;color:#10203c}
html[data-theme=light] th{color:#3a4a70}
html[data-theme=light] .sync{color:#3a4a70}`;
  const st=document.createElement('style');st.id='seaCss';st.textContent=css;document.head.appendChild(st);

  const d=document.createElement('div');d.id='sea';
  d.innerHTML='<div class="ph"><div class="dy"></div><div class="ng"></div><div class="lights">'+stars+P.join('')+lh+'</div></div><div class="ov"></div>';
  root.appendChild(d);

  const btn=document.createElement('button');btn.id='tmoTheme';btn.type='button';
  btn.innerHTML='<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const sync=()=>{const n=root.getAttribute('data-theme')==='dark';btn.title=n?'Switch to day (light mode)':'Switch to night (dark mode)'};
  btn.onclick=()=>{const n=root.getAttribute('data-theme')==='dark'?'light':'dark';root.setAttribute('data-theme',n);try{localStorage.setItem('tmo_theme',n)}catch(e){}sync()};
  sync();root.appendChild(btn);
})();
