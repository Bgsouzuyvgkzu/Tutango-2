/** Trim only excess silence at clip edges. Keep breath room, consonants and all internal pauses. */
export function conditionSpeechAudio(samples:Float32Array,sampleRate:number,text:string){
  if(samples.length<sampleRate*.08||sampleRate<8000)return samples;
  const frame=Math.max(1,Math.round(sampleRate*.01));
  let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
  if(peak<.003)return samples; // Silent/error fixtures are not manufactured into speech.
  const threshold=Math.max(.001,Math.min(.003,peak*.008));
  const voiced=(start:number)=>{let power=0,n=0;for(let i=start;i<Math.min(samples.length,start+frame);i++){power+=samples[i]*samples[i];n++;}return Math.sqrt(power/Math.max(1,n))>threshold;};
  let first=0,last=samples.length;
  while(first+frame<samples.length&&!voiced(first))first+=frame;
  while(last>first+frame&&!voiced(Math.max(first,last-frame)))last-=frame;
  const start=Math.max(0,first-Math.round(sampleRate*.05));
  const tail=/[.!?]["'”’)]*$/.test(text.trim())?.18:.1;
  const end=Math.min(samples.length,last+Math.round(sampleRate*tail));
  if(end-start<sampleRate*.04)return samples;
  const result=samples.slice(start,end),fade=Math.min(Math.round(sampleRate*.003),Math.floor(result.length/2));
  for(let i=0;i<fade;i++){const gain=i/Math.max(1,fade);result[i]*=gain;result[result.length-1-i]*=gain;}
  return result;
}
