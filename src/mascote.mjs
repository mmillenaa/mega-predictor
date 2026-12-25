// Animação e brincadeira aleatória, sem utilizar dados da série histórica.
const pad=n=>String(n).padStart(2,"0");
export function randomNumbers(rng=globalThis.crypto) {
  const pool=Array.from({length:60},(_,i)=>i+1);
  function randomInt(max){
    const limit=0x100000000-(0x100000000%max),v=new Uint32Array(1);
    do{rng.getRandomValues(v);}while(v[0]>=limit);
    return v[0]%max;
  }
  for(let i=pool.length-1;i>0;i--){
    const j=randomInt(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.slice(0,6).sort((a,b)=>a-b);
}
function burst(trigger,numbers){
  const pic=trigger.querySelector("picture");
  const rect=pic.getBoundingClientRect();
  const x=rect.left+rect.width*.25,y=rect.top+rect.height*.43;
  const layer=document.createElement("div");
  layer.className="mascote-burst";
  layer.setAttribute("aria-hidden","true");
  layer.style.setProperty("--origin-x",x+"px");
  layer.style.setProperty("--origin-y",y+"px");
  const ring=document.createElement("i");ring.className="burst-ring";layer.append(ring);
  const palette=["#b64b42","#d7ac50","#2f7850","#92b66c","#e3d09a"];
  for(let i=0;i<30;i++){
    const angle=i*2*Math.PI/30+(Math.random()-.5)*.3;
    const radius=48+Math.random()*85;
    const dot=document.createElement("i");dot.className="burst-pixel";
    dot.style.setProperty("--dx",Math.cos(angle)*radius+"px");
    dot.style.setProperty("--dy",Math.sin(angle)*radius+"px");
    dot.style.setProperty("--spin",(i%2===0?1:-1)*(35+Math.random()*150)+"deg");
    dot.style.setProperty("--pixel-color",palette[i%palette.length]);
    dot.style.setProperty("--pixel-size",(4+Math.random()*5)+"px");
    layer.append(dot);
  }
  numbers.forEach((n,i)=>{
    const angle=(i-2.5)*.65-Math.PI/2;
    const radius=80+(i%3)*15;
    const ball=document.createElement("span");
    ball.className="burst-ball";ball.textContent=pad(n);
    ball.style.setProperty("--dx",Math.cos(angle)*radius+"px");
    ball.style.setProperty("--dy",Math.sin(angle)*radius+"px");
    layer.append(ball);
  });
  document.body.append(layer);
  setTimeout(()=>layer.remove(),730);
}
export function setupMascot(){
  const identity=document.querySelector(".identity");
  const picture=identity?.querySelector("picture");
  if(!picture||identity.querySelector(".mascote-trigger"))return;
  const trigger=document.createElement("button");
  trigger.type="button";
  trigger.className="mascote-trigger";
  trigger.setAttribute("aria-label","Clique no jacaré para exibir seis números aleatórios; apenas uma brincadeira");
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.setAttribute("aria-controls","mascote-popup");
  trigger.setAttribute("aria-expanded","false");
  trigger.title="Clique no jacaré — apenas uma brincadeira aleatória";
  picture.before(trigger);trigger.append(picture);
  const hint=document.createElement("span");hint.className="mascote-hint";hint.textContent="Para obter números da sorte, clique no jacaré.";
  const tag=document.createElement("small");tag.className="mascote-tag";tag.textContent="Só uma brincadeira";
  trigger.append(hint,tag);
  const popup=document.createElement("dialog");
  popup.id="mascote-popup";
  popup.className="mascote-dialog";
  popup.setAttribute("aria-labelledby","mascote-popup-title");
  popup.setAttribute("aria-describedby","mascote-aviso");
  popup.innerHTML=`
    <h2 id="mascote-popup-title">Seus números da sorte agora</h2>
    <div class="mascote-dezenas" aria-label="Seis números escolhidos ao acaso"></div>
    <p class="mascote-aviso" id="mascote-aviso">Uma brincadeira aleatória, sem previsão de resultados ou aumento das chances de ganhar.</p>
    <form method="dialog"><button type="submit" autofocus>Fechar</button></form>
  `;
  document.body.append(popup);
  let busy=false;
  trigger.addEventListener("click",()=>{
    if(busy||popup.open)return;
    busy=true;
    const numbers=randomNumbers();
    const balls=numbers.map((n,i)=>{
      const ball=document.createElement("span");ball.textContent=pad(n);
      ball.style.setProperty("--delay",(i*45)+"ms");
      return ball;
    });
    popup.querySelector(".mascote-dezenas").replaceChildren(...balls);
    const show=()=>{trigger.classList.remove("mascote-impact");trigger.setAttribute("aria-expanded","true");popup.showModal();busy=false;};
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)show();
    else {
      trigger.classList.add("mascote-impact");
      burst(trigger,numbers);
      setTimeout(show,690);
    }
  });
  popup.addEventListener("close",()=>{trigger.setAttribute("aria-expanded","false");trigger.focus({preventScroll:true});});
  popup.addEventListener("click",e=>{
    if(e.target!==popup)return;
    const r=popup.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)popup.close();
  });
}
if(typeof document!=="undefined")setupMascot();
