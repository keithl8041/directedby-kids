// Step 3: change anything (backlog B18). One strip of the film's parts, with the AI helper's
// reasons on the parts it chose. Tap a part to change it, or change the whole film: its look,
// words or sounds. One thing is open at a time: a part's tools, or the whole film's, never both.
import { useEffect, useRef, useState } from "react";
import { CutStep, NotUsed, type Tool } from "./CutStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { LookPanel, SoundsPanel, WordsPanel } from "./MagicStep.tsx";
import { Tabs } from "./ui/Tabs.tsx";

type Whole = "look" | "words" | "sounds";
const WHOLE: { id: Whole; label: string }[] = [
  { id: "look", label: "🎨 Look" },
  { id: "words", label: "🔤 Words" },
  { id: "sounds", label: "🎵 Sounds" },
];

export function ChangeStep(props: StepProps) {
  const [whole, setWhole] = useState<Whole | null>(null);
  const [tool, setTool] = useState<Tool>("trim");
  const { project, selected } = props;
  // Bring an opened tab's tools into view, above the Back and Next bar.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (whole) panel.current?.scrollIntoView({ block: "start" });
  }, [whole]);
  return (
    <>
      <CutStep {...props} tool={tool} setTool={setTool} />
      {selected === null && project.film.shots.length ? (
        <section className="panel whole-film" aria-labelledby="whole-title" ref={panel}>
          <h2 id="whole-title">Or change the whole film</h2>
          <Tabs label="Change the whole film" items={WHOLE} current={whole} onChange={(w) => setWhole(w === whole ? null : w)} />
          {whole === "look" ? <LookPanel {...props} /> : null}
          {whole === "words" ? <WordsPanel {...props} /> : null}
          {whole === "sounds" ? <SoundsPanel {...props} /> : null}
        </section>
      ) : null}
      <NotUsed {...props} />
    </>
  );
}
