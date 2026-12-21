import * as T from 'three';
import { Elf } from './player/elf';
import { HERO_CLASSES, HEROES } from './game/heroes';

export async function showcase(renderer:T.WebGLRenderer,base:string){
  const elf=await Elf.load(base+'models/elf.glb');
  await elf.loadHeroModels(base);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,2,-2,.1,50);
  scene.background=new T.Color(0xffe8be);
  scene.add(elf.group,new T.HemisphereLight(0xffffff,0xffdfef,1.55));
  const lamp=new T.DirectionalLight(0xfff4dd,2.15);
  lamp.position.set(-4,6,5);scene.add(lamp);
  const shadow=new T.Mesh(new T.CircleGeometry(.63,64),new T.MeshBasicMaterial({color:0x864944,transparent:true,opacity:.24}));
  shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const ui=document.createElement('div');
  ui.id='cast';
  ui.innerHTML=`<style>
  #cast{position:fixed;inset:0;display:flex;flex-direction:column;justify-content:space-between;text-align:center;pointer-events:none;color:#221532;font:700 15px system-ui}
  #cast section{padding:2vh 6px}#cast nav{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
  #cast button{font:800 clamp(11px,1.75vw,15px) system-ui;background:#fff9e9;color:#211532;border:2px solid #211532;border-radius:24px;padding:7px 12px;box-shadow:0 3px #211532;cursor:pointer;pointer-events:auto}
  #cast button[aria-pressed=true]{background:#211532;color:#ffe362}
  #cast button:hover{background:#fc6;color:#211532}
  #cast p{margin:12px 0;letter-spacing:.04em;font:700 12px system-ui}
  #cast h1{font:1000 clamp(18px,4vh,34px) system-ui;letter-spacing:-.045em;margin:0 0 12px;color:#211532}
  @media(max-height:510px){#cast h1,#cast p{display:none}#cast button{padding:4px 9px}}
  </style><section><h1>Elf & Crab  /  Hero studio</h1><nav></nav></section>
  <section><nav></nav><p>Drag to turn your hero</p><button id="playCast">Play the game ▶</button></section>`;
  document.body.append(ui);
  ui.querySelector<HTMLButtonElement>('#playCast')!.onclick=()=>{location.search='';};
  const [heroes,actions]=Array.from(ui.querySelectorAll('nav'));
  let yaw=-.25, mode=0, timer=0, heroIndex=0;
  function buttons(nav:HTMLElement,names:string[],select:(i:number)=>void){
    names.forEach((name,i)=>{
      const b=document.createElement('button');b.textContent=name;nav.append(b);
      b.onclick=()=>{for(const el of nav.children as unknown as HTMLElement[])el.setAttribute('aria-pressed',String(el===b));select(i)};
    });
    nav.querySelector('button')!.click();
  }
  buttons(heroes,HERO_CLASSES.map(k=>HEROES[k].name),i=>{
    heroIndex=i;elf.setHeroClass(HERO_CLASSES[i]);elf.setWeapon((['bow','onehand','staff','twohand','bow'] as const)[i]);timer=0;
  });
  buttons(actions,['Idle','Walk','Run','Attack','Run + fire','Dash'],i=>{mode=i;timer=0});
  const canvas=renderer.domElement;
  canvas.style.touchAction='none';
  let x=0;
  canvas.onpointerdown=e=>{x=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw+=(e.clientX-x)*.016;x=e.clientX}};
  function size(){
    const ratio=innerWidth/innerHeight;
    camera.top=Math.max(innerHeight<510?1.98:2.27,1.48/ratio);camera.bottom=-camera.top;
    camera.right=ratio*camera.top;camera.left=-camera.right;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  }
  addEventListener('resize',size);size();
  camera.position.set(0,2.15,8);camera.lookAt(0,1.15,0);
  let last=performance.now(),clock=0;
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.06,(now-last)/1000);last=now;timer-=dt;clock+=dt;
    const attack=mode===3||mode===4;
    if(attack&&timer<=0){elf.shoot();timer=mode===3?1.1:[.36,.45,.42,.62,.36][heroIndex]}
    const dash=mode===5&&clock%1.15<.25;
    elf.update(dt,{speed:mode===1?2.5:mode===2||mode===4||mode===5?7.5:0,facing:yaw,moveYaw:yaw+(mode===4?.86:0),aiming:attack,dashing:dash});
    renderer.render(scene,camera);
  });
}
