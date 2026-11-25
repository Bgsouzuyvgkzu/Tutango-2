import {describe,it,expect} from 'vitest';
import {sentenceInput} from './sentence-input';
describe('finite Kokoro sentence input',()=>{
  it('ends the real installed splitter after the final sentence',async()=>{
    const parts=[];
    for await(const part of sentenceInput('Three quarters is the same amount. The number of pieces can change.'))parts.push(part);
    expect(parts.join(' ')).toBe('Three quarters is the same amount. The number of pieces can change.');
    expect(parts).toHaveLength(2);
  });
  it('flushes a last thought and speaks every decimal digit',async()=>{
    const parts=[];for await(const part of sentenceInput('0.75 means seventy-five hundredths. The shaded amount stays unchanged'))parts.push(part);
    expect(parts.join(' ')).toBe('0 point seven five means seventy-five hundredths. The shaded amount stays unchanged');
  });
  it('keeps a brief acknowledgement with its next sentence without changing pauses or delaying a question',async()=>{
    const parts=[];for await(const part of sentenceInput('Right. We can check your share by building the whole pile again. What changes?'))parts.push(part);
    expect(parts).toEqual(['Right. We can check your share by building the whole pile again.','What changes?']);
    const last=[];for await(const part of sentenceInput('Right.'))last.push(part);expect(last).toEqual(['Right.']);
  });
});
