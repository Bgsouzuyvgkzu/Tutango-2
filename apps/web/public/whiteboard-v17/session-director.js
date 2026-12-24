(function(root){
  class SessionDirector{
    constructor(send){this.send=send;this.state={version:1,revision:0,deliveredPrefixRevision:0,floor:'paused'};this.resumeState={floor:'tutor'};this.tail=Promise.resolve();}
    current(){return structuredClone(this.state);}
    request(trigger){
      if(trigger==='continuation'&&this.state.revision<1)return{version:1,revision:1,deliveredPrefixRevision:0,floor:'paused',trigger};
      return{...this.current(),trigger};
    }
    transition(floor,{pendingTaskId,delivered=false,supportDelivery}={}){
      if(this.state.floor!=='paused'&&this.state.floor!=='closed')this.resumeState={floor:this.state.floor,...(this.state.pendingTaskId?{pendingTaskId:this.state.pendingTaskId}:{})};
      const next={version:1,revision:this.state.revision+1,deliveredPrefixRevision:this.state.deliveredPrefixRevision+(delivered?1:0),floor,...(pendingTaskId?{pendingTaskId}:{}),...(supportDelivery?{supportDelivery}:{})};
      this.state=next;
      const operation=this.tail.catch(()=>{}).then(()=>this.send(structuredClone(next))).then(()=>undefined);
      this.tail=operation.catch(()=>{});
      return operation.then(()=>structuredClone(next));
    }
    delivered(handoff,pendingTaskId){return this.transition(handoff==='await_answer'?'learner':'tutor',{pendingTaskId:handoff==='await_answer'?pendingTaskId:undefined,delivered:true});}
    deliveredSupport(pendingTaskId){
      if(this.state.floor!=='learner'||this.state.pendingTaskId!==pendingTaskId)return Promise.reject(new Error('Support can only be recorded for the pending learner task.'));
      return this.transition('learner',{pendingTaskId,supportDelivery:{taskId:pendingTaskId,kind:'smaller-prompt'}});
    }
    pause(){return this.state.floor==='closed'?Promise.resolve(this.current()):this.transition('paused');}
    resume(){return this.state.floor!=='paused'?Promise.resolve(this.current()):this.transition(this.resumeState.floor,this.resumeState.pendingTaskId?{pendingTaskId:this.resumeState.pendingTaskId}:{});}
    close(){return this.state.floor==='closed'?Promise.resolve(this.current()):this.transition('closed');}
  }
  root.TutangoSessionDirector=Object.freeze({SessionDirector});
})(globalThis);
