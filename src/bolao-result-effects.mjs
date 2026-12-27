// Efeitos decorativos de resultado, sem tocar no conteúdo nem no layout.
export const RESULT_EFFECT_MS=3000;
const palette=["#4d8a5e","#d3a64c","#af7059","#7ca18b","#859aa2"];
const random=(min,max)=>min+Math.random()*(max-min);
export function createPoolResultEffects({doc=globalThis.document,win=globalThis.window,active=()=>true}={}){
  let state=null;
  const media=win?.matchMedia?.("(prefers-reduced-motion: reduce)");
  function stop(){
    if(!state)return;
    const current=state;state=null;
    if(current.frame!==null)win.cancelAnimationFrame(current.frame);
    if(current.timer!==null)win.clearTimeout(current.timer);
    current.canvas.remove();current.skip.remove();
    doc.body.classList.remove("pool-result-muted");
  }
  function start(won){
    stop();
    if(!doc?.body||!doc.createElement||!win?.requestAnimationFrame||media?.matches||!active())return false;
    const canvas=doc.createElement("canvas"),skip=doc.createElement("button");
    let ctx;
    try{ctx=canvas.getContext("2d");}catch{return false;}
    if(!ctx)return false;
    canvas.className="pool-result-particles";canvas.setAttribute("aria-hidden","true");
    skip.className="pool-result-skip";skip.type="button";skip.textContent="Pular";
    skip.setAttribute("aria-label","Pular animação do resultado");
    skip.addEventListener("click",stop);
    const current={canvas,skip,frame:null,timer:null,start:null,w:0,h:0,particles:[]};
    state=current;
    doc.body.append(canvas,skip);
    if(!won)doc.body.classList.add("pool-result-muted");
    function resize(){
      const w=Math.max(1,Math.round(win.innerWidth/2)),h=Math.max(1,Math.round(win.innerHeight/2));
      if(w===current.w&&h===current.h)return;
      current.w=w;current.h=h;canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=false;
      if(!current.particles.length){
        const count=Math.round(Math.max(30,Math.min(won?72:90,w*h/1300)));
        current.particles=Array.from({length:count},(_,i)=>({x:Math.random(),y:Math.random(),v:random(won?42:58,won?78:115),drift:random(-8,8),size:Math.round(random(1,3)),color:palette[i%palette.length],offset:random(0,Math.PI*2)}));
      }
    }
    function draw(now){
      if(state!==current)return;
      if(!active()||media?.matches||doc.visibilityState==="hidden"){stop();return;}
      if(current.start===null)current.start=now;
      const ms=Math.max(0,now-current.start);
      if(ms>=RESULT_EFFECT_MS){stop();return;}
      resize();
      const t=ms/1000,{w,h,particles}=current;
      const opacity=Math.min(1,ms/300,(RESULT_EFFECT_MS-ms)/400);
      ctx.clearRect(0,0,w,h);
      for(const p of particles){
        const x=Math.round(((p.x*w+(won?Math.sin(t*2+p.offset)*6+p.drift*t:p.drift*t*.25))%w+w)%w);
        const y=Math.round((p.y*h+t*p.v)%(h+12)-8);
        ctx.globalAlpha=opacity*(won?.68:.30);
        ctx.fillStyle=won?p.color:"#75848a";
        ctx.fillRect(x,y,won?p.size:1,won?(p.size===1?2:p.size):3+p.size);
      }
      ctx.globalAlpha=1;
      current.frame=win.requestAnimationFrame(draw);
    }
    current.frame=win.requestAnimationFrame(draw);
    // Limpeza mesmo se o navegador limitar a taxa de quadros.
    current.timer=win.setTimeout(()=>{if(state===current)stop();},RESULT_EFFECT_MS);
    return true;
  }
  const onMotion=()=>{if(media?.matches)stop();};
  const onVisibility=()=>{if(doc.visibilityState==="hidden")stop();};
  media?.addEventListener?.("change",onMotion);
  doc?.addEventListener?.("visibilitychange",onVisibility);
  win?.addEventListener?.("beforeprint",stop);
  return {start,stop,dispose(){
    stop();media?.removeEventListener?.("change",onMotion);
    doc?.removeEventListener?.("visibilitychange",onVisibility);
    win?.removeEventListener?.("beforeprint",stop);
  }};
}
