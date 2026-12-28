(() => {
  'use strict';
  const site=document.body;
  if(site.dataset.view!=='home')return;
  const viewport=document.documentElement;
  const rtl=viewport.dir==='rtl';
  const signatureURL=new URL('assets/ink-signature.webp',document.currentScript.src).href;
  const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.classList.add('ink-paths');
  overlay.setAttribute('aria-hidden','true');
  overlay.setAttribute('focusable','false');
  const pen=document.createElement('div');
  pen.className='ink-pen';
  pen.setAttribute('aria-hidden','true');
  for(const name of ['ink-pen-body','ink-pen-cap']){
    const layer=document.createElement('span');
    layer.className=name;
    pen.append(layer);
  }
  const headings=[site.querySelector('#hero-title'),site.querySelector('#services-title'),site.querySelector('.process > h2'),site.querySelector('#work-title'),...site.querySelectorAll('.project h3'),site.querySelector('#about-preview-title'),site.querySelector('#gallery-title'),site.querySelector('#contact-title')].filter(Boolean);
  if(headings.length<6)return;
  const projects = [...site.querySelectorAll('.project')];
  if ('IntersectionObserver' in window) {
    const colors = ['#254d83', '#514478', '#327e91', '#815532'];
    const projectObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-ink-active', entry.isIntersecting);
      }
    }, { threshold: .28 });
    projects.forEach((project, index) => {
      project.style.setProperty('--project-tint', colors[index] || '#36517c');
      const copy = project.querySelector('.project-copy');
      const onRight = copy && copy.offsetLeft > project.offsetLeft;
      project.style.setProperty('--ink-source', onRight ? '72%' : '28%');
      projectObserver.observe(project);
    });
  }
  site.append(overlay,pen);
  const signatureSlot=document.createElement('div');signatureSlot.className='ink-signature-slot';signatureSlot.setAttribute('aria-hidden','true');headings.at(-1).after(signatureSlot);
  const NS='http://www.w3.org/2000/svg';
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let groups=[],segments=[],circle=null,signature=[],signatureImage=null,signatureMaskId='portfolio-signature-mask',signatureIndex=0,signatureRest=null,signaturePark=null,lift=null,park=null,parkedAngle=null,parkedScale=1,restScale=1,capElapsed=0,current=0,phase='idle',writing=null,pathLength=0,cursorLength=0,targetX=0,targetY=0,penX=0,penY=0,tilt=0,penAngle=rtl?-103:-16,penInitialized=false,showPen=false,ready=false,lastTime=0,frameId=0,resizeTimer=null;
  let goingUp=false,lastScrollY=scrollPosition(),rewind=null;
  let layoutWidth=0, pageBottom=0, bodyOrigin={x:0,y:0}, penWidth=0, penHeight=0;
  const wordCanvas=document.createElement('canvas');
  const wordContext=wordCanvas.getContext('2d',{willReadFrequently:true});

  function scrollPosition(){
    const scroller=document.scrollingElement||viewport;
    return Math.max(0,Math.min(window.scrollY,scroller.scrollHeight-scroller.clientHeight));
  }

  function atPageEnd(){
    return lastScrollY >= pageBottom-4;
  }

  function scrollThreshold(){
    return lastScrollY+viewport.clientHeight*.72;
  }

  function headingInReach(group){
    const visibleHeight=window.visualViewport?.height||viewport.clientHeight;
    return group.metrics[0].ink.top<=lastScrollY+visibleHeight*.89;
  }

  function contactInReach(){
    return atPageEnd()||headingInReach(groups.at(-1));
  }
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  const motionAllowed=()=>!reduced.matches;
  function docRect(element){const a=element.getBoundingClientRect();return{x:a.left-bodyOrigin.x+window.scrollX,y:a.top-bodyOrigin.y+window.scrollY,w:a.width,h:a.height};}
  function makeRuns(){
    groups=headings.map((heading,headingIndex)=>{
      const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);const texts=[];
      while(walker.nextNode())texts.push(walker.currentNode);
      const words=[];
      for(const text of texts){
        const art=text.parentElement.closest('.script-art');
        if(art){
          art.classList.add('ink-word');
          words.push(art);
          continue;
        }
        const replacement=document.createDocumentFragment();
        for(const part of text.textContent.split(/(\s+)/)){
          if(!part)continue;
          if(/^\s+$/.test(part)){replacement.append(document.createTextNode(part));continue;}
          const span=document.createElement('span');span.className='ink-word';span.textContent=part;replacement.append(span);words.push(span);
        }
        text.replaceWith(replacement);
      }
      return{heading,headingIndex,words,metrics:[],start:null,end:null};
    });
  }
  function sampleWord(element){
    const rect=docRect(element),style=getComputedStyle(element);
    const rtl=style.direction==='rtl';
    const context=wordContext;
    const font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    context.font=font;
    context.textAlign=rtl?'right':'left';
    context.direction=rtl?'rtl':'ltr';
    const metric=context.measureText(element.textContent);
    const asc=metric.fontBoundingBoxAscent||metric.actualBoundingBoxAscent;
    const desc=metric.fontBoundingBoxDescent||metric.actualBoundingBoxDescent;
    const baseline=(rect.h+asc-desc)/2;
    const anchor=rtl?rect.w:0;
    const svg=element.querySelector('svg');
    const art=svg && docRect(svg);
    const ink=art ? {left:art.x,right:art.x+art.w,top:art.y,bottom:art.y+art.h} : {
      left:rect.x+anchor-metric.actualBoundingBoxLeft,
      right:rect.x+anchor+metric.actualBoundingBoxRight,
      top:rect.y+baseline-metric.actualBoundingBoxAscent,
      bottom:rect.y+baseline+metric.actualBoundingBoxDescent
    };
    const scale=.5;
    const width=Math.max(1,Math.ceil((ink.right-ink.left)*scale));
    const height=Math.max(1,Math.ceil((ink.bottom-ink.top)*scale));
    wordCanvas.width=width;
    wordCanvas.height=height;
    context.scale(scale,scale);
    if(svg){
      const box=svg.viewBox.baseVal;
      context.scale(art.w/box.width,art.h/box.height);
      context.translate(-box.x,-box.y);
      context.fill(new Path2D(svg.querySelector('path').getAttribute('d')));
    }else{
      context.font=font;
      context.direction=rtl?'rtl':'ltr';
      context.textAlign=rtl?'right':'left';
      context.fillText(element.textContent,rect.x+anchor-ink.left,rect.y+baseline-ink.top);
    }
    const pixels=context.getImageData(0,0,width,height).data;
    const profile=[];
    let last=(ink.bottom-ink.top)/2;
    for(let x=0;x<width;x++){
      let sum=0,count=0;
      for(let y=0;y<height;y++){
        const alpha=pixels[(y*width+x)*4+3];
        sum+=y*alpha;
        count+=alpha;
      }
      if(count)last=sum/count/scale;
      profile.push(last);
    }
    const radius=Math.max(2,Math.round(parseFloat(style.fontSize)/14));
    const smooth=profile.map((_,i)=>{
      const from=Math.max(0,i-radius),to=Math.min(width,i+radius+1);
      let sum=0;
      for(let k=from;k<to;k++)sum+=profile[k];
      return sum/(to-from);
    });
    const speed=groups[0].words.includes(element)?4.1:2.65;
    return {element,rect,ink,rtl,profile:smooth,duration:clamp((ink.right-ink.left)*speed,145,1100)};
  }
  function pointFor(word,p){
    const physical=word.rtl?1-clamp(p):clamp(p);
    const index=physical*(word.profile.length-1);
    const i=Math.floor(index);
    const y=word.profile[i]+(word.profile[Math.ceil(index)]-word.profile[i])*(index-i);
    return {x:word.ink.left+(word.ink.right-word.ink.left)*physical,y:word.ink.top+y};
  }
  function drawPath(d,type='line'){
    const path=document.createElementNS(NS,'path');path.setAttribute('d',d);path.classList.add(type==='circle'?'ink-circle':type==='signature'?'ink-signature':'ink-trail');overlay.append(path);
    const length=path.getTotalLength();path.style.strokeDasharray=length;path.style.strokeDashoffset=length;
    return{path,length};
  }
  function softCurve(points){
    let d=`M${points[0].x},${points[0].y}`;
    for(let i=0;i<points.length-1;i++){
      const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],e=points[Math.min(points.length-1,i+2)];
      const c1={x:clamp(b.x+(c.x-a.x)/6,6,layoutWidth-6),y:b.y+(c.y-a.y)/6};
      const c2={x:clamp(c.x-(e.x-b.x)/6,6,layoutWidth-6),y:c.y-(e.y-b.y)/6};
      d+=` C${c1.x},${c1.y} ${c2.x},${c2.y} ${c.x},${c.y}`;
    }
    return d;
  }
  // Ease into and out of each bend along the adjoining strokes.
  function handStroke(points, radius){
    const first=points[0], last=points.at(-1);
    let path='M'+first.x+','+first.y;
    function toward(corner, neighbor, reach){
      const dx=neighbor.x-corner.x, dy=neighbor.y-corner.y;
      const fraction=Math.min(.49,reach/(Math.hypot(dx,dy)||1));
      return (corner.x+dx*fraction)+','+(corner.y+dy*fraction);
    }
    for(let i=1;i<points.length-1;i++){
      const corner=points[i];
      const before=toward(corner,points[i-1],radius);
      const after=toward(corner,points[i+1],radius*1.16);
      path+=' L'+before+' Q'+corner.x+','+corner.y+' '+after;
    }
    return path+' L'+last.x+','+last.y;
  }

  function connect(a,b,group,toCircle=false,nextGroup=null){
    const mobile=site.clientWidth<=760;
    const inset=toCircle||mobile?7:16;
    const drift=mobile ? 0.25 : 1;
    const inward=group.side==='right'?-1:1,gutter=group.side==='right'?site.clientWidth-inset:inset;
    const bottom=Math.max(...group.metrics.map(m=>m.rect.y+m.rect.h));
    // Slip into the existing whitespace immediately beneath a written title.
    // The long descent stays in the outer margin rather than crossing its copy.
    const leave=Math.max(bottom+5,a.y+15),arrive=Math.max(leave+52,b.y-62);
    const exitDirection=group.heading.id==='about-preview-title'?-inward:inward;
    const points=[a,{x:clamp(a.x+exitDirection*9,8,site.clientWidth-8),y:a.y+8},{x:clamp(a.x+exitDirection*4,8,site.clientWidth-8),y:leave},{x:(a.x+gutter)*.5,y:leave+3},{x:gutter+inward*10*drift,y:leave+12},{x:gutter+inward*5*drift,y:leave+32}];
    const span=Math.max(1,arrive-leave-32);
    const n=Math.max(1,Math.floor(span/290));
    for(let i=1;i<=n;i++)points.push({x:gutter+inward*(i%2?2:12)*drift,y:leave+32+span*i/(n+1)});
    let d;
    const sourceProject=group.heading.closest('.project');
    const targetProject=nextGroup?.heading.closest('.project');
    if(targetProject||sourceProject){
      const nextSide=nextGroup?.side||group.side;
      const nextGutter=nextSide==='right'?site.clientWidth-12:12;
      const targetTop=targetProject?docRect(targetProject).y:docRect(nextGroup.heading).y-26;
      const sourceBottom=sourceProject?docRect(sourceProject).y+docRect(sourceProject).h:leave;
      const crossing=Math.max(leave+10,Math.min(targetTop-12,sourceBottom+12));
      const approach=Math.min(nextGroup.metrics[0].ink.top-7,b.y-12);
      const radius=mobile?25:42;
      const route=[a,{x:a.x,y:leave},{x:gutter,y:leave+5}];
      if(group.side===nextSide || mobile){
        const middle=(leave+b.y)/2;
        route.push({x:gutter+inward*2*drift,y:middle});
        const enterFromAbove=(nextSide==='right')!==nextGroup.metrics[0].rtl;
        if(enterFromAbove)route.push({x:gutter,y:approach},{x:b.x,y:approach});
        else route.push({x:gutter,y:b.y-2});
      }else{
        const y=Math.min(crossing,approach-20);
        // Leave room for the turn even in the short gap above the first card.
        const gap=sourceProject?y:Math.min(targetTop-9,Math.max(leave+17,y));
        route.push({x:gutter,y:gap},
                   {x:layoutWidth*.53,y:gap-2},
                   {x:nextGutter,y:gap+1},
                   {x:nextGutter,y:approach},
                   {x:b.x,y:approach+2});
      }
      route.push(b);
      d=handStroke(route,radius);
    }else if(nextGroup?.heading.id==='gallery-title'){
      const approach=nextGroup.metrics[0].ink.top-12;
      d=handStroke([a,{x:a.x,y:leave},{x:gutter,y:leave+3},{x:gutter,y:approach},{x:b.x,y:approach},b],30);
    }else if(toCircle){
      // Meet the outside of the loop without bending back through its text.
      points.push({x:gutter,y:arrive});
      d=softCurve(points)+` C${gutter},${b.y-10} ${gutter+(b.x-gutter)*.68},${b.y} ${b.x},${b.y}`;
    }else{
      points.push({x:gutter+inward*5*drift,y:arrive},{x:clamp(b.x-inward*26,8,site.clientWidth-8),y:b.y-15},b);
      d=softCurve(points);
    }
    const segment=drawPath(d);
    // Interpolate the scroll lookup. The nib still uses the exact SVG path.
    segment.samples=[];let highest=-Infinity;
    for(let p=0;p<segment.length;p+=80){
      highest=Math.max(highest,segment.path.getPointAtLength(p).y);
      segment.samples.push([p,highest]);
    }
    segment.samples.push([segment.length,Math.max(highest,b.y)]);
    return segment;
  }
  function circleHeading(group){
    const bounds=group.metrics.map(m=>m.ink),width=site.clientWidth;
    const left=Math.max(7,Math.min(...bounds.map(r=>r.left))-26);
    const right=Math.min(width-7,Math.max(...bounds.map(r=>r.right))+26);
    const top=Math.min(...bounds.map(r=>r.top))-17;
    const bottom=Math.max(...bounds.map(r=>r.bottom))+17;
    const cx=(left+right)/2,cy=(top+bottom)/2;
    const rx=Math.min(110,(right-left)*.22),ry=Math.min(22,(bottom-top)*.25);
    const from=rtl?left:right,to=rtl?right:left,dir=rtl?1:-1;
    // Follow the outside of the actual glyphs, with a shallow curve above
    // and below the whole title and rounded ends in the clear side margins.
    const d=`M${from},${cy}
      C${from},${top+ry} ${from+dir*10},${top} ${from+dir*rx},${top}
      Q${cx},${top-10} ${to-dir*rx},${top}
      C${to-dir*10},${top} ${to},${top+ry} ${to},${cy}
      C${to},${bottom-ry} ${to-dir*10},${bottom} ${to-dir*rx},${bottom}
      Q${cx},${bottom+10} ${from+dir*rx},${bottom}
      C${from+dir*10},${bottom} ${from},${bottom-ry} ${from},${cy}`;
    return{...drawPath(d,'circle'),left,right,cy};
  }
  function createSignature(){
    const r=docRect(signatureSlot),w=Math.min(184,r.w-4),h=w/2,ox=r.x+(r.w-w)/2,oy=r.y+1;
    const p=(x,y)=>`${(ox+x*w/380).toFixed(2)},${(oy+y*h/190).toFixed(2)}`;
    // Trace the genuine Rasley Heights MR calligraphy used by the original site.
    // A soft, broad mask exposes the varying-width ink as the nib follows each stroke.
    const paths=[
      `M${p(87,102)} C${p(72,94)} ${p(70,73)} ${p(83,51)} C${p(96,31)} ${p(120,18)} ${p(139,25)} C${p(159,27)} ${p(158,44)} ${p(151,57)} C${p(129,88)} ${p(94,133)} ${p(55,151)} Q${p(29,163)} ${p(12,150)}`,
      `M${p(151,53)} C${p(147,81)} ${p(138,113)} ${p(127,135)} C${p(150,103)} ${p(194,55)} ${p(216,37)}`,
      `M${p(216,37)} C${p(203,58)} ${p(180,90)} ${p(175,121)} C${p(169,144)} ${p(186,149)} ${p(208,123)}`,
      `M${p(251,124)} C${p(239,115)} ${p(240,93)} ${p(253,69)} C${p(273,42)} ${p(307,31)} ${p(332,43)} C${p(360,53)} ${p(362,78)} ${p(345,96)} Q${p(328,111)} ${p(308,101)}`,
      `M${p(333,57)} C${p(314,71)} ${p(293,102)} ${p(271,125)} C${p(244,156)} ${p(218,173)} ${p(200,154)}`,
      `M${p(290,95)} C${p(309,113)} ${p(322,152)} ${p(344,162)} Q${p(360,169)} ${p(372,158)}`
    ];
    const defs=document.createElementNS(NS,'defs'),mask=document.createElementNS(NS,'mask');mask.id=signatureMaskId;mask.setAttribute('maskUnits','userSpaceOnUse');mask.setAttribute('maskContentUnits','userSpaceOnUse');
    mask.setAttribute('x',ox-8);mask.setAttribute('y',oy-8);mask.setAttribute('width',w+16);mask.setAttribute('height',h+16);defs.append(mask);overlay.append(defs);
    signature=paths.map(d=>{
      const path=document.createElementNS(NS,'path');path.setAttribute('d',d);path.classList.add('ink-signature-mask');
      path.style.cssText=`fill:none;stroke:#fff;stroke-width:${w/380*42}px;stroke-linecap:round;stroke-linejoin:round;opacity:1;filter:none;vector-effect:none;`;
      mask.append(path);const length=path.getTotalLength();path.style.strokeDasharray=length;path.style.strokeDashoffset=length;return{path,length};
    });
    signatureImage=document.createElementNS(NS,'image');signatureImage.setAttribute('href',signatureURL);signatureImage.setAttribute('x',ox);signatureImage.setAttribute('y',oy);signatureImage.setAttribute('width',w);signatureImage.setAttribute('height',h);signatureImage.setAttribute('mask',`url(#${signatureMaskId})`);signatureImage.setAttribute('aria-label','MR');overlay.append(signatureImage);
    const center=ox+w/2;
    restScale=viewport.clientWidth<=480?1.33:1.16;
    signatureRest={x:rtl?center-26:center+26,y:oy+h+16};
    signaturePark={x:center-pen.offsetWidth*.35*restScale,y:oy+h+17};
  }
  function layout(){
    overlay.replaceChildren();
    overlay.style.height='0px';
    const bounds=site.getBoundingClientRect();
    bodyOrigin={x:bounds.left+window.scrollX,y:bounds.top+window.scrollY};
    layoutWidth=site.clientWidth;
    penWidth=pen.offsetWidth;penHeight=pen.offsetHeight;
    const width=layoutWidth,height=site.scrollHeight;
    overlay.setAttribute('width',width);overlay.setAttribute('height',height);
    overlay.setAttribute('viewBox',`0 0 ${width} ${height}`);overlay.style.height=height+'px';
    segments=[];circle=null;signature=[];
    let side=rtl?'right':'left';
    for(const group of groups){
      group.metrics=group.words.map(sampleWord);
      group.start=pointFor(group.metrics[0],0);group.end=pointFor(group.metrics.at(-1),1);
      if((group.heading.id==='about-preview-title'&&site.clientWidth>680)||
         (group.heading.closest('.project')&&window.matchMedia('(min-width:1060px)').matches)){
        const copy=docRect(group.heading.closest('.about-copy,.project-copy'));
        side=copy.x+copy.w/2>site.clientWidth/2?'right':'left';
      }
      if(group.heading.id==='gallery-title')side=rtl?'right':'left';
      group.side=side;
    }
    circle=circleHeading(groups.at(-1));
    for(let i=0;i<groups.length-1;i++){
      const group=groups[i],last=i===groups.length-2;
      const end=last?{x:group.side==='right'?circle.right:circle.left,y:circle.cy}:groups[i+1].start;
      segments.push(connect(group.end,end,group,last,groups[i+1]));
    }
    createSignature();
    const scroller=document.scrollingElement||viewport;
    pageBottom=Math.max(0,scroller.scrollHeight-scroller.clientHeight);
    lastScrollY=scrollPosition();
  }
  function showWord(word,progress,edge,rtl){
    word.classList.toggle('ink-waiting',progress<=0);
    word.classList.toggle('ink-writing',progress>0 && progress<1);
    word.classList.toggle('ink-written',progress>=1);
    if(progress>0 && progress<1){
      word.style.setProperty(rtl?'--ink-left':'--ink-right',edge+'px');
    }
  }
  function reveal(group){for(const word of group.words)showWord(word,1);}
  function hide(group){for(const word of group.words)showWord(word,0);}
  function setPath(segment,length){
    const value=clamp(length,0,segment.length);
    segment.path.classList.toggle('ink-empty',value===0);
    segment.path.style.strokeDashoffset=segment.length-value;
    segment.drawn=value;
    return value;
  }
  function target(point){targetX=point.x;targetY=point.y;showPen=true;}
  function setPen(dt){
    const x=targetX+bodyOrigin.x-window.scrollX,y=targetY+bodyOrigin.y-window.scrollY;
    if(!penInitialized){penX=x;penY=y;penInitialized=true;}
    const movement=x-penX;
    const desiredTilt=phase==='cap'||phase==='park'||phase==='done'?0:clamp(movement*.17,-8,8);
    tilt+=(desiredTilt-tilt)*(1-Math.exp(-dt/105));
    // The nib touches the very end of the visible stroke on every frame.
    penX=x;penY=y;
    const width=penWidth,height=penHeight;
    const onTrail=phase==='line'||(phase==='rewind'&&rewind?.strokes.length===0);
    const side=onTrail?groups[current].side:(rtl?'right':'left');
    // Keep the barrel in the margin while the nib follows the mobile gutter.
    const nearEdge=layoutWidth<=760 && onTrail && Math.min(x,layoutWidth-x)<20;
    const desiredAngle=nearEdge?-53:side==='right'?-103:-16;
    penAngle+=(desiredAngle-penAngle)*(1-Math.exp(-dt/145));
    const angle=parkedAngle===null?penAngle+tilt:parkedAngle;
    pen.style.transform=`translate(${penX-width*.0815}px,${penY-height*.968}px) rotate(${angle}deg) scale(${parkedScale})`;
    const inView=y>-30&&y<viewport.clientHeight+35&&x>-12&&x<viewport.clientWidth+12;
    pen.classList.toggle('ink-pen-visible',showPen&&inView);
  }
  function startWrite(index){
    const group=groups[index];current=index;phase='write';writing={index:0,elapsed:0,gap:0,revealed:group.words.every(word=>word.classList.contains('ink-written'))};target(group.start);
  }
  function finishWrite(){
    reveal(groups[current]);writing=null;pathLength=0;cursorLength=0;
    if(current===groups.length-1){liftTo(circle.path.getPointAtLength(0),'circle',230);}
    else {phase='line';target(groups[current].end);}
  }
  function writeTick(dt){
    const group=groups[current],word=group.metrics[writing.index];
    if(writing.gap>0){
      writing.gap=Math.max(0,writing.gap-dt);
      const t=1-writing.gap/writing.travel;
      const from=writing.from,to=pointFor(word,0);
      target({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t-8*Math.sin(Math.PI*t)});
      return;
    }
    writing.elapsed+=dt;
    const p=clamp(writing.elapsed/word.duration);
    const nib=pointFor(word,p);
    if(!writing.revealed){
      const edge=word.rtl?nib.x-word.rect.x:word.rect.x+word.rect.w-nib.x;
      showWord(word.element,p,edge,word.rtl);
    }
    target(nib);
    if(p>=1){
      writing.index++;
      if(writing.index>=group.metrics.length){finishWrite();return;}
      const next=pointFor(group.metrics[writing.index],0);
      writing.elapsed=0;
      writing.from=nib;
      writing.travel=clamp(Math.hypot(next.x-nib.x,next.y-nib.y)*.58,50,215);
      writing.gap=writing.travel;
    }
  }
  function lengthAtY(segment,y){
    const samples=segment.samples;let lo=0,hi=samples.length-1;
    while(lo<hi){const m=(lo+hi)>>1;if(samples[m][1]<y)lo=m+1;else hi=m;}
    if(lo===0)return samples[0][0];
    const [beforeLength,beforeY]=samples[lo-1];
    const [afterLength,afterY]=samples[lo];
    if(afterY<=beforeY)return afterLength;
    return beforeLength+(afterLength-beforeLength)*clamp((y-beforeY)/(afterY-beforeY));
  }
  function catchUp(){
    // A quick swipe can pass a heading before its writing animation finishes.
    if(phase!=='write'&&phase!=='line')return;
    const top=window.scrollY;
    while(current<groups.length-2&&groups[current+1].metrics.at(-1).ink.bottom<top){
      reveal(groups[current]);setPath(segments[current],segments[current].length);current++;reveal(groups[current]);writing=null;phase='line';pathLength=0;cursorLength=0;
    }
    if(phase==='write'&&groups[current].metrics.at(-1).ink.bottom<top)finishWrite();
  }
  function lineTick(dt){
    const segment=segments[current],next=groups[current+1];
    const threshold=scrollThreshold();
    const reachedNext=current+1===groups.length-1?contactInReach():headingInReach(next);
    // After a heading, the forward stroke begins at the final word.
    // Upward scrolling is handled by the reverse controller.
    const reached=reachedNext?segment.length:threshold<groups[current].end.y?0:lengthAtY(segment,threshold);
    const wanted=Math.max(cursorLength,reached);
    const easing=1-Math.exp(-dt/(reachedNext?69:115));
    cursorLength+=(wanted-cursorLength)*easing;
    if(Math.abs(wanted-cursorLength)<.8)cursorLength=wanted;
    pathLength=setPath(segment,Math.max(pathLength,cursorLength));
    target(segment.path.getPointAtLength(cursorLength));
    if(cursorLength>=segment.length-1&&reachedNext){
      setPath(segment,segment.length);
      if(current+1===groups.length-1)liftTo(next.start,'contact-write',520);
      else startWrite(current+1);
    }
    return phase!=='line'||Math.abs(wanted-cursorLength)>=.8;
  }
  function liftTo(point,nextPhase,duration=390){
    lift={from:{x:targetX,y:targetY},to:point,nextPhase,elapsed:0,duration};phase='lift';
  }
  function liftTick(dt){
    lift.elapsed+=dt;const p=clamp(lift.elapsed/lift.duration),e=p*p*(3-2*p);
    target({x:lift.from.x+(lift.to.x-lift.from.x)*e,y:lift.from.y+(lift.to.y-lift.from.y)*e-Math.sin(Math.PI*p)*12});
    if(p>=1){const next=lift.nextPhase;lift=null;pathLength=0;phase=next;if(next==='contact-write')startWrite(current+1);if(next==='cap'){capElapsed=0;pen.classList.add('ink-pen-capping');pen.dataset.state='closing';}}
  }
  function signatureTick(dt){
    const stroke=signature[signatureIndex];
    pathLength=setPath(stroke,pathLength+dt*.31);target(stroke.path.getPointAtLength(pathLength));
    if(pathLength>=stroke.length){signatureIndex++;pathLength=0;if(signatureIndex<signature.length)liftTo(signature[signatureIndex].path.getPointAtLength(0),'signature',125);else {signatureImage.removeAttribute('mask');liftTo(signatureRest,'cap',350);}}
  }
  function startPark(){
    phase='park';park={from:{x:targetX,y:targetY},angle:penAngle+tilt,elapsed:0};pen.dataset.state='parking';
  }
  function parkTick(dt){
    park.elapsed+=dt;const p=clamp(park.elapsed/640),e=p*p*(3-2*p);
    parkedAngle=park.angle+(35-park.angle)*e;
    parkedScale=1+(restScale-1)*e;
    target({x:park.from.x+(signaturePark.x-park.from.x)*e,y:park.from.y+(signaturePark.y-park.from.y)*e-Math.sin(Math.PI*p)*6});
    if(p>=1){park=null;phase='done';parkedAngle=35;pen.dataset.state='parked';site.classList.add('ink-complete');}
  }
  function reverseDestination(){
    const threshold=scrollThreshold();
    let index=0;
    while(index<segments.length-1&&threshold>=groups[index+1].start.y)index++;
    const segment=segments[index];
    const length=threshold<groups[index].end.y?0:
      (index===segments.length-1?contactInReach():threshold>=groups[index+1].start.y)?segment.length:lengthAtY(segment,threshold);
    return{index,length};
  }

  function clearFinalInk(){
    setPath(circle,0);
    signature.forEach(stroke=>setPath(stroke,0));
    signatureImage.setAttribute('mask',`url(#${signatureMaskId})`);
  }

  function beginReverse(destination){
    if(phase==='lift'&&lift?.nextPhase==='contact-write'&&contactInReach())return;
    const last=groups.length-1;
    const finalDrawn=current===last||phase==='cap'||phase==='park'||phase==='done';
    if(finalDrawn&&contactInReach())return;
    if(!finalDrawn&&current===destination.index&&phase==='line'&&cursorLength<=destination.length+.8)return;
    if(!finalDrawn&&current<destination.index)return;
    if(!finalDrawn&&current===destination.index&&phase==='write')return;

    // A half-written heading stays readable when the scroll direction changes.
    if(phase==='write')reveal(groups[current]);
    let index=Math.min(current,segments.length-1);
    if(phase==='write'&&current>0)index=current-1;
    if(index>0&&!(segments[index].drawn>0))index--;
    if(index<destination.index)return;

    const strokes=finalDrawn?[circle,...signature].filter(stroke=>stroke.drawn>0).reverse():[];
    if(strokes.length)signatureImage.setAttribute('mask',`url(#${signatureMaskId})`);
    const wasClosed=pen.classList.contains('ink-pen-closed')||pen.classList.contains('ink-pen-capping');
    pen.classList.remove('ink-pen-capping','ink-pen-closed');
    pen.classList.toggle('ink-pen-opening',wasClosed);
    pen.dataset.state=wasClosed?'opening':'open';
    site.classList.remove('ink-complete');
    parkedAngle=null;parkedScale=1;writing=null;lift=null;park=null;
    rewind={index,strokes,glide:null,openElapsed:wasClosed?0:500};
    current=index;phase='rewind';
    cursorLength=segments[index].drawn||0;
    pathLength=cursorLength;
    if(!strokes.length)glideTo(segments[index].path.getPointAtLength(cursorLength),170);
  }

  function glideTo(point,duration){
    const distance=Math.hypot(point.x-targetX,point.y-targetY);
    const top=window.scrollY,bottom=top+viewport.clientHeight;
    if(distance<3||point.y>bottom+60||targetY>bottom+60||targetY<top-80){
      target(point);return;
    }
    rewind.glide={from:{x:targetX,y:targetY},to:point,elapsed:0,duration};
  }

  function glideTick(dt){
    const glide=rewind.glide;
    glide.elapsed+=dt;
    const p=clamp(glide.elapsed/glide.duration),e=p*p*(3-2*p);
    target({x:glide.from.x+(glide.to.x-glide.from.x)*e,y:glide.from.y+(glide.to.y-glide.from.y)*e-Math.sin(Math.PI*p)*9});
    if(p>=1)rewind.glide=null;
  }

  function previousTrail(){
    current=--rewind.index;
    cursorLength=segments[current].drawn||0;
    pathLength=cursorLength;
    glideTo(segments[current].path.getPointAtLength(cursorLength),175);
  }

  function reverseFinal(dt){
    // When the footer is still in view, undo the signature and outline
    // with the same nib that drew them. A fast swipe skips offscreen ink.
    const stroke=rewind.strokes[0];
    const point=stroke.path.getPointAtLength(stroke.drawn);
    if(Math.hypot(point.x-targetX,point.y-targetY)>3){
      glideTo(point,130);
      if(rewind.glide)return true;
    }
    const duration=stroke===circle?520:125;
    const speed=Math.max(.45,stroke.length/duration);
    const remaining=setPath(stroke,stroke.drawn-dt*speed);
    target(stroke.path.getPointAtLength(remaining));
    if(remaining<=0){
      rewind.strokes.shift();
      if(!rewind.strokes.length){
        clearFinalInk();
        glideTo(segments[current].path.getPointAtLength(cursorLength),170);
      }
    }
    return true;
  }

  function rewindTick(dt){
    const destination=reverseDestination();
    const bottom=window.scrollY+viewport.clientHeight;
    if(rewind.openElapsed<500){
      rewind.openElapsed+=dt;
      if(rewind.openElapsed>=500){
        pen.classList.remove('ink-pen-opening');pen.dataset.state='open';
      }
    }
    if(rewind.strokes.length&&groups.at(-1).start.y>bottom+60){
      clearFinalInk();rewind.strokes=[];rewind.glide=null;
    }
    if(rewind.glide){
      // The viewport may have moved past a pending transition.
      if(rewind.glide.to.y>bottom+60)rewind.glide=null;
      else {glideTick(dt);return true;}
    }
    if(rewind.strokes.length)return reverseFinal(dt);

    // Remove whole sections that have already passed below the viewport.
    while(current>destination.index&&segments[current].path.getPointAtLength(0).y>bottom-20){
      setPath(segments[current],0);current=--rewind.index;
      cursorLength=segments[current].drawn||0;
      pathLength=cursorLength;
    }
    const segment=segments[current];
    const wanted=current===destination.index?Math.min(cursorLength,destination.length):0;
    const nib=segment.path.getPointAtLength(cursorLength);
    if(nib.y>bottom+55&&cursorLength>wanted){
      cursorLength=Math.max(wanted,Math.min(cursorLength,lengthAtY(segment,bottom-15)));
    }
    cursorLength+=(wanted-cursorLength)*(1-Math.exp(-dt/85));
    if(Math.abs(cursorLength-wanted)<.8)cursorLength=wanted;
    pathLength=setPath(segment,cursorLength);
    target(segment.path.getPointAtLength(cursorLength));
    if(current>destination.index&&cursorLength<=0){
      previousTrail();return true;
    }
    return Math.abs(cursorLength-wanted)>=.8||rewind.openElapsed<500;
  }

  function resumeForward(){
    if(!rewind)return;
    if(rewind.strokes.length)clearFinalInk();
    pen.classList.remove('ink-pen-opening','ink-pen-closed','ink-pen-capping');
    pen.dataset.state='open';phase='line';rewind=null;
    cursorLength=segments[current].drawn||0;
    pathLength=cursorLength;
    target(segments[current].path.getPointAtLength(cursorLength));
  }

  function requestFrame(){
    if(!frameId)frameId=requestAnimationFrame(frame);
  }
  function frame(now){
    frameId=0;
    const dt=lastTime?Math.min(45,now-lastTime):16;lastTime=now;
    let active=false;
    if(ready&&motionAllowed()){
      if(goingUp&&phase!=='rewind')beginReverse(reverseDestination());
      if(phase!=='rewind')catchUp();
      active=true;
      if(phase==='rewind')active=rewindTick(dt);
      else if(phase==='write')writeTick(dt);
      else if(phase==='line')active=lineTick(dt);
      else if(phase==='circle'){
        pathLength=setPath(circle,pathLength+dt*Math.max(.24,circle.length/1450));target(circle.path.getPointAtLength(pathLength));
        if(pathLength>=circle.length){signatureIndex=0;liftTo(signature[0].path.getPointAtLength(0),'signature');}
      }
      else if(phase==='lift')liftTick(dt);
      else if(phase==='signature')signatureTick(dt);
      else if(phase==='cap'){
        capElapsed+=dt;if(capElapsed>=1350){pen.classList.remove('ink-pen-capping');pen.classList.add('ink-pen-closed');startPark();}
      }
      else if(phase==='park')parkTick(dt);
      else active=false;
      if(phase==='rewind'){
        // Re-arm only headings entirely below the viewport, after passing them.
        const below=lastScrollY+viewport.clientHeight;
        for(let i=current+1;i<groups.length;i++){
          const group=groups[i];
          if(group.metrics[0].ink.top>below && !group.words[0].classList.contains('ink-waiting'))hide(group);
        }
      }
      setPen(dt);
    }
    if(active)requestFrame();
    else lastTime=0;
  }
  function resetInk(){
    if(!ready)return;
    if(frameId)cancelAnimationFrame(frameId);
    frameId=0;lastTime=0;rewind=null;goingUp=false;lastScrollY=window.scrollY;site.classList.remove('ink-complete');
    pen.classList.remove('ink-pen-visible','ink-pen-capping','ink-pen-closed','ink-pen-opening');
    pen.dataset.state='open';phase='idle';current=0;writing=null;pathLength=0;cursorLength=0;
    signatureIndex=0;lift=null;park=null;parkedAngle=null;parkedScale=1;capElapsed=0;penAngle=rtl?-103:-16;penInitialized=false;showPen=false;
    layout();
    if(!motionAllowed()){
      groups.forEach(reveal);segments.forEach(s=>setPath(s,s.length));setPath(circle,circle.length);
      signature.forEach(s=>setPath(s,s.length));signatureImage.removeAttribute('mask');phase='done';return;
    }
    groups.forEach(hide);segments.forEach(s=>setPath(s,0));setPath(circle,0);signature.forEach(s=>setPath(s,0));
    startWrite(0);requestFrame();
  }
  function safelyReset(){
    try{resetInk();}
    catch(error){
      ready=false;groups.forEach(reveal);overlay.remove();pen.remove();signatureSlot.remove();
      console.error('Portfolio ink effect could not initialize',error);
    }
  }
  // Reserve the final line boxes before font loading, then measure them once.
  makeRuns();
  if(motionAllowed())groups.forEach(hide);
  viewport.classList.remove('ink-starting');
  const fallback=setTimeout(()=>{
    groups.forEach(reveal);
    site.classList.add('ink-keyboard');
  },3500);
  Promise.resolve(document.fonts?.ready).then(()=>{
    clearTimeout(fallback);
    ready=true;
    safelyReset();
  });
  window.addEventListener('scroll',()=>{
    const y=scrollPosition();
    if(Math.abs(y-lastScrollY)>.1){
      goingUp=y<lastScrollY&&y<pageBottom-4;
      if(!goingUp&&phase==='rewind')resumeForward();
      lastScrollY=y;
    }
    if(ready&&motionAllowed())requestFrame();
  },{passive:true});
  let width=viewport.clientWidth;
  window.visualViewport?.addEventListener('resize',()=> {
    if(ready&&motionAllowed())requestFrame();
  });
  window.addEventListener('resize',()=>{
    if(!ready)return;
    if(width===viewport.clientWidth){if(motionAllowed())requestFrame();return;}
    width=viewport.clientWidth;clearTimeout(resizeTimer);resizeTimer=setTimeout(reflowInk,220);
  });
  // Recompute geometry without erasing the ink already on the page.
  function reflowInk(){
    if(!ready)return;
    if(!motionAllowed() || (phase!=='write' && phase!=='line')){
      safelyReset();
      return;
    }
    try{
      const progress=phase==='line'?cursorLength/segments[current].length:0;
      const wordProgress=phase==='write'?writing.elapsed/groups[current].metrics[writing.index].duration:0;
      layout();
      for(const [i,segment] of segments.entries()){
        setPath(segment,i<current?segment.length:i===current?segment.length*progress:0);
      }
      setPath(circle,0);
      signature.forEach(stroke=>setPath(stroke,0));
      if(phase==='line'){
        cursorLength=pathLength=segments[current].drawn;
        target(segments[current].path.getPointAtLength(cursorLength));
      }else{
        const metrics=groups[current].metrics;
        writing.elapsed=wordProgress*metrics[writing.index].duration;
        if(writing.gap>0)writing.from=pointFor(metrics[writing.index-1],1);
      }
      requestFrame();
    }catch(error){safelyReset();}
  }
  if('ResizeObserver' in window){
    let height=site.offsetHeight;
    new ResizeObserver(()=>{
      if(height===site.offsetHeight)return;
      height=site.offsetHeight;
      if(!ready)return;
      clearTimeout(resizeTimer);
      resizeTimer=setTimeout(reflowInk,160);
    }).observe(site);
  }

  // Keep headings readable as a keyboard user moves through the page.
  window.addEventListener('keydown', function enableKeyboardText(event) {
    if (event.key !== 'Tab') return;
    site.classList.add('ink-keyboard');
    window.removeEventListener('keydown', enableKeyboardText);
  });
  reduced.addEventListener('change',safelyReset);
})();
