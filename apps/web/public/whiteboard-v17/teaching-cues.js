/* Shared by the portable board and server validation. No clock can substitute for heard audio. */
(function(root){
  const tokens=text=>String(text||'').trim().split(/\s+/).filter(Boolean);
  const key=word=>word.normalize('NFC').toLowerCase().replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu,'');
  function phraseRange(speech,phrase){
    const words=tokens(speech).map(key),needle=tokens(phrase).map(key);
    if(!needle.length||needle.some(word=>!word))return null;
    const matches=[];
    for(let i=0;i<=words.length-needle.length;i++)if(needle.every((word,j)=>word===words[i+j]))matches.push(i);
    return matches.length===1?{start:matches[0],end:matches[0]+needle.length,total:words.length}:null;
  }
  function cueWindow(speech,cue,coordination='together',index=0,count=1){
    if(cue){
      const start=phraseRange(speech,cue.startAt),end=phraseRange(speech,cue.finishBy);
      if(start&&end&&end.end>start.start)return{start:start.start/start.total,end:end.end/end.total,explicit:true};
    }
    const start=coordination==='speech_leads'?.18:0,end=.86,size=(end-start)/Math.max(1,count);
    return{start:start+size*index,end:start+size*(index+1),explicit:false};
  }
  const progress=(fraction,window)=>Math.max(0,Math.min(1,(fraction-window.start)/Math.max(.001,window.end-window.start)));
  function cueIssues(speech,blocks){
    const issues=[];let previousEnd=0;
    blocks.forEach((block,index)=>{
      if(!block.cue)return;
      const start=phraseRange(speech,block.cue.startAt),end=phraseRange(speech,block.cue.finishBy);
      if(!start||!end){issues.push('each drawing cue must name a unique phrase actually spoken in this thought');return;}
      if(end.end<=start.start)issues.push('finishBy must follow startAt in the spoken thought');
      if(index&&start.start<previousEnd)issues.push('board blocks must have ordered, non-overlapping spoken cue windows');
      previousEnd=end.end;
    });
    return issues;
  }
  root.TutangoTeachingCues=Object.freeze({phraseRange,cueWindow,progress,cueIssues});
})(globalThis);
