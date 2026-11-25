export type SeriesCircuit = {kind:'series-circuit';component?:'resistor'|'lamp';batteryLabel?:string;resistorLabel?:string;loadLabel?:string;currentLabel?:string;flow?:'conventional'|'electron'};
type Command = Record<string,unknown>;

/** One cell and one resistor in series. Component terminals replace wire segments.
 * The long upper plate is positive; conventional external current is clockwise.
 * Labels are supplied by the tutor; this renderer does not invent numerical values.
 */
export function circuitCommands(raw:unknown):Command[] {
  if(!raw||typeof raw!=='object')throw new Error('A circuit schematic needs its properties');
  const spec=raw as Record<string,unknown>;
  if(spec.kind!=='series-circuit')throw new Error('Unknown checked schematic; use normalized commands for other diagrams');
  if(spec.flow!==undefined&&!['conventional','electron'].includes(String(spec.flow)))throw new Error('Circuit flow must be conventional or electron');
  if(spec.component!==undefined&&!['resistor','lamp'].includes(String(spec.component)))throw new Error('Checked circuit component must be resistor or lamp');
  for(const key of ['batteryLabel','resistorLabel','loadLabel','currentLabel'])if(spec[key]!==undefined&&(typeof spec[key]!=='string'||String(spec[key]).length>40))throw new Error('Circuit labels must be short text');
  const line=(x:number,y:number,x2:number,y2:number,color='ink'):Command=>({kind:'line',x,y,x2,y2,color});
  const label=(x:number,y:number,w:number,text:string):Command=>({kind:'text',x,y,w,text,style:'label',color:'ink'});
  const lamp=spec.component==='lamp',left=lamp?.43:.38,right=lamp?.57:.62;
  return [
    line(.2,.18,.2,.30),line(.2,.35,.2,.78), // Cell terminals, with a real gap.
    line(.12,.30,.28,.30),line(.16,.35,.24,.35), // Long + plate and short − plate.
    label(.035,.255,.1,'+'),label(.035,.325,.1,'−'),
    line(.2,.18,.78,.18),line(.78,.18,.78,.78),
    line(.2,.78,left,.78),line(right,.78,.78,.78), // No wire shorts out the load.
    ...(lamp?[
      {kind:'circle',x:.5,y:.78,w:.14,color:'blue'},line(.455,.705,.545,.855,'blue'),line(.455,.855,.545,.705,'blue')
    ]:[{kind:'rect',x:.38,y:.70,w:.24,h:.16,color:'blue'}]),
    ...(spec.flow?[{kind:'arrow',x:spec.flow==='electron'?.60:.37,y:.18,x2:spec.flow==='electron'?.37:.60,y2:.18,color:'green'}]:[]),
    // A drawing must not introduce names the tutor never supplied or explained.
    ...(spec.batteryLabel?[label(.03,.47,.30,String(spec.batteryLabel))]:[]),
    ...(spec.loadLabel||spec.resistorLabel?[label(.28,.91,.58,String(spec.loadLabel||spec.resistorLabel))]:[]),
    ...(spec.currentLabel?[label(.34,.43,.40,String(spec.currentLabel))]:[]),
  ];
}
