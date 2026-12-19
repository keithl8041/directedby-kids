// Story questions (backlog B16): the directors pick what kind of film it is, then answer a few
// questions one at a time, by tapping an answer or typing their own. Every question can be
// skipped. The answers become a short story in plain sentences, which is all the AI sees, as
// before. Wording for age 7 (CLAUDE.md rule 9), checked in tests/unit/storyQuestions.test.ts:
// Keith to review. Each sentence is written to read well whatever is tapped or typed, so
// "me", a name and "the biscuits" all fit.
import { MAX_STORY, cleanText, type StoryAnswers } from "../project/project.ts";

export type { StoryAnswers };

export type Question = {
  id: string;
  icon: string;
  ask: string;
  chips: string[];
  /** The sentence an answer makes. */
  say: (answer: string) => string;
  /** The hint in the box for typing their own. */
  hint: string;
};

export type Kind = { id: string; icon: string; name: string; questions: Question[] };


/** Longest answer, typed or tapped. */
export const MAX_ANSWER = 60;

const funny: Question = {
  id: "funny", icon: "😂", ask: "What's the funniest bit?",
  chips: ["a silly dance", "a funny face", "a big sneeze", "a wobbly walk", "a surprise splash"],
  say: (a) => `The funniest bit is ${a}.`, hint: "Type the funny bit",
};

const ending: Question = {
  id: "ending", icon: "🎬", ask: "How does it end?",
  chips: ["with a big hug", "with a party", "with everyone cheering", "with a happy dance", "happily ever after"],
  say: (a) => `It ends ${a}.`, hint: "Type how it ends",
};

const starring = (role: string, ask: string, chips: string[], hint = "Type a name"): Question => ({
  id: "star", icon: "⭐", ask, chips, hint,
  say: (a) => (role ? `Starring ${a} as the ${role}.` : `Starring ${a}.`),
});

const people = ["me", "my family", "my friends", "my brother", "my sister", "our pet"];

export const KINDS: Kind[] = [
  {
    id: "mystery", icon: "🕵️", name: "Mystery", questions: [
      starring("detective", "Who's the detective?", ["me", "my brother", "my sister", "my friend", "our dog", "my teddy"]),
      {
        id: "missing", icon: "🔍", ask: "What goes missing?",
        chips: ["a sock", "the TV remote", "a teddy", "the biscuits", "a shoe", "the birthday cake"],
        say: (a) => `Something goes missing: ${a}!`, hint: "Type what goes missing",
      },
      {
        id: "clue", icon: "👣", ask: "What's the first clue?",
        chips: ["muddy footprints", "a trail of crumbs", "a secret note", "a strange noise", "a feather"],
        say: (a) => `The first clue: ${a}.`, hint: "Type the clue",
      },
      {
        id: "found", icon: "🎁", ask: "Where is it found?",
        chips: ["under the bed", "in the washing basket", "behind the sofa", "in the garden", "with the dog"],
        say: (a) => `In the end, it's found ${a}.`, hint: "Type where it's found",
      },
      funny,
    ],
  },
  {
    id: "adventure", icon: "🚀", name: "Adventure", questions: [
      starring("", "Who goes on the adventure?", people),
      {
        id: "where", icon: "🗺️", ask: "Where are they going?",
        chips: ["to the moon", "into the jungle", "under the sea", "to a secret island", "up a mountain", "to the bottom of the garden"],
        say: (a) => `They set off ${a}.`, hint: "Type where they go",
      },
      {
        id: "problem", icon: "🚧", ask: "What's in the way?",
        chips: ["a giant puddle", "a locked gate", "a sleepy dragon", "a wobbly bridge", "a big storm"],
        say: (a) => `But there's a problem: ${a}!`, hint: "Type what's in the way",
      },
      {
        id: "find", icon: "💎", ask: "What do they find?",
        chips: ["treasure", "a new friend", "a magic key", "the way home", "a lost puppy"],
        say: (a) => `At last, they find ${a}.`, hint: "Type what they find",
      },
      funny,
    ],
  },
  {
    id: "silly", icon: "🤪", name: "Silly", questions: [
      starring("", "Who's in it?", people),
      {
        id: "silly", icon: "🌀", ask: "What silly thing happens?",
        chips: ["everyone can only hop", "the cat starts talking", "it rains jelly", "the socks come alive", "everything goes backwards"],
        say: (a) => `Then something silly happens: ${a}!`, hint: "Type the silly thing",
      },
      {
        id: "fix", icon: "🪄", ask: "How do they fix it?",
        chips: ["they say a magic word", "they do a dance", "someone sneezes", "they ask the dog for help", "they turn it off and on again"],
        say: (a) => `To fix it, ${a}.`, hint: "Type how they fix it",
      },
      ending,
    ],
  },
  {
    id: "pet", icon: "🐾", name: "Pet star", questions: [
      starring("", "Who's the star?", ["our dog", "our cat", "my hamster", "our rabbit", "my teddy"], "Type their name"),
      {
        id: "talent", icon: "🌟", ask: "What's their special talent?",
        chips: ["catching a ball", "a funny trick", "sleeping anywhere", "a high five", "a very loud bark"],
        say: (a) => `Their special talent: ${a}.`, hint: "Type their talent",
      },
      {
        id: "want", icon: "🦴", ask: "What do they want most?",
        chips: ["a treat", "a walk", "a cuddle", "a nap in the sun", "a new toy"],
        say: (a) => `More than anything, they want ${a}.`, hint: "Type what they want",
      },
      funny,
      ending,
    ],
  },
  {
    id: "hero", icon: "🦸", name: "Hero", questions: [
      starring("hero", "Who's the hero?", ["me", "my brother", "my sister", "my friend", "our dog", "my teddy"]),
      {
        id: "power", icon: "⚡", ask: "What's their super power?",
        chips: ["flying", "super speed", "talking to animals", "being invisible", "super strength", "very good hugs"],
        say: (a) => `Their super power: ${a}.`, hint: "Type their super power",
      },
      {
        id: "help", icon: "🆘", ask: "Who needs help?",
        chips: ["a lost kitten", "a stuck balloon", "a sad friend", "the whole town", "a tiny snail"],
        say: (a) => `Then ${a} needs help!`, hint: "Type who needs help",
      },
      ending,
    ],
  },
  {
    id: "party", icon: "🎉", name: "Party", questions: [
      starring("", "Who's at the party?", people),
      {
        id: "reason", icon: "🎂", ask: "What's the party for?",
        chips: ["a birthday", "the end of term", "winning the cup", "a new pet", "no reason at all"],
        say: (a) => `The party is for ${a}.`, hint: "Type what it's for",
      },
      {
        id: "oops", icon: "🙈", ask: "What goes wrong?",
        chips: ["the cake flops", "the balloons fly away", "the music stops", "the dog eats the sandwiches", "it starts to rain"],
        say: (a) => `But oh no: ${a}!`, hint: "Type what goes wrong",
      },
      ending,
    ],
  },
];

