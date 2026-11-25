import {describe,it,expect} from 'vitest';
import {TeachingActionFramer,MalformedTeachingAction,readServerEvents,deliveredSpeech} from './whiteboard-stream.js';
describe('teaching stream framing',()=>{
  it('emits only complete actions across arbitrary token boundaries and escaped strings',()=>{
    const actions=[{kind:'say',speech:'Look at the "shaded" part: [3/4].'},{kind:'say_draw',board:{blocks:[{commands:[{kind:'polyline',points:[[0,0],[1,1]]}]}]}}];
    const json=JSON.stringify({summary:'A label says "actions":[, but it is only text.',tutorPerformance:{actions},coveredGoals:['equal quantity']});
    const parser=new TeachingActionFramer(),found:unknown[]=[];
    for(const char of json)found.push(...parser.push(char));
    expect(found).toEqual(actions);expect(parser.finish()).toBe(json);
  });
  it('rejects interrupted or malformed actions without producing partial diagrams',()=>{
    const parser=new TeachingActionFramer();
    expect(parser.push('{"tutorPerformance":{"actions":[{"kind":"draw","board":{"blocks":[')).toEqual([]);
    expect(()=>parser.finish()).toThrow('complete');
    expect(()=>new TeachingActionFramer().push('{"actions":[oops')).toThrow('Expected');
  });
  it('isolates a balanced syntax error for repair and preserves the following actions and envelope metadata',()=>{
    const parser=new TeachingActionFramer();
    const input='{"tutorPerformance":{"actions":[{"kind":"say","speech":"First."},{"kind":"say_write","speech":"Second.","board"{"blocks":[]}},{"kind":"say","speech":"Third."}]},"summary":"A complete thread","remainingGoals":["another example"]}';
    const candidates=parser.push(input);
    expect(candidates).toHaveLength(3);
    expect(candidates[1]).toBeInstanceOf(MalformedTeachingAction);
    expect(candidates[2]).toEqual({kind:'say',speech:'Third.'});
    const repaired={kind:'say_write',speech:'Second.',board:{blocks:[{type:'text',text:'A valid step'}]}};
    const envelope=JSON.parse(parser.documentWithActions([candidates[0],repaired,candidates[2]]));
    expect(envelope.tutorPerformance.actions[1]).toEqual(repaired);
    expect(envelope.summary).toBe('A complete thread');expect(envelope.remainingGoals).toEqual(['another example']);
  });
  it('reads UTF-8, CRLF and multiline SSE data without treating comments as actions',async()=>{
    const input=': alive\r\n\r\nevent: action\r\ndata: {"text":\r\ndata: "¾"}\r\n\r\nevent: complete\ndata: {}\n\n';
    const bytes=new TextEncoder().encode(input);
    const body=new ReadableStream<Uint8Array>({start(controller){for(const byte of bytes)controller.enqueue(new Uint8Array([byte]));controller.close();}});
    const events=[];for await(const event of readServerEvents(body))events.push(event);
    expect(events).toEqual([{event:'action',data:'{"text":\n"¾"}'},{event:'complete',data:'{}'}]);
  });
  it('cancels a blocked upstream read and discards all buffered late text',async()=>{
    const controller=new AbortController();
    let cancelled=false;
    const body=new ReadableStream<Uint8Array>({cancel(){cancelled=true;}});
    const next=readServerEvents(body,controller.signal).next();controller.abort();
    await expect(next).rejects.toMatchObject({name:'AbortError'});expect(cancelled).toBe(true);
  });
  it('does not block a terminal handoff on an upstream cancellation promise',async()=>{
    let cancelled=false;const body=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));},cancel(){cancelled=true;return new Promise(()=>{});}});
    const events=readServerEvents(body);expect((await events.next()).value?.data).toBe('[DONE]');await events.return(undefined);expect(cancelled).toBe(true);
  });
  it('keeps only actually played words in an interrupted explanation',()=>{
    expect(deliveredSpeech('One two three four five six',.5)).toBe('One two three');
    expect(deliveredSpeech('Nothing played',0)).toBe('');
    expect(deliveredSpeech('Already finished',4)).toBe('Already finished');
  });
});
