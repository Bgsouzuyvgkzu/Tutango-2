import {afterEach,expect,it,vi} from 'vitest';

const runtime=vi.hoisted(()=>({load:vi.fn(),generate:vi.fn()}));
vi.mock('kokoro-js',()=>({KokoroTTS:{from_pretrained:runtime.load}}));
vi.mock('@huggingface/transformers',()=>({env:{backends:{onnx:{wasm:{}}}}}));
vi.mock('./sentence-input',()=>({sentenceInput:vi.fn()}));
vi.mock('./speech-audio',()=>({conditionSpeechAudio:vi.fn()}));
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});

it('keeps queued model preparation alive when a turn cancels, while discarding queued speech',async()=>{
  let receive:(event:{data:Record<string,unknown>})=>void=()=>{};
  const reply=vi.fn();
  vi.stubGlobal('self',{addEventListener:(_type:string,listener:typeof receive)=>{receive=listener;},postMessage:reply});
  vi.stubGlobal('navigator',{});
  runtime.load.mockResolvedValue({generate:runtime.generate});
  await import('./voice-worker');
  receive({data:{type:'warm',id:'prepare-model'}});
  receive({data:{type:'generate',id:'stale-speech',text:'This must not be heard.'}});
  // Both jobs are still queued when the board restores/interruption cancels.
  receive({data:{type:'cancel'}});
  await vi.waitFor(()=>expect(reply).toHaveBeenCalledWith({id:'prepare-model',type:'ready',device:'wasm',dtype:'q8'},{transfer:[]}));
  await vi.waitFor(()=>expect(reply).toHaveBeenCalledWith({id:'stale-speech',type:'cancelled'},{transfer:[]}));
  expect(runtime.load).toHaveBeenCalledOnce();
  expect(runtime.generate).not.toHaveBeenCalled();
});
