/* Harbour background: the port photo behind every page, with a couple of bangkas drifting across.
   Lives on <html> (not <body>) so pages that rebuild their body keep it. Remove this file's <script> tag to turn it off. */
(function(){
  if(document.getElementById('sea'))return;
  const boat=`<svg viewBox="0 0 130 64" aria-hidden="true">
   <g stroke="#f4efe6" stroke-width="2.2" stroke-linecap="round" opacity=".95"><path d="M38 12V52M66 12V52M94 12V52"/></g>
   <rect x="22" y="6" width="86" height="7" rx="3.5" fill="#f1f5f4"/><rect x="22" y="51" width="86" height="7" rx="3.5" fill="#f1f5f4"/>
   <path d="M4 32 C30 22 78 24 124 32 C78 40 30 42 4 32Z" fill="#c62f3b"/>
   <path d="M14 32 C40 26 80 27 116 32 C80 37 40 38 14 32Z" fill="#f6e3b3"/>
   <path d="M118 32l8 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
  const css=`#sea{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:#062f3f}
#sea .ph{position:absolute;inset:-3%;background:url(sea-bg.jpg) center/cover no-repeat;animation:seaZoom 70s ease-in-out infinite alternate}
#sea .ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,8,36,.5),rgba(3,10,40,.7))}
#sea .b{position:absolute;left:0;top:0;width:96px;height:48px;will-change:transform}
#sea .b i{position:absolute;right:88%;top:50%;width:150px;height:26px;margin-top:-13px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.26));clip-path:polygon(0 0,100% 42%,100% 58%,0 100%)}
#sea .b svg{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45));animation:seaBob 4.2s ease-in-out infinite}
#sea .b1{top:31%;animation:seaR 80s linear infinite}
#sea .b2{top:68%;width:70px;height:35px;animation:seaL 115s linear infinite;animation-delay:-40s}
#sea .b2 svg{transform:scaleX(-1)}#sea .b2 i{right:auto;left:88%;transform:scaleX(-1)}
@keyframes seaR{from{transform:translateX(-14vw)}to{transform:translateX(112vw)}}
@keyframes seaL{from{transform:translateX(112vw)}to{transform:translateX(-14vw)}}
@keyframes seaBob{0%,100%{transform:translateY(-2px) rotate(-1.4deg)}50%{transform:translateY(3px) rotate(1.4deg)}}
@keyframes seaZoom{from{transform:scale(1)}to{transform:scale(1.06)}}
@media(prefers-reduced-motion:reduce){#sea *{animation:none!important}}
@media print{#sea{display:none}}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const d=document.createElement('div');d.id='sea';
  d.innerHTML='<div class="ph"></div><div class="ov"></div><div class="b b1"><i></i>'+boat+'</div><div class="b b2"><i></i>'+boat+'</div>';
  document.documentElement.appendChild(d);
})();
