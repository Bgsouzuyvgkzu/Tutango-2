/* View changes never rewrite logical ink or interrupt the tutor. */
(() => {
  function create(canvas, wrap, options) {
    const points = new Map();
    let zoom = 1, automatic = true, fitted = false, width = 0, navigationAt = 0;
    let pending = null, pendingTimer, inkId = null, penId = null, gesture = null, hand = null;
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const rect = () => wrap.getBoundingClientRect();
    const pair = () => [...points.values()].slice(0, 2);
    const center = (a, b) => ({x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2});
    const distance = (a, b) => Math.max(1, Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY));
    const minWidth = 840; // Keep body writing readable on a phone; Fit remains available.
    function resize(nextZoom = zoom, anchor, manual = false) {
      const r = rect(), base = Math.max(1, wrap.clientWidth);
      const oldWidth = width || base;
      const px = anchor ? anchor.x-r.left : width ? wrap.clientWidth/2 : 0;
      const py = anchor ? anchor.y-r.top : width ? wrap.clientHeight/2 : 0;
      const logicalX = (wrap.scrollLeft+px)/oldWidth*canvas.width;
      const logicalY = (wrap.scrollTop+py)/oldWidth*canvas.width;
      if (manual) {automatic = false;fitted = false;}
      const target=automatic?Math.max(1,minWidth/base):manual?nextZoom:fitted?1:oldWidth/base;
      zoom = clamp(target, .6, 4.5);
      width = Math.max(1, base*zoom);
      canvas.style.width = width+'px';
      // During iframe restoration a percentage-height parent can briefly be
      // sized by the old canvas itself. Never feed that size back into the
      // logical board: it can grow repeatedly to the maximum and lose the view.
      const visibleHeight=Math.min(wrap.clientHeight,Number(window.innerHeight)||wrap.clientHeight);
      const needed = Math.ceil(visibleHeight*canvas.width/width);
      if (needed > canvas.height) {canvas.height=Math.min(16000,needed);options.onResize?.();}
      wrap.scrollLeft = Math.max(0,logicalX*width/canvas.width-px);
      wrap.scrollTop = Math.max(0,logicalY*width/canvas.width-py);
      options.onZoom?.(Math.round(zoom*100));
    }
    function setZoom(value, anchor) {navigationAt=Date.now();resize(value,anchor,true);}
    function fit() {
      setZoom(1);fitted=true;
      // Fit starts at the board's origin; retaining the old zoom anchor can
      // leave the first diagram clipped above the viewport.
      wrap.scrollLeft=0;wrap.scrollTop=0;
    }
    function startPending() {
      clearTimeout(pendingTimer);
      if (!pending) return;
      const queued=pending;pending=null;inkId=queued[0].pointerId;
      options.onInkStart(queued[0]);
      for(const event of queued.slice(1))options.onInkMove(event);
    }
    function cancelInk() {
      clearTimeout(pendingTimer);pending=null;
      if(inkId!==null)options.onInkCancel?.();
      inkId=null;
    }
    canvas.addEventListener('pointerdown',event=>{
      if(event.button>1)return;
      if(event.pointerType==='touch'&&penId!==null)return;
      if(event.pointerType==='pen')penId=event.pointerId;
      points.set(event.pointerId,event);
      canvas.setPointerCapture?.(event.pointerId);
      if(points.size===2&&penId===null){
        cancelInk();const [a,b]=pair();gesture={distance:distance(a,b),zoom,center:center(a,b)};hand=null;
        event.preventDefault();return;
      }
      if(points.size>1)return;
      if(options.getMode()==='pan'||event.button===1){
        hand={id:event.pointerId,x:event.clientX,y:event.clientY,left:wrap.scrollLeft,top:wrap.scrollTop};
        navigationAt=Date.now();event.preventDefault();return;
      }
      if(event.pointerType==='touch'){
        pending=[event];pendingTimer=setTimeout(startPending,110);return;
      }
      inkId=event.pointerId;options.onInkStart(event);
    });
    canvas.addEventListener('pointermove',event=>{
      if(!points.has(event.pointerId))return;
      points.set(event.pointerId,event);
      if(gesture){
        if(points.size>=2){
          const [a,b]=pair(),middle=center(a,b);
          setZoom(gesture.zoom*distance(a,b)/gesture.distance,middle);
          wrap.scrollLeft-=middle.x-gesture.center.x;wrap.scrollTop-=middle.y-gesture.center.y;
          gesture={distance:distance(a,b),zoom,center:middle};
        }else if(hand){wrap.scrollLeft=hand.left-(event.clientX-hand.x);wrap.scrollTop=hand.top-(event.clientY-hand.y);}
        event.preventDefault();return;
      }
      if(hand){wrap.scrollLeft=hand.left-(event.clientX-hand.x);wrap.scrollTop=hand.top-(event.clientY-hand.y);navigationAt=Date.now();return;}
      if(pending){pending.push(event);return;}
      if(event.pointerId===inkId)options.onInkMove(event);
    });
    function finish(event) {
      if(!points.has(event.pointerId))return;
      points.delete(event.pointerId);
      if(gesture){
        if(points.size===1){const last=[...points.values()][0];hand={id:last.pointerId,x:last.clientX,y:last.clientY,left:wrap.scrollLeft,top:wrap.scrollTop};}
        if(!points.size){gesture=null;hand=null;}
      }else if(hand){hand=null;}
      else if(event.type==='pointercancel'){cancelInk();}
      else {if(pending)startPending();if(inkId===event.pointerId){options.onInkEnd(event);inkId=null;}}
      if(event.pointerId===penId)penId=null;
      if(canvas.hasPointerCapture?.(event.pointerId))canvas.releasePointerCapture(event.pointerId);
    }
    canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
    wrap.addEventListener('wheel',event=>{
      if(!event.ctrlKey&&!event.metaKey){navigationAt=Date.now();return;}
      event.preventDefault();setZoom(zoom*Math.exp(-event.deltaY*.002),{x:event.clientX,y:event.clientY});
    },{passive:false});
    wrap.addEventListener('keydown',event=>{
      if(event.target!==wrap)return;
      if(['+','=','-','0'].includes(event.key)){event.preventDefault();event.key==='0'?fit():setZoom(zoom*(event.key==='-'?1/1.2:1.2));}
      else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(event.key))navigationAt=Date.now();
    });
    function follow(box) {
      if(Date.now()-navigationAt<6000)return;
      const scale=width/canvas.width,left=box.x*scale,right=(box.x+box.w)*scale;
      const horizontal=left<wrap.scrollLeft+18||right>wrap.scrollLeft+wrap.clientWidth-18
        ? Math.max(0,left-24):wrap.scrollLeft;
      const top=box.y*scale,bottom=(box.y+box.h)*scale;
      // An appended dividing line is already visible in its parent picture.
      // Only move when necessary, so it cannot scroll that picture offscreen.
      let vertical=wrap.scrollTop;
      if(top<vertical+18)vertical=Math.max(0,top-24);
      else if(bottom>vertical+wrap.clientHeight-18)vertical=box.h*scale>wrap.clientHeight-48
        ? Math.max(0,top-24):Math.max(0,bottom-wrap.clientHeight+24);
      if(horizontal===wrap.scrollLeft&&vertical===wrap.scrollTop)return;
      wrap.scrollTo?.({left:horizontal,top:vertical,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>resize());
    observer?.observe(wrap);resize();
    return {setZoom,fit,follow,resize,get zoom(){return zoom;},get width(){return width;}};
  }
  window.TutangoBoardViewport={create};
})();
