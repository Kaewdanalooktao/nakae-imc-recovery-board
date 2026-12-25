// Procedural surfaces: one lit material per (kind, colour) with relief computed in the shader.
// Detail fades out with distance, so roofs and walls stay calm when the camera is far away.
import * as THREE from 'three';

export type SurfaceKind = 'plaster' | 'wood' | 'stone' | 'roof' | 'soil' | 'grass' | 'forest' | 'pave' | 'gold' | 'glass' | 'smooth';

export const NOISE = `
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vnoise(p)*.55+vnoise(p*2.1+7.)*.28+vnoise(p*4.3+3.)*.17; }
`;
/** Each body sets: float h (relief), vec3 tint (multiplies colour), float rough (added). */
const BODY: Record<Exclude<SurfaceKind, 'gold' | 'glass' | 'smooth'>, string> = {
  plaster: `float n=fbm(p*3.); h=fbm(p*14.)*.006*near(14.); tint=vec3(.9+.16*n); tint*=mix(vec3(.80,.74,.64),vec3(1.),smoothstep(0.,.45,vWy+n*.25-.05));`,
  wood: `float plank=floor(p.y*7.+p.z*.001); float g=vnoise(vec3(p.x*5.,p.y*60.,p.z*5.)); float seam=smoothstep(0.,.08,abs(fract(p.y*7.)-.5)*2.-.0);
    float edge=1.-smoothstep(.86,1.,abs(fract(p.y*7.)-.5)*2.); h=(g*.004+edge*.006)*near(20.); tint=vec3(.80+.18*g+.14*h13(vec3(plank)))*mix(1.,mix(.6,1.,edge),near(9.));`,
  stone: `float n=fbm(p*2.2); float c=abs(vnoise(p*3.1+n)-.5)*2.; float crack=smoothstep(0.,.12,c); h=(fbm(p*7.)*.03+crack*.02)*near(9.);
    tint=vec3(.72+.42*n)*mix(vec3(.72,.68,.62),vec3(1.),crack); tint=mix(tint,tint*vec3(.72,.9,.55),smoothstep(.55,.8,vnoise(p*1.7+4.))*smoothstep(.3,.9,vWn.y)*.8);`,
  roof: `float along=abs(vLn.x)>abs(vLn.z)?p.z:p.x; float row=p.y*13.; float rf=fract(row); float col=along*13.+.5*mod(floor(row),2.); float cf=abs(fract(col)-.5)*2.;
    float k=near(13.); h=((1.-rf)*.016+(1.-cf*cf)*.006)*k; float lip=smoothstep(.0,.16,rf); float gap=1.-smoothstep(.86,1.,cf);
    tint=vec3(.86+.24*h13(vec3(floor(row),floor(col),2.)))*mix(1.,mix(.55,1.,lip)*mix(.72,1.,gap),k); tint*=.9+.2*fbm(p*1.6); tint*=mix(vec3(.93),vec3(1.),k);`,
  soil: `float n=fbm(p*2.); float peb=smoothstep(.72,.8,vnoise(p*22.))*near(22.); h=(fbm(p*9.)*.02+peb*.014)*near(9.); tint=vec3(.78+.36*n)*(1.+peb*.25); tint*=mix(1.,.82+.3*vnoise(vec3(0.,p.y*3.+n,0.)),step(abs(vWn.y),.5));`,
  forest: `float a=vnoise(p*24.); float b=vnoise(p*52.+9.); float n=fbm(p*3.); h=(a*.05+b*.02)*near(20.); tint=mix(vec3(.62,.74,.52),vec3(1.25,1.12,.72),n)*(.62+.62*a)*(.86+.28*b);`,
  pave: `vec2 q=(abs(vLn.y)>.5?p.xz:abs(vLn.x)>.5?p.zy:p.xy)*3.2; q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5)*2.; float g=smoothstep(.0,.1,1.-max(f.x,f.y)); float k=near(4.);
    h=(g*.014+fbm(p*12.)*.004)*k; tint=vec3(.88+.2*h13(vec3(floor(q),1.)))*mix(1.,mix(.66,1.,g),k)*(.88+.22*fbm(p*2.));`,
  grass: `float n=fbm(p*.7); float m=fbm(p*5.); h=m*.03*near(6.); tint=mix(vec3(.72,.86,.62),vec3(1.16,1.1,.82),n)*(.84+.3*m); tint*=1.-.12*vnoise(p*26.)*near(26.);`,
};

const cache = new Map<string, THREE.MeshStandardMaterial>();
export interface SurfaceOpts { emissive?: string; emissiveIntensity?: number; metalness?: number; roughness?: number; opacity?: number; vertexColors?: boolean; map?: THREE.Texture; double?: boolean }

export function surface(kind: SurfaceKind, color: string, o: SurfaceOpts = {}): THREE.MeshStandardMaterial {
  const key = `${kind}|${color}|${o.emissive ?? ''}|${o.emissiveIntensity ?? ''}|${o.metalness ?? ''}|${o.roughness ?? ''}|${o.opacity ?? ''}|${!!o.vertexColors}|${o.map?.uuid ?? ''}|${!!o.double}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const base: Partial<Record<SurfaceKind, number>> = { plaster: 0.82, wood: 0.72, stone: 0.92, roof: 0.5, soil: 0.97, grass: 0.95, forest: 0.95, pave: 0.85, gold: 0.3, glass: 0.08, smooth: 0.6 };
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.roughness ?? base[kind], metalness: o.metalness ?? (kind === 'gold' ? 0.72 : kind === 'glass' ? 0.35 : 0),
    emissive: o.emissive ?? '#000000', emissiveIntensity: o.emissiveIntensity ?? 0,
    transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, vertexColors: !!o.vertexColors, map: o.map ?? null, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (kind === 'gold') m.envMapIntensity = 2.1;
  if (kind === 'glass') m.envMapIntensity = 2.4;
  if (kind in BODY) {
    const body = BODY[kind as keyof typeof BODY];
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLn; varying float vWy; varying vec3 vWn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position; vLn=normal; vWy=(modelMatrix*vec4(position,1.)).y; vWn=normalize(mat3(modelMatrix)*normal);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vLp; varying vec3 vLn; varying float vWy; varying vec3 vWn;\n${NOISE}
          float near(float f){ vec3 w=fwidth(vLp)*f; return 1.-smoothstep(.18,.6,max(w.x,max(w.y,w.z))); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 p=vLp; float h=0.; vec3 tint=vec3(1.); ${body}\ndiffuseColor.rgb*=tint;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection;
            vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g*1.6); }`);
    };
    m.customProgramCacheKey = () => `surf-${kind}`;
  }
  cache.set(key, m);
  return m;
}

/** Picks the natural material for a painted colour, so every existing prop gains texture. */
export function guessKind(color: string, metalness = 0): SurfaceKind {
  if (metalness > 0) return 'gold';
  const c = new THREE.Color(color);
  const l = { h: 0, s: 0, l: 0 };
  c.getHSL(l);
  if (l.h > 0.045 && l.h < 0.115 && l.s > 0.24 && l.l < 0.5) return 'wood';
  if (l.s < 0.3 && l.l > 0.3 && l.l < 0.74) return 'stone';
  if (l.l >= 0.74) return 'plaster';
  return 'smooth';
}
