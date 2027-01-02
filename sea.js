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
html[data-theme=light] .k,html[data-theme=light] a.card{background:rgba(255,255,255,.86)}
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

  /* ================= SEASONS (just for fun): Normal / Summer / Rainy / Christmas. Saved in localStorage "tmo_season". ================= */
  let se='none';try{se=localStorage.getItem('tmo_season')||'none'}catch(e){}
  const SEASONS=[['none','Normal','M4 12h16'],['summer','Summer (dry season)',''],['rain','Rainy season (habagat)',''],['xmas','Christmas (Paskuhan)',''],['snow','Snow (just for fun)',''],['lent','Lent (Kuwaresma / Holy Week)',''],['undas','Undas (November 1)','']];
  const scss=`#seaFx{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
#seaFx .sun{position:absolute;right:-8vmax;top:-10vmax;width:46vmax;height:46vmax;border-radius:50%;background:radial-gradient(circle,rgba(255,244,190,.95) 0,rgba(255,220,120,.5) 22%,rgba(255,190,80,.16) 45%,transparent 68%);animation:seaSun 7s ease-in-out infinite alternate}
#seaFx .rays{position:absolute;right:-22vmax;top:-26vmax;width:70vmax;height:70vmax;background:repeating-conic-gradient(from 0deg,rgba(255,240,170,.16) 0 6deg,transparent 6deg 18deg);border-radius:50%;animation:seaRays 90s linear infinite;-webkit-mask:radial-gradient(circle,#000 0,transparent 62%);mask:radial-gradient(circle,#000 0,transparent 62%)}
#seaFx .warm{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,196,90,.16),rgba(255,160,60,.05))}
#seaFx .dim{position:absolute;inset:0;background:rgba(40,56,84,.42)}
#seaFx .rd{position:absolute;top:-12vh;width:1.5px;height:9vh;background:linear-gradient(180deg,rgba(210,230,255,0),rgba(210,230,255,.7));animation:seaRain .75s linear infinite}
#seaFx .sf{position:absolute;top:-4vh;border-radius:50%;background:#fff;box-shadow:0 0 6px 1px rgba(255,255,255,.75);animation:seaSnow linear infinite}
#seaFx .chill{position:absolute;inset:0;background:linear-gradient(180deg,rgba(190,215,255,.16),rgba(230,240,255,.2))}
#seaFx .pur{position:absolute;inset:0;background:linear-gradient(180deg,rgba(88,44,140,.38),rgba(60,28,100,.5))}
#seaFx .cross{position:absolute;left:9%;top:12vh;width:64px;height:100px;opacity:.5;filter:drop-shadow(0 0 16px rgba(230,210,255,.85));animation:seaPulse 6s ease-in-out infinite}
#seaFx .cd{position:absolute;bottom:0;width:10px;height:38px;border-radius:3px 3px 0 0;background:linear-gradient(90deg,#efe6d2,#fff8e6,#dccfb2)}
#seaFx .cd:before{content:"";position:absolute;left:50%;top:-22px;width:12px;height:22px;margin-left:-6px;border-radius:50% 50% 50% 50%/65% 65% 35% 35%;background:radial-gradient(ellipse at 50% 72%,#fff6c4 0,#ffc34a 45%,rgba(255,120,20,.85) 100%);box-shadow:0 0 14px 6px rgba(255,170,40,.6),0 0 42px 18px rgba(255,140,30,.25);transform-origin:50% 100%;animation:seaFlame .7s ease-in-out infinite alternate}
#seaFx .glow{position:absolute;left:0;right:0;bottom:0;height:34vh;background:linear-gradient(0deg,rgba(255,150,40,.3),transparent)}
#seaFx .mar{position:absolute;bottom:0;width:18px;height:18px;border-radius:50% 50% 40% 40%;background:radial-gradient(circle,#ffd24a,#ff9b21);box-shadow:0 0 12px 3px rgba(255,170,40,.5);margin-bottom:-4px}
#seaFx .em{position:absolute;bottom:0;width:3px;height:3px;border-radius:50%;background:#ffcf6b;box-shadow:0 0 6px 2px rgba(255,180,70,.8);animation:seaEmber linear infinite}
#seaFx .fl{position:absolute;inset:0;background:#dfe9ff;opacity:0;animation:seaFlash 11s linear infinite}
#seaFx .xl{position:absolute;left:0;right:0;top:0;height:40px;background:none}
#seaFx .wire{position:absolute;left:-2%;right:-2%;top:-14px;height:34px;border-bottom:2px solid rgba(20,20,20,.55);border-radius:0 0 50% 50%/0 0 100% 100%}
#seaFx .bulb{position:absolute;width:9px;height:13px;border-radius:50% 50% 55% 55%;background:var(--c);box-shadow:0 0 8px 3px var(--c);animation:seaBulb 1.6s ease-in-out infinite}
#seaFx .bulb:before{content:"";position:absolute;left:2px;top:-4px;width:5px;height:4px;background:#222;border-radius:1px}
#seaFx .tw{position:absolute;width:4px;height:4px;border-radius:50%;background:#fff;box-shadow:0 0 7px 2px rgba(255,255,255,.8);animation:seaSpark 6s linear infinite}
#seaFx .parol{position:absolute;top:0;width:54px;height:92px;transform-origin:50% 0;animation:seaSwing 4.5s ease-in-out infinite}
#seaFx .parol svg{width:100%;height:100%;filter:drop-shadow(0 0 10px var(--c))}
#seaFx.front{z-index:55}
@keyframes seaSun{from{transform:scale(.95);opacity:.85}to{transform:scale(1.08);opacity:1}}
@keyframes seaRays{to{transform:rotate(360deg)}}
@keyframes seaSnow{0%{transform:translate(0,0);opacity:0}8%{opacity:.95}50%{transform:translate(28px,55vh)}100%{transform:translate(-12px,106vh);opacity:.9}}
@keyframes seaFlame{from{transform:scale(1,.92) rotate(-3deg)}to{transform:scale(.92,1.1) rotate(3deg)}}
@keyframes seaEmber{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(24px,-60vh);opacity:0}}
@keyframes seaRain{to{transform:translate(-3vh,118vh)}}
@keyframes seaFlash{0%,92%,100%{opacity:0}93%{opacity:.6}94%{opacity:.05}95%{opacity:.5}97%{opacity:0}}
@keyframes seaBulb{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes seaSpark{0%{transform:translateY(-4vh);opacity:0}10%{opacity:1}100%{transform:translateY(104vh) translateX(30px);opacity:0}}
@keyframes seaSwing{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@media(prefers-reduced-motion:reduce){#seaFx *{animation:none!important}}
@media print{#seaFx{display:none!important}}
#tmoSeason{position:fixed;right:62px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(8,14,50,.72);color:#fff;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(6px);padding:0;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#tmoSeason:hover{transform:scale(1.08)}#tmoSeason svg{width:19px;height:19px}
[data-theme=light] #tmoSeason{background:rgba(255,255,255,.85);color:#15305a;border-color:rgba(20,48,90,.25)}
#tmoSeasonMenu{position:fixed;right:16px;bottom:60px;z-index:61;min-width:210px;padding:6px;border-radius:14px;background:rgba(8,14,50,.95);border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 30px rgba(0,0,0,.45);display:none}
#tmoSeasonMenu.on{display:block}
#tmoSeasonMenu button{display:flex;width:100%;align-items:center;gap:10px;padding:9px 12px;border:0;border-radius:9px;background:none;color:#eef2ff;font-weight:600;font-size:13.5px;font-family:inherit;cursor:pointer;text-align:left}
#tmoSeasonMenu button:hover{background:rgba(255,255,255,.1)}#tmoSeasonMenu button.on{background:#3B4EF0;color:#fff}
[data-theme=light] #tmoSeasonMenu{background:rgba(255,255,255,.97);border-color:rgba(20,48,90,.2)}[data-theme=light] #tmoSeasonMenu button{color:#10203c}[data-theme=light] #tmoSeasonMenu button:hover{background:rgba(16,40,80,.08)}[data-theme=light] #tmoSeasonMenu button.on{color:#fff}`;
  const sst=document.createElement('style');sst.textContent=scss;document.head.appendChild(sst);
  const fx=document.createElement('div');fx.id='seaFx';root.appendChild(fx);
  let sd=11;const r2=()=>(sd=(sd*16807)%2147483647)/2147483647;
  function build(){
    fx.className='';fx.innerHTML='';
    if(se==='summer')fx.innerHTML='<div class="warm"></div><div class="rays"></div><div class="sun"></div>';
    else if(se==='rain'){let h='<div class="dim"></div><div class="fl"></div>';for(let i=0;i<70;i++)h+=`<i class="rd" style="left:${(r2()*108).toFixed(1)}%;animation-delay:${(-r2()*1.2).toFixed(2)}s;animation-duration:${(.55+r2()*.5).toFixed(2)}s;opacity:${(.35+r2()*.5).toFixed(2)}"></i>`;fx.innerHTML=h}
    else if(se==='snow'){let h='<div class="chill"></div>';for(let i=0;i<90;i++){const z=2+r2()*5;h+=`<i class="sf" style="left:${(r2()*100).toFixed(1)}%;width:${z.toFixed(1)}px;height:${z.toFixed(1)}px;opacity:${(.5+r2()*.5).toFixed(2)};animation-duration:${(7+r2()*9).toFixed(1)}s;animation-delay:${(-r2()*14).toFixed(1)}s"></i>`}fx.innerHTML=h}
    else if(se==='lent'){let h='<div class="pur"></div><svg class="cross" viewBox="0 0 64 100"><path d="M26 0h12v30h26v12H38v58H26V42H0V30h26z" fill="#eadcff"/></svg>';for(let i=0;i<18;i++)h+=`<i class="em" style="left:${(r2()*100).toFixed(1)}%;animation-duration:${(9+r2()*8).toFixed(1)}s;animation-delay:${(-r2()*14).toFixed(1)}s;background:#e6d4ff;box-shadow:0 0 6px 2px rgba(200,170,255,.8)"></i>`;fx.innerHTML=h}
    else if(se==='undas'){let h='<div class="glow"></div>';const n=Math.ceil(innerWidth/46);for(let i=0;i<n;i++){const x=(i+.5)*(100/n)+(r2()-.5)*1.4;const hh=24+r2()*30;h+=`<i class="cd" style="left:${x.toFixed(2)}%;height:${hh.toFixed(0)}px"><i style="display:none"></i></i>`}for(let i=0;i<Math.ceil(n/3);i++)h+=`<i class="mar" style="left:${(r2()*97).toFixed(1)}%;bottom:${(44+r2()*10).toFixed(0)}px"></i>`;for(let i=0;i<26;i++)h+=`<i class="em" style="left:${(r2()*100).toFixed(1)}%;animation-duration:${(7+r2()*8).toFixed(1)}s;animation-delay:${(-r2()*12).toFixed(1)}s"></i>`;fx.innerHTML=h}
    else if(se==='xmas'){
      fx.className='front';const C=['#ff3b3b','#ffd23b','#3dd96b','#3b9bff','#ff7ad9'];let h='<div class="wire"></div>';
      for(let i=0;i<34;i++){const x=i*3.1+1,y=Math.sin(i/33*Math.PI)*26-8;h+=`<i class="bulb" style="--c:${C[i%5]};left:${x}%;top:${y+14}px;animation-delay:${(i%5)*.3}s"></i>`}
      const star=c=>`<svg viewBox="0 0 60 100"><line x1="30" y1="0" x2="30" y2="14" stroke="#ddd" stroke-width="1.5"/><path d="M30 14 L36 30 L54 24 L42 38 L56 52 L38 50 L34 70 L30 56 L26 70 L22 50 L4 52 L18 38 L6 24 L24 30Z" fill="${c}" stroke="#fff3" stroke-width="1"/><path d="M26 70 L22 92 M30 72 L30 98 M34 70 L38 92" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/><circle cx="30" cy="40" r="7" fill="#fff8" /></svg>`;
      h+=`<div class="parol" style="right:70px;--c:#ffbe2e;animation-delay:-1s">${star('#ffbe2e')}</div><div class="parol" style="right:16px;top:6px;width:42px;height:72px;--c:#ff4d6d;animation-delay:-3s">${star('#ff4d6d')}</div>`;
      fx.innerHTML=h;
      const bg=document.createElement('div');bg.style.cssText='position:fixed;inset:0;z-index:-1;pointer-events:none';
      let t='';for(let i=0;i<26;i++)t+=`<i class="tw" style="left:${(r2()*100).toFixed(1)}%;animation-delay:${(-r2()*6).toFixed(1)}s;animation-duration:${(5+r2()*5).toFixed(1)}s"></i>`;
      bg.innerHTML=t;bg.className='xbg';fx.appendChild(bg)}
    document.querySelectorAll('#tmoSeasonMenu button').forEach(b=>b.classList.toggle('on',b.dataset.k===se));
  }
  const sb=document.createElement('button');sb.id='tmoSeason';sb.type='button';sb.title='Change the season';
  sb.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
  const sm=document.createElement('div');sm.id='tmoSeasonMenu';
  const ICO={none:'🌤️',summer:'☀️',rain:'🌧️',xmas:'🎄',snow:'☃️',lent:'✝️',undas:'🕯️'};
  sm.innerHTML=SEASONS.map(x=>`<button type="button" data-k="${x[0]}"><span>${ICO[x[0]]}</span>${x[1]}</button>`).join('');
  sm.onclick=e=>{const b=e.target.closest('button');if(!b)return;se=b.dataset.k;try{localStorage.setItem('tmo_season',se)}catch(x){}build();sm.classList.remove('on')};
  sb.onclick=e=>{e.stopPropagation();sm.classList.toggle('on')};
  document.addEventListener('click',e=>{if(!sm.contains(e.target))sm.classList.remove('on')});
  root.appendChild(sb);root.appendChild(sm);build();
})();
