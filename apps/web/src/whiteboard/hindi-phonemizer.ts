interface HindiEngine {
  set_voice(voice: string): void;
  synthesize_ipa(text: string): { code: number; ipa: string };
}
interface EspeakModule { eSpeakNGWorker: new () => HindiEngine }
let engine: Promise<HindiEngine> | undefined;
async function load() {
  return engine ??= (async () => {
    // phonemizer 1.2.1 bundles English only. Load the full Indic voice table
    // only for Hindi, and keep its generated filesystem next to the module.
    const url = new URL('/voice-assets/espeak-ng/espeak-ng.js', self.location.origin).href;
    const { default: initialize } = await import(/* @vite-ignore */ url) as { default: () => Promise<EspeakModule> };
    const module = await initialize();
    const instance = new module.eSpeakNGWorker();
    instance.set_voice('hi');
    return instance;
  })().catch(error => { engine = undefined; throw error; });
}
/** Preserve the learner-facing sentence's punctuation; eSpeak's IPA trace drops it. */
export async function phonemizeHindi(text: string) {
  const instance = await load();
  return text.replace(/।/g, '.').split(/([,.!?;:]+)/).map(part => {
    if (!part.trim() || /^[,.!?;:]+$/.test(part)) return part;
    const result = instance.synthesize_ipa(part.trim());
    if (result.code !== 0 || !result.ipa.trim()) throw new Error('Hindi pronunciation could not be prepared.');
    return result.ipa.replace(/_/g, '').replace(/\s+/g, ' ').trim();
  }).join(' ').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
}
