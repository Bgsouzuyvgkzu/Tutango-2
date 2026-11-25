/** First sustained waveform energy, not a source.start() callback or a word guess. */
export function firstAudibleSample(samples:Float32Array,sampleRate:number):number|null {
  let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
  if(!Number.isFinite(peak)||peak<1e-7||!Number.isFinite(sampleRate)||sampleRate<=0)return null;
  const window=Math.max(1,Math.round(sampleRate*.005)),threshold=Math.max(.0001,peak*.003);let energy=0,active=0;
  for(let i=0;i<samples.length;i++){
    energy+=samples[i]*samples[i];if(Math.abs(samples[i])>=threshold)active++;
    if(i>=window){energy-=samples[i-window]*samples[i-window];if(Math.abs(samples[i-window])>=threshold)active--;}
    if(i+1>=window&&active>=Math.ceil(window*.25)&&energy/window>=threshold*threshold){for(let at=i-window+1;at<=i;at++)if(Math.abs(samples[at])>=threshold)return at;}
  }
  return null;
}
export function trimClipSilence(samples:Float32Array,rate:number){const first=firstAudibleSample(samples,rate);return first===null?samples:samples.slice(Math.max(0,first-Math.round(rate*.02)));}
export function audioOnsetEstimate(audio:{getOutputTimestamp?:()=>{contextTime?:number;performanceTime?:number};outputLatency?:number;baseLatency?:number},contextStart:number,leadSeconds:number,now:number){
  const stamp=audio.getOutputTimestamp?.();
  if(stamp&&Number.isFinite(stamp.contextTime)&&Number.isFinite(stamp.performanceTime)&&Number(stamp.contextTime)>0&&Number(stamp.performanceTime)>0)return {at:Math.max(now,Number(stamp.performanceTime)+(contextStart+leadSeconds-Number(stamp.contextTime))*1000),method:'pcm-output-clock'};
  return {at:now+leadSeconds*1000+Math.max(0,audio.outputLatency??audio.baseLatency??0)*1000,method:'pcm-output-latency-estimate'};
}
