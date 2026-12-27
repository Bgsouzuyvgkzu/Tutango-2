import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {afterEach,describe,expect,it,vi} from 'vitest';

const source=readFileSync(new URL('../../public/whiteboard-v17/board-viewport.js',import.meta.url),'utf8');
function board(containerHeight=480) {
  const canvas={width:1200,height:840,style:{} as Record<string,string>,addEventListener:vi.fn()};
  const wrap={clientWidth:1200,clientHeight:containerHeight,scrollLeft:0,scrollTop:0,addEventListener:vi.fn(),getBoundingClientRect:()=>({left:0,top:0}),
    scrollTo:vi.fn(({left,top}:{left:number;top:number})=>{wrap.scrollLeft=left;wrap.scrollTop=top;})};
  const window:{innerHeight:number;TutangoBoardViewport?:{create:(...args:unknown[])=>{fit:()=>void;follow:(box:{x:number;y:number;w:number;h:number})=>void;resize:()=>void;setZoom:(zoom:number)=>void;zoom:number}}}={innerHeight:650};
  runInNewContext(source,{window,Date,setTimeout,clearTimeout,matchMedia:()=>({matches:true})});
  const view=window.TutangoBoardViewport!.create(canvas,wrap,{getMode:()=> 'pen'});
  return {view,wrap,canvas};
}
afterEach(()=>vi.restoreAllMocks());
describe('the actual portable board viewport',()=>{
  it('keeps a fully visible picture in place when the tutor adds a dividing line',()=>{
    vi.spyOn(Date,'now').mockReturnValue(10000);
    const {view,wrap}=board();
    view.follow({x:74,y:52,w:330,h:130});
    view.follow({x:74,y:112,w:330,h:11});
    expect(wrap.scrollTop).toBe(0);expect(wrap.scrollTo).not.toHaveBeenCalled();
  });
  it('fits from the origin rather than retaining a clipped zoom or pan offset',()=>{
    const {view,wrap,canvas}=board();
    view.setZoom(2);wrap.scrollTop=380;wrap.scrollLeft=240;
    view.fit();
    expect(view.zoom).toBe(1);expect(canvas.style.width).toBe('1200px');
    expect(wrap.scrollTop).toBe(0);expect(wrap.scrollLeft).toBe(0);
  });
  it('reveals work below the viewport with only the movement it needs',()=>{
    vi.spyOn(Date,'now').mockReturnValue(10000);
    const {view,wrap}=board();
    view.follow({x:74,y:1000,w:330,h:120});
    expect(wrap.scrollTop).toBe(664);
    expect(wrap.scrollTo).toHaveBeenCalledOnce();
    view.follow({x:74,y:1020,w:330,h:11});
    expect(wrap.scrollTop).toBe(664);expect(wrap.scrollTo).toHaveBeenCalledOnce();
  });
  it('synchronizes an immediate mobile resize before teaching layout is measured',()=>{
    const {view,wrap,canvas}=board();
    expect(canvas.style.width).toBe('1200px');
    wrap.clientWidth=390;
    view.resize();
    expect(canvas.style.width).toBe('840px');
    const physicalTeachingWidth=canvas.width*(wrap.clientWidth/840)*.8*(840/canvas.width);
    expect(physicalTeachingWidth/wrap.clientWidth).toBeCloseTo(.8,5);
  });
  it('does not grow a restored canvas from a transient oversized parent layout',()=>{
    const {canvas}=board(16000);
    expect(canvas.height).toBe(840);
  });
});
