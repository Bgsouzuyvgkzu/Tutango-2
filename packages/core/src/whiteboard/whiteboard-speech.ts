import './runtime/speech-text.js';
const api=(globalThis as typeof globalThis & {TutangoSpeechText:{cleanSpeech(text:string,language?:'en'|'hi'):string;clauseInput(text:string):string;cleanActionSpeech<T>(action:T,language?:'en'|'hi'):T}}).TutangoSpeechText;
export const {cleanSpeech,cleanActionSpeech,clauseInput}=api;
