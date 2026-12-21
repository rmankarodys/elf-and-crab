import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { HeroClass } from '../game/heroes';

const palette: Record<HeroClass, number[]> = {
  elf: [0x008973,0x59f1b3,0xb52e25,0xffbb83],
  knight: [0x3658ce,0x8ae8ff,0x342046,0xb66946],
  mage: [0x6b30c7,0xff81da,0xf2ddff,0x995030],
  barbarian: [0xb92e34,0x67eafd,0x773021,0xe59256],
  beastmaster: [0xbd4b0b,0xffd04a,0x442138,0xc56b41],
};
const ink=0x1b1031, white=0xfffaf1, gold=0xffc132;

/** Rebuild the visible surfaces while retaining the authored skeleton, sockets and clips. */
export function costume(root:T.Object3D, hero:HeroClass) {
  const [coat, trim, hair, skin] = palette[hero];
  const heavy=hero==='barbarian', helmet=hero==='knight', cat=hero==='beastmaster';
  const old:T.Mesh[]=[];
  root.traverse(o=>{if(o instanceof T.Mesh)old.push(o)});
  for(const m of old) m.removeFromParent();
  const bone=(name:string)=>root.getObjectByName(name)!;
  const shell=new T.MeshStandardMaterial({vertexColors:true});
  const pieces=new Map<T.Object3D,T.BufferGeometry[]>();
  function add(parent:T.Object3D,g:T.BufferGeometry,color:number,x:number,y:number,z:number,roll=0,tilt=0){
    g.rotateX(tilt).rotateZ(roll).translate(x,y,z);
    g.deleteAttribute('uv');
    const c=new T.Color(color);
    const data=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<data.count;i++) data.setXYZ(i,c.r,c.g,c.b);
    g.setAttribute('color',data);
    if(!pieces.has(parent))pieces.set(parent,[]);
    pieces.get(parent)!.push(g);
  }
  function oval(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=0,t=0){
    add(p,new T.SphereGeometry(1,20,14).scale(w,h,d),c,x,y,z,r,t);
  }
  function cone(p:T.Object3D,c:number,x:number,y:number,z:number,a:number,b:number,h:number,r=0,t=0,depth=1){
    add(p,new T.CylinderGeometry(a,b,h,20).scale(1,1,depth),c,x,y,z,r,t);
  }
  function star(p:T.Object3D,x:number,y:number,z:number,size:number){
    for(const r of [0,Math.PI/2]) add(p,new T.SphereGeometry(1,8,4).scale(size*.29,size,.026),gold,x,y,z,r);
  }
  const face=new T.Group();face.position.y=.29;bone('head').add(face);
  const eyes=new T.Group();eyes.position.y=-.025;face.add(eyes);
  eyes.scale.x = heavy?.86:cat?1.07:helmet?.94:1;
  const brows=new T.Group();face.add(brows);
  const tail=new T.Group();tail.position.set(0,.29,-.36);face.add(tail);
  const back=helmet?coat:cat?0xe96313:hair;
  oval(face,back,0,.04,-.075,.598,.543,.493);
  oval(face,skin,0,-.055,.097,.54,.431,.445);
  for(const s of [-1,1]){
    const x=s*.221;
    oval(eyes,ink,x,0,.456,.21,.251,.093,s*.08);
    oval(eyes,white,x,0,.468,.188,.228,.094,s*.08);
    oval(eyes,ink,x*.91,-.013,.524,.144,.193,.057);
    oval(eyes,trim,x*.91,-.048,.54,.131,.154,.05);
    oval(eyes,ink,x*.89,.012,.56,.111,.14,.043);
    oval(eyes,white,x*.89-.043,.074,.603,.047,.056,.016);
    oval(eyes,white,x*.89+.047,-.026,.606,.019,.021,.009);
    oval(brows,ink,x,.219,.458,.153,.033,.035,s*(heavy?.4:cat?.34:helmet?.12:.25));
    oval(face,0xff8069,s*.351,-.215,.398,.068,.028,.021);
    if(hero==='elf'){
      cone(face,skin,s*.615,.005,-.012,.002,.154,.46,-s*1.04,0,.57);
      oval(face,gold,s*.599,-.084,.045,.044,.068,.04);
    }
    if(cat){
      cone(face,back,s*.4,.435,-.06,.006,.208,.44,-s*.37,0,.7);
      cone(face,ink,s*.4,.433,.021,.005,.126,.3,-s*.37,0,.48);
    }
    if(heavy)cone(face,white,s*.55,.285,0,.012,.18,.55,-s*.65);
    if(!helmet)oval(face,back,s*.483,.075,.175,.111,.263,.129,s*.28);
  }
  if (heavy) {
    oval(face,ink,0,-.224,.504,.111,.061,.021);
    oval(face,white,0,-.21,.521,.088,.031,.012);
  } else if(cat) {
    for(const s of [-1,1])add(face,new T.TorusGeometry(.05,.016,6,16,2.7),ink,s*.048,-.223,.506,3.36);
  } else if(hero==='mage') {
    oval(face,ink,0,-.246,.5,.056,.05,.026);
  } else add(face,new T.TorusGeometry(.09,.018,6,18,2.15),ink,.004,-.21,.501,3.74);
  if(helmet){
    cone(face,coat,0,.285,0,.437,.631,.252,0,0,.88);
    cone(face,trim,0,.193,0,.62,.64,.073,0,0,.9);
    oval(face,0xff3058,0,.574,-.134,.124,.19,.392,0,.31);
    oval(tail,0xd81550,0,.165,-.17,.118,.142,.251,0,-.65);
    star(face,0,.258,.567,.117);
  }else{
    oval(face,back,-.19,.319,.297,.346,.132,.178,.32);
    oval(face,back,.294,.314,.268,.248,.147,.182,-.43);
    if(hero==='elf'){
      oval(face,0xfb5831,-.224,.354,.411,.176,.034,.035,.32);
      oval(tail,hair,0,-.232,-.18,.259,.461,.234,0,.61);
      oval(tail,0xf34725,-.088,-.214,-.292,.132,.363,.149,0,.59);
      oval(tail,gold,0,.046,0,.211,.123,.172);
      cone(face,trim,.169,.558,-.18,.003,.093,.455,-.76);
      star(face,.392,.243,.414,.11);
    }else if(hero==='mage'){
      oval(face,coat,0,.346,-.013,.76,.082,.61,-.082);
      cone(face,coat,.045,.658,-.055,.113,.501,.642,-.21);
      cone(face,coat,.264,.978,-.052,.006,.151,.39,-1.34);
      cone(face,trim,.003,.47,-.052,.404,.481,.117,-.11);
      star(face,.463,.936,-.05,.121);
      star(face,0,.575,.346,.097);
    }else if(heavy){
      oval(face,hair,0,-.336,.15,.427,.245,.288);
      cone(face,coat,0,.268,0,.532,.61,.142,0,0,.86);
      star(face,0,.277,.492,.107);
    }else {
      oval(face,white,0,.355,.394,.093,.075,.053);
      for(const s of [-1,1])oval(face,ink,s*.21,.219,-.507,.057,.233,.033,s*.28);
    }
  }
  const chest=bone('chest'), waist=bone('pelvis');
  const w=heavy?.355:.264;
  cone(chest,coat,0,-.053,0,w,w*.79,.393,0,0,.82);
  cone(waist,coat,0,.035,0,w*.8,w*1.21,.316,0,0,.86);
  cone(waist,ink,0,.089,0,w*.907,w*.97,.1,0,0,.9);
  oval(waist,gold,0,.09,w*.85,.101,.084,.034);
  oval(chest,trim,0,.147,0,w*1.19,.106,w*.94);
  star(chest,0,.109,w*.93,.101);
  const cloak=bone('cape')??new T.Group();
  if(!cloak.parent){chest.add(cloak);cloak.position.set(0,.15,-.15)}
  oval(cloak,coat,0,-.36,-.158,.339,.471,.071,0,.31);
  oval(cloak,trim,0,-.625,-.248,.295,.147,.048,0,.31);
  star(cloak,0,-.384,-.247,.156);
  for(const side of ['R','L']){
    const sh=bone('sh'+side),el=bone('el'+side),wr=bone('wr'+side);
    function limb(p:T.Object3D,q:T.Object3D,c:number,width:number){
      const g=new T.CylinderGeometry(width,width*.88,q.position.length()+.055,12);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),q.position.clone().normalize()));
      add(p,g,c,q.position.x/2,q.position.y/2,q.position.z/2);
    }
    limb(sh,el,heavy?skin:coat,.112);limb(el,wr,ink,.101);
    oval(sh,helmet?gold:coat,0,0,0,heavy||helmet?.187:.142,.143,.161);
    oval(wr,ink,0,0,0,.135,.143,.133);
    oval(wr,trim,0,.083,-.029,.14,.052,.118);
    const hip=bone('hip'+side),knee=bone('knee'+side),foot=bone('ankle'+side);
    limb(hip,knee,ink,.106);limb(knee,foot,coat,.119);
    cone(knee,trim,foot.position.x*.3,-.112,foot.position.z*.3,.143,.144,.088);
    oval(foot,ink,0,.016,.075,.154,.124,.223);
    oval(foot,coat,0,.052,.127,.142,.098,.164);
  }
  for(const [parent,geo] of pieces){
    const mesh=new T.Mesh(mergeGeometries(geo)!,shell);
    mesh.name=parent===eyes||parent===brows?'eye_detail':'costume';
    parent.add(mesh);
  }
  return {face,eyes,brows,tail};
}
