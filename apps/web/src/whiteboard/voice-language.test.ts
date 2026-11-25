import {afterEach,describe,expect,it,vi} from 'vitest';
import type {KokoroTTS} from 'kokoro-js';
import {phonemizeHindi} from './hindi-phonemizer';
import {hindiSpeech} from './voice-language';
vi.mock('./hindi-phonemizer',()=>({phonemizeHindi:vi.fn(async()=> 'dʰaːɾaː.')}));
afterEach(()=>vi.clearAllMocks());
const voice=()=>({tokenizer:vi.fn(()=>({input_ids:{dims:[1,10]}})),generate_from_ids:vi.fn(async()=>({audio:new Float32Array([0,.2,0]),sampling_rate:24000}))}) as unknown as KokoroTTS;
describe('provisional Hindi mixed-script restriction',()=>{
 it.each(['धारा इस तार से बहती है।','रेज़िस्टेंस धारा के बहने में रुकावट है।'])('allows Devanagari synthesis input: %s',async text=>{const tts=voice();await hindiSpeech(tts,text,1);expect(tts.generate_from_ids).toHaveBeenCalledWith(expect.anything(),{voice:'hf_alpha',speed:1});});
 it('blocks Latin words before the phonemizer or audio generator',async()=>{const tts=voice();await expect(hindiSpeech(tts,'Resistance धारा को रोकता है।',1)).rejects.toThrow(/requires Devanagari/);expect(phonemizeHindi).not.toHaveBeenCalled();expect(tts.generate_from_ids).not.toHaveBeenCalled();});
});
