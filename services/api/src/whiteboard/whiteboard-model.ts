/** Keep the deep model for vision/background work and a separate live ID. */
export function liveWhiteboardModel(configured:string,available:string[],override='') {
  if(override.trim())return override.trim();
  if(/^antigravity\/gemini-3\.[56]-flash-high$/i.test(configured)){
    const candidate=configured.replace(/-high$/i,'-low');
    const found=available.find(id=>id.toLowerCase()===candidate.toLowerCase());
    if(found)return found;
  }
  return configured;
}

/** An optional knob for a configured gateway. Full-lesson measurements did not
 * establish a consistent speed gain, so preserve native defaults unless set.
 */
export function liveWhiteboardEffort(model:string,override=process.env.AI_WHITEBOARD_LIVE_REASONING_EFFORT||'') {
  if(override==='default')return undefined;
  if(['none','low','medium','high'].includes(override))return override;
  return undefined;
}
