/** One renderer contract for model prompts and server validation. Never clamp pixel coordinates into a corner. */
export const WHITEBOARD_VECTOR_GUIDE = `Diagram commands use normalized 0..1 coordinates within their block, never pixel coordinates or SVG markup.
Use color, width and optional fill; do not use stroke, strokeWidth, fontSize or SVG d strings.
line/arrow: {kind,x,y,x2,y2,color}; rect/roundedRect: {kind,x,y,w,h,color,fill?};
circle/ellipse: {kind,x,y,w,h,color,fill?} where x,y is the CENTER and w,h are diameters;
polyline/polygon: {kind,points:[{x,y},...],color,fill?};
path: {kind,path:[["M",x,y],["L",x,y],["Q",cx,cy,x,y],["C",c1x,c1y,c2x,c2y,x,y],["Z"]],color};
arc: {kind,x,y,w,h,start,end,color} with angles in radians;
text: {kind,x,y,w,text,style:"label",color}. Keep labels separate from lines and give each label enough width.
Build a complicated visual in parts. Put spoken cue startAt/finishBy phrases on each block; refer to completed parts after finishBy.
A new diagram is self-contained and allocated free space. A diagram block with appendTo={actionId:"earlier diagram action id",blockIndex:0} adds ONLY new commands to that diagram's ORIGINAL normalized frame. Use targetId for an existing visible scene diagram. Never reference future/invented IDs or redraw the entire diagram in an append. A placement anchorTargetId must be a real current scene ID.
Keep titles short. Give prose blocks 360–700 pixels of width and equations enough width for the whole expression. Diagram text labels need at least 0.25 width, except single-symbol labels. Leave clear space around labels.
Circuit drawings must leave gaps in wires for battery plates, resistors and lamps; never draw a continuous wire through a component. Label the battery polarity and conventional-current direction consistently. A circle's w is its diameter relative to block width; it stays circular. Use ellipse for independently scaled w/h.
For a simple closed series circuit with one cell and one resistor, use the checked schematic instead of inventing wires: {"type":"diagram","preferredWidth":500,"preferredHeight":300,"schematic":{"kind":"series-circuit","batteryLabel":"6 V","resistorLabel":"3 Ω","currentLabel":"I = 2 A","flow":"conventional"}}. Choose labels and values appropriate to the actual example. flow may be conventional or electron; do not use electron for conventional-current arrows. The renderer supplies component gaps, battery plates, polarity and the corresponding arrow direction. Other circuits and other subjects still use the normalized commands below.
For a cell and lamp, use the same checked schematic with component:"lamp" and loadLabel:"Lamp". component defaults to resistor. Omit numerical current/voltage labels unless they are actually established in the example.
Example: {"type":"diagram","title":"A directed relationship","commands":[{"kind":"rect","x":0.05,"y":0.2,"w":0.3,"h":0.3,"color":"blue"},{"kind":"arrow","x":0.36,"y":0.35,"x2":0.68,"y2":0.35,"color":"green"},{"kind":"text","x":0.7,"y":0.3,"w":0.28,"text":"Output","style":"label","color":"ink"}]}`;

type Block = { type: string; commands?: unknown[] };
const unit = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
export function diagramIssues(blocks: Block[]): string[] {
  const issues = new Set<string>();
  for (const block of blocks.filter(item=>item.type==='diagram')) {
    if (!block.commands?.length || block.commands.length > 120) { issues.add('diagram needs 1–120 vector commands'); continue; }
    for (const raw of block.commands) {
      if (!raw || typeof raw !== 'object') { issues.add('invalid diagram command'); continue; }
      const c=raw as Record<string,unknown>,kind=String(c.kind);
      const fields: Record<string,string[]>={line:['x','y','x2','y2'],arrow:['x','y','x2','y2'],rect:['x','y','w','h'],roundedRect:['x','y','w','h'],circle:['x','y','w'],ellipse:['x','y','w','h'],arc:['x','y','w','h'],text:['x','y','w'],icon:['x','y','w','h']};
      if (kind in fields) { if (fields[kind].some(key=>!unit(c[key]))) issues.add('diagram coordinates must be explicit numbers between 0 and 1'); }
      else if (kind==='polyline'||kind==='polygon') {
        if (!Array.isArray(c.points)||c.points.length<2||c.points.length>180||c.points.some(p=>!p||!unit(p.x)||!unit(p.y))) issues.add('invalid normalized diagram points');
      } else if (kind==='path') {
        const lengths: Record<string,number>={M:3,L:3,Q:5,C:7,Z:1};
        if (!Array.isArray(c.path)||!c.path.length||c.path.length>220||c.path.some(p=>!Array.isArray(p)||p.length!==lengths[String(p[0])?.toUpperCase()]||p.slice(1).some(v=>!unit(v)))) issues.add('diagram paths require normalized M/L/Q/C/Z arrays, not SVG d');
      } else issues.add('unsupported diagram primitive');
      if (kind==='text'&&(typeof c.text!=='string'||!c.text.trim()||c.text.length>240)) issues.add('diagram labels must contain readable text');
      if ('d' in c || 'x1' in c || 'stroke' in c) issues.add('use the whiteboard vector field names, not SVG attributes');
    }
  }
  return [...issues];
}
