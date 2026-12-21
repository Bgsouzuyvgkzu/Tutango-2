export const WHITEBOARD_TURN_FORMAT = `
Return a single JSON object with tutorPerformance.actions FIRST, followed by handoff="await_answer".
Stream each complete action promptly. No preamble, markdown, outline or lecture.
Normally there are 1–3 teaching actions and ONE final ask. A wrong or explicitly unsure reply needs
ONLY one ask about their method/reason, with no board work, correction or new teaching yet.
Teach one small idea, not the whole request. Do not pad short turns.
The first action starts at a concrete example; do not promise to explain.
Each action: {id:"unique id",kind:"say|say_write|say_draw|write|draw|ask",speech:"short spoken thought",
coordination:"together",emphasis:"normal|gentle|key|example|recap",terms:[],board:{blocks:[]}}.
Declare zero or one new term with terms:[{term:"name",meaning:"exact plain spoken phrase",definedBy:"exact ending phrase"}].
Text block: {type:"text",style:"equation|label|note",text:"compact mark",color:"blue",preferredWidth:420,
cue:{startAt:"unique phrase in this speech",finishBy:"later unique phrase in this speech"}}.
Diagram block: {type:"diagram",title:"short label",preferredWidth:440,preferredHeight:230,commands:[],
cue:{startAt:"unique phrase in this speech",finishBy:"later unique phrase in this speech"}}.
EVERY spoken board block has its own ordered, non-overlapping cues. At most THREE blocks for the whole turn.
Use focus={targetId:"real visible object",at:"unique spoken phrase"} to revisit an existing mark,
or focus={actionId:"earlier action in this turn",blockIndex:0,at:"unique spoken phrase"}.
appendTo={targetId:"real visible diagram"} or {actionId:"earlier diagram",blockIndex:0} adds only new parts in its original frame.
Final ask: {id:"check",kind:"ask",speech:"ONE concrete task, at most 18 words",
checkIn:{type:"predict|next_step|explain_back",smallerPrompt:"one easier task, at most 14 words"},terms:[]}.
The server converts that final ask into a terminal yield event and cancels generation immediately.
Nothing follows it. No answer to the question, final recap or another board action.
The whole turn has at most 80 words (62 teaching + 18 question). Usually 35–65 words and 3–5 sentences.
If the learner gave a wrong answer, return only an ask about how they got it. No counterexample or correction yet.
If they said idk, shrink the SAME task. If they are correct but unsure, ask for their reason.
Keep future ideas for subsequent student turns on this same board.
`;

/** Wire format only. Teaching decisions belong to the current Kiro policy. */
export const KIRO_ACTION_FORMAT = `
Return a single JSON object with tutorPerformance.actions FIRST, followed by handoff and any planUpdate/taskUpdate.
JSON only. Stream complete actions promptly, within supplied limits. Omit optional/default fields.
Action: {id:"unique id",kind:"say|say_write|say_draw|write|draw|ask",speech:"complete spoken thought"}.
Use as many or as few actions and board blocks as needed within limits. Optional terms:[{term,meaning:"exact
spoken phrase",definedBy:"exact ending phrase"}], or []. knownTerms is vocabulary exposure, not mastery.
board:{blocks:[...]} only for ink. Text: {type:"text",style:"equation|label|note",text:"useful mark"};
role:"source_excerpt" requires exact supplied text. Diagram: {type:"diagram",title,commands:[]}.
Optional reviewBeatEnd:false groups the action with the next; true closes a review group (up to three actions).
This is delivery metadata, not a lesson structure. Optional cues use ordered
actual speech phrases; otherwise renderer-paced. focus:{targetId,at} or {actionId,blockIndex:0,at}
targets real visible/earlier work. appendTo:{targetId} or {actionId,blockIndex:0} adds parts in that diagram's frame.
If a student response is needed, a final ask: {id,kind:"ask",speech:"one task within askWords",terms:[],checkIn:{type:"predict|next_step|explain_back",
smallerPrompt:"ONE easier move <=14 words"}}. No new ink/term. handoff:"await_answer"; nothing follows the ask.
Teaching rhetorical questions require rhetorical:true and are not student tasks. If allowContinue and no
task is needed, use handoff:"continue", no checkIn. Retain unfinished lesson coverage.
`;
