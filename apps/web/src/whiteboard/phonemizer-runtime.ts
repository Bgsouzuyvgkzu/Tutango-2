/** Keep eSpeak's generated filesystem and voice table intact in both dev and build. */
let runtime:Promise<typeof import('phonemizer')>|undefined;
function load() {
  const url=new URL('/voice-assets/phonemizer.js',self.location.origin).href;
  return runtime??=import(/* @vite-ignore */ url);
}
export async function phonemize(text:string,language?:string) {return(await load()).phonemize(text,language);}
export async function list_voices(language?:string) {return(await load()).list_voices(language);}
