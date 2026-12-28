import { Page } from "./Page.tsx";

export function Credits() {
  return (
    <Page title="Credits">
      <section className="panel">
        <h2>Made with</h2>
        <ul>
          <li>Letters: Andika by SIL International, and Fredoka by The Fredoka Project Authors.</li>
          <li>Sounds and music: made for Directed by Kids, except the applause, recorded by Joseph Sardin (BigSoundBank).</li>
          <li>Reading and making videos: Mediabunny.</li>
          <li>Listening to clips: Whisper by OpenAI, run on your laptop with Transformers.js and ONNX Runtime.</li>
          <li>The AI helper: Claude by Anthropic.</li>
        </ul>
        <p><a href="/licences/third-party.txt" target="_blank" rel="noreferrer">All the open-source licences</a></p>
        <p><a href="/licences/OFL-Andika.txt" target="_blank" rel="noreferrer">Andika's licence</a> and <a href="/licences/OFL-Fredoka.txt" target="_blank" rel="noreferrer">Fredoka's licence</a></p>
        <p className="note">Directed by Kids isn't run by, or connected to, any camera maker or by Anthropic.</p>
      </section>
    </Page>
  );
}
