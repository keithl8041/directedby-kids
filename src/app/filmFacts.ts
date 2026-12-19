// Film-making facts for the wait while the editor works (backlog B17). Each is true, short,
// and fine for a 7-year-old. Checked in tests/unit/filmFacts.test.ts.

export const FILM_FACTS: string[] = [
  "A film is lots of still pictures shown very fast. Usually 24 every second.",
  "The clapperboard's clap helps the editor match the pictures to the sound.",
  "Each try at filming a bit is called a take.",
  "The very first films had no sound at all.",
  "Coconut shells banged together can sound like a horse trotting.",
  "A close-up shows something big on the screen, like a face.",
  "A wide shot shows where everyone is. Lots of films start with one.",
  "Music can make the same bit feel happy, sad or spooky.",
  "Cartoons are made one picture at a time.",
  "The editor often cuts out more than they keep.",
  "Sound people sometimes make footsteps by walking on trays of gravel.",
  "Directors say \"Action!\" to start and \"Cut!\" to stop.",
];

/** The next fact after `current`, going round. */
export function nextFact(current: number): number {
  return (current + 1) % FILM_FACTS.length;
}
