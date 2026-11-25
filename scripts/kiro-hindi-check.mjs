import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const args=process.argv.slice(2),option=n=>args.includes(n)?args[args.indexOf(n)+1]:undefined;
const out=option('--out');if(!out||!/^[-a-z0-9_./]+$/i.test(out)||out.includes('..'))throw new Error('Use a new relative output directory');
await mkdir(out,{recursive:false});
const browser=await chromium.launch({headless:true}),page=await browser.newPage();
const cases=[{id:'a-devanagari',text:'यह तार धारा के बहने का रास्ता है।'},{id:'b-transliterated-term',text:'रेज़िस्टेंस धारा के बहने में रुकावट है।'},{id:'c-latin-term',text:'Resistance धारा के बहने में रुकावट है।'}];
const results=[];
try{
 await page.goto(option('--url')||'http://127.0.0.1:5190/voice-check.html');
 await page.waitForLoadState('networkidle');
 await page.evaluate(()=>{window.kiroVoiceCheck=new Worker('/src/whiteboard/voice-worker.ts?worker_file&type=module',{type:'module'});});
 for(const item of cases){const started=Date.now();try{
  const result=await page.evaluate(async({id,text})=>{
   let phonemes,phonemeError;try{phonemes=await(await import('/src/whiteboard/hindi-phonemizer.ts')).phonemizeHindi(text);}catch(e){phonemeError=e.message;}
   const audio=await new Promise((resolve,reject)=>{const worker=window.kiroVoiceCheck,timer=setTimeout(()=>{worker.removeEventListener('message',receive);reject(new Error('Synthesis timed out'));},300000);function receive(event){if(event.data.id!==id)return;clearTimeout(timer);worker.removeEventListener('message',receive);if(event.data.type==='error')reject(new Error(event.data.message));else resolve(event.data);}worker.addEventListener('message',receive);worker.postMessage({id,type:'generate',text,speed:1,language:'hi',device:'wasm'});});
   return{phonemes,phonemeError,sampleRate:audio.sampleRate,samples:Array.from(audio.samples||[])};
  },item);
  const samples=result.samples,rate=result.sampleRate;const wav=Buffer.alloc(44+2*samples.length);wav.write('RIFF');wav.writeUInt32LE(36+2*samples.length,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);samples.forEach((v,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,Number.isFinite(v)?v:0))*32767),44+i*2));await writeFile(`${out}/${item.id}.wav`,wav,{flag:'wx'});
  results.push({...item,phonemes:result.phonemes,phonemeError:result.phonemeError,elapsedMs:Date.now()-started,samples:samples.length,sampleRate:rate,audioSeconds:samples.length/rate,nonFinite:samples.filter(v=>!Number.isFinite(v)).length,rms:Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length),audioFile:item.id+'.wav',listeningReview:'required from a Hindi speaker',pronunciationSafe:'unverified'});
 }catch(error){results.push({...item,elapsedMs:Date.now()-started,error:error.message,pronunciationSafe:'unverified'});}await writeFile(out+'/results.json',JSON.stringify({synthetic:true,voice:'Kokoro-82M hf_alpha',runtime:'browser WASM q8',results,policy:'Latin-script terms in Hindi speech remain disabled. Waveform generation alone cannot establish pronunciation or naturalness. Hindi-speaker listening review remains required.'},null,2));console.info(JSON.stringify({case:item.id,completed:!results.at(-1).error}));}
}catch(error){await writeFile(out+'/launch-failure.json',JSON.stringify({error:error.message.replace(/[a-z]:[\\/]Users[^\r\n]+/gi,'<LOCAL_PATH>')},null,2));process.exitCode=1;}
finally{await browser.close();}
