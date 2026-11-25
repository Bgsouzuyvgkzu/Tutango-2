import {env,pipeline} from '@huggingface/transformers';
env.allowLocalModels = false;
env.backends.onnx.wasm!.wasmPaths = '/voice-assets/transformers/';
env.backends.onnx.wasm!.numThreads = 1;
let model: Promise<Awaited<ReturnType<typeof pipeline<'automatic-speech-recognition'>>>> | undefined;
let modelLanguage='en';
let chain=Promise.resolve();
const load = (language='en') => {if(language!==modelLanguage){model=undefined;modelLanguage=language;}return model ||= (async()=>{
  const id=language==='hi'?'onnx-community/whisper-tiny':'onnx-community/whisper-tiny.en';
  const gpu=await (navigator as Navigator & {gpu?:{requestAdapter():Promise<unknown>}}).gpu?.requestAdapter().catch(()=>null);
  if(gpu) {
    try { return await pipeline('automatic-speech-recognition',id,{device:'webgpu',dtype:'fp32'}); }
    catch { /* Use WASM on unsupported adapters. */ }
  }
  return pipeline('automatic-speech-recognition',id,{device:'wasm',dtype:'q8'});
})().catch(error=>{model=undefined;throw error;});};
self.addEventListener('message',(event:MessageEvent)=>{
  const {id,type,samples,language}=event.data;
  chain=chain.catch(()=>undefined).then(async()=>{
    try {
      const recognizer=await load(language);
      if(type==='warm') { self.postMessage({id,type:'ready'}); return; }
      // Silence and tiny fragments are rejected before they reach the tutor.
      const audio=samples as Float32Array;
      if(audio.length<2400) {self.postMessage({id,type:'text',text:''});return;}
      // tiny.en already fixes the language and task. Supplying multilingual flags
      // makes Transformers reject an otherwise valid English utterance.
      const result=await recognizer(audio,{chunk_length_s:20,stride_length_s:3,...(language==='hi'?{language:'hindi',task:'transcribe'}:{})});
      self.postMessage({id,type:'text',text:Array.isArray(result)?result.map(r=>r.text).join(' '):result.text});
    }catch(error){self.postMessage({id,type:'error',message:error instanceof Error?error.message:'Recognition failed'});}
  });
});
