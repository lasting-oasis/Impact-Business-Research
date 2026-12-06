/* Hero: a small neural network reads a business's records and fires its answer into the family's dot field.
   The network is drawn in SVG over the scene. The field is the Solutions three.js halftone field: discs that
   face the camera on a plane seen in perspective, lifted and tinted by the rings passing through them.
   Time runs in ticks of a twentieth of a second, the unit the stages in data.py are written in. */
(function(){
  var scene=document.getElementById('scene'),holder=document.getElementById('field');
  var dataEl=document.getElementById('hero-data');
  if(!scene||!holder||!dataEl){return;}
  var DATA=JSON.parse(dataEl.textContent),STAGES=DATA.stages,NIN=DATA.inputs.length;
  var calm=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SVGNS='http://www.w3.org/2000/svg';
  var YELLOW='#FFDB1F';

  /* ---------- The network's numbers: weights, arrival times and activations for each stage. ---------- */
  function rng(seed){var x=seed;return function(){x=(x*16807)%2147483647;return (x-1)/2147483646;};}
  function weights(seed,rows,cols,kind){
    var r=rng(seed),m=[],a,c;
    for(a=0;a<rows;a++){m.push([]);for(c=0;c<cols;c++){m[a].push(0);}}
    for(c=0;c<cols;c++){
      var strong=Math.floor(r()*rows),strong2=Math.floor(r()*rows);
      for(a=0;a<rows;a++){
        var w;
        if(kind==='sharp'){w=(a===strong||a===strong2)?0.85+r()*0.15:0.06+r()*0.1;}
        else if(kind==='even'){w=0.38+r()*0.2;}
        else if(kind==='high'){w=0.55+r()*0.4;}
        else{w=0.2+r()*0.6;}
        m[a][c]=w;
      }
    }
    return m;
  }
  function plan(st,si){
    var W1=weights(st.seed,NIN,7,st.kind),W2=weights(st.seed+1,7,6,st.kind),W3=weights(st.seed+2,6,1,st.kind);
    var s=[],a1=[],f1=[],act1=[],a2=[],f2=[],act2=[],gain=1.15,rb=rng(st.seed+9),i,j,k;
    function bias(){return st.kind==='even'?0:-0.3+rb()*0.45;}
    for(i=0;i<NIN;i++){s.push(st.x[i]===null?null:2+i*st.step);}
    for(j=0;j<7;j++){
      var num=0,den=0,arr=0;
      for(i=0;i<NIN;i++){den+=W1[i][j];if(s[i]!==null){num+=W1[i][j]*st.x[i];arr=Math.max(arr,s[i]+st.travel);}}
      a1.push(arr);f1.push(arr+2);act1.push(Math.max(0.06,Math.min(1,num/den*gain+bias())));
    }
    for(k=0;k<6;k++){
      var num2=0,den2=0,arr2=0;
      for(j=0;j<7;j++){den2+=W2[j][k];num2+=W2[j][k]*act1[j];arr2=Math.max(arr2,f1[j]+st.travel);}
      a2.push(arr2);f2.push(arr2+2);act2.push(Math.max(0.06,Math.min(1,num2/den2*gain*(st.kind==='high'?1.35:1)+bias())));
    }
    var a3=f2.map(function(t){return t+st.travel;});
    var cs=Math.min.apply(null,a3),full=st.waves>0;
    var tf=cs+st.charge,fizzle=full?null:cs+Math.round(st.charge*0.6);
    var reveal=full?tf:fizzle+22;
    return {stage:si,W1:W1,W2:W2,W3:W3,s:s,f1:f1,act1:act1,a1:a1,f2:f2,act2:act2,a2:a2,cs:cs,tf:tf,full:full,
      fizzle:fizzle,reveal:reveal,end:reveal+(full?96:64)};
  }
  var PLANS=STAGES.map(plan);
  /* How full the output's ring is. A full run charges slowly, then fast; a weak one stalls near half and dies. */
  function chargeAt(p,t){
    if(t<p.cs){return 0;}
    var st=STAGES[p.stage];
    if(p.full){var q=Math.min(1,(t-p.cs)/st.charge);return Math.min(1,Math.pow(q,2.1)+0.02*Math.sin(t*1.7)*(1-q));}
    var peak=0.46;
    if(t<=p.fizzle){var q2=(t-p.cs)/(p.fizzle-p.cs);return peak*Math.pow(q2,1.6)+0.03*Math.sin(t*2.3);}
    var d=Math.min(1,(t-p.fizzle)/22);
    return Math.max(0.08,peak*(1-d)+0.06*Math.sin(t*3.1)*(1-d));
  }
  var GLYPHS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*';
  function scramble(text,keep){
    var out='';
    for(var i=0;i<text.length;i++){out+=(i<keep||text[i]===' '||text[i]==='.')?text[i]:GLYPHS[Math.floor(Math.random()*GLYPHS.length)];}
    return out;
  }

  /* ---------- The dot field (three.js). Optional: without it the flat dot pattern stays. ---------- */
  var field=(function(){
    var THREE=window.THREE;
    if(!THREE){return null;}
    var canvas=document.createElement('canvas'),renderer;
    try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});}catch(e){return null;}
    renderer.setClearColor(0x000000,0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    canvas.setAttribute('aria-hidden','true');
    holder.insertBefore(canvas,holder.firstChild);
    var FOV=38,CAM_Y=4.2,CAM_Z=9,PITCH=24*Math.PI/180;
    var SIN=Math.sin(PITCH),COS=Math.cos(PITCH),TAN=Math.tan(FOV*Math.PI/360);
    var Z_NEAR=5.6,Z_FAR=-17;
    var scene3=new THREE.Scene();
    var camera=new THREE.PerspectiveCamera(FOV,2,0.1,120);
    camera.position.set(0,CAM_Y,CAM_Z);camera.rotation.x=-PITCH;
    var disc=new THREE.CircleGeometry(1,24);
    var dotMat=new THREE.MeshBasicMaterial({color:0xffffff});
    var dots=null,base=null,count=0,gap=0.5,aspect=2;
    /* At rest the dots are slate. Crests rise yellow through gold; troughs sink blue. */
    function rgb(hex){return [(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255];}
    var C_REST=rgb(0x2B313C),C_UP1=rgb(0x5E5512),C_UP2=rgb(0xB89D16),C_UP3=rgb(0xFFDB1F),C_DN1=rgb(0x1E2E6B),C_DN2=rgb(0x3D5BD9);
    function tint(h){return h>0.38?C_UP3:h>0.2?C_UP2:h>0.07?C_UP1:h<-0.25?C_DN2:h<-0.08?C_DN1:C_REST;}
    function halfWidth(g){return (g*COS+CAM_Y*SIN)*TAN*aspect;}
    function layout(){
      var sp=0.5,pts=[];
      for(var tries=0;tries<7;tries++){
        pts=[];
        var row=0;
        for(var z=Z_NEAR;z>=Z_FAR;z-=sp*0.866,row++){
          var half=halfWidth(CAM_Z-z),n=Math.ceil((half+sp)/sp),off=(row%2)*sp/2;
          for(var i=-n;i<=n;i++){pts.push(i*sp+off,z);}
        }
        if(pts.length/2<=6400){break;}
        sp*=1.15;
      }
      gap=sp;count=pts.length/2;base=new Float32Array(pts);
      if(dots){scene3.remove(dots);if(dots.dispose){dots.dispose();}}
      dots=new THREE.InstancedMesh(disc,dotMat,count);
      dots.frustumCulled=false;
      var m=dots.instanceMatrix.array;
      for(var k=0;k<count;k++){m[k*16+15]=1;}
      dots.setColorAt(0,new THREE.Color(0,0,0));
      scene3.add(dots);
    }
    var ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();
    var api={
      /* The point on the ground under a spot on the canvas, given as fractions of its width and height. */
      groundAt:function(fx,fy){
        ndc.set(fx*2-1,-(fy*2-1));
        camera.updateMatrixWorld();
        ray.setFromCamera(ndc,camera);
        if(!ray.ray.intersectPlane(ground,hit)){return {x:0,z:0};}
        return {x:hit.x,z:hit.z};
      },
      resize:function(){
        var w=holder.clientWidth,h=holder.clientHeight;
        if(!w||!h){return false;}
        renderer.setSize(w,h,false);
        var a=w/h;
        camera.aspect=a;camera.updateProjectionMatrix();
        if(!dots||Math.abs(a-aspect)/aspect>0.03){aspect=a;layout();}
        holder.classList.add('is-live');
        return true;
      },
      /* rings: [{t0,amp}] in ticks; chop: the swell's height; at: where the rings start, on the ground. */
      draw:function(t,rings,chop,at){
        if(!dots){return;}
        var arr=dots.instanceMatrix.array,col=dots.instanceColor.array;
        var r0=gap*0.27,top=gap*0.5,cp=COS,sn=SIN,sec=t/20;
        for(var i=0;i<count;i++){
          var x=base[i*2],z=base[i*2+1];
          var h=calm?0:0.04*Math.sin(x*0.55+sec*0.9)*Math.sin(z*0.45-sec*0.7);
          for(var w=0;w<rings.length;w++){
            var rad=(t-rings[w].t0)*0.32;
            if(rad<0){continue;}
            var fade=1-rad/26;
            if(fade<=0){continue;}
            var dx=x-at.x,dz=z-at.z,q=(Math.sqrt(dx*dx+dz*dz)-rad)/0.75;
            if(q>4||q<-4){continue;}
            h+=rings[w].amp*Math.cos(q*1.7)*Math.exp(-q*q/2.2)*fade;
          }
          if(chop>0){h+=chop*(Math.sin(x*1.25+t*0.33)*Math.sin(z*1.05-t*0.27)+0.6*Math.sin((x-z)*0.7-t*0.21));}
          var g=CAM_Z-z,far=g<16?1:Math.max(0,1-(g-16)/10);
          var s=r0*far*Math.max(0.12,1+0.9*h);
          if(s>top){s=top;}
          var o=i*16;
          arr[o]=s;arr[o+5]=s*cp;arr[o+6]=-s*sn;arr[o+9]=s*sn;arr[o+10]=s*cp;
          arr[o+12]=x;arr[o+13]=h*0.5;arr[o+14]=z;
          var c=tint(h),o3=i*3;
          col[o3]=c[0];col[o3+1]=c[1];col[o3+2]=c[2];
        }
        dots.instanceMatrix.needsUpdate=true;
        dots.instanceColor.needsUpdate=true;
        renderer.render(scene3,camera);
      }
    };
    return api;
  })();

  /* ---------- The network drawing. ---------- */
  var svg=document.createElementNS(SVGNS,'svg');
  svg.setAttribute('class','net');
  svg.setAttribute('aria-hidden','true');
  scene.insertBefore(svg,holder.nextSibling);
  function el(parent,tag,at){
    var n=document.createElementNS(SVGNS,tag);
    for(var k in at){n.setAttribute(k,at[k]);}
    parent.appendChild(n);
    return n;
  }
  function set(n,at){for(var k in at){n.setAttribute(k,at[k]);}}
  var answer=document.getElementById('answer'),answerLabel=document.getElementById('answer-label'),answerText=document.getElementById('answer-text');
  var cardTitle=document.getElementById('card-title'),cardText=document.getElementById('card-text');
  var cardRecorded=document.getElementById('card-recorded'),cardStatus=document.getElementById('card-status');
  var runsList=document.getElementById('runs'),noRuns=document.getElementById('no-runs'),say=document.getElementById('scene-say');
  var buttons=[].slice.call(document.querySelectorAll('.stage-btn')),again=document.getElementById('again');

  var L=null,G=null;   /* the layout in pixels, and the drawing's elements */
  function layoutNet(W,H){
    var wide=W>=720,k=Math.max(0.62,Math.min(1.1,W/1200));
    var fieldTop=H-holder.clientHeight;
    var top=wide?52:44,bottom=Math.max(top+180,fieldTop+(wide?18:6));
    var span=bottom-top,ri=Math.max(10,15*k),rh=Math.max(8,12*k);
    var OR=wide?Math.max(30,44*k):Math.max(22,Math.min(30,W*0.065)),RING=OR*1.41;
    var xi=wide?0.19*W:Math.max(104,0.3*W),x1=wide?0.42*W:0.52*W,x2=wide?0.63*W:0.69*W;
    var ox=wide?0.84*W:W-RING-14,oy=top+span*0.44;
    function col(n,x,pad){var out=[];for(var i=0;i<n;i++){out.push({x:x,y:top+pad+(span-2*pad)*i/(n-1)});}return out;}
    var drop={fx:ox/W,fy:0.42};
    return {W:W,H:H,wide:wide,k:k,ri:ri,rh:rh,OR:OR,RING:RING,ox:ox,oy:oy,fieldTop:fieldTop,
      IN:col(NIN,xi,span*0.1),H1:col(7,x1,0),H2:col(6,x2,span*0.06),drop:drop,
      titles:[xi,(x1+x2)/2,ox],titleY:wide?22:18};
  }

  function buildNet(){
    while(svg.firstChild){svg.removeChild(svg.firstChild);}
    svg.setAttribute('viewBox','0 0 '+L.W+' '+L.H);
    var g={},out={x:L.ox,y:L.oy};
    g.edges=[];
    function pair(a,b,layer,i,j){g.edges.push({a:a,b:b,layer:layer,i:i,j:j});}
    L.IN.forEach(function(a,i){L.H1.forEach(function(b,j){pair(a,b,0,i,j);});});
    L.H1.forEach(function(a,i){L.H2.forEach(function(b,j){pair(a,b,1,i,j);});});
    L.H2.forEach(function(a,i){pair(a,out,2,i,0);});
    var gBase=el(svg,'g',{stroke:'#262C37','stroke-width':1.2});
    var gLit=el(svg,'g',{stroke:YELLOW,'stroke-linecap':'round'});
    var gSig=el(svg,'g',{fill:YELLOW});
    g.edges.forEach(function(e){
      el(gBase,'line',{x1:e.a.x,y1:e.a.y,x2:e.b.x,y2:e.b.y});
      e.lit=el(gLit,'line',{x1:e.a.x,y1:e.a.y,x2:e.b.x,y2:e.b.y,'stroke-opacity':0});
      e.sig=el(gSig,'circle',{r:0});
    });
    g.drop=el(svg,'line',{x1:L.ox,y1:L.oy,x2:L.ox,y2:L.oy,stroke:YELLOW,'stroke-width':3,'stroke-dasharray':'0 8','stroke-linecap':'round','stroke-opacity':0});
    g.dropDot=el(svg,'circle',{cx:L.ox,cy:L.oy,r:7,fill:YELLOW,'fill-opacity':0});
    var fs=L.wide?15:13;
    g.ins=L.IN.map(function(n,i){
      return {ring:el(svg,'circle',{cx:n.x,cy:n.y,r:L.ri,'stroke-width':3}),
        core:el(svg,'circle',{cx:n.x,cy:n.y,r:L.ri/3}),
        label:el(svg,'text',{x:n.x-L.ri-9,y:n.y+fs*0.35,'text-anchor':'end','font-size':fs,'font-weight':700}),
        sub:el(svg,'text',{x:n.x-L.ri-9,y:n.y+fs*0.35+13,'text-anchor':'end','font-size':11,'font-weight':700,fill:'#8A93A6'})};
    });
    g.ins.forEach(function(n,i){n.label.textContent=DATA.inputs[i];});
    g.hid=L.H1.concat(L.H2).map(function(n){
      el(svg,'circle',{cx:n.x,cy:n.y,r:L.rh,fill:'#000','stroke':'#FFF','stroke-width':2.5});
      return el(svg,'circle',{cx:n.x,cy:n.y,r:L.rh-1.5,fill:YELLOW,'fill-opacity':0});
    });
    g.glow=[14,30,50].map(function(){return el(svg,'circle',{cx:L.ox,cy:L.oy,r:0,fill:YELLOW,'fill-opacity':0});});
    el(svg,'circle',{cx:L.ox,cy:L.oy,r:L.RING,fill:'none',stroke:'#2A303C','stroke-width':5});
    g.ring=el(svg,'circle',{cx:L.ox,cy:L.oy,r:L.RING,fill:'none','stroke-width':5,'stroke-linecap':'round',transform:'rotate(-90 '+L.ox+' '+L.oy+')'});
    var gSpark=el(svg,'g',{stroke:'#FFF','stroke-width':2,'stroke-linecap':'round'});
    g.sparks=[];for(var s=0;s<14;s++){g.sparks.push(el(gSpark,'line',{'stroke-opacity':0}));}
    g.out=el(svg,'circle',{cx:L.ox,cy:L.oy,stroke:'#FFF','stroke-width':4});
    g.core=el(svg,'circle',{cx:L.ox,cy:L.oy});
    g.bursts=[0,1,2,3].map(function(){return el(svg,'circle',{cx:L.ox,cy:L.oy,r:0,fill:'none',stroke:YELLOW,'stroke-opacity':0});});
    g.flash=el(svg,'circle',{cx:L.ox,cy:L.oy,r:0,fill:'#FFF','fill-opacity':0});
    var colors=['#8FA6FF','#C9CED9',YELLOW];
    L.titles.forEach(function(x,i){
      var t=el(svg,'text',{x:x,y:L.titleY,'text-anchor':'middle',fill:colors[i],'font-size':L.wide?13:11,'font-weight':800,'letter-spacing':L.wide?1.4:1});
      t.textContent=DATA.columns[i].toUpperCase();
    });
    G=g;
    /* The answer box: under the output on a wide screen, at the foot of the scene on a narrow one. */
    answer.style.right='auto';
    if(L.wide){
      var bw=Math.min(answer.offsetWidth||272,L.W*0.26);
      answer.style.width=bw+'px';
      answer.style.left=Math.min(L.W-bw-16,L.ox-bw/2)+'px';
      answer.style.top=(L.oy+L.RING+16)+'px';answer.style.bottom='auto';
    }else{
      answer.style.width='';answer.style.left='var(--gutter)';answer.style.top='auto';answer.style.bottom='1rem';
    }
  }

  /* ---------- One frame of a run. ---------- */
  var stage=DATA.first,t=0,touched=false,announce=false,results={},lastTick=-1,shown={};
  function text(node,value,key){if(shown[key]!==value){shown[key]=value;node.textContent=value;}}
  function frame(){
    if(!L){return;}
    var si=stage,st=STAGES[si],p=PLANS[si],g=G,tick=Math.floor(t),newTick=tick!==lastTick;
    lastTick=tick;
    if(t>=p.reveal){if(results[si]===undefined){results[si]=st.answer;showRuns();}if(announce){announce=false;say.textContent=sayText(si);}}
    /* Links light as a signal passes, stronger links brighter and thicker, and stay faintly lit after. */
    function edge(e,start,strength){
      var o=0,sr=0;
      if(strength>=0.04&&t>=start){
        var q=(t-start)/st.travel,glow;
        if(q<=1){glow=1;if(strength>0.1){sr=2.4+3*strength;set(e.sig,{cx:(e.a.x+(e.b.x-e.a.x)*q).toFixed(1),cy:(e.a.y+(e.b.y-e.a.y)*q).toFixed(1)});}}
        else{glow=Math.max(0.22,1-(q-1)*1.6);}
        o=glow*strength;if(o<=0.04){o=0;}
      }
      set(e.lit,{'stroke-opacity':o.toFixed(2),'stroke-width':(1+2.6*strength).toFixed(1)});
      set(e.sig,{r:sr.toFixed(1)});
    }
    g.edges.forEach(function(e){
      if(e.layer===0){if(p.s[e.i]===null){edge(e,0,0);}else{edge(e,p.s[e.i],p.W1[e.i][e.j]*st.x[e.i]);}}
      else if(e.layer===1){edge(e,p.f1[e.i],p.W2[e.i][e.j]*p.act1[e.i]);}
      else{edge(e,p.f2[e.i],p.W3[e.i][0]*p.act2[e.i]);}
    });
    g.ins.forEach(function(n,i){
      var miss=st.x[i]===null,on=!miss&&t>=p.s[i];
      set(n.ring,{fill:on?'#1838B4':'#000','stroke':miss?'#4A5263':on?'#8FA6FF':'#FFF','stroke-dasharray':miss?'4 4':'none'});
      set(n.core,{fill:miss?'#000':'#FFF'});
      set(n.label,{fill:miss?'#6B7385':'#FFF'});
      n.sub.textContent=miss?DATA.missing:'';
    });
    function ramp(arrive,act){return Math.max(0,Math.min(1,(t-(arrive-8))/10))*act;}
    g.hid.forEach(function(n,i){
      var a=i<7?ramp(p.a1[i],p.act1[i]):ramp(p.a2[i-7],p.act2[i-7]);
      set(n,{'fill-opacity':a.toFixed(2)});
    });
    /* The output charges, pulses faster as it fills, crackles near the end, then fires or fizzles. */
    var c=chargeAt(p,t),fired=p.full&&t>=p.tf,since=t-p.tf,fizzled=!p.full&&t>p.fizzle;
    var pulse=1+(fired?0.025*Math.sin(t*0.25):0.07*c*Math.sin(t*(0.35+1.4*c)));
    var circ=2*Math.PI*L.RING,level=fired?1:c;
    set(g.ring,{'stroke-dasharray':(level*circ).toFixed(1)+' '+circ.toFixed(1),stroke:fizzled?'#E04B4B':YELLOW});
    set(g.out,{r:(L.OR*pulse).toFixed(1),fill:fired?YELLOW:fizzled?'#1E2128':c>0.85?'#FFF3B0':'#000'});
    set(g.core,{r:((fired?15:10+8*c)*L.OR/44).toFixed(1),fill:fired?'#000':fizzled?'#E04B4B':c>0.05?YELLOW:'#FFF'});
    var glowAmt=fired?0.55:fizzled?0.1*(1-Math.min(1,(t-p.fizzle)/22)):c;
    [14,30,50].forEach(function(d,i){set(g.glow[i],{r:(L.OR*pulse+d*L.OR/44).toFixed(1),'fill-opacity':([0.22,0.12,0.06][i]*glowAmt).toFixed(2)});});
    if(newTick||calm){
      var nS=(!fired&&!fizzled&&c>0.55&&!calm)?Math.round(4+10*c):0;
      g.sparks.forEach(function(sp,i){
        if(i>=nS){set(sp,{'stroke-opacity':0});return;}
        var ang=Math.random()*Math.PI*2,r0=L.RING+4,r1=r0+6+Math.random()*22*c;
        set(sp,{x1:(L.ox+Math.cos(ang)*r0).toFixed(1),y1:(L.oy+Math.sin(ang)*r0).toFixed(1),x2:(L.ox+Math.cos(ang)*r1).toFixed(1),y2:(L.oy+Math.sin(ang)*r1).toFixed(1),'stroke-opacity':(0.4+Math.random()*0.6).toFixed(2)});
      });
    }
    var b=0,sc=L.OR/44;
    if(fired&&since<40){
      for(var bi=0;bi<3;bi++){
        var bt=since-bi*5;
        if(bt<0){continue;}
        var bo=Math.max(0,1-bt/30);
        set(g.bursts[b++],{r:(L.RING+bt*9*sc).toFixed(1),'stroke-opacity':bo.toFixed(2),'stroke-width':(5*bo+1).toFixed(1)});
      }
    }
    if(fizzled&&t-p.fizzle<18){
      var ft=t-p.fizzle;
      set(g.bursts[b++],{r:(L.RING+ft*3*sc).toFixed(1),'stroke-opacity':Math.max(0,0.6-ft/30).toFixed(2),'stroke-width':2});
    }
    for(;b<4;b++){set(g.bursts[b],{'stroke-opacity':0});}
    if(fired&&since<6){set(g.flash,{r:(L.OR+since*22*sc).toFixed(1),'fill-opacity':(1-since/6).toFixed(2)});}
    else{set(g.flash,{'fill-opacity':0});}
    /* The signal drops from the output into the field and sets off the rings. */
    var gy=L.fieldTop+holder.clientHeight*L.drop.fy;
    set(g.drop,{x1:L.ox,y1:L.oy+L.OR,x2:L.ox,y2:gy.toFixed(1),'stroke-opacity':fired?0.35:0});
    if(fired&&since<7){set(g.dropDot,{cy:(L.oy+L.OR+(gy-L.oy-L.OR)*Math.min(1,since/6)).toFixed(1),'fill-opacity':1});}
    else{set(g.dropDot,{'fill-opacity':0});}
    if(field&&fieldAt){
      var rings=[],chop=0;
      if(fired){
        for(var rr=0;rr<st.waves;rr++){rings.push({t0:p.tf+6+rr*7,amp:st.amp*1.7*Math.pow(0.8,rr)});}
        if(since>4){chop=st.amp*0.32*Math.max(0,1-(since-4)/85)*Math.min(1,(since-4)/10);}
      }
      field.draw(t,calm?[]:rings,calm?0:chop,fieldAt);
    }
    /* The answer box and the card. */
    var label,words,color,status;
    if(t<p.cs){label='OUTPUT';words=DATA.waiting;color='#6B7385';status=DATA.status.reading;}
    else if(t<p.reveal){
      label='THINKING';color='#000';status=DATA.status.thinking;
      var keep=p.full?Math.floor(st.answer.length*Math.max(0,(c-0.7)/0.3)):0;
      words=newTick?scramble(st.answer,keep):shown.answer;
    }else{label='OUTPUT';words=st.answer;color=p.full?'#000':'#C23B3B';status=DATA.status[p.full?'found':'fizzled'];}
    text(answerLabel,label,'label');text(answerText,words,'answer');text(cardStatus,status,'status');
    if(shown.color!==color){shown.color=color;answerText.style.color=color;}
  }
  function sayText(si){
    var st=STAGES[si];
    return say.textContent.replace(/Stage: .*$/,'Stage: '+st.title+'. Output: '+st.answer+'.');
  }
  function showRuns(){
    while(runsList.firstChild){runsList.removeChild(runsList.firstChild);}
    STAGES.forEach(function(st,i){
      if(results[i]===undefined){return;}
      var li=document.createElement('li'),b=document.createElement('b');
      b.textContent=st.label;li.appendChild(b);li.appendChild(document.createTextNode(' → '+results[i]));
      runsList.appendChild(li);
    });
    var any=runsList.childNodes.length>0;
    runsList.hidden=!any;noRuns.hidden=any;
  }
  function showStage(){
    var st=STAGES[stage];
    text(cardTitle,st.title,'title');text(cardText,st.text,'text');
    text(cardRecorded,String(st.x.filter(function(v){return v!==null;}).length),'recorded');
    buttons.forEach(function(btn,i){btn.setAttribute('aria-pressed',i===stage?'true':'false');});
  }
  function go(si){
    touched=true;announce=true;stage=si;t=calm?PLANS[si].end:0;lastTick=-1;
    showStage();
    if(calm){frame();}
    sync();
  }
  buttons.forEach(function(btn){btn.addEventListener('click',function(){go(+btn.getAttribute('data-stage'));});});
  again.addEventListener('click',function(){go(stage);});

  /* ---------- Running, pausing and resizing. ---------- */
  var fieldAt=null;
  function resize(){
    var W=scene.clientWidth,H=scene.clientHeight;
    if(!W||!H){return;}
    L=layoutNet(W,H);
    buildNet();
    if(field&&field.resize()){fieldAt=field.groundAt(L.drop.fx,L.drop.fy);}
    lastTick=-1;shown={};
    showStage();
    frame();
  }
  var running=false,raf=0,last=0,seen=true;
  function tick(now){
    raf=0;
    if(!running){return;}
    var dt=(now-last)/1000;
    if(!(dt>0)){dt=0.016;}
    if(dt>0.1){dt=0.1;}
    last=now;
    var p=PLANS[stage];
    if(t<p.end){t=Math.min(p.end,t+dt*20);}
    else if(!touched){stage=(stage+1)%STAGES.length;t=0;lastTick=-1;showStage();}
    frame();
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    var on=!calm&&seen&&!document.hidden&&!!L;
    if(on&&!running){running=true;last=performance.now();raf=requestAnimationFrame(tick);}
    else if(!on&&running){running=false;if(raf){cancelAnimationFrame(raf);raf=0;}}
  }
  /* Reduced motion: every stage is shown already finished, and nothing moves. */
  var p0=PLANS[stage];
  t=calm?p0.end:Math.round(p0.cs+STAGES[stage].charge*0.8);
  if(window.ResizeObserver){new ResizeObserver(function(){resize();sync();}).observe(scene);}
  else{window.addEventListener('resize',function(){resize();sync();});}
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){seen=es[es.length-1].isIntersecting;sync();}).observe(scene);
  }
  document.addEventListener('visibilitychange',sync);
  window.__ibrHero={state:function(){return {stage:stage,t:t,end:PLANS[stage].end,reveal:PLANS[stage].reveal,field:!!fieldAt,running:running};},
    go:go,seek:function(x){t=Math.max(0,Math.min(PLANS[stage].end,x));lastTick=-1;frame();}};
  resize();sync();
})();
