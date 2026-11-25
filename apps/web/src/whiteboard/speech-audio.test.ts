import {describe,it,expect} from 'vitest';
import {conditionSpeechAudio} from './speech-audio';
describe('natural local speech edges',()=>{
  const rate=24000;
  function clip(){const samples=new Float32Array(rate*2);for(let i=rate*.4;i<rate*1.4;i++)samples[i]=Math.sin(i*.1)*.25;return samples;}
  it('removes excess edge silence while preserving audible speech and an internal pause',()=>{
    const samples=clip();samples.fill(0,rate*.8,rate*.95);
    const result=conditionSpeechAudio(samples,rate,'That leaves one quarter.');
    expect(result.length/rate).toBeCloseTo(1.23,2);
    expect([...result].filter(value=>Math.abs(value)>.01).length).toBe([...samples].filter(value=>Math.abs(value)>.01).length);
    const internalStart=Math.round(rate*(.8-.35));expect(result.slice(internalStart,internalStart+rate*.15).every(value=>value===0)).toBe(true);
    expect(result[0]).toBe(0);expect(result.at(-1)).toBe(0);
  });
  it('keeps more breath room at a sentence end than at a clause boundary',()=>{
    expect(conditionSpeechAudio(clip(),rate,'Now compare the two.').length-conditionSpeechAudio(clip(),rate,'Now compare the two,').length).toBe(Math.round(rate*.08));
  });
  it('does not alter silence, very quiet speech or a tiny clip',()=>{
    const silent=new Float32Array(rate),quiet=new Float32Array(rate).fill(.0002),tiny=new Float32Array(30);
    expect(conditionSpeechAudio(silent,rate,'Hello.')).toBe(silent);expect(conditionSpeechAudio(quiet,rate,'Hello.')).toBe(quiet);expect(conditionSpeechAudio(tiny,rate,'Hello.')).toBe(tiny);
  });
});
