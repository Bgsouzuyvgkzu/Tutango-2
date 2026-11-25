import {describe,it,expect} from 'vitest';
import {firstAudibleSample,trimClipSilence,audioOnsetEstimate} from './audio-onset';
describe('audible onset measurement',()=>{
  it('detects sustained voiced energy after silence and ignores a single click',()=>{const samples=new Float32Array(24000);samples[10]=.01;samples.fill(.2,2400);expect(firstAudibleSample(samples,24000)).toBeGreaterThanOrEqual(2280);expect(firstAudibleSample(samples,24000)).toBeLessThanOrEqual(2400);expect(firstAudibleSample(new Float32Array(100),24000)).toBeNull();});
  it('trims only a private static clip with a 20ms leading margin',()=>{const samples=new Float32Array(24000);samples.fill(.2,2400);const trimmed=trimClipSilence(samples,24000);expect(trimmed.length).toBeGreaterThan(24000-2400);expect(trimmed.at(-1)).toBeCloseTo(.2);});
  it('maps the first voiced sample through the browser output clock without equating scheduling to audibility',()=>{expect(audioOnsetEstimate({getOutputTimestamp:()=>({contextTime:10,performanceTime:1000})},10.05,.1,1000)).toEqual({at:1150.0000000000005,method:'pcm-output-clock'});expect(audioOnsetEstimate({outputLatency:.04},10,.1,1000)).toEqual({at:1140,method:'pcm-output-latency-estimate'});});
});
