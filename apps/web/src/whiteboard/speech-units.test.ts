import {describe,it,expect} from 'vitest';
import {firstClauseUnits} from './speech-units';
describe('complete early clauses without loss of meaning',()=>{
 it('starts with an independent clause and preserves every word and punctuation mark',()=>{
  const text='The sealed bottle keeps the gas inside, so the scale still weighs that gas.';
  const units=firstClauseUnits(text,'en');expect(units).toHaveLength(2);expect(units.join(' ')).toBe(text);
 });
 it.each(['If the lid is closed, no gas can escape from the bottle.','Because the gas stays inside, its mass remains in the weighed total.','जब बोतल का ढक्कन बंद होता है, गैस बाहर नहीं निकल सकती।','Given a fair coin, each toss has two equally likely outcomes.'])('keeps a condition and its consequence together: %s',text=>expect(firstClauseUnits(text,'hi')).toEqual([text]));
 it('does not split a formula, short phrase or an unsupported script using an English heuristic',()=>{for(const text of ['x = 2, y = 3.','Gas stays inside.','మూత ఉన్న సీసాలో వాయువు బయటకు పోదు.'])expect(firstClauseUnits(text,'te')).toEqual([text]);});
});
