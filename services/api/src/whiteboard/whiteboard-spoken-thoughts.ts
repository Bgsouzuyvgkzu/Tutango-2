/** Kokoro already synthesizes finite sentences. Keep the complete teaching thought
 * and its semantic drawing cues intact; fixed word-count cuts destroy phrasing
 * and detach later sentences from their visual. Oversized run-ons are repaired
 * before exposure by teaching validation, rather than silently chopped here.
 */
export function splitSpokenThought<T extends {id?:string;kind:string;speech:string;board?:unknown;coordination?:string}>(action:T):T[] {
  return[action];
}
