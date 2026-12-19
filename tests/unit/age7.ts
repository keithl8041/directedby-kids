// Words that have no place in what a 7-year-old reads on screen (CLAUDE.md rule 9). Not a full
// check: the wording is also read by eye.
export const NOT_FOR_AGE_7 = /\b(kill\w*|die|dies|dead|death|blood\w*|gun\w*|weapon\w*|knife|hate\w*|stupid|idiot|shut up|scream\w*|monster\w*|evil|fight\w*|hurt\w*|cry\w*|attack\w*|steal\w*|police)\b/i;

/** Whether every sentence has `max` words or fewer. */
export const shortSentences = (text: string, max = 16) =>
  text.split(/[.!?]/).every((s) => s.trim() === "" || s.trim().split(/\s+/).length <= max);
