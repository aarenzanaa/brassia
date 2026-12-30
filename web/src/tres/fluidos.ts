import * as THREE from 'three'
import { CANO, GRAV } from './vaso'
import { ligero } from './calidad'
import { liquido, mats } from './materiales'
import * as T from './texturas'

/** Ruido 3D repetible: mueve nubes de burbujas, ondas y grumos de espuma */
let ruido3d: THREE.Data3DTexture | undefined
const ruido = () => { if (ruido3d) return ruido3d; const n = 32, d = new Uint8Array(n ** 3); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s & 255 } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return ruido3d = t }
export const crearU = () => ({
  uN: { value: ruido() }, uBn: { value: T.burbujas().normal }, uBh: { value: T.burbujas().alto }, uGn: { value: T.gotas().normal }, uGh: { value: T.gotas().alto }, uT: { value: 0 },
  uInv: { value: new THREE.Matrix4() }, /** altura de la cerveza, balanceo en x y z, centro */ uNiv: { value: new THREE.Vector4() }, /** techo de la espuma */ uYF: { value: 0 },
  /** x,z del impacto, fuerza del chorro, hondura de la pluma */ uGol: { value: new THREE.Vector4() }, uPend: { value: 0 }, uTurb: { value: 0 }, uAcl: { value: 0 }, uGas: { value: 0.5 }, uHaze: { value: 0 }, uAg: { value: 0 }, uEdad: { value: 0 },
  uCol: { value: new THREE.Color() }, uLuz: { value: new THREE.Vector3() }, uCre: { value: new THREE.Color() }, uMax: { value: 0 }, uEnc: { value: 0 }, uFrio: { value: 0 }, uAlto: { value: 0 },
  uOnda: { value: -1 }, uSubida: { value: 1 }, uVel: { value: 10 },
  /** chorro: arriba, abajo, grosor y punta libre */ uCh: { value: new THREE.Vector4() }, uLam: { value: new THREE.Vector4() }, uDomo: { value: 0 }, /** desplazamiento de la barra */ uX: { value: 0 }
})
export type U = ReturnType<typeof crearU>
const COMUN = /* glsl */`
uniform highp sampler3D uN; uniform sampler2D uBn, uBh, uGn, uGh; uniform float uT, uYF, uPend, uTurb, uAcl, uGas, uHaze, uAg, uEdad, uMax, uEnc, uFrio, uAlto, uDomo, uX, uVel, uSubida, uOnda; uniform vec4 uNiv, uGol, uCh, uLam; uniform mat4 uInv; uniform vec3 uLuz, uCol, uCre;
float nz(vec3 p){ return texture(uN, p).r; }
float nz2(vec3 p){ return texture(uN, p).r*.65 + texture(uN, p*2.13+.37).r*.35; }
float grr(float y){ float t=y/1.95, d=(t-.78)/.16; return .37+.17*pow(max(t,0.),.9)+.045*exp(-d*d); }
float ola(vec2 q){ return (nz(vec3(q*.11,uT*.021))-.5)*(.012+.05*uAg) + (nz(vec3(q*.33,uT*.05))-.5)*(.005+.03*uAg); }
float nivel(vec2 q){ return uNiv.x+uNiv.y*(q.x-uNiv.w)+uNiv.z*q.y+ola(q); }
float ola2(vec2 q){ return dot(uNiv.yz,q-vec2(uNiv.w,0.)) + (nz(vec3(q*.09+.3,uT*.006))-.5)*.019 + (nz(vec3(q*.3+.7,uT*.01))-.5)*.009; }
bool fuera(vec3 p){
  vec3 local=(uInv*vec4(p,1.)).xyz;
  return local.y<.188 || length(local.xz)>grr(local.y)+.003;
}
`
const VW = '#include <project_vertex>\n vec4 wp0=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp0=instanceMatrix*wp0;\n#endif\n vWP=(modelMatrix*wp0).xyz-vec3(uX,0.,0.);'
function meter(m: THREE.MeshStandardMaterial, u: U, clave: string, f: (s: { vertexShader: string; fragmentShader: string }) => void) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vWP; varying vec2 vQ;\n' + (clave === 'techo' || clave === 'chorro' ? '' : 'uniform float uX;\n') + s.vertexShader.replace('#include <project_vertex>', VW); s.fragmentShader = 'varying vec3 vWP; varying vec2 vQ;\n' + COMUN + s.fragmentShader; f(s) }
  m.customProgramCacheKey = () => clave + (ligero ? 'l' : 'h'); return m
}
const PASOS = ligero ? 9 : 22
/** La cerveza: absorbe luz según el espesor y se recorre por dentro para ver las nubes de burbujas */
export function matCerveza(hex: string, haze: number, u: U) {
  const m = liquido(hex, 0.95, haze); m.side = THREE.FrontSide; m.roughness = 0.035 + haze * 0.014; m.emissiveIntensity = 0.02; m.attenuationDistance = 0.46
  return meter(m, u, 'cerveza', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vWP.y>nivel(vWP.xz)) discard;').replace('#include <opaque_fragment>', /* glsl */`
    { vec3 rd=normalize(vWP+vec3(uX,0.,0.)-cameraPosition), nW=normalize((vec4(normal,0.)*viewMatrix).xyz); rd=refract(rd,nW,.752); float st=1.25/float(${PASOS}), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), ac=0., luz=0., camino=0., y0=nivel(vWP.xz);
      for(int i=0;i<${PASOS};i++){ vec3 p=vWP+rd*st*(float(i)+j), q=(uInv*vec4(p,1.)).xyz; if(length(q.xz)>grr(q.y)*1.01||q.y<.19||p.y>y0+.02) break;
        camino+=st; float sub=max(0.,y0-p.y), d=0.; vec2 ax=p.xz-uGol.xy; ax.x-=uPend*sub; float rp=.04+.24*sub;
        // pluma de aire que arrastra el chorro
        if(uGol.z>.01){ float g=nz2(p*vec3(.21,.13,.21)+vec3(0.,uT*.30,0.)); d+=uGol.z*5.2*exp(-dot(ax,ax)/(rp*rp))*(1.-smoothstep(uGol.w*.25,max(.01,uGol.w),sub))*smoothstep(.28,.72,g); }
        // microburbujas en suspensión: suben en volutas y el vaso se aclara de abajo arriba
        float f=clamp((q.y-.2)/max(.05,uAlto-.2),0.,1.); vec3 v=p*vec3(.15,.075,.15)+vec3(sin(uT*.23+p.y*2.)*.02,-uT*.035,cos(uT*.19+p.y*1.7)*.02);
        d+=uTurb*1.9*smoothstep(uAcl-.30,uAcl+.20,f+.16*(nz(vec3(p.x*.16+.1,uT*.012,p.z*.16))-.5))*(.10+2.1*smoothstep(.36,.78,nz2(v)));
        // capa que alimenta la espuma
        d+=(2.+7.*uGas+9.*uTurb)*exp(-sub/(.020+.05*uTurb))*(.4+nz(p*vec3(.5,.4,.5)-vec3(0.,uT*.06,0.)));
        d+=uHaze*.038; ac+=d*st; luz+=st*exp(-ac*1.4)*(.5+.5*clamp((p.x*-.5+.4),0.,1.)); }
      // Absorción por canal a lo largo del rayo refractado y luz del contraluz.
      float nv=clamp(dot(nW,normalize(cameraPosition-vWP-vec3(uX,0.,0.))),0.,1.);
      float espesor=mix(.2+.92*nv,camino,.18);
      // uLuz es la luz que en pantalla da el color de la ficha; el espesor solo la oscurece o la aclara.
      vec3 malta=uLuz*pow(max(uCol,vec3(.02)),vec3(.55*(espesor-1.)));
      float borde=smoothstep(.12,.85,nv);
      // El pie grueso concentra la luz y la corona de espuma hace sombra.
      float alturaLocal=(uInv*vec4(vWP,1.)).y;
      float foco=exp(-pow(abs(alturaLocal-.35)/.17,2.))*smoothstep(.48,.92,nv);
      float brillo=(.095+.94*pow(nv,2.6)+.16*nW.x+.32*foco);
      float sombra=mix(.66,1.,smoothstep(.0,.32,y0-vWP.y));
      float pie=smoothstep(.19,.46,(uInv*vec4(vWP,1.)).y);
      float op=1.-exp(-ac*1.08);
      vec3 fondo=malta*brillo*(.54+.46*pie)*(.58+.42*borde);
      vec3 nube=mix(malta*1.1,uCre,.022+.31*op*op)*(.36+.42*borde+.14*luz);
      vec3 color=mix(fondo,nube,op)*sombra;
      color*=mix(vec3(.94,.84,.78),vec3(1.),.33+.67*borde*pie);
      color+=uLuz*foco*.05;
      // Microburbujas próximas al cristal. La profundidad atenúa su contraste.
      vec3 cristal=(uInv*vec4(vWP,1.)).xyz;
      vec2 uv=vec2(atan(cristal.x,cristal.z)*.49,vWP.y);
      float gas=0.;
      for(int i=0;i<2;i++){
        float capa=float(i);
        vec2 p=uv*vec2(1.25,1.)*(1.+.73*capa);
        p.y-=uT*(.18+.23*capa)*uSubida;
        p.x+=.008*sin(7.*vWP.y+uT+8.*capa);
        float valle=nz(vec3(p*.43,.11+capa*.37));
        vec2 n=texture2D(uBn,p).xy*2.-1.;
        gas+=smoothstep(.67,.94,valle)*max(0.,n.y-.14*n.x)*(.85-.38*capa);
      }
      color+=gas*uGas*mix(uCol,uCre,.65)*(1.-.74*op)*(.3+.7*sqrt(uCol.r));
      float unionEspuma=1.-smoothstep(.0,.067,max(0.,y0-vWP.y));
      color=mix(color,uCre*.66,unionEspuma*.43*texture2D(uBh,uv*1.3).r);
      float paso=(1.-op)*.27;
      outgoingLight=color+paso*outgoingLight+totalSpecular*.42;
      ${ligero ? 'diffuseColor.a=.94+.06*op;' : ''} }
    #include <opaque_fragment>`)
  })
}
const RELIEVE = /* glsl */`
vec4 burb(vec2 uv){
  // Grupos de alveolos grandes entre la espuma fina. Las paredes se afinan al drenar.
  float grupo=nz2(vec3(uv*.28,uEdad*.04+.2));
  vec2 p=uv+.009*vec2(sin(uv.y*29.+uv.x*8.),cos(uv.x*24.-uv.y*9.));
  vec3 a=texture2D(uBn,p*2.45).xyz, b=texture2D(uBn,p*.84+.31).xyz;
  float ha=texture2D(uBh,p*2.45).r, hb=texture2D(uBh,p*.84+.31).r;
  float m=smoothstep(.63,.84,grupo+uEdad*.22+.08*hb);
  return vec4(mix(a.xy,b.xy,m)*2.-1.,mix(ha,hb,m),m);
}
`
function base() { const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, envMapIntensity: 0.42, specularIntensity: 0.55 }); return m }
/** La espuma vista a través del cristal: burbujas con relieve, húmeda abajo y seca arriba */
export function matEspuma(u: U) {
  const m = base(); m.side = THREE.DoubleSide
  return meter(m, u, 'espuma', s => {
    s.fragmentShader = s.fragmentShader.replace('void main() {', RELIEVE + 'void main() {').replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
      float yb=nivel(vWP.xz); if(vWP.y<yb-.012||vWP.y>uYF+ola2(vWP.xz)+.006) discard; vec3 qL=(uInv*vec4(vWP,1.)).xyz; float an=atan(qL.x,qL.z); vec2 uvb=vec2(an*.5,qL.y); vec4 bb=burb(uvb*1.34); float hs=vWP.y-yb; if(hs<-.012*bb.z) discard;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      float seca=smoothstep(.0,.105,hs+.042*(bb.z-.5));
      float borde=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      vec3 mojada=mix(uCol,uCre,.32);
      float poro=smoothstep(.02,.61,bb.z);
      diffuseColor.rgb=mix(mojada,uCre,seca)*mix(.63-.29*bb.w,1.18,poro);
      diffuseColor.rgb*=(.90+.20*nz(vec3(uvb*.2,uT*.004)))*(1.-.45*borde);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), tx=normalize(cross(up,normal)); normal=normalize(normal+(tx*bb.x+up*bb.y)*1.1); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=uCre*(.09+.10*bb.z+.05*seca);\n#include <opaque_fragment>')
  })
}
const TECHO = /* glsl */`
float techo(vec2 q){
  float d=length(q-uGol.xy);
  vec3 local=(uInv*vec4(q.x,uYF,q.y,1.)).xyz;
  float r=clamp(length(local.xz)/grr(local.y),0.,1.), e=1.-pow(r,7.);
  float g=(nz2(vec3(q*.095,uT*.005+uEdad*.05))-.46)*.088+(nz(vec3(q*.42,uT*.008))-.5)*.032;
  float crater=-.127*exp(-d*d/.014)+.034*exp(-pow(abs(d-.17)/.063,2.));
  float cresta=sin(d*43.-uT*20.)*.022*exp(-d*4.);
  float gota=0.;
  if(uOnda>=0.){
    float frente=length(q-uGol.xy)-uOnda*1.18;
    gota=-.031*cos(frente*34.)*exp(-frente*frente*72.-uOnda*5.);
  }
  float cabeza=uDomo*pow(max(0.,1.-r*r),.66);
  float espesor=max(.001,uYF-uNiv.x);
  float relieve=g*.82+uGol.z*(crater+cresta)+gota;
  return ola2(q)+cabeza+max(-espesor*.86,relieve)*e;
}
`
/** La superficie de la espuma: grumos, el cráter que abre el chorro y el copete que asoma */
export function matTecho(u: U) {
  const m = base()
  return meter(m, u, 'techo', s => {
    s.vertexShader = s.vertexShader.replace('void main() {', COMUN + TECHO + 'void main() {').replace('#include <beginnormal_vertex>', /* glsl */`vec2 w2=(modelMatrix*vec4(position,1.)).xz-vec2(uX,0.); float t0=techo(w2), tx0=techo(w2+vec2(.012,0.)), tz0=techo(w2+vec2(0.,.012)); vec3 objectNormal=normalize(vec3(-(tx0-t0)/.012*length(modelMatrix[0].xyz),1.,-(tz0-t0)/.012*length(modelMatrix[2].xyz))); vQ=vec2(t0,length(position.xz));
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(1.,0.,0.);
#endif`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y+=t0;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', RELIEVE + 'void main() {').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      if(fuera(vWP)) discard; vec4 bb=burb(vWP.xz*.99+.13); float cav=smoothstep(-.09,.05,vQ.x-uDomo*.6); diffuseColor.rgb=uCre*mix(.56,1.12,smoothstep(.0,.7,bb.z))*mix(.84,1.04,cav);`).replace('#include <opaque_fragment>', 'outgoingLight+=uCre*.15;\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 X=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz), ZZ=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz); normal=normalize(normal+(X*bb.x+ZZ*bb.y)*.7); }')
  })
}
export function matSuperficie(hex: string, u: U) {
  return meter(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.09 }), u, 'superficie', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(fuera(vWP)) discard;')
  })
}

