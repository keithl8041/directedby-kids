// Story starters (backlog B2): picture cards that fill the story box with a sentence to finish,
// so nobody is stuck at an empty box. Blanks are "___". Wording for age 7 (CLAUDE.md rule 9):
// Keith to review. Nothing here is sent anywhere except as the story the children end up with.

export const BLANK = "___";

export type Starter = { id: string; icon: string; name: string; patterns: string[] };

export const STARTERS: Starter[] = [
  {
    id: "mystery", icon: "🕵️", name: "Mystery", patterns: [
      "Something has gone missing from ___. ___ follows the clues and finds it ___.",
      "There's a strange noise coming from ___. ___ goes to look, and finds ___.",
      "A secret note says: meet me at ___. ___ goes there and finds ___.",
    ],
  },
  {
    id: "adventure", icon: "🚀", name: "Adventure", patterns: [
      "___ sets off to find ___. On the way, they have to get past ___.",
      "___ builds a rocket and flies to ___. When they land, they meet ___.",
      "A map shows the way to ___. ___ follows it, but first they must cross ___.",
    ],
  },
  {
    id: "silly", icon: "😂", name: "Silly", patterns: [
      "___ wakes up and finds they can only ___. Everyone is very confused!",
      "___ tries to make the biggest ___ ever. It does not go to plan!",
      "Every time ___ says ___, something silly happens.",
    ],
  },
  {
    id: "pet", icon: "🐾", name: "Pet star", patterns: [
      "This is a day in the life of ___. First they ___, then they ___.",
      "___ wants a treat, but it's hidden in ___. How will they get it?",
      "___ has a secret talent: they can ___!",
    ],
  },
  {
    id: "hero", icon: "🦸", name: "Hero", patterns: [
      "___ has a super power: they can ___. One day, ___ needs their help.",
      "Oh no! ___ is stuck in ___. Only ___ can save the day.",
      "___ puts on a cape and sets off to fix ___.",
    ],
  },
  {
    id: "party", icon: "🎉", name: "Party", patterns: [
      "It's ___'s birthday! Everyone gets ready for the party at ___.",
      "___ plans a surprise for ___. Will they keep it a secret?",
      "The party is about to start, but ___ is missing! Everyone looks for them in ___.",
    ],
  },
];

/** A pattern from a starter, picked at random (`random` is for tests). */
export function pickPattern(starter: Starter, random = Math.random): string {
  return starter.patterns[Math.floor(random() * starter.patterns.length)] ?? starter.patterns[0] ?? "";
}

/** Any starter, for 🎲 Surprise me. */
export function surprise(random = Math.random): Starter {
  return STARTERS[Math.floor(random() * STARTERS.length)] ?? (STARTERS[0] as Starter);
}

/** Where the next blank is after `from`, wrapping round to the first. Null when there are none left. */
export function nextBlank(text: string, from: number): { start: number; end: number } | null {
  let at = text.indexOf(BLANK, from);
  if (at < 0) at = text.indexOf(BLANK);
  return at < 0 ? null : { start: at, end: at + BLANK.length };
}

/** The story as sent: blanks nobody filled in become "something", so the AI never sees "___". */
export function tidyStory(text: string): string {
  return text.replace(/_{2,}/g, "something").replace(/\s+/g, " ").trim();
}
