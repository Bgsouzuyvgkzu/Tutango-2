import {expect,it} from 'vitest';
import {topicTarget,lessonTarget} from '@tutango/core';
import {readLessonRoute,lessonHash} from './lesson-route';
it('reopens the exact arbitrary-topic board and class through its main-app route',()=>{
  const target=topicTarget('Physics','Why current is not used up?',12);
  expect(readLessonRoute(lessonHash(target))).toEqual(target);
  expect(readLessonRoute(lessonHash(lessonTarget('equivalent-fractions',6)))).toEqual(lessonTarget('equivalent-fractions',6));
});
it('rejects incomplete or out-of-range lesson links',()=>{
  expect(readLessonRoute('#/lesson?topic=Fractions')).toBeNull();
  expect(readLessonRoute('#/lesson?subject=Math&topic=Fractions&grade=2')).toBeNull();
  expect(readLessonRoute('#/lesson?concept=equivalent-fractions&grade=2')).toBeNull();
  expect(readLessonRoute('#/learn')).toBeNull();
});
