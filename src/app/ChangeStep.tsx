// Step 3: change anything (backlog B18). One strip of the film's parts, with the AI helper's
// reasons on the parts it chose. Tap a part to change it, or change the whole film: its look,
// words or sounds. One thing is open at a time, so there's never too much on screen.
import { useState } from "react";
import { backToAi, differsFromAi } from "../project/project.ts";
import { CutStep, NotUsed, type Tool } from "./CutStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { LookPanel, SoundsPanel, WordsPanel } from "./MagicStep.tsx";
import { Instruction } from "./ui/Say.tsx";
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
  const { project, edit, select } = props;
  return (
    <>
      {project.ai ? (
        <section className="panel ai-note" aria-labelledby="ai-board-title">
          <h2 id="ai-board-title" className="sr-only">The AI helper's film</h2>
          <Instruction auto={false}>
            <p className="status" data-testid="ai-summary">{project.ai.storySummary}</p>
            <p className="note">That was the AI helper's idea. Change anything you like: it's your film.</p>
          </Instruction>
          {differsFromAi(project) ? (
            <div className="row">
              <button type="button" onClick={() => {
                edit((p) => backToAi(p));
                select(null);
              }}>↺ Go back to the AI's version</button>
              <span className="note">✏ shows what you changed. Undo brings your changes back.</span>
            </div>
          ) : null}
        </section>
      ) : null}
      <CutStep {...props} tool={tool} setTool={setTool} onPick={() => setWhole(null)} />
      <section className="panel whole-film" aria-labelledby="whole-title">
        <h2 id="whole-title">Change the whole film</h2>
        <Tabs label="Change the whole film" items={WHOLE} current={whole} onChange={(w) => {
          setWhole(w === whole ? null : w);
          select(null);
        }} />
      </section>
      {whole === "look" ? <LookPanel {...props} /> : null}
      {whole === "words" ? <WordsPanel {...props} /> : null}
      {whole === "sounds" ? <SoundsPanel {...props} /> : null}
      <NotUsed {...props} />
    </>
  );
}
