// Shaders. The point-cloud look (soft additive sprites, helix fly-in, scan band) follows
// understandingfood's hologram, itself after brainiact's glow points.
export const NOISE = /* glsl */ `
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+17.; a*=.5; } return v; }
`;

// ── the figure: painted cutout, inflated into relief, with aura, armour, veins and rim light
export const figureVert = /* glsl */ `
  uniform sampler2D uSdf; uniform float uTime,uM,uAspect,uFly;
  varying vec2 vP; varying vec2 vS; varying float vY;
  void main(){
    vS=uv;
    // vP: image fractions, y down; the quad is bigger than the image by uM on every side
    vP=vec2((uv.x*(uAspect+2.*uM)-uM)/uAspect, 1.-(uv.y*(1.+2.*uM)-uM));
    vec3 q=position;
    float up=clamp(1.-vP.y,0.,1.);
    q.z+=sqrt(clamp(texture2D(uSdf,uv).g,0.,1.))*.11;
    q.x+=sin(uTime*1.1+vP.y*3.)*.006*up + (vP.x-.5)*sin(uTime*1.7)*.006*smoothstep(.2,.7,up);
    q.y+=sin(uTime*1.7)*.004*up;
    vec4 w=modelMatrix*vec4(q,1.);
    w.y+=uFly*(.10+.04*sin(uTime*1.3));
    vY=w.y;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
export const figureFrag = /* glsl */ `
  uniform sampler2D uMap,uSdf,uArmorMap; uniform float uTime,uReveal,uArmor,uAura,uFlash,uFade,uTintAmt; uniform vec3 uC1,uC2,uTint; uniform int uVein;
  varying vec2 vP; varying vec2 vS; varying float vY;
  ${NOISE}
  void main(){
    if(vY<.015) discard;
    vec2 iuv=vec2(vP.x,1.-vP.y);
    bool inside=vP.x>0.&&vP.x<1.&&vP.y>0.&&vP.y<1.;
    vec4 c=texture2D(uMap,iuv)*float(inside);
    vec4 sd=texture2D(uSdf,vS);
    float od=sd.r*.25, id=sd.g*.14;
    float lum=dot(c.rgb,vec3(.3,.6,.1));
    c.rgb=mix(c.rgb,(lum*1.5+.02)*uTint,uTintAmt);

    // subclass markings burned into the paint
    if(uVein>0 && c.a>.1){
      vec2 p=vP*vec2(9.,13.); float g=0.; vec3 gc=uC1;
      if(uVein==1){ float n=abs(fbm(p*1.2+vec2(0.,uTime*.12))-.5); g=smoothstep(.05,.0,n)*(.6+.4*sin(uTime*2.+vP.y*9.)); gc=mix(uC1,uC2,smoothstep(.03,0.,n)); }
      else if(uVein==2){ vec2 q=vP*vec2(46.,58.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; g=smoothstep(.1,.0,abs(length(f+vec2(0.,.15))-.48))*smoothstep(.45,.75,fbm(p*.35+2.))*.8; }
      else if(uVein==3){ vec2 q=vP*vec2(34.,48.); vec2 i=floor(q); float h=hash(i); g=step(.86,h)*smoothstep(.25,.0,length(fract(q)-.5))*(.5+.5*sin(uTime*2.+h*40.))*2.; c.rgb=mix(c.rgb,c.rgb*vec3(.45,.5,.95),.45); gc=uC2; }
      else if(uVein==4){ vec2 q=vP*vec2(15.,20.); vec2 i=floor(q); vec2 f=fract(q)-.5; float h=hash(i); float a=abs(f.x)<.28&&abs(f.y)<.32?1.:0.; float l=min(abs(f.x-.12*sign(h-.5)),abs(abs(f.y)-.2*h-.05)+step(.2,abs(f.x))); l=min(l,abs(f.x*(h>.5?1.:-1.)+f.y)); g=step(.72,h)*a*smoothstep(.06,.02,l)*(.55+.45*sin(uTime*2.4+h*30.))*1.6; }
      else if(uVein==5){ float k=smoothstep(.25,1.05,vP.y+fbm(p*.5-vec2(0.,uTime*.25))*.5-.2); c.rgb=mix(c.rgb,mix(vec3(.012,.008,.03),uC1*.08,.5),k*.85); c.a*=1.-.55*k*smoothstep(.45,.75,fbm(p*.7-vec2(uTime*.1,uTime*.4))); }
      else if(uVein==6){ c.rgb=mix(c.rgb,(lum*1.3+.04)*mix(vec3(1.),uC1,.6)+pow(max(lum,0.),3.),.45); }
      else if(uVein==7){ g=smoothstep(.62,.8,fbm(p*.8))*.6*(.6+.4*sin(uTime+vP.x*9.)); }
      c.rgb+=gc*g*1.5*c.a;
    }
    // armour sweeps on from the boots up, edge burning in the class colour
    vec4 ar=texture2D(uArmorMap,vS);
    float edge=uArmor*1.35-.12-(1.-vP.y)+(noise(vP*vec2(22.,30.))-.5)*.12;
    float on=smoothstep(0.,.02,edge)*ar.a;
    c.rgb=mix(c.rgb,ar.rgb,on); c.a=max(c.a,on*step(.5,ar.a)*ar.a);
    c.rgb+=uC1*2.2*smoothstep(.07,0.,abs(edge))*ar.a*step(uArmor,.999);

    // rim light and flash
    c.rgb+=uC1*exp(-id*95.)*.38*uAura*c.a;
    c.rgb=mix(c.rgb,uC2*1.5+.25,uFlash*.75*c.a);

    // aura: flames hugging the silhouette, at AURA opacity
    const float AURA=.25;
    float n=fbm(vec2(vP.x*7.,vP.y*5.+uTime*.9))*.75+fbm(vec2(vP.x*16.-uTime*.2,vP.y*9.+uTime*1.7))*.25;
    float reach=.018+uAura*.085*smoothstep(.25,.8,n)*(.65+.35*smoothstep(1.1,.3,vP.y));
    float fl=smoothstep(reach,0.,od)*uAura;
    vec3 ac=mix(uC2,uC1,smoothstep(0.,.05,od))*(fl*fl*.75+exp(-od*28.)*.15*uAura);

    // materialise: burn upward out of the plate
    float m=smoothstep(0.,.12,uReveal*1.2-(1.-vP.y)*.9-noise(vP*vec2(26.,36.))*.15);
    c.a*=m*uFade; ac*=m*uFade*AURA;
    c.rgb+=uC1*1.6*smoothstep(.5,0.,abs(m-.5))*step(uReveal,.999);
    gl_FragColor=vec4(c.rgb*c.a+ac*(1.-c.a), c.a+(1.-c.a)*min(.35,fl*.3)*m*uFade*AURA);
  }`;

// ── armour painter: run once per outfit into a texture. Draws the chosen armour over the
// figure's own body, following its skeleton and keeping the painting's light and folds.
export const armorFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap; uniform vec2 uB[13]; uniform float uAspect,uM; uniform int uStyle,uRobe; uniform vec3 uTrim;
  varying vec2 vUv;
  ${NOISE}
  // joints, in image heights: 0 head, 1-3 shoulder elbow hand (left), 4-6 right, 7-9 hip knee foot (left), 10-12 right
  vec4 acc; float lumD;
  vec3 lit(vec3 n,vec3 base,float metal){
    vec3 L=normalize(vec3(-.5,.62,.62)); float d=max(dot(n,L),0.); vec3 H=normalize(L+vec3(0.,0.,1.));
    float s=pow(max(dot(n,H),0.),mix(9.,46.,metal));
    float band=smoothstep(-.35,-.1,n.y)*smoothstep(.12,-.1,n.y);
    float back=pow(max(dot(n,normalize(vec3(.8,-.1,.35))),0.),4.);
    vec3 c=base*(mix(.34,.13,metal)+mix(.78,.95,metal)*d);
    c+=mix(base*.25,vec3(1.,.97,.9),metal)*s*mix(.14,.42,metal);
    c+=base*metal*(band*.3+back*.5); 
    return c;
  }
  void put(vec3 c,float a){ a=clamp(a,0.,1.); acc=vec4(mix(acc.rgb,c,a),a+acc.a*(1.-a)); }
  float bx(float v,float w){ return smoothstep(w,0.,v); }
  vec3 cloth(int k,vec2 q,vec3 n){ // q in torso units
    vec3 leather=vec3(.15,.075,.035), steel=vec3(.3,.32,.36);
    if(k==0){ float a=abs(fract((q.x+q.y)*5.5)-.5),b=abs(fract((q.x-q.y)*5.5)-.5); float e=min(a,b); return lit(normalize(n+vec3(0.,0.,.3)),vec3(.5,.42,.29),0.)*(.5+.6*smoothstep(0.,.16,e)); }
    if(k==1||k==2){ float seam=bx(abs(fract(q.y*3.)-.5),.03); vec3 c=lit(n,leather*(.75+.6*fbm(q*9.)),.15); c*=1.-.6*seam; c+=vec3(.16,.1,.05)*bx(abs(fract(q.y*3.)-.44),.025);
      if(k==2){ vec2 g=q*9.; g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float r=length(f); if(r<.2) c=lit(normalize(vec3(f.x*4.,-f.y*4.,.6)),vec3(.72,.62,.4),1.); else c*=.6+.4*smoothstep(.2,.33,r); } return c; }
    if(k==3){ float f=fbm(vec2(q.x*26.+fbm(q*6.)*4.,q.y*7.)); return lit(n,mix(vec3(.1,.06,.035),vec3(.42,.3,.18),f),0.)*(.6+f*.8); }
    if(k==4){ vec2 g=q*vec2(24.,26.); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float r=length(f*vec2(1.,1.15)); float ring=bx(abs(r-.36),.16); return lit(normalize(n+vec3(f.x,-f.y,0.)*.9),steel,.85)*(.2+1.15*ring); }
    if(k==5){ vec2 g=q*vec2(10.,12.); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float r=length(vec2(f.x,(f.y+.5)*.62)); float s=smoothstep(.56,.48,r); vec3 m=normalize(n+vec3(f.x*1.1,.5-f.y*.8,0.)); return lit(m,vec3(.26,.245,.2),.9)*mix(.28,1.,s)*(.75+.5*(f.y+.5)); }
    if(k==6){ vec2 g=q*11.; g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float ring=bx(abs(length(f)-.3),.1); return mix(lit(n,leather*1.1,.1),lit(normalize(n+vec3(f,0.)),steel,1.),ring); }
    float st=fract(q.x*6.)-.5; vec3 c=lit(normalize(n+vec3(st*1.4,0.,0.)),steel*.85,1.)*(.45+.55*smoothstep(.5,.38,abs(st))); float rv=length(vec2(st,fract(q.y*4.)-.5)*vec2(1.,1.5)); if(rv<.16) c=lit(normalize(vec3(st*5.,0.,.5)),vec3(.8,.66,.36),1.); return c;
  }
  // capsule limb: returns coverage, normal, position along and across
  float limb(vec2 p,vec2 a,vec2 b,float ra,float rb,out vec3 n,out vec2 q){
    vec2 d=b-a; float l=max(length(d),1e-4); vec2 u=d/l, v=vec2(-u.y,u.x); float t=dot(p-a,u)/l, x=dot(p-a,v), r=mix(ra,rb,clamp(t,0.,1.));
    float k=x/r; vec2 o=v*k; n=normalize(vec3(o.x,-o.y,sqrt(max(.04,1.-k*k)))); q=vec2(x,t*l);
    return smoothstep(1.,.93,abs(k))*smoothstep(-.06,0.,t)*smoothstep(1.06,1.,t);
  }
  void dome(vec2 p,vec2 c,vec2 r,float ang,vec3 base,float fig,float lames){
    float s=sin(ang),k=cos(ang); vec2 d=mat2(k,-s,s,k)*(p-c); vec2 e=d/r; float m=dot(e,e); if(m>1.) return; bool cap=lames<-.5&&lames>-1.5, plain=lames<-1.5; if(cap&&e.y>.42) return;
    vec2 o=mat2(k,s,-s,k)*e; vec3 n=normalize(vec3(o.x*.8,-o.y*.8,sqrt(1.-m)+.35));
    if(lames>0.){ float f=fract((e.y*.5+.5)*lames); n=normalize(n+vec3(0.,(f-.5)*.9,0.)); base*=.55+.6*smoothstep(0.,.16,f); }
    vec3 col=lit(n,base,1.); float rim=cap?smoothstep(.24,.3,e.y)*.9:plain?0.:smoothstep(.78,.9,m); if(cap||plain) col*=.62+.5*smoothstep(.6,-.8,e.y); if(plain) col*=1.-.4*smoothstep(.06,.0,abs(e.x));
    col=mix(col,lit(normalize(n+vec3(0.,.35,.1)),uTrim,1.)*1.1,rim); col*=1.-.7*smoothstep(.72,1.,m); if(cap) col*=1.-.6*smoothstep(.38,.42,e.y);
    put(col,smoothstep(1.,.97,m)*fig);
  }
  void main(){
    vec2 ip=vec2((vUv.x*(uAspect+2.*uM)-uM)/uAspect,1.-(vUv.y*(1.+2.*uM)-uM));
    vec2 p=vec2(ip.x*uAspect,ip.y);
    bool in_=ip.x>0.&&ip.x<1.&&ip.y>0.&&ip.y<1.;
    vec2 tuv=vec2(ip.x,1.-ip.y);
    vec4 src=texture2D(uMap,tuv)*float(in_); vec3 soft=in_?textureLod(uMap,tuv,5.).rgb:vec3(0.);
    vec4 nr=textureLod(uMap,clamp(tuv,0.,1.),2.5), wd=textureLod(uMap,clamp(tuv,0.,1.),6.); float fold=clamp(pow((dot(nr.rgb,vec3(.34))/max(nr.a,.2)+.03)/(dot(wd.rgb,vec3(.34))/max(wd.a,.2)+.03),.55),.5,1.45);
    float lum=dot(src.rgb,vec3(.3,.6,.1)), bl=dot(soft,vec3(.3,.6,.1));
    float detail=clamp((lum+.03)/(bl+.03),.35,1.9); float A=src.a;
    acc=vec4(0.);
    vec2 sA=uB[1],sB=uB[4],hA=uB[7],hB=uB[10]; vec2 M0=(sA+sB)*.5,M1=(hA+hB)*.5; vec2 ax=M1-M0; float T=max(length(ax),.12); vec2 u=ax/length(ax),w=vec2(-u.y,u.x); if(w.x<0.) w=-w;
    float SW=clamp(length(sA-sB),.55*T,1.15*T), HW=clamp(length(hA-hB),.3*T,.9*T);
    float v=dot(p-M0,u)/T, x=dot(p-M0,w);
    float hw=mix(SW*.60,max(SW*.46,HW*.5+.14*T),smoothstep(0.,.75,v))+.06*T*smoothstep(.8,1.3,v);
    float k=x/hw; vec3 tn=normalize(vec3(w.x*k*.85,.32-v*.45,sqrt(max(.06,1.-k*k))));
    vec2 tq=vec2(x/T,v);
    // neckline scoop and hem
    float neck=smoothstep(.0,.03,v-(.10-.22*abs(k)*abs(k)*2.)+.02);
    float torso=smoothstep(1.,.92,abs(k))*neck*smoothstep(1.28,1.2,v)*step(-.12,v);
    vec3 steel=vec3(.25,.265,.3);
    int s=uStyle; // 0 padded 1 leather 2 studded 3 hide 4 chain shirt 5 scale 6 breastplate 7 half plate 8 ring 9 chain mail 10 splint 11 plate
    int cl=s==0?0:s==1?1:s==2?2:s==3?3:s==4?4:s==5?5:s==6?1:s==7?4:s==8?6:s==9?4:s==10?7:4;
    bool legs=uRobe==0&&(s==5||s>=7);
    vec3 n; vec2 q; float a;
    // legs first (lowest layer), then torso, then arms
    for(int i=0;i<2;i++){
      vec2 hp=i==0?hA:hB,kn=i==0?uB[8]:uB[11],ft=i==0?uB[9]:uB[12];
      if(legs){ a=limb(p,hp,kn,.21*T,.16*T,n,q); put(cloth(cl,q/T,n)*mix(1.,detail,.5),a*A); }
      if(uRobe==0&&(s==10||s==11||s==7)){
        a=limb(p,hp+(kn-hp)*.12,kn,.2*T,.15*T,n,q); if(s==11){ float f=fract(q.y/T*4.); put(lit(normalize(n+vec3(0.,(f-.5)*.5,0.)),steel,1.)*(.55+.5*smoothstep(0.,.15,f))*mix(1.,detail,.3),a*A); }
        a=limb(p,kn,ft,.15*T,.11*T,n,q); float rg=abs(q.x)/T; put(lit(normalize(n+vec3(sign(q.x)*.25,0.,0.)),steel*(s==7?.8:1.),1.)*(1.+.5*bx(rg,.012))*mix(1.,detail,.3),a*A);
        dome(p,kn,vec2(.13,.12)*T,0.,steel,A,-2.);
      }
      if((s==1||s==2)&&uRobe==0){ a=limb(p,kn,ft,.15*T,.12*T,n,q); put(cloth(1,q/T,n)*mix(1.,detail,.5),a*A); }
    }
    if(torso>.0) put(cloth(cl,tq,tn)*mix(1.,detail,.55),torso*A);
    bool plateT=s==6||s==7||s==11;
    if(plateT){
      float cover=smoothstep(.99,.93,abs(k))*neck*smoothstep(.93,.9,v);
      float ridge=bx(abs(k),.02); vec3 pn=normalize(vec3(w.x*(k*.8+sign(k)*.16),.42-v*1.1+.25*sin(v*9.),.8));
      vec3 c=lit(pn,steel,1.)*mix(1.,detail,.16)*(1.+ridge*.5);
      float ab=abs(k); float tr=max(smoothstep(.84,.9,ab),max(1.-smoothstep(.0,.07,v-(.10-.44*ab*ab)),smoothstep(.83,.86,v)));
      c=mix(c,lit(normalize(pn+vec3(0.,.3,.2)),uTrim,1.)*1.1,clamp(tr,0.,1.)*.9);
      // embossed chevron
      float ch=bx(abs(v-.42-ab*.22),.018)*step(ab,.6); c=mix(c,uTrim*1.2,ch*.8);
      put(c,cover*A);
      if(s!=6){ // fauld: lames below the waist
        float fv=(v-.9)/.34; if(fv>0.&&fv<1.){ float f=fract(fv*3.); vec3 fn=normalize(vec3(w.x*k*.8,.25-(f-.5)*.9,.8)); put(lit(fn,steel,1.)*(.45+.6*smoothstep(0.,.2,f)),smoothstep(1.02,.95,abs(k))*A*smoothstep(1.,.95,fv)); }
      }
    }
    // belt
    if(s<=5||s==8||s==9||s==10){ float b=smoothstep(.06,.045,abs(v-.93)); if(b>0.&&abs(k)<1.){ put(lit(tn,vec3(.11,.055,.025),.2)*mix(1.,detail,.4),b*A); float bk=step(abs(x)/T,.055)*step(abs(v-.93),.052); put(lit(vec3(0.,.5,.85),uTrim,1.),bk*A); } }
    for(int i=0;i<2;i++){
      vec2 sh=i==0?sA:sB,el=i==0?uB[2]:uB[5],wr=i==0?uB[3]:uB[6];
      bool upper=s==0||s==4||s==7||s==8||s==9||s==10||s==11||s==5;
      if(upper){ a=limb(p,sh,el,.16*T,.13*T,n,q); put(cloth(s==5?1:cl,q/T,n)*mix(1.,detail,.5),a*A); }
      if(s==9||s==8){ a=limb(p,el,mix(el,wr,.8),.13*T,.1*T,n,q); put(cloth(cl,q/T,n)*mix(1.,detail,.5),a*A); }
      if(s==1||s==2||s==3||s==6||s==5){ a=limb(p,mix(el,wr,.12),mix(el,wr,.8),.13*T,.105*T,n,q); put(cloth(s==3?3:1,q/T,n)*mix(1.,detail,.4),a*A); float st=bx(abs(fract(q.y/T*5.)-.5),.06); put(uTrim*.6,st*a*A*.7); }
      if(s==7||s==10||s==11){ a=limb(p,mix(el,wr,.05),mix(el,wr,.85),.14*T,.11*T,n,q); float f=fract(q.y/T*(s==11?2.:3.)); put(lit(normalize(n+vec3(0.,(f-.5)*.4,0.)),steel,1.)*(.6+.45*smoothstep(0.,.12,f))*mix(1.,detail,.25),a*A); float e0=limb(p,mix(el,wr,.74),mix(el,wr,.88),.135*T,.125*T,n,q); put(lit(n,uTrim,1.),e0*A); if(s==11) dome(p,el,vec2(.115,.11)*T,0.,steel,A,-2.); }
      // pauldrons may stand proud of the silhouette
      float sd=i==0?-1.:1.; vec2 out_=w*sd; float ang=atan(u.x,u.y);
      float sz=s==11?.25:s==7?.22:s==10?.2:s==3?.25:s==5?.2:s==2?.17:0.;
      if(sz>0.){
        vec2 c=sh+out_*.03*T-u*.02*T;
        if(s==3){ float r=length((p-c)/vec2(sz*1.05,sz*.8)/T)+(.5-fbm(p*60.))*.35; float m=smoothstep(1.,.8,r); vec2 e=(p-c)/(sz*T); vec3 fn=normalize(vec3(e.x,-e.y,.7)); put(cloth(3,(p-c)/T+e*.1,fn)*1.25,m*step(-.9,e.y)); }
        else if(s==2){ dome(p,c,vec2(sz,sz*.95)*T,ang,vec3(.16,.08,.04),1.,-1.); }
        else { if(s==11){ dome(p,c+u*.2*T+out_*.05*T,vec2(sz*.8,sz*.62)*T,ang-sd*.35,steel*.8,1.,-1.); dome(p,c+u*.1*T+out_*.04*T,vec2(sz*.92,sz*.74)*T,ang-sd*.3,steel*.9,1.,-1.); } dome(p,c,vec2(sz,sz*.9)*T,ang-sd*.25,s==5?vec3(.26,.245,.2):steel,1.,s==5?4.:-1.); }
      }
    }
    if(s==11){ vec2 nk=mix(M0,uB[0],.22); dome(p,nk,vec2(.15,.09)*T,0.,steel*.7,A,-2.); }
    gl_FragColor=vec4(acc.rgb*mix(1.,fold,A),acc.a);
  }`;
export const quadVert = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// ── spirits: the patron looming behind, the companion at heel, the echo at the shoulder
export const spiritVert = /* glsl */ `varying vec2 vUv; uniform float uTime,uSway; void main(){ vUv=uv; vec3 p=position; p.x+=sin(uTime*.7+uv.y*4.)*uSway*uv.y; p.y+=sin(uTime*.9)*uSway*.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const spiritFrag = /* glsl */ `
  uniform sampler2D uMap; uniform vec3 uC1,uC2; uniform float uTime,uA,uSolid,uRise; varying vec2 vUv; ${NOISE}
  void main(){
    vec4 c=texture2D(uMap,vUv); float l=dot(c.rgb,vec3(.3,.6,.1));
    vec3 g=mix(uC1*.5,uC2,smoothstep(.1,.8,l))*(.22+min(l,.6)*.9);
    float n=fbm(vUv*vec2(5.,6.)-vec2(0.,uTime*.22));
    float fade=mix(smoothstep(.0,.42,vUv.y)*(.45+.55*n),1.,uSolid);
    float m=smoothstep(0.,.15,uRise*1.2-vUv.y*.9-n*.15);
    vec3 col=mix(g,c.rgb+uC1*.12,uSolid);
    float a=c.a*fade*uA*m; gl_FragColor=vec4(col*a,a*mix(.45,1.,uSolid)*step(.001,a));
  }`;

// ── point clouds
export const cloudVert = /* glsl */ `
  attribute vec3 aStart; attribute vec3 aCol; attribute float aRand;
  uniform float uT,uSize,uScale,uPR; varying vec3 vC; varying float vA;
  void main(){
    float t=smoothstep(aRand*.5,aRand*.5+.5,uT);
    vec3 p=mix(aStart,position,t); float a=(1.-t)*(2.+aRand*3.); p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
    vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vC=aCol;
    vA=smoothstep(0.,.15,uT)*smoothstep(1.3,1.02,uT); gl_PointSize=uSize*uPR*(uScale/-mv.z)*(1.+(1.-t)*.8);
  }`;
export const dotFrag = /* glsl */ `varying vec3 vC; varying float vA; void main(){ float d=distance(gl_PointCoord,vec2(.5)); float a=1.-smoothstep(.05,.5,d); if(a*vA<.004) discard; gl_FragColor=vec4(vC,a*vA); }`;

export const fieldVert = /* glsl */ `
  attribute vec4 aSeed; uniform float uTime,uSize,uScale,uPR,uSpeed,uR,uH,uOn,uTw; uniform int uMode; uniform vec3 uC1,uC2;
  varying vec3 vC; varying float vA; varying float vRot; varying float vK;
  const float TAU=6.28318, TURN=.2; // TURN: rotation speed
  void main(){
    float life=fract(aSeed.x+uTime*uSpeed*(.6+.8*aSeed.y)); float a=aSeed.z*TAU; float r=uR*sqrt(.08+.92*aSeed.w); vec3 p; float al=sin(life*3.1416);
    if(uMode==0){ p=vec3(cos(a)*r+sin(uTime*1.3+aSeed.x*30.)*.06,life*uH,sin(a)*r); }                       // rise
    else if(uMode==1){ p=vec3(cos(a)*r+sin(uTime*.8+aSeed.x*30.)*.18,(1.-life)*uH,sin(a)*r); }                // fall
    else if(uMode==2){ a+=uTime*uSpeed*6.*TURN*(.5+aSeed.y*.5); p=vec3(cos(a)*uR*(.75+.4*aSeed.w),uH*(.08+.84*aSeed.x)+sin(uTime*1.2+aSeed.w*20.)*.06,sin(a)*uR*(.75+.4*aSeed.w)); al=.5+.5*sin(uTime*2.+aSeed.x*40.); } // orbit
    else if(uMode==3){ a=aSeed.z*TAU+life*TAU*1.4*TURN; p=vec3(cos(a)*uR*(1.-.25*life),life*uH,sin(a)*uR*(1.-.25*life)); }  // helix
    else if(uMode==4){ p=vec3(cos(a)*r*(.4+life*1.1),.05+aSeed.y*.25*uH*life,sin(a)*r*(.4+life*1.1)); al*=.6; }          // ground mist
    else { p=vec3(cos(a)*r,uH*aSeed.x,sin(a)*r)+.14*vec3(sin(uTime*.7+aSeed.x*40.),sin(uTime*.9+aSeed.y*40.),cos(uTime*.6+aSeed.z*40.)); al=.5+.5*sin(uTime*(1.+uTw*3.)*(1.+aSeed.y)+aSeed.w*40.); } // hover
    vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
    vC=mix(uC1,uC2,aSeed.y); vA=al*uOn; vRot=aSeed.w*TAU+uTime*(aSeed.y-.5)*1.6*TURN; vK=aSeed.x;
    gl_PointSize=uSize*uPR*(uScale/-mv.z)*(.55+.9*aSeed.y);
  }`;
export const fieldFrag = /* glsl */ `
  uniform sampler2D uGlyph; uniform float uGain,uSpin; varying vec3 vC; varying float vA; varying float vRot;
  void main(){ vec2 q=gl_PointCoord-.5; float r=vRot*uSpin; q=mat2(cos(r),-sin(r),sin(r),cos(r))*q; if(abs(q.x)>.5||abs(q.y)>.5) discard;
    float a=texture2D(uGlyph,vec2(q.x,-q.y)+.5).a*vA; if(a<.004) discard; gl_FragColor=vec4(vC*uGain,a); }`;

export const burstVert = /* glsl */ `
  attribute vec4 aSeed; uniform float uT,uSize,uScale,uPR; uniform vec3 uFrom,uTo; varying vec3 vC; varying float vA; uniform vec3 uC1,uC2;
  void main(){
    float t=clamp(uT*1.7-aSeed.x*.55,0.,1.); float e=t*t*(3.-2.*t); float out_=clamp((uT-.55)*2.2,0.,1.);
    vec3 dir=normalize(aSeed.yzw-.5+1e-3); vec3 mid=mix(uFrom,uTo,.5)+dir*.7;
    vec3 p=mix(mix(uFrom+dir*.25,mid,e),mix(mid,uTo,e),e); p+=dir*(1.-pow(1.-out_,3.))*(.25+.75*aSeed.y);
    vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vC=mix(uC1,uC2,aSeed.w)*1.6; vA=smoothstep(0.,.08,t)*(1.-out_)*.9; gl_PointSize=uSize*uPR*(uScale/-mv.z)*(.4+aSeed.z);
  }`;

// PanGaia-style ground: a battle map drawn as lit particles
export const groundVert = /* glsl */ `attribute vec3 aCol; attribute float aRand; uniform float uTime,uScale,uPR,uT; uniform vec3 uC1; varying vec3 vC; varying float vA;
  void main(){ vec3 p=position; float r=length(p.xz); float in_=smoothstep(0.,.35,uT*1.35-r*.32); p.y+=(1.-in_)*(-.5-aRand); float w=sin(r*5.-uTime*1.6); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
    vC=aCol*(.75+.25*aRand)+uC1*.10*smoothstep(.6,1.,w)*smoothstep(2.6,.4,r); vA=in_*smoothstep(3.1,1.7,r)*.95; gl_PointSize=.05*uPR*(uScale/-mv.z); }`;
export const groundFrag = /* glsl */ `varying vec3 vC; varying float vA; void main(){ float d=distance(gl_PointCoord,vec2(.5)); if(d>.5) discard; gl_FragColor=vec4(vC*(1.05-d*.7),vA*smoothstep(.5,.32,d)); }`;

// hologram body and brain: each point belongs to one ability and burns as bright as its score
export const holoVert = /* glsl */ `attribute vec3 aStart; attribute float aRand; attribute float aZone; uniform float uTime,uT,uSize,uScale,uPR,uScan; uniform float uScore[6]; uniform vec3 uCol[6]; uniform int uFocus; varying vec3 vC; varying float vA;
  void main(){ float t=smoothstep(aRand*.55,aRand*.55+.45,uT); vec3 p=mix(aStart,position,t); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
    int z=int(aZone+.5); float s=0.; vec3 c=vec3(.16,.4,.85); for(int i=0;i<6;i++) if(i==z){ s=uScore[i]; c=uCol[i]; }
    float f=(uFocus<0||z>5)?0.:(uFocus==z?1.:-.5); float tw=.5+.5*sin(uTime*2.+aRand*60.); float scan=exp(-pow((p.y-uScan)/.04,2.));
    vC=c*(.5+s*1.25+max(f,0.)*.8)+vec3(.5,.9,1.)*scan*.5; vA=(.13+.5*s*(.55+.45*tw)+scan*.4+f*.22)*t*smoothstep(0.,.2,uT); if(z==3||z==4) vA*=.28; vA=max(vA,.05*t*uT);
    gl_PointSize=uSize*uPR*(uScale/-mv.z)*(.8+s*.7+max(f,0.)*.5+scan*.4); }`;
