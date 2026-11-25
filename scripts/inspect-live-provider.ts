import {createWorkspace,topicTarget,selectedLiveContext} from '@tutango/core';
import {streamLiveTurn,LIVE_SYSTEM} from '../services/api/src/whiteboard/live';
import {mkdir,writeFile} from 'node:fs/promises';
// Diagnostic fixture: record only these synthetic responses, never headers or keys.
const fetchProvider=globalThis.fetch,diagnostics:{repair:boolean;text:string}[]=[];
globalThis.fetch=async(url,init)=>{
  const response=await fetchProvider(url,init),record={repair:JSON.parse(String(init?.body)).messages[0].content.startsWith('Repair one action.'),text:''};
  diagnostics.push(record);if(!response.body)return response;
  const reader=response.body.getReader(),decoder=new TextDecoder();
  return new Response(new ReadableStream({async pull(controller){try{const next=await reader.read();if(next.done){controller.close();return;}record.text+=decoder.decode(next.value,{stream:true});controller.enqueue(next.value);}catch(error){controller.error(error);}},cancel:()=>reader.cancel()}),{status:response.status,headers:response.headers});
};
const target=topicTarget('Physics','Current is not used up in a resistor',10);
console.info(JSON.stringify({systemCharacters:LIVE_SYSTEM.length,model:process.env.OMNIROUTE_TUTOR_MODEL}));
try{
  for await(const event of streamLiveTurn({baseUrl:process.env.OMNIROUTE_BASE_URL!,apiKey:process.env.OMNIROUTE_API_KEY!,model:process.env.OMNIROUTE_TUTOR_MODEL!},
    {grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',
    instruction:"Use a simple closed circuit with one resistor. Teach only why the amount passing each second does not become smaller after the resistor. Use plain words. Don't introduce units or the energy explanation yet. End with one prediction.",
    board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]},renderer:{teachingCues:true}},new AbortController().signal))
    console.info(JSON.stringify(event));
}catch(error){console.error(error instanceof Error?error.message:'Failed');}
finally{await mkdir('outputs/live-integration',{recursive:true});await writeFile('outputs/live-integration/physics-diagnostic.json',JSON.stringify({synthetic:true,diagnostics},null,2));}
