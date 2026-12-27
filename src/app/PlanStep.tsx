// 📝 Plan: for a film that hasn't been filmed yet (SPEC 4.10). Pick an idea, change its parts,
// print it, go and film, then come back and tick off what's done.
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IDEAS } from "../project/ideas.ts";
import {
  MAX_PLAN_PARTS, MAX_PLAN_TEXT, SECTIONS, addPart, changePart, deletePart, filmed, fromIdea, movePart, ownIdea, startPlan, type Plan, type PlanPart,
} from "../project/plan.ts";
import type { Project } from "../project/project.ts";
import type { Edit } from "./Editor.tsx";
import { Instruction } from "./ui/Say.tsx";

/** How many ideas to show at once. */
const SHOWN = 3;

export function PlanStep({ project, edit }: { project: Project; edit: Edit }) {
  const plan = project.plan ?? { parts: [] };
  return plan.parts.length ? <PlanList project={project} plan={plan} edit={edit} /> : <PickIdea edit={edit} />;
}

function PickIdea({ edit }: { edit: Edit }) {
  // Start somewhere different each time, then go round them all before repeating.
  const [at, setAt] = useState(() => Math.floor(Math.random() * IDEAS.length));
  const ideas = Array.from({ length: SHOWN }, (_, i) => IDEAS[(at + i) % IDEAS.length]).filter((x) => x !== undefined);
  return (
    <section className="panel" aria-labelledby="ideas-title">
      <Instruction key={at} say={`Pick an idea for your film. ${ideas.map((x) => `${x.title}. ${x.about}`).join(" ")}`}>
        <h2 id="ideas-title">Pick an idea for your film</h2>
        <p>You can change anything you like afterwards.</p>
      </Instruction>
      <div className="pitch-cards" role="group" aria-labelledby="ideas-title">
        {ideas.map((x) => (
          <button key={x.id} type="button" className="pitch-card" onClick={() => edit((p) => fromIdea(p, x))}>
            <span className="pitch-head">
              <span className="pitch-emoji" aria-hidden="true">{x.emoji}</span>
              <span className="pitch-title">{x.title}</span>
            </span>
            <span>{x.about}</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" className="chip" onClick={() => setAt((at + SHOWN) % IDEAS.length)}>🎲 3 more ideas</button>
        <button type="button" onClick={() => edit(ownIdea)}>✏️ Use my own idea</button>
      </div>
    </section>
  );
}

function PlanList({ project, plan, edit }: { project: Project; plan: Plan; edit: Edit }) {
  const done = filmed(plan);
  const all = done === plan.parts.length;
  return (
    <section className="panel" aria-labelledby="plan-title" data-testid="plan">
      <Instruction>
        <h2 id="plan-title">Your plan</h2>
        <p>{all ? "You've filmed it all! Now get your clips." : "Print your plan and go filming. Tick each part when you've filmed it."}</p>
      </Instruction>
      <div className="actions">
        <button type="button" className={done ? "" : "main big"} onClick={() => window.print()}>🖨 Print my plan</button>
        <span className="note" role="status">{done} of {plan.parts.length} filmed</span>
      </div>
      {SECTIONS.map((s) => (
        <div key={s.id} className="plan-section">
          <h3 id={`plan-${s.id}`}>{s.label}</h3>
          <ul className="plan-parts" aria-labelledby={`plan-${s.id}`}>
            {plan.parts.filter((x) => x.section === s.id).map((x) => <PartRow key={x.id} part={x} edit={edit} />)}
          </ul>
          {plan.parts.length < MAX_PLAN_PARTS
            ? <button type="button" className="quiet" onClick={() => edit((p) => addPart(p, s.id))} aria-label={`＋ Add a part to the ${s.label.toLowerCase()}`}>＋ Add a part</button>
            : null}
        </div>
      ))}
      <p className="note">Film somewhere safe, and tell a grown-up where you'll be. Ask people before you film them.</p>
      <button type="button" className="quiet" onClick={() => edit(startPlan)}>← Pick a different idea</button>
      <PrintedPlan name={project.name} plan={plan} />
    </section>
  );
}

function PartRow({ part, edit }: { part: PlanPart; edit: Edit }) {
  const [changing, setChanging] = useState(!part.what);
  const words = part.what || "Nothing written yet";
  return (
    <li className={part.done ? "plan-part done" : "plan-part"}>
      <div className="plan-line">
        <label className="check">
          <input type="checkbox" checked={part.done} onChange={(e) => edit((p) => changePart(p, part.id, { done: e.target.checked }))} />
          <span><span className="plan-what">{words}</span>{part.how ? <span className="note plan-how">{part.how}</span> : null}</span>
        </label>
        <button type="button" className="quiet" aria-expanded={changing} aria-label={changing ? `Done changing: ${words}` : `Change: ${words}`}
          onClick={() => setChanging(!changing)}>{changing ? "✕ Done" : "✏️ Change"}</button>
      </div>
      {changing ? (
        <div className="plan-change">
          <div className="field">
            <label htmlFor={`what-${part.id}`}>What will we see?</label>
            <input id={`what-${part.id}`} type="text" maxLength={MAX_PLAN_TEXT} value={part.what} placeholder="Our dog finds a treasure map."
              onChange={(e) => edit((p) => changePart(p, part.id, { what: e.target.value }), `what-${part.id}`)} />
          </div>
          <div className="field">
            <label htmlFor={`how-${part.id}`}>How will you film it?</label>
            <input id={`how-${part.id}`} type="text" maxLength={MAX_PLAN_TEXT} value={part.how} placeholder="Close up, from low down."
              onChange={(e) => edit((p) => changePart(p, part.id, { how: e.target.value }), `how-${part.id}`)} />
          </div>
          <div className="row">
            <button type="button" onClick={() => edit((p) => movePart(p, part.id, -1))}>↑ Earlier</button>
            <button type="button" onClick={() => edit((p) => movePart(p, part.id, 1))}>↓ Later</button>
            <button type="button" className="danger" onClick={() => edit((p) => deletePart(p, part.id))}>Delete</button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** The plan on paper: a box to tick and a box to draw in for each part. Only shows when printing. */
function PrintedPlan({ name, plan }: { name: string; plan: Plan }) {
  const numbers = useMemo(() => new Map(plan.parts.map((x, i) => [x.id, i + 1])), [plan]);
  return createPortal(
    <div className="printed" data-testid="printed-plan">
      <h1>{name}</h1>
      <p>Directed by: <span className="write-line" /></p>
      <p>Film each part, then tick it off. You can draw what we'll see first, if you like.</p>
      {SECTIONS.map((s) => {
        const parts = plan.parts.filter((x) => x.section === s.id);
        return parts.length ? (
          <section key={s.id}>
            <h2>{s.label}</h2>
            {parts.map((x) => (
              <div key={x.id} className="printed-part">
                <span className="printed-tick">{x.done ? "✓" : ""}</span>
                <div>
                  <p className="printed-what">{numbers.get(x.id)}. {x.what || <span className="write-line" />}</p>
                  <p>How: {x.how || <span className="write-line" />}</p>
                </div>
                <span className="printed-draw">Draw it, if you like</span>
              </div>
            ))}
          </section>
        ) : null;
      })}
      <p>Film somewhere safe, and tell a grown-up where you'll be. Ask people before you film them.</p>
      <p>All ticked? Go back to your film in Directed by Kids and get your clips.</p>
    </div>,
    document.body,
  );
}

/** The plan again while putting the film together: what was meant to go where. */
export function PlanReminder({ plan, edit }: { plan: Plan; edit: Edit }) {
  return (
    <details className="panel plan-reminder" data-testid="plan-reminder">
      <summary>📝 Your plan: {filmed(plan)} of {plan.parts.length} filmed</summary>
      {SECTIONS.map((s) => {
        const parts = plan.parts.filter((x) => x.section === s.id);
        return parts.length ? (
          <div key={s.id} className="plan-section">
            <h3>{s.label}</h3>
            {parts.map((x) => (
              <label key={x.id} className="check">
                <input type="checkbox" checked={x.done} onChange={(e) => edit((p) => changePart(p, x.id, { done: e.target.checked }))} />
                {x.what || "Nothing written yet"}
              </label>
            ))}
          </div>
        ) : null;
      })}
    </details>
  );
}