/** La perturbación viaja con el caudal. Se deriva la normal de la misma
 * superficie que define la silueta, incluso en la punta y el cuello. */
export function matChorro(hex: string, haze: number, u: U) {
  const m = liquido(hex, 0.13, haze)
  m.attenuationDistance = 0.21
  m.roughness = 0.045
  m.envMapIntensity = 1.35
  m.specularIntensity = 1
  m.emissiveIntensity = 0.055
  return meter(m, u, 'chorro', s => {
    s.vertexShader = s.vertexShader.replace('void main() {', COMUN + /* glsl */`
      vec3 hilo(float y,float a){
        float d=max(0.,${CANO}-y), v=sqrt(uVel*uVel+2.*${GRAV.toFixed(1)}*d);
        float viaje=(v-uVel)/${GRAV.toFixed(1)}, fase=viaje-uT;
        float r=.059*sqrt(uVel/v)*uCh.z;
        vec2 eje=vec2(sin(a),cos(a));
        float onda=nz2(vec3(fase*1.7,eje*.032))-.5;
        r*=1.+min(1.,d)*(.055*cos(a*2.+fase*52.)+.23*onda)+.13*uLam.y*onda;
        float punta=max(0.,y-uCh.y);
        r*=mix(1.,smoothstep(0.,.055,punta)*(1.+.31*exp(-pow(abs(punta-.065)/.042,2.))),uCh.w);
        r*=mix(1.,smoothstep(0.,.13,uCh.x-y),uLam.w);
        vec2 centro=vec2(nz(vec3(fase*.81,.2,.8)),nz(vec3(fase*.78,.9,.4)))-.5;
        vec2 p=eje*r+centro*.013*d;
        float pared=uLam.z*(1.-smoothstep(0.,.12,punta));
        p.x=mix(p.x,.073+.23*p.x,pared);
        p.y*=1.+pared*.65;
        return vec3(p.x,y,p.y);
      }
      void main() {`).replace('#include <beginnormal_vertex>', /* glsl */`
      float ky=.5-position.y, yy=mix(uCh.x,uCh.y,ky), an=atan(position.x,position.z);
      vec3 punto=hilo(yy,an);
      vec3 objectNormal=normalize(cross(hilo(yy,an+.04)-punto+.000001*vec3(cos(an),0.,-sin(an)),hilo(yy+.004,an)-punto));
      vQ=vec2(ky,max(0.,${CANO}-yy));`).replace('#include <begin_vertex>', 'vec3 transformed=punto;')
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      float viaje=(sqrt(uVel*uVel+2.*${GRAV.toFixed(1)}*vQ.y)-uVel)/${GRAV.toFixed(1)};
      vec3 flujo=vec3(vWP.x*2.6,(viaje-uT)*3.2,vWP.z*2.6);
      float onda=nz2(flujo)-.5;
      normal=normalize(normal+vec3(onda,.45*(nz(flujo+.12)-.5),0.)*(.12+.35*min(1.,vQ.y)));`)
      .replace('#include <opaque_fragment>', /* glsl */`
      float nv=abs(dot(normal,normalize(vViewPosition)));
      float aire=smoothstep(.53,.92,onda+.39+.19*uGas+.07*vQ.y);
      vec3 miel=pow(uCol,vec3(.49,.84,.72));
      float banda=smoothstep(.53,.96,nv+.21*onda);
      outgoingLight=outgoingLight*.36+miel*(.055+.34*banda)+totalSpecular*1.21;
      outgoingLight+=vec3(.86,.63,.25)*pow(max(0.,1.-abs(nv-.76)*7.),3.)*.42;
      outgoingLight=mix(outgoingLight,mix(miel,uCre,.56)+totalSpecular,aire*.6);
      ${ligero ? 'diffuseColor.a=.90;' : ''}
      #include <opaque_fragment>`)
  })
}
/** Película que resbala por la pared del vaso inclinado */
export function matLamina(hex: string, haze: number, u: U) {
  const m = liquido(hex, 0.1, haze); m.transparent = true; m.attenuationDistance = 0.24; m.side = THREE.DoubleSide; m.roughness = 0.05; m.envMapIntensity = 1.1; m.emissiveIntensity = 0.35; m.specularIntensity = 1
  return meter(m, u, 'lamina', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
      vec3 qL=(uInv*vec4(vWP,1.)).xyz; if(qL.x>-.12) discard; float baja=uLam.x-qL.y, an=qL.z; float w=.050+.17*sqrt(max(0.,baja))+(nz(vec3(qL.y*.25+uT*.8,.4,.1))-.5)*.05; float bo=1.-smoothstep(w*.72,w,abs(an+(nz(vec3(qL.y*.2+uT*.5,.8,.3))-.5)*.05)); float fil=bo*smoothstep(-.05,.02,baja+.05*(1.-abs(an)*8.))*uLam.z; if(fil<.02||vWP.y<nivel(vWP.xz)-.02) discard;`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { float a=nz(vec3(an*2.2,qL.y*.3+uT*1.5,.5)), b=nz(vec3(an*2.2+.12,qL.y*.3+uT*1.5,.5)), c=nz(vec3(an*2.2,qL.y*.3+.08+uT*1.5,.5)); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), t=normalize(cross(up,normal)); normal=normalize(normal+t*(a-b)*1.5+up*(a-c)*1.2); }`)
      .replace('#include <opaque_fragment>', 'float esp0=smoothstep(.5,.9,nz2(vec3(an*1.6,qL.y*.25+uT*1.3,.2))+.12*baja); outgoingLight=mix(outgoingLight,mix(uCol*1.4,uCre,.55)*.9+totalSpecular,esp0*.5); diffuseColor.a=fil*.9;\n#include <opaque_fragment>')
  })
}
/** Encaje: lo que la espuma deja pegado al cristal cuando baja */
export function matEncaje(u: U) {
  const m = base(); m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide
  return meter(m, u, 'encaje', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
      vec3 qL=(uInv*vec4(vWP,1.)).xyz; float an=atan(qL.x,qL.z), k=(vWP.y-uYF)/max(.02,uMax-uYF); if(vWP.y<uYF-.02||vWP.y>uMax) discard; vec2 uvb=vec2(an*.5,qL.y); float bh=texture2D(uBh,uvb*1.5).r; float man=nz2(vec3(cos(an)*.10,qL.y*.42,sin(an)*.10))+.35*(nz(vec3(cos(an)*.4,qL.y*.9,sin(an)*.4))-.5); float al=smoothstep(.62-.30*uEnc,.74-.30*uEnc,man+.10*bh)*smoothstep(.02,.35,bh)*(1.-.45*k)*uEnc; if(al<.02) discard;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=uCre*mix(.72,1.05,bh); diffuseColor.a=al*.92;')
  })
}
/** La cara posterior refracta el entorno antes de pintar el chorro. */
export function matInterior(u: U) {
  const m = new THREE.MeshPhysicalMaterial({
    side: THREE.BackSide, transmission: ligero ? 0 : 1,
    transparent: ligero, opacity: ligero ? 0.075 : 1, depthWrite: false,
    thickness: 0.19, ior: 1.52, roughness: .042, color: '#f0f8f5', envMapIntensity: .32
  })
  return meter(m, u, 'interior', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n if(vWP.y<uYF-.02) discard;')
  })
}
/** Brillos del cristal, con vaho y gotas donde la cerveza lo enfría */
export function matVaso(u: U) {
  const m = mats().vaso.clone(); m.envMapIntensity = 0.35; m.roughness = 0.036; m.specularIntensity = 1
  return meter(m, u, 'vaso', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      vec3 qL=(uInv*vec4(vWP,1.)).xyz;
      float an=atan(qL.x,qL.z);
      vec2 uvg=vec2(an*.36,qL.y*.62);
      float zona=uFrio*smoothstep(.1,.32,qL.y)*(1.-smoothstep(uNiv.x-.10,uNiv.x+.1,vWP.y));
      float gh=texture2D(uGh,uvg*1.25).r*zona;
      gh*=smoothstep(.45,.67,nz(vec3(uvg*.9,.7))+.25*gh);
      vec2 gn=(texture2D(uGn,uvg*1.25).xy*2.-1.)*smoothstep(.12,.34,gh)*zona;
      vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), t=normalize(cross(up,normal));
      normal=normalize(normal+(t*gn.x+up*gn.y)*1.5);`)
      .replace('#include <opaque_fragment>', /* glsl */`
      float mojado=smoothstep(.12,.34,gh);
      float labio=smoothstep(2.056,2.082,qL.y);
      outgoingLight*=.42+.94*mojado+1.35*labio;
      float caida=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),4.);
      // Reflejo de la ventana y luz concentrada por la lente de cada gota.
      float destello=pow(max(0.,gn.y*.86-gn.x*.45),5.);
      float lente=pow(max(0.,-gn.y*.82+gn.x*.34),3.);
      outgoingLight+=vec3(.038,.046,.052)*caida+vec3(.58,.65,.7)*destello;
      outgoingLight+=mix(uCol,vec3(1.),.28)*lente*.46;
      outgoingLight+=vec3(.55,.60,.66)*zona*(1.-mojado)*(.012+.03*nz(vec3(uvg*.25,.4)));
      #include <opaque_fragment>`)
  })
}
/** El borde del vaso oscurece lo que hay detrás, como el vidrio grueso */
export function matCanto(u: U) {
  const m = new THREE.MeshStandardMaterial({ color: '#000', transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 0 })
  return meter(m, u, 'canto', s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float nv=abs(dot(normalize(normal),normalize(vViewPosition))); vec3 qL=(uInv*vec4(vWP,1.)).xyz; vec2 uvg=vec2(atan(qL.x,qL.z)*.5,qL.y*.62); uvg.x*=.72; float zona=uFrio*smoothstep(.10,.32,qL.y)*(1.-smoothstep(uNiv.x-.10,uNiv.x+.10,vWP.y)); float gh=texture2D(uGh,uvg*1.25+vec2(.0015,-.003)).r*zona*smoothstep(.45,.67,nz(vec3(uvg*.9,.7))+.25*texture2D(uGh,uvg*1.25).r*zona); outgoingLight=vec3(.007,.014,.012); diffuseColor.a=.58*pow(1.-nv,2.4)+.36*exp(-pow(abs(nv-.31)/.066,2.))+.105*smoothstep(.12,.4,gh);\n#include <opaque_fragment>') })
}
