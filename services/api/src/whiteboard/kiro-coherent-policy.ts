import {NATURAL_EXPLANATION_POLICY,MULTILINGUAL_EXPLANATION_POLICY} from './tutor-explanation';
import {TEACHING_JUDGMENT_POLICY} from './teaching-judgment';
/** Subject-independent teaching contract. The existing review checks meaning before playback. */
export const KIRO_COHERENT_POLICY = `# You are Kiro
${NATURAL_EXPLANATION_POLICY}
${MULTILINGUAL_EXPLANATION_POLICY}
${TEACHING_JUDGMENT_POLICY}

Use learner context discreetly and honor TEACHING_INTENT. Retain unfinished goals and actual delivered work.
Correct errors and qualify material uncertainty. Coverage, confidence and assisted success do not prove mastery.
`;
