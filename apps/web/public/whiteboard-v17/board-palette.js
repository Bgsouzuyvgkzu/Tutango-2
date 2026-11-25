/* Keep color roles stable, including saved named-color ink, in either home theme. */
(function(root){
  const rgb=hex=>/^#[0-9a-f]{6}$/i.test(hex)?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):null;
  const luminance=color=>{const values=rgb(color);if(!values)return 0;const linear=values.map(value=>{const c=value/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];};
  function contrast(a,b){const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return(values[0]+.05)/(values[1]+.05);}
  function readable(color,background){
    const value=rgb(color),bg=rgb(background);if(!value||!bg||contrast(color,background)>=4.5)return color;
    const toward=luminance(background)>.18?0:255;
    for(let step=1;step<=20;step++){
      const next='#'+value.map(channel=>Math.round(channel+(toward-channel)*step/20).toString(16).padStart(2,'0')).join('');
      if(contrast(next,background)>=4.5)return next;
    }
    return toward?'#ffffff':'#000000';
  }
  function colors(theme){
    const dark=Boolean(theme.dark),background=theme.tokens?.surface||(dark?'#142039':'#ffffff');
    const source=dark?{ink:'#f2f6ff',green:'#71dfb9',blue:'#76a7ff',orange:'#ffbc87',yellow:'#f3cf6d',red:'#ff9c94',purple:'#c5b4ff',teal:'#86dce0',pink:'#ffb4d6',brown:'#dfbea0',gray:'#b8c4d8'}:{ink:'#101b3f',green:'#0f766e',blue:'#1f64ee',orange:'#b45309',yellow:'#8a6500',red:'#b42318',purple:'#6d28d9',teal:'#0e7490',pink:'#be185d',brown:'#795235',gray:'#53627f'};
    source.ink=theme.tokens?.ink||source.ink;source.blue=theme.tokens?.primary||source.blue;
    const result=Object.fromEntries(Object.entries(source).map(([name,color])=>[name,readable(color,background)]));
    return{...result,black:result.ink,white:'#ffffff'};
  }
  root.TutangoBoardPalette=Object.freeze({colors,contrast,readable});
})(globalThis);
