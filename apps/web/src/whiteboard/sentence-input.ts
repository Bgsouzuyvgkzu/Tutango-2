import {TextSplitterStream} from 'kokoro-js';
import {clauseInput} from '@tutango/core';
class ThoughtSplitter extends TextSplitterStream{
  override async *[Symbol.asyncIterator]():AsyncGenerator<string,void,void>{
    let lead='';
    for await(const sentence of super[Symbol.asyncIterator]()){
      const part=[lead,sentence].filter(Boolean).join(' ');lead='';
      // A lone "Right." has little context for Kokoro's prosody. Keep its
      // punctuation but synthesize it beside the following sentence in this
      // same action. Never wait past a student question or across actions.
      if(part.trim().split(/\s+/).length<4&&!/\?/.test(part)){lead=part;continue;}
      yield part;
    }
    if(lead)yield lead;
  }
}
/** A finite teacher thought must flush its last sentence and release inference. */
export function sentenceInput(text:string){
  const input=new ThoughtSplitter();input.push(clauseInput(text));input.close();return input;
}
