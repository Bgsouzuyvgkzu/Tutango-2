import {describe,it,expect} from 'vitest';
import {cueWindow,cueProgress,cueIssues,phraseRange} from './whiteboard-cues.js';
describe('semantic speech and pen coordination',()=>{
  const speech="Let's start with a closed loop. Now the same charge passes through the lamp and returns to the cell.";
  it('holds a mark before its unique phrase and finishes within its own meaning window',()=>{
    const window=cueWindow(speech,{startAt:'a closed loop',finishBy:'through the lamp'});
    expect(window).toEqual({start:3/19,end:14/19,explicit:true});
    expect(cueProgress(.1,window)).toBe(0);expect(cueProgress(.9,window)).toBe(1);expect(cueProgress(.4,window)).toBeGreaterThan(0);
  });
  it('rejects invented, repeated, backward and overlapping cue phrases',()=>{
    expect(phraseRange('the cell and the cell','the cell')).toBeNull();
    expect(cueIssues(speech,[{cue:{startAt:'invisible words',finishBy:'the cell'}}])).toHaveLength(1);
    expect(cueIssues(speech,[{cue:{startAt:'the cell',finishBy:'a closed loop'}}])).toContain('finishBy must follow startAt in the spoken thought');
    expect(cueIssues(speech,[{cue:{startAt:'a closed loop',finishBy:'through the lamp'}},{cue:{startAt:'the same charge',finishBy:'the cell'}}])).toContain('board blocks must have ordered, non-overlapping spoken cue windows');
  });
  it('gives legacy speech_leads a real delay and partitions later marks',()=>{
    expect(cueWindow(speech,null,'speech_leads').start).toBeCloseTo(.18);
    expect(cueWindow(speech,null,'together').start).toBe(0);
    const first=cueWindow(speech,null,'together',0,2),second=cueWindow(speech,null,'together',1,2);
    expect(first.end).toBe(second.start);expect(cueProgress(.3,second)).toBe(0);
  });
  it('preserves Hindi vowel marks so distinct spoken words are not mistaken for a repeated cue',()=>{
    expect(phraseRange('का की के','का')).toEqual({start:0,end:1,total:3});
    expect(phraseRange('का की के','की')).toEqual({start:1,end:2,total:3});
    expect(phraseRange('का की के','के')).toEqual({start:2,end:3,total:3});
  });
});
