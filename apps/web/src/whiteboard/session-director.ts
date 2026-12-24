export type DirectorFloor='tutor'|'learner'|'paused'|'closed';
export interface DirectorState{
  version:1;
  revision:number;
  deliveredPrefixRevision:number;
  floor:DirectorFloor;
  pendingTaskId?:string;
  supportDelivery?:{taskId:string;kind:'smaller-prompt'};
}
export type DirectorRequest=DirectorState&{trigger:'learner'|'continuation'};
type Send=(state:DirectorState)=>Promise<unknown>;

/** Browser-owned delivery state. The server grant remains the continuation authority. */
export class SessionDirector{
  private state:DirectorState={version:1,revision:0,deliveredPrefixRevision:0,floor:'paused'};
  private resumeState:Pick<DirectorState,'floor'|'pendingTaskId'>={floor:'tutor'};
  private tail:Promise<void>=Promise.resolve();
  constructor(private readonly send:Send){}
  current(){return structuredClone(this.state);}
  request(trigger:'learner'|'continuation'):DirectorRequest{
    if(trigger==='continuation'&&this.state.revision<1)return{version:1,revision:1,deliveredPrefixRevision:0,floor:'paused',trigger};
    return{...this.current(),trigger};
  }
  transition(floor:DirectorFloor,{pendingTaskId,delivered=false,supportDelivery}:{pendingTaskId?:string;delivered?:boolean;supportDelivery?:DirectorState['supportDelivery']}={}){
    if(this.state.floor!=='paused'&&this.state.floor!=='closed')this.resumeState={floor:this.state.floor,...(this.state.pendingTaskId?{pendingTaskId:this.state.pendingTaskId}:{})};
    const next:DirectorState={version:1,revision:this.state.revision+1,deliveredPrefixRevision:this.state.deliveredPrefixRevision+(delivered?1:0),floor,...(pendingTaskId?{pendingTaskId}:{}),...(supportDelivery?{supportDelivery}:{})};
    this.state=next;
    const operation=this.tail.catch(()=>{}).then(()=>this.send(structuredClone(next))).then(()=>undefined);
    this.tail=operation.catch(()=>{});
    return operation.then(()=>this.current());
  }
  delivered(handoff:'continue'|'await_answer',pendingTaskId?:string){
    return this.transition(handoff==='await_answer'?'learner':'tutor',{pendingTaskId:handoff==='await_answer'?pendingTaskId:undefined,delivered:true});
  }
  deliveredSupport(pendingTaskId:string){
    if(this.state.floor!=='learner'||this.state.pendingTaskId!==pendingTaskId)return Promise.reject(new Error('Support can only be recorded for the pending learner task.'));
    return this.transition('learner',{pendingTaskId,supportDelivery:{taskId:pendingTaskId,kind:'smaller-prompt'}});
  }
  pause(){return this.state.floor==='closed'?Promise.resolve(this.current()):this.transition('paused');}
  resume(){return this.state.floor!=='paused'?Promise.resolve(this.current()):this.transition(this.resumeState.floor,this.resumeState.pendingTaskId?{pendingTaskId:this.resumeState.pendingTaskId}:{});}
  close(){return this.state.floor==='closed'?Promise.resolve(this.current()):this.transition('closed');}
}
