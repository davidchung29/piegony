import {U,LIGHT,FOG} from './toolkit/look.js';
// Original procedural facade treatment. All detail is shading on the existing
// OSM surfaces, so roofs/windows cannot create invisible collision platforms.
export function detailedMaterial(source) {
 const material=source.clone();material.roughness=.85;material.metalness=0;
 material.customProgramCacheKey=()=> 'pigeony-faces-v3';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U);
  shader.vertexShader='attribute vec4 facadeFace; varying vec4 vFace; attribute vec4 buildingDetail; attribute vec4 nycFacade; attribute vec3 nycTint; varying vec4 vFacade; varying vec3 vTint; varying vec4 vBuilding; varying vec3 vDetailPosition; varying vec3 vDetailNormal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vFace=facadeFace;vFacade=nycFacade;vTint=nycTint;vBuilding=buildingDetail;vDetailPosition=(modelMatrix*vec4(transformed,1.0)).xyz;
   vDetailNormal=normalize(mat3(modelMatrix)*normal);`);
  shader.fragmentShader=`${LIGHT}${FOG} varying vec4 vFace; varying vec4 vFacade; varying vec3 vTint; varying vec4 vBuilding; varying vec3 vDetailPosition; varying vec3 vDetailNormal;
   float detailHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float detailBox(vec2 p,vec2 lo,vec2 hi){vec2 aa=max(fwidth(p),vec2(.003));vec2 a=smoothstep(lo-aa,lo+aa,p)*(1.0-smoothstep(hi-aa,hi+aa,p));return a.x*a.y;}
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float facadeWindow=0.0;
   if(vBuilding.w>.5){
    vec3 n=normalize(vDetailNormal);float seed=vBuilding.z;float h=vDetailPosition.y-vBuilding.x;
    if(abs(n.y)<.45){
     vec2 tangent=normalize(vec2(-n.z,n.x));vec2 metres=vec2(dot(vDetailPosition.xz,tangent),h);
     float style=floor(seed*4.0);
     if(vFacade.x>=0.0){float t=vFacade.x;style=(t==3.0||t==11.0)?3.0:((t==0.0||t==2.0||t==5.0||t==7.0||t==12.0)?0.0:1.0);}
     vec2 span=vFacade.x>=0.0?max(vFacade.zy,vec2(1.2,2.5)):vec2(style>2.5?2.8:3.1,3.4);
     float bays=max(0.0,floor((vFace.y-.44)/span.x));float margin=(vFace.y-bays*span.x)*.5;
     if(vFace.y>0.0)metres.x=vFace.x-margin;
     vec2 cell=metres/span,uv=fract(cell);vec2 id=floor(cell);
     float faceOpen=vFace.y>0.0?(1.0-vFace.z)*step(margin,vFace.x)*(1.0-step(vFace.y-margin,vFace.x)):1.0;
     float detailFade=1.0-smoothstep(.25,.9,max(fwidth(cell.x),fwidth(cell.y)));
     float windows=detailBox(uv,vec2(.22,.24),vec2(.78,.83));
     float frames=detailBox(uv,vec2(.18,.20),vec2(.82,.87));
     float stories=faceOpen*step(max(2.7,vFacade.w),h)*(1.0-step(vBuilding.y-vBuilding.x-.6,h));
     windows*=stories;frames*=stories;facadeWindow=windows;
     vec3 stone=vFacade.x>=0.0?vTint:mix(vec3(.50,.43,.33),vec3(.69,.65,.55),seed);
     if(style<1.0){
      stone=vFacade.x>=0.0?vTint:vec3(.32,.19,.135);vec2 brick=metres/vec2(.55,.24);brick.x+=mod(floor(brick.y),2.0)*.5;
      vec2 b=fract(brick);float mortar=(1.0-smoothstep(.02,.07,b.x))+(1.0-smoothstep(.03,.13,b.y));
      stone=mix(stone,vec3(.46,.40,.33),clamp(mortar,0.0,1.0)*.55*(1.0-smoothstep(.2,.65,max(fwidth(brick.x),fwidth(brick.y)))));
     }
     float floorBand=1.0-smoothstep(.015,.055,uv.y);stone*=1.0-floorBand*.15;
     float pillar=1.0-smoothstep(.025,.065,min(uv.x,1.0-uv.x));stone=mix(stone,stone*1.13,pillar);
     if(style>2.5){stone=vFacade.x>=0.0?vTint:vec3(.29,.35,.37);windows=detailBox(uv,vec2(.055,.08),vec2(.945,.93))*stories;frames=stories;facadeWindow=windows;}
     float room=detailHash(id+seed*87.0);vec3 glass=mix(vec3(.065,.13,.18),vec3(.24,.34,.39),room);
     glass+=vec3(.09,.105,.105)*smoothstep(.4,.85,uv.y);
     // Daytime glazing; no randomly lit rooms.
     if(vFacade.x==6.0||vFacade.x==7.0){windows=detailBox(uv,vec2(.12,.18),vec2(.88,.86))*stories;frames=detailBox(uv,vec2(.08,.14),vec2(.92,.90))*stories;glass*=1.0-.25*(1.0-smoothstep(.012,.035,abs(uv.x-.5)));}
     if(vFacade.x==4.0){stone*=.88+.12*smoothstep(.08,.18,min(uv.x,1.0-uv.x));}
     windows*=detailFade;frames*=detailFade;
     diffuseColor.rgb=mix(stone,vec3(.18,.19,.18),frames);diffuseColor.rgb=mix(diffuseColor.rgb,glass,windows);
     float door=detailBox(fract(vec2(metres.x/9.3,h/3.4)),vec2(.37,.04),vec2(.63,.85))*(1.0-step(3.2,h))*faceOpen*(vFace.y>0.0?vFace.w:1.0);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.105,.11),door);
     if(vFacade.w>0.0&&h<vFacade.w&&vFace.w>.5&&vFace.z<.5){float shop=detailBox(uv,vec2(.08,.10),vec2(.92,.88));diffuseColor.rgb=mix(stone,glass*.7,shop);}
    }else if(n.y>.5){
     float grain=mix(.5,detailHash(floor(vDetailPosition.xz*4.0)),1.0-smoothstep(.2,.8,length(fwidth(vDetailPosition.xz*4.0))));
     diffuseColor.rgb=mix(vec3(.19,.22,.24),vec3(.32,.34,.33),seed)*(.94+.12*grain);
    }
   }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=fog(twoTone(diffuseColor.rgb,normalize(vDetailNormal),getShadowMask()),vDetailPosition);\n#include <opaque_fragment>').replace('#include <fog_fragment>','');
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.28,facadeWindow);`);
 };
 return material;
}
export function buildingSeed(id){let hash=2166136261;for(const c of String(id)){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return (hash>>>0)/4294967296;}
