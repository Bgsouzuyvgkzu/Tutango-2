import {env} from '@huggingface/transformers';
import {KokoroTTS} from 'kokoro-js';
import {sentenceInput} from './sentence-input';
import {conditionSpeechAudio} from './speech-audio';
import {hindiSpeech} from './voice-language';
env.allowLocalModels = false;
env.backends.onnx.wasm!.wasmPaths = '/voice-assets/transformers/';
// Threads require isolation provided by the host. Unisolated browsers stay compatible.
env.backends.onnx.wasm!.numThreads = self.crossOriginIsolated ? Math.min(4,Math.max(1,Math.floor((navigator.hardwareConcurrency||2)/2))) : 1;
let model: Promise<KokoroTTS> | undefined;
let generation = 0;
let device = 'wasm';
let dtype = 'q8';
let preference = '';
const TUTOR_VOICE='af_heart';
let chain = Promise.resolve();
const cancelled = new Set<string>();
const reply = (message: Record<string,unknown>, transfer: Transferable[] = []) => self.postMessage(message, {transfer});
async function loadVoice() {
  if (!model) model = (async () => {
    const progress_callback = (p: {status?: string; progress?: number}) => {
      if (p.status === 'progress') reply({type:'progress',progress:p.progress});
    };
    const gpu = await (navigator as Navigator & {gpu?: {requestAdapter():Promise<{isFallbackAdapter?:boolean;info?:{device?:string;architecture?:string}}|null>}}).gpu?.requestAdapter().catch(()=>null);
    const adapter=gpu as {isFallbackAdapter?:boolean;features?:{has(value:string):boolean};info?:{device?:string;architecture?:string}}|null|undefined;
    if (preference!=='wasm' && adapter && !adapter.isFallbackAdapter && !/swiftshader|llvmpipe/i.test(JSON.stringify(adapter.info||{}))) {
      try {
        const precision=preference==='fp16'&&adapter.features?.has('shader-f16')?'fp16':'fp32';
        const voice = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'webgpu',dtype:precision,progress_callback});
        device='webgpu';dtype=precision;return voice;
      }
      catch { /* WASM is an on-device fallback, never a paid service. */ }
    }
    return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'wasm',dtype:'q8',progress_callback});
  })().catch(error=>{model=undefined;throw error;});
  return model;
}
self.addEventListener('message',(event: MessageEvent) => {
  const {type,id,text,speed,language,device:requestedDevice} = event.data;
  if(!model&&['wasm','fp16'].includes(requestedDevice))preference=requestedDevice;
  if (type === 'cancel') { generation++; return; }
  if (type === 'cancel-job') { cancelled.add(id); return; }
  const epoch = generation;
  // Model preparation is shared across turns. A turn cancellation discards
  // speech, while a queued warm job still prepares the next conversation.
  chain = chain.catch(()=>undefined).then(async () => {
    if ((type !== 'warm' && epoch !== generation) || cancelled.delete(id)) { reply({id,type:'cancelled'}); return; }
    try {
      const tts = await loadVoice();
      if (type === 'warm') { reply({id,type:'ready',device,dtype}); return; }
      if (epoch !== generation || cancelled.delete(id)) { reply({id,type:'cancelled'}); return; }
      if(type==='stream'){
        if(language==='hi') {
          for await (const sentence of sentenceInput(String(text).replace(/।/g,'.'))) {
            const audio=await hindiSpeech(tts,sentence,Math.max(.8,Math.min(1.15,Number(speed)||1)));
            if(epoch!==generation||cancelled.delete(id)){reply({id,type:'cancelled'});return;}
            const samples=conditionSpeechAudio(audio.audio as Float32Array,audio.sampling_rate,sentence);
            reply({id,type:'audio-chunk',text:sentence,samples,sampleRate:audio.sampling_rate},[samples.buffer as ArrayBuffer]);
          }
          reply({id,type:'complete'});return;
        }
        // kokoro-js 1.2.1 leaves a stream made from a plain string open.
        // Explicitly closing its text input flushes the last sentence and ends
        // the iterator, so future queued speech cannot get stuck behind it.
        const splitter=sentenceInput(String(text));
        for await(const part of tts.stream(splitter,{voice:TUTOR_VOICE,speed:Math.max(.8,Math.min(1.15,Number(speed)||1))})){
          if(epoch!==generation||cancelled.delete(id)){reply({id,type:'cancelled'});return;}
          // The installed tokenizer truncates silently. Never label a truncated
          // waveform as though the learner heard the entire supplied sentence.
          const ids=tts.tokenizer(part.phonemes,{truncation:false}).input_ids;
          if(Number(ids.dims.at(-1))>512)throw new Error('This spoken sentence is too long. Ask Kiro to explain it in shorter sentences.');
          const samples=conditionSpeechAudio(part.audio.audio as Float32Array,part.audio.sampling_rate,part.text);
          reply({id,type:'audio-chunk',text:part.text,samples,sampleRate:part.audio.sampling_rate},[samples.buffer as ArrayBuffer]);
        }
        reply({id,type:'complete'});return;
      }
      const rate=Math.max(.8,Math.min(1.15,Number(speed)||1));
      const audio = language==='hi'?await hindiSpeech(tts,String(text),rate):await tts.generate(text,{voice:TUTOR_VOICE,speed:rate});
      if (epoch !== generation || cancelled.delete(id)) { reply({id,type:'cancelled'}); return; }
      const samples = conditionSpeechAudio(audio.audio as Float32Array,audio.sampling_rate,String(text));
      reply({id,type:'audio',samples,sampleRate:audio.sampling_rate},[samples.buffer as ArrayBuffer]);
    } catch (error) { reply({id,type:'error',message:error instanceof Error?error.message:'Local voice failed'}); }
  });
});