export const kindById = (id: string | undefined) => KINDS.find((k) => k.id === id);

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What 🔊 reads for the kinds of film: the question, then every choice (backlog B20). */
export const readKinds = () =>
  `What kind of film is it? Pick one: ${KINDS.map((k) => k.name).join(", ")}. Or Surprise me, or I'll write it myself. ${KINDS_THEN}`;
/** Shown under "What kind of film is it?", and read after its choices. */
export const KINDS_THEN = "Then answer a few questions, and the AI helper will make your film.";

/** What 🔊 reads for a question: the question, then its answers, for children who can't read them yet. */
export const readQuestion = (q: Question) => `${q.ask} ${q.chips.map(capitalise).join(", ")}. Or type your own.`;

/** The answer as kept: one line, no odd characters, not too long, no full stop at the end. */
export function cleanAnswer(text: string): string {
  return cleanText(text, MAX_ANSWER, 1).trim().replace(/[.!?]+$/, "");
}

/** The story so far, one sentence per answered question, in question order. */
export function storySentences(a: StoryAnswers | undefined): { questionId: string; text: string }[] {
  const kind = kindById(a?.kind);
  if (!kind || !a) return [];
  return kind.questions.flatMap((q) => {
    const answer = cleanAnswer(a.answers[q.id] ?? "");
    return answer ? [{ questionId: q.id, text: capitalise(q.say(answer)) }] : [];
  });
}

/** The story the AI is given: the sentences together, within the story limit. */
export function buildStory(a: StoryAnswers | undefined): string {
  const kind = kindById(a?.kind);
  const sentences = storySentences(a).map((s) => s.text);
  if (!kind || !sentences.length) return "";
  return `A ${kind.name.toLowerCase()} film. ${sentences.join(" ")}`.slice(0, MAX_STORY);
}

/** Answers read back from a saved film: anything that doesn't fit is dropped. */
export function readAnswers(value: unknown): StoryAnswers | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as { kind?: unknown; answers?: unknown };
  const kind = kindById(typeof v.kind === "string" ? v.kind : undefined);
  if (!kind) return undefined;
  const answers: Record<string, string> = {};
  if (v.answers && typeof v.answers === "object") {
    for (const q of kind.questions) {
      const x = (v.answers as Record<string, unknown>)[q.id];
      if (typeof x === "string" && cleanAnswer(x)) answers[q.id] = cleanAnswer(x);
    }
  }
  return { kind: kind.id, answers };
}

/** 🎲 Surprise me: a kind of film and an answer to every question, picked at random (`random` is for tests). */
export function surprise(random = Math.random): StoryAnswers {
  const pick = <T,>(xs: T[]) => xs[Math.floor(random() * xs.length)] as T;
  const kind = pick(KINDS);
  return { kind: kind.id, answers: Object.fromEntries(kind.questions.map((q) => [q.id, pick(q.chips)])) };
}

/** The story as sent: blanks left from the old story starters become "something" (backlog B2). */
export function tidyStory(text: string): string {
  return text.replace(/_{2,}/g, "something").replace(/\s+/g, " ").trim();
}
