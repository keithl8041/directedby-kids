// For grown-ups: switch the AI helper on (SPEC 6). Says plainly what is sent, to whom,
// and who pays, then checks and keeps the key.
import { useEffect, useState } from "react";
import { ClaudeProvider } from "../ai/claude.ts";
import { DEFAULT_MODEL } from "../ai/config.ts";
import { LIMIT_CHOICES, aiKey, aiLimit } from "../ai/keyStore.ts";

export function AiSetup({ onClose }: { onClose: () => void }) {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [remembered, setRemembered] = useState(false);
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  const [limit, setLimit] = useState<number | null>(null);

  useEffect(() => {
    void aiKey.get().then((k) => setHasKey(!!k));
    void aiKey.remembered().then(setRemembered);
    void aiLimit.get().then(setLimit);
  }, []);

  const check = async () => {
    const trimmed = key.trim();
    if (!trimmed) return;
    setChecking(true);
    setStatus(null);
    const result = await new ClaudeProvider(trimmed, { model: DEFAULT_MODEL, effort: "medium", useFallback: true }).validateKey();
    setChecking(false);
    if (!result.ok) {
      setStatus({ text: result.message, ok: false });
      return;
    }
    await aiKey.set(trimmed, remember);
    setKey("");
    setHasKey(true);
    setRemembered(remember);
    setStatus({ text: "The key works. The AI helper is on.", ok: true });
  };

  return (
    <main className="films">
      <p><button type="button" onClick={onClose}>← Back to the films</button></p>
      <h1>For grown-ups: the AI helper</h1>
      <section className="panel">
        <h2>What it does</h2>
        <p>
          The AI helper watches the children's clips, reads the story they type, and makes a first version of their film:
          which clips to use, where to trim them, titles, filters and sounds. The children then change whatever they like.
          Everything else in Directed by Kids works without it.
        </p>
        <h2>What is sent, and to whom</h2>
        <ul>
          <li>Small still pictures from the clips, what is said in them written out as text, and notes on where they're loud or quiet.</li>
          <li>The story the children type.</li>
          <li>It goes straight from this browser to Anthropic, the company that makes Claude. It doesn't pass through our servers.</li>
          <li>The videos themselves, the clips' file names and the children's names on the “Directed by” card are never sent.</li>
        </ul>
        <h2>Who pays</h2>
        <p>
          The AI needs an API key from your own Anthropic account, and that account pays for what it uses. Making one film
          costs about 3 US cents. A Claude Pro or Max subscription isn't an API key. Get a key in the Claude Console
          (console.anthropic.com), and set a monthly spending limit there too.
        </p>
      </section>

      <section className="panel" aria-labelledby="key-title">
        <h2 id="key-title">The key</h2>
        {hasKey ? (
          <>
            <p className="message" role="status">The AI helper is on.{remembered ? " The key is remembered on this laptop." : " The key will be forgotten when this tab closes."}</p>
            <p className="row">
              <button type="button" className="danger" onClick={async () => {
                await aiKey.forget();
                setHasKey(false);
                setRemembered(false);
                setStatus({ text: "The key has been forgotten.", ok: true });
              }}>Forget key</button>
            </p>
          </>
        ) : (
          <form onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}>
            <div className="field">
              <label htmlFor="api-key">API key</label>
              <input id="api-key" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" />
            </div>
            <label className="row" style={{ minHeight: 48 }}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 24, height: 24 }} />
              Remember on this laptop
            </label>
            {remember ? <p className="note">Anyone who uses this browser on this laptop could then use the key. You can forget it here at any time.</p> : null}
            <p><button type="submit" className="main" disabled={checking || !key.trim()}>{checking ? "Checking…" : "Check and switch on"}</button></p>
          </form>
        )}
        {status ? <p className={`message${status.ok ? "" : " warn"}`} role={status.ok ? "status" : "alert"} data-testid="key-status">{status.text}</p> : null}
      </section>

      <section className="panel" aria-labelledby="limit-title">
        <h2 id="limit-title">Spending limit for each film</h2>
        <p className="note">The AI helper stops when a film has used this much. Each new version of a film counts.</p>
        <div className="choices" role="group" aria-labelledby="limit-title">
          {LIMIT_CHOICES.map((usd) => (
            <button key={usd} type="button" aria-pressed={limit === usd} onClick={() => {
              setLimit(usd);
              void aiLimit.set(usd);
            }}>${usd.toFixed(2)}</button>
          ))}
        </div>
      </section>
    </main>
  );
}
