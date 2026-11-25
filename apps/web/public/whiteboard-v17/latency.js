/* Numeric telemetry. Voice parent and page retain separate monotonic clocks. */
(function(root){
  class Latency {
    constructor(){this.turn=null;this.records=[];this.endpoint=null;}
    begin(scenario='novel',at=performance.now()){this.turn={turnId:crypto.randomUUID(),scenario,clockDomain:'page-monotonic',t_input_end:at,paths:[]};return this.turn;}
    mark(name,at=performance.now(),owner=this.turn){if(owner)owner[name]??=at;}
    voice(metric){
      const at=Number.isFinite(metric.monotonicEpochAt)?metric.monotonicEpochAt-performance.timeOrigin:performance.now();
      if(metric.turnId&&this.turn?.tutorTurnId&&metric.turnId!==this.turn.tutorTurnId)return;
      if(metric.phase==='tts-request')this.mark('t_tts_request',at);if(metric.phase==='tts-ready')this.mark('t_tts_first_audio_ready',at);
      if(this.turn&&metric.onsetMethod)this.turn.onsetMethod=metric.onsetMethod;
      if(metric.phase==='ack-onset'&&(!metric.inputId||!this.turn?.ackInputId||metric.inputId===this.turn.ackInputId)){this.mark('t_audio_onset',at);this.path('ack-clip');}
      if(metric.phase==='content-onset'&&(!metric.turnId||metric.turnId===this.turn?.tutorTurnId)){this.mark('t_audio_onset',at);this.mark('t_content_audio_onset',at);}
    }
    path(name){if(this.turn&&!this.turn.paths.includes(name))this.turn.paths.push(name);}
    finish(meta={},owner=this.turn){
      if(!owner||owner.logged)return;owner.logged=true;const row={...owner,model:meta.model,route:meta.latency?.route,reasoningTier:meta.latency?.reasoningTier,reasoningTokens:meta.latency?.reasoningTokens,inputTokens:meta.latency?.inputTokens,cachedTokens:meta.latency?.cachedTokens,repairCount:meta.repairedActions};
      row.server=meta.latency||null;row.providerStages=meta.providerStages||null;row.cacheObservation=meta.cacheObservation||null;this.records.push(row);if(this.turn===owner)this.turn=null;
      if(this.endpoint)void fetch(this.endpoint,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(row)}).catch(()=>{});
    }
  }
  root.TutangoLatency=new Latency();
})(globalThis);
