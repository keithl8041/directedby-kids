// Step 3: change anything. The AI helper's film as a storyboard (if it made one), then the film
// in order, its look, words and sounds, working on the AI's film or on the directors' own.
import { useState } from "react";
import { backToAi, differsFromAi } from "../project/project.ts";
import { CutStep } from "./CutStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { LookPanel, SoundsPanel, WordsPanel } from "./MagicStep.tsx";
import { Storyboard } from "./Storyboard.tsx";
import { Instruction } from "./ui/Say.tsx";
import { Tabs } from "./ui/Tabs.tsx";

type Tab = "cut" | "look" | "words" | "sounds";
const TABS: { id: Tab; label: string }[] = [
  { id: "cut", label: "✂ Cut and order" },
  { id: "look", label: "🎨 Look" },
  { id: "words", label: "🔤 Words" },
  { id: "sounds", label: "🎵 Sounds" },
];

export function ChangeStep(props: StepProps) {
  const [tab, setTab] = useState<Tab>("cut");
  const { project, edit, select, selected, player, clipsVersion } = props;
  return (
    <>
      {project.ai ? (
        <section className="panel" aria-labelledby="ai-board-title">
          <h2 id="ai-board-title" className="sr-only">The AI helper's film</h2>
          <Instruction auto={false}>
            <p className="status" data-testid="ai-summary">{project.ai.storySummary}</p>
            <p className="note">That was the AI helper's idea. Change anything you like: it's your film.</p>
          </Instruction>
          <Storyboard project={project} notes={project.ai} clipsVersion={clipsVersion} selected={selected}
            onPick={(i, at) => {
              select(i);
              setTab("cut");
              void player?.seek(at);
            }} />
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
      <Tabs label="Change it" items={TABS} current={tab} onChange={setTab} />
      {tab === "cut" ? <CutStep {...props} /> : null}
      {tab === "look" ? <LookPanel {...props} /> : null}
      {tab === "words" ? <WordsPanel {...props} /> : null}
      {tab === "sounds" ? <SoundsPanel {...props} /> : null}
    </>
  );
}
