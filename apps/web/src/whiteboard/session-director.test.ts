import {describe,expect,it,vi} from 'vitest';
import {SessionDirector} from './session-director';

describe('browser session director',()=>{
 it('revisions actual delivery, retains a learner task across pause, and closes monotonically',async()=>{
  const sent:any[]=[];const director=new SessionDirector(async state=>{sent.push(state);});
  await director.transition('tutor');
  await director.delivered('await_answer','task-1');
  await director.deliveredSupport('task-1');
  await director.pause();
  await director.resume();
  await director.close();
  expect(sent.map(state=>[state.revision,state.deliveredPrefixRevision,state.floor,state.pendingTaskId,state.supportDelivery?.kind])).toEqual([
   [1,0,'tutor',undefined,undefined],[2,1,'learner','task-1',undefined],[3,1,'learner','task-1','smaller-prompt'],
   [4,1,'paused',undefined,undefined],[5,1,'learner','task-1',undefined],[6,1,'closed',undefined,undefined],
  ]);
  expect(director.request('continuation')).toMatchObject({version:1,revision:6,deliveredPrefixRevision:1,floor:'closed',trigger:'continuation'});
 });
 it('uses the newest local revision so an unacknowledged transition fails closed on the server',async()=>{
  const send=vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'));
  const director=new SessionDirector(send);
  await director.transition('tutor');
  await expect(director.pause()).rejects.toThrow('offline');
  expect(director.request('continuation')).toMatchObject({revision:2,floor:'paused'});
 });
 it('creates a stale paused continuation request before any grant acknowledgment',()=>{
  const director=new SessionDirector(async()=>{});
  expect(director.request('continuation')).toEqual({version:1,revision:1,deliveredPrefixRevision:0,floor:'paused',trigger:'continuation'});
 });
});
