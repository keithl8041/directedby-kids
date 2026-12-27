import { useEffect, useState } from "react";
import "./app/app.css";
import { AiSetup } from "./app/AiSetup.tsx";
import { Editor } from "./app/Editor.tsx";
import { FilmsList } from "./app/FilmsList.tsx";
import { Credits } from "./app/pages/Credits.tsx";
import { GrownUps } from "./app/pages/GrownUps.tsx";
import { Privacy } from "./app/pages/Privacy.tsx";
import { Brand } from "./app/ui/Brand.tsx";
import { Crash } from "./app/ui/Crash.tsx";
import { Footer } from "./app/ui/Footer.tsx";
import { Message } from "./app/ui/Message.tsx";
import { level, missing, useSupport, type Support } from "./app/support.ts";
import { MissingList } from "./app/ui/MissingList.tsx";
import { IS_LAB, MAIN_SITE } from "./site.ts";
import { loadPower } from "./power.ts";
import { tidyOnStart } from "./project/space.ts";

/** "#/film/<id>" opens a film; anything else shows the list. Reloading keeps you where you were. */
function filmFromHash(): string | null {
  const m = /^#\/film\/([0-9a-f-]{36})$/.exec(location.hash);
  return m?.[1] ?? null;
}

// Keep the editor working offline (backlog B10): only in a real build, never on the dev server.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}

export function App() {
  return (
    <Crash>
      {IS_LAB ? <p className="lab-note">This is our test site. Make films you want to keep at <a href={MAIN_SITE}>directedby.kids</a>.</p> : null}
      <Routes />
    </Crash>
  );
}

function useHash(): string {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return hash;
}

/** The pages of words come first: they open on phones and in every browser. */
function Routes() {
  const hash = useHash();
  if (hash === "#/privacy") return <Privacy />;
  if (hash === "#/grown-ups") return <GrownUps />;
  if (hash === "#/credits") return <Credits />;
  return <EditorApp hash={hash} />;
}

/** Phones are too small for making films (Keith, 2026-12-18). Tablets and laptops carry on. */
const PHONE = "(max-width: 599px)";

function usePhone(): boolean {
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches);
  useEffect(() => {
    const m = matchMedia(PHONE);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * On a phone, only the message. If the window gets narrow later, the editor is hidden and kept
 * alive behind it, so a film being made, a finished one and Undo are all still there.
 */
function EditorApp({ hash }: { hash: string }) {
  const phone = usePhone();
  const [opened, setOpened] = useState(!phone);
  if (!phone && !opened) setOpened(true);
  return (
    <>
      {phone ? <PhoneScreen /> : null}
      {opened ? <div hidden={phone}><BigScreen hash={hash} /></div> : null}
    </>
  );
}

function BigScreen({ hash }: { hash: string }) {
  const support = useSupport();
  const [powerLoaded, setPowerLoaded] = useState(false);
  useEffect(() => {
    void loadPower().finally(() => setPowerLoaded(true));
    void tidyOnStart();
  }, []);
  const go = (to: string) => {
    location.hash = to;
  };
  if (!support || !powerLoaded) return null;
  // For tests and for grown-ups looking at the page: what this browser can do.
  document.documentElement.dataset.support = `${level(support)} ${missing(support).join(" ")}`.trim();
  if (level(support) === "none") return <Unsupported support={support} />;
  if (hash === "#/ai") return <AiSetup onClose={() => go("")} />;
  const filmId = filmFromHash();
  return filmId
    ? <Editor key={filmId} filmId={filmId} onClose={() => go("")} onAiSetup={() => go("#/ai")} />
    : <FilmsList onOpen={(id) => go(`#/film/${id}`)} onAiSetup={() => go("#/ai")} />;
}

function PhoneScreen() {
  const [copied, setCopied] = useState(false);
  return (
    <main className="films phone">
      <Brand />
      <p className="status">🎬 Directed by Kids works best on a laptop.</p>
      <p>Making a film needs a bigger screen. Open this page on a laptop or computer. On a laptop, make this window wider.</p>
      <div className="actions row center">
        <button type="button" onClick={() => void navigator.clipboard?.writeText(location.origin + "/").then(() => setCopied(true), () => undefined)}>
          {copied ? "✅ Link copied" : "🔗 Copy the link to send to yourself"}
        </button>
      </div>
      <Footer />
    </main>
  );
}

function Unsupported({ support }: { support: Support }) {
  return (
    <main className="films" data-testid="unsupported">
      <Brand />
      <Message kind="problem" live={false}>Directed by Kids needs Chrome or Edge on a laptop for now. This browser can't make films yet.</Message>
      <MissingList support={support} />
      <Footer />
    </main>
  );
}
