#version 300 es
precision highp float;
uniform sampler2D banks;
uniform float time, aspect, boat;
uniform vec3 touch;
in vec2 uv;
out vec4 color;

// Long, broken strokes: distant crests crowd the horizon, nearby ones
// separate and catch more sky. Sample the actual ridges for their reflection.
float hash(vec2 p) {
  return fract(sin(dot(mod(p, 431.),vec2(31.85,17.13))) * 3256.31);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  float z=1.-uv.y;
  float x=(uv.x-.5)*aspect;
  vec2 p=vec2(x*14.,105.*log(1.+z*2.));
  float swell=noise(p*vec2(.48,.35)-vec2(time*.31,time*.6));
  float crest=noise(p+vec2(time*.55,2.*swell-time*1.15));
  float chop=noise(p*vec2(2.3,2.9)-vec2(time*.8,time*.45));
  float slope=(crest-.5)*.7+(swell-.5)*.58+(chop-.5)*.43;
  float age=time-touch.z;
  float d=length(vec2((uv.x-touch.x)*aspect,(z-touch.y)*.84));
  float wave=d-age*.17;
  float ring=sin(169.*wave)*exp(-wave*wave*230.-age*1.35);
  slope+=ring*.48;
  float rough=sqrt(z);
  float dx=(noise(p*vec2(.4,1.7)+time*.28)-.5)*(.012+.17*rough);
  vec2 sampleAt=vec2(uv.x+dx/aspect, .619-clamp(z*.36+slope*rough*.42,.001,.61));
  vec3 sky=texture(banks,sampleAt).rgb;
  vec3 blue=vec3(.022,.108,.17);
  vec3 ink=mix(sky,blue,.18+z*.72);
  float glint=smoothstep(.07,.31,slope)*exp(-abs(x+dx)*7.);
  ink+=vec3(1.,.68,.31)*glint*(1.-z*.5);
  float keel=abs(x+dx*.66)/boat;
  float reflection=(1.-smoothstep(.29,.44,keel-slope*.18))*
    smoothstep(.032,.078,z)*(1.-smoothstep(.1,.52,z-slope*.34));
  ink=mix(ink,vec3(.95,.20,.075)*(.73+slope),reflection*.91);
  ink+=vec3(.8,.86,.85)*(max(0.,ring)*.19+max(0.,slope-.18)*.19);
  color=vec4(ink,1.);
}
