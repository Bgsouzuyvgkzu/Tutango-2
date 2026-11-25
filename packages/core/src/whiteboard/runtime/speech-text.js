/* Normalize before cue validation, captions, history and synthesis all see the same words. */
(function(root){
  const digits=['zero','one','two','three','four','five','six','seven','eight','nine'];
  const greek={α:['alpha','अल्फा'],β:['beta','बीटा'],γ:['gamma','गामा'],δ:['delta','डेल्टा'],Δ:['delta','डेल्टा'],θ:['theta','थीटा'],λ:['lambda','लैम्ब्डा'],μ:['mu','म्यू'],π:['pi','पाई'],ρ:['rho','रो'],σ:['sigma','सिग्मा'],Σ:['sigma','सिग्मा'],τ:['tau','टाउ'],φ:['phi','फाई'],ω:['omega','ओमेगा'],Ω:['omega','ओमेगा']};
  function cleanSpeech(input,language='en'){
    return String(input||'').normalize('NFC')
      .replace(/```[\s\S]*?```/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,'$1 over $2')
      .replace(/\\sqrt\{([^{}]+)\}/g,'square root of $1').replace(/\\(?:text|mathrm)\{([^{}]+)\}/g,'$1')
      .replace(/https?:\/\/\S+/g,'')
      // Strip paired prose emphasis before reading arithmetic. An operator
      // between operands must survive; deleting every star erased x * 3.
      .replace(/(^|[\s(])(\*{1,2})([^\s*](?:[^*\n]*?[^\s*])?)\2(?=$|[\s.,!?;)])/g,'$1$3')
      .replace(/(^|\n)\s*\*\s+/g,'$1').replace(/[_#`$]/g,'')
      .replace(/\b(\d+(?:\.\d+)?)\s*m\/s\b/g,'$1 meters per second')
      .replace(/\b(\d+(?:\.\d+)?)\s*(kΩ|Ω|ohms?|V|volts?|mA|A|amps?|amperes?|C|J|W|Hz|kg|cm|mm)\b|\b(\d+(?:\.\d+)?)\s*(Ω)\B/g,(_match,value,unit,value2)=>{
        const number=value||value2,units={'kΩ':'kilohms','Ω':'ohms',V:'volts',mA:'milliamperes',A:'amperes',C:'coulombs',J:'joules',W:'watts',Hz:'hertz',kg:'kilograms',cm:'centimeters',mm:'millimeters'};
        return number+' '+(units[unit]||unit||'ohms');
      })
      .replace(/\b(\d+)\.(\d+)\b/g,(_match,whole,fraction)=>whole+' point '+[...fraction].map(digit=>digits[Number(digit)]).join(' '))
      .replace(/(?<!\p{Script=Greek})[αβγδΔθλμπρσΣτφω](?!\p{Script=Greek})/gu,letter=>' '+greek[letter][language==='hi'?1:0]+' ')
      .replace(/\b([a-zA-Z]|\d+)\s*\/\s*([a-zA-Z]|\d+)\b/g,(_match,top,bottom)=>top.toLowerCase()+' over '+bottom.toLowerCase())
      .replace(/\^2\b|²/g,' squared').replace(/\^3\b|³/g,' cubed').replace(/\^(\d+)\b/g,' to the power $1')
      .replace(/√\s*([a-zA-Z0-9]+)/g,'square root of $1')
      .replace(/≤/g,' less than or equal to ').replace(/≥/g,' greater than or equal to ').replace(/≠/g,' is not equal to ')
      .replace(/=/g,' equals ').replace(/\*\*/g,' to the power ').replace(/×|\*/g,' times ').replace(/÷/g,' divided by ')
      .replace(/\b(\d+|[a-zA-Z])\s*\+\s*(?=\d|[a-zA-Z]\b)/g,'$1 plus ')
      .replace(/\b(\d+|[a-zA-Z])\s*[-−]\s*(?=\d|[a-zA-Z]\b)/g,'$1 minus ')
      .replace(/(^|\s)[−-](\d)/g,'$1negative $2').replace(/%/g,' percent').replace(/Ω/g,'ohms')
      .replace(/\s+/g,' ').trim();
  }
  function cleanActionSpeech(action,language='en'){
    const clean=phrase=>phrase?cleanSpeech(phrase,language):phrase;
    return {...action,speech:cleanSpeech(action.speech,language),
      ...(action.terms?{terms:action.terms.map(item=>({...item,meaning:clean(item.meaning),definedBy:clean(item.definedBy)}))}:{}),
      ...(action.checkIn?{checkIn:{...action.checkIn,smallerPrompt:clean(action.checkIn.smallerPrompt)}}:{}),
      ...(action.focus?{focus:{...action.focus,at:clean(action.focus.at)}}:{}),
      ...(action.board?{board:{...action.board,blocks:action.board.blocks.map(block=>({...block,...(block.cue?{cue:{startAt:clean(block.cue.startAt),finishBy:clean(block.cue.finishBy)}}:{})}))}}:{})};
  }
  function clauseInput(input){
    const text=cleanSpeech(input);
    // Kokoro handles sentences. Break only a genuinely long comma clause; never slice words.
    return text.replace(/([^.!?]+),\s+(?=(?:so|but|and then|because|which)\b)/gi,(match,lead)=>lead.trim().split(/\s+/).length>=18?lead+'. ':match);
  }
  root.TutangoSpeechText={cleanSpeech,cleanActionSpeech,clauseInput};
})(globalThis);
