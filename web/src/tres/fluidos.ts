import * as THREE from 'three'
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
  uCol: { value: new THREE.Color() }, uCre: { value: new THREE.Color() }, uMax: { value: 0 }, uEnc: { value: 0 }, uFrio: { value: 0 }, uAlto: { value: 0 },
  /** chorro: arriba, abajo, grosor, hondo de la pared mojada */ uCh: { value: new THREE.Vector4() }, uLam: { value: new THREE.Vector4() }, uDomo: { value: 0 }, /** desplazamiento de la barra */ uX: { value: 0 }, uRad: { value: 0.5 }
})
export type U = ReturnType<typeof crearU>
const COMUN = /* glsl */`
uniform highp sampler3D uN; uniform sampler2D uBn, uBh, uGn, uGh; uniform float uT, uYF, uPend, uTurb, uAcl, uGas, uHaze, uAg, uEdad, uMax, uEnc, uFrio, uAlto, uDomo, uRad, uX; uniform vec4 uNiv, uGol, uCh, uLam; uniform mat4 uInv; uniform vec3 uCol, uCre;
float nz(vec3 p){ return texture(uN, p).r; }
float nz2(vec3 p){ return texture(uN, p).r*.65 + texture(uN, p*2.13+.37).r*.35; }
float grr(float y){ float t=y/1.95; return .37+.17*pow(max(t,0.),.9)+.045*exp(-pow((t-.78)/.16,2.)); }
float ola(vec2 q){ return (nz(vec3(q*.11,uT*.021))-.5)*(.012+.05*uAg) + (nz(vec3(q*.33,uT*.05))-.5)*(.005+.03*uAg); }
float nivel(vec2 q){ return uNiv.x+uNiv.y*(q.x-uNiv.w)+uNiv.z*q.y+ola(q); }
float ola2(vec2 q){ return (nz(vec3(q*.09+.3,uT*.006))-.5)*.05 + (nz(vec3(q*.3+.7,uT*.01))-.5)*.022; }
`
const VW = '#include <project_vertex>\n vec4 wp0=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp0=instanceMatrix*wp0;\n#endif\n vWP=(modelMatrix*wp0).xyz-vec3(uX,0.,0.);'
function meter(m: THREE.MeshStandardMaterial, u: U, clave: string, f: (s: { vertexShader: string; fragmentShader: string }) => void) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vWP; varying vec2 vQ;\n' + (clave === 'techo' || clave === 'chorro' ? '' : 'uniform float uX;\n') + s.vertexShader.replace('#include <project_vertex>', VW); s.fragmentShader = 'varying vec3 vWP; varying vec2 vQ;\n' + COMUN + s.fragmentShader; f(s) }
  m.customProgramCacheKey = () => clave + (ligero ? 'l' : 'h'); return m
}
const PASOS = ligero ? 9 : 22
/** La cerveza: absorbe luz según el espesor y se recorre por dentro para ver las nubes de burbujas */
export function matCerveza(hex: string, haze: number, u: U) {
  const m = liquido(hex, 0.95, haze); m.side = THREE.FrontSide; m.roughness = 0.03 + haze * 0.02; if (!ligero) m.emissiveIntensity = 0.2
  return meter(m, u, 'cerveza', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vWP.y>nivel(vWP.xz)) discard;').replace('#include <opaque_fragment>', /* glsl */`
    { vec3 rd=normalize(vWP+vec3(uX,0.,0.)-cameraPosition), nW=normalize((vec4(normal,0.)*viewMatrix).xyz); rd=refract(rd,nW,.752); float st=1.25/float(${PASOS}), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), ac=0., luz=0., y0=nivel(vWP.xz);
      for(int i=0;i<${PASOS};i++){ vec3 p=vWP+rd*st*(float(i)+j), q=(uInv*vec4(p,1.)).xyz; if(length(q.xz)>grr(q.y)*1.01||q.y<.19||p.y>y0+.02) break;
        float sub=max(0.,y0-p.y), d=0.; vec2 ax=p.xz-uGol.xy; ax.x-=uPend*sub; float rp=.04+.24*sub;
        // pluma de aire que arrastra el chorro
        if(uGol.z>.01){ float g=nz2(p*vec3(.21,.13,.21)+vec3(0.,uT*.30,0.)); d+=uGol.z*5.2*exp(-dot(ax,ax)/(rp*rp))*smoothstep(uGol.w,uGol.w*.25,sub)*smoothstep(.28,.72,g); }
        // microburbujas en suspensión: suben en volutas y el vaso se aclara de abajo arriba
        float f=clamp((q.y-.2)/max(.05,uAlto-.2),0.,1.); vec3 v=p*vec3(.15,.075,.15)+vec3(sin(uT*.23+p.y*2.)*.02,-uT*.035,cos(uT*.19+p.y*1.7)*.02);
        d+=uTurb*1.9*smoothstep(uAcl-.30,uAcl+.20,f+.16*(nz(vec3(p.x*.16+.1,uT*.012,p.z*.16))-.5))*(.10+2.1*smoothstep(.36,.78,nz2(v)));
        // capa que alimenta la espuma
        d+=(2.+7.*uGas+9.*uTurb)*exp(-sub/(.020+.05*uTurb))*(.4+nz(p*vec3(.5,.4,.5)-vec3(0.,uT*.06,0.)));
        d+=uHaze*.13; ac+=d*st; luz+=st*exp(-ac*1.4)*(.5+.5*clamp((p.x*-.5+.4),0.,1.)); }
      float op=1.-exp(-ac*1.55); vec3 lec=mix(uCol*1.25,uCre,.10+.55*op*op)*(.48+.62*clamp(dot(nW,normalize(vec3(-.6,.7,.7))),0.,1.)+.18*luz);
      outgoingLight=mix(outgoingLight,lec+totalSpecular,op); ${ligero ? 'diffuseColor.a=max(diffuseColor.a,op);' : ''} }
    #include <opaque_fragment>`)
  })
}
const RELIEVE = /* glsl */`
vec4 burb(vec2 uv){ float k=clamp(uEdad*.85,0.,.85); vec3 a=texture2D(uBn,uv*1.9).xyz, b=texture2D(uBn,uv*.95+.31).xyz; float ha=texture2D(uBh,uv*1.9).r, hb=texture2D(uBh,uv*.95+.31).r; float m=smoothstep(.35,.65,k*.8+.25*(nz(vec3(uv*.8,.2))-.0)); return vec4(mix(a.xy,b.xy,m)*2.-1.,mix(ha,hb,m),m); }
`
function base() { const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, envMapIntensity: 0.42, specularIntensity: 0.55 }); return m }
/** La espuma vista a través del cristal: burbujas con relieve, húmeda abajo y seca arriba */
export function matEspuma(u: U) {
  const m = base(); m.side = THREE.DoubleSide
  return meter(m, u, 'espuma', s => {
    s.fragmentShader = s.fragmentShader.replace('void main() {', RELIEVE + 'void main() {').replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
      float yb=nivel(vWP.xz); if(vWP.y<yb-.004||vWP.y>uYF+ola2(vWP.xz)+.02) discard; vec3 qL=(uInv*vec4(vWP,1.)).xyz; float an=atan(qL.x,qL.z); vec2 uvb=vec2(an*.5,qL.y); vec4 bb=burb(uvb*1.15); float hs=vWP.y-yb;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      float seca=smoothstep(-.01,.15,hs+.05*(bb.z-.5)); vec3 mojada=mix(uCol*1.3,uCre,.62); diffuseColor.rgb=mix(mojada,uCre,seca)*mix(.50,1.12,smoothstep(.0,.7,bb.z)); diffuseColor.rgb*=.94+.12*nz(vec3(uvb*.2,uT*.004));`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), tx=normalize(cross(up,normal)); normal=normalize(normal+(tx*bb.x+up*bb.y)*1.1); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=uCre*.16;\n#include <opaque_fragment>')
  })
}
const TECHO = /* glsl */`
float techo(vec2 q){ float d=length(q-uGol.xy), r=clamp(length(vec2(q.x-uNiv.w,q.y))/uRad,0.,1.), e=1.-pow(r,7.); float g=(nz2(vec3(q*.095,uT*.005+uEdad*.05))-.42)*.075+(nz(vec3(q*.42,uT*.008))-.5)*.026; float c=uGol.z*exp(-d*d/.022)*-.15+uGol.z*sin(d*46.-uT*24.)*.010*exp(-d*6.);
  return uDomo*pow(max(0.,1.-r*r),.55)+(g*(.5+.5*e)+c)*e; }
`
/** La superficie de la espuma: grumos, el cráter que abre el chorro y el copete que asoma */
export function matTecho(u: U) {
  const m = base()
  return meter(m, u, 'techo', s => {
    s.vertexShader = s.vertexShader.replace('void main() {', COMUN + TECHO + 'void main() {').replace('#include <beginnormal_vertex>', /* glsl */`vec2 w2=(modelMatrix*vec4(position,1.)).xz-vec2(uX,0.); float t0=techo(w2), tx0=techo(w2+vec2(.012,0.)), tz0=techo(w2+vec2(0.,.012)); vec3 objectNormal=normalize(vec3(-(tx0-t0)/.012,1.,-(tz0-t0)/.012)); vQ=vec2(t0,length(position.xz));
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(1.,0.,0.);
#endif`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y+=t0;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', RELIEVE + 'void main() {').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec4 bb=burb(vWP.xz*1.05+.13); float cav=smoothstep(-.09,.05,vQ.x-uDomo*.6); diffuseColor.rgb=uCre*mix(.56,1.12,smoothstep(.0,.7,bb.z))*mix(.84,1.04,cav);`).replace('#include <opaque_fragment>', 'outgoingLight+=uCre*.15;\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 X=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz), ZZ=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz); normal=normalize(normal+(X*bb.x+ZZ*bb.y)*.7); }')
  })
}
/** El chorro: se acelera y se estrecha al caer, con ondas que bajan con él y aire al final */
export function matChorro(hex: string, haze: number, u: U) {
  const m = liquido(hex, 0.16, haze); m.attenuationDistance = 0.24; m.side = THREE.FrontSide; m.roughness = 0.04; m.envMapIntensity = 1.6; m.specularIntensity = 1; m.emissiveIntensity = 0.42; m.attenuationDistance = 0.6
  return meter(m, u, 'chorro', s => {
    s.vertexShader = s.vertexShader.replace('void main() {', COMUN + /* glsl */`
      void caida(float k, out float y, out float d, out float tt, out float r){ y=mix(uCh.x,uCh.y,k); d=max(0.,${'2.75'}-y); float v=sqrt(100.+254.*d); tt=(v-10.)/127.; r=.064*sqrt(10./v)*uCh.z*mix(1.,(1.+.9*exp(-pow((y-uCh.y-.07)/.055,2.)))*smoothstep(-.005,.06,y-uCh.y),uCh.w)*mix(1.,smoothstep(0.,.16,uCh.x-y),uLam.w)*(1.+.05*d*sin(tt*170.-uT*88.)+ (nz(vec3(tt*1.4-uT*.9,.3,.2))-.5)*.34*d*.6); }
      vec2 vaiven(float d,float tt){ return (vec2(nz(vec3(tt*.9-uT*.7,.1,.6)),nz(vec3(tt*.9-uT*.7,.7,.1)))-.5)*.055*d*d*.45; }
      void main() {`).replace('#include <beginnormal_vertex>', /* glsl */`float ky=.5-position.y, yy,dd,tt,rr; caida(ky,yy,dd,tt,rr); float y1,d1,t1,r1; caida(ky+.01,y1,d1,t1,r1); vec2 cc=vaiven(dd,tt); float an=atan(position.x,position.z), giro=dd*2.2+uT*3.; rr*=1.+.10*min(1.,dd)*cos(an*2.+giro);
      rr*=1.+uLam.y*(.55*nz(vec3(tt*3.-uT*2.2,.2,an*.05))-.2);
      vec3 objectNormal=normalize(vec3(sin(an),(r1-rr)/max(1e-4,abs(yy-y1)),cos(an))); vQ=vec2(ky,dd);
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(0.,1.,0.);
#endif`).replace('#include <begin_vertex>', 'vec3 transformed=vec3(sin(an)*rr*step(.001,length(position.xz))+cc.x,yy,cos(an)*rr*step(.001,length(position.xz))+cc.y);')
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { float a=nz(vec3(vWP.x*3.,vWP.y*.35+uT*2.6,vWP.z*3.)), b=nz(vec3(vWP.x*3.+.2,vWP.y*.35+uT*2.6,vWP.z*3.)); vec3 X=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz); normal=normalize(normal+X*(a-b)*.7*min(1.,vQ.y)); }`)
      .replace('#include <opaque_fragment>', /* glsl */`{ float ai=smoothstep(.45,1.05,nz2(vec3(vWP.x*2.,vWP.y*.22+uT*1.9,vWP.z*2.))+.34*vQ.y*(.45+uGas)-.18); outgoingLight=mix(outgoingLight,mix(uCol*1.5,uCre,.6)*.92+totalSpecular,ai*.55); ${ligero ? 'diffuseColor.a=max(.55,ai);' : ''} }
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
/** Brillos del cristal, con vaho y gotas donde la cerveza lo enfría */
export function matVaso(u: U) {
  const m = mats().vaso.clone(); m.envMapIntensity = 0.085; m.roughness = 0.02
  return meter(m, u, 'vaso', s => {
    const G = 'vec3 qL=(uInv*vec4(vWP,1.)).xyz; float an=atan(qL.x,qL.z); vec2 uvg=vec2(an*.36,qL.y*.62); float zona=uFrio*smoothstep(.10,.32,qL.y)*(1.-smoothstep(uAlto-.10,uAlto+.10,qL.y)); float gh=texture2D(uGh,uvg*1.25).r*zona*step(.36,nz(vec3(uvg*.9,.7))+.25*texture2D(uGh,uvg*1.25).r); vec2 gn=(texture2D(uGn,uvg*1.25).xy*2.-1.)*step(.12,gh)*zona;'
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${G} { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), t=normalize(cross(up,normal)); normal=normalize(normal+(t*gn.x+up*gn.y)*1.5); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight*=1.+1.1*step(.12,gh); outgoingLight+=vec3(.55,.60,.66)*zona*(1.-step(.12,gh))*(.012+.03*nz(vec3(uvg*.25,.4)));\n#include <opaque_fragment>')
  })
}
/** El borde del vaso oscurece lo que hay detrás, como el vidrio grueso */
export function matCanto(u: U) {
  const m = new THREE.MeshStandardMaterial({ color: '#000', transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 0 })
  return meter(m, u, 'canto', s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float nv=abs(dot(normalize(normal),normalize(vViewPosition))); vec3 qL=(uInv*vec4(vWP,1.)).xyz; vec2 uvg=vec2(atan(qL.x,qL.z)*.5,qL.y*.62); uvg.x*=.72; float zona=uFrio*smoothstep(.10,.32,qL.y)*(1.-smoothstep(uAlto-.10,uAlto+.10,qL.y)); float gh=texture2D(uGh,uvg*1.25+vec2(.0015,-.003)).r*zona*step(.36,nz(vec3(uvg*.9,.7))+.25*texture2D(uGh,uvg*1.25).r); outgoingLight=vec3(.10,.13,.14); diffuseColor.a=.46*pow(1.-nv,3.2)+.26*smoothstep(.12,.4,gh);\n#include <opaque_fragment>') })
}
