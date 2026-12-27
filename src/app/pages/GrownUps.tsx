import { CONTACT } from "../../site.ts";
import { CameraGuide } from "../CameraGuide.tsx";
import { Page } from "./Page.tsx";

export function GrownUps() {
  return (
    <Page title="For grown-ups">
      <section className="panel">
        <h2>What it is</h2>
        <p>
          A free movie maker for children aged 7 to 11. They bring in clips from a camera, put them in order, add words, music and
          sounds, and save a finished movie. There is nothing to install or sign up for.
        </p>
        <p>Nothing filmed yet? <strong>Start a new idea</strong> helps them plan a film, with a list to print and tick off.</p>
        <h2>What you need</h2>
        <ul>
          <li>A laptop or computer. Phones are too small.</li>
          <li>Chrome or Edge, up to date. Other browsers may not work fully.</li>
          <li>Room on the laptop for the clips. A full 4 GB camera card needs about 4 GB.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Getting clips off the camera</h2>
        <CameraGuide startOpen />
        <ul>
          <li>Set the camera's clock before filming, so clips come in the right order.</li>
          <li>If the camera doesn't show up, try another cable. Some only charge.</li>
          <li>We only read from the camera. We never change or delete anything on it.</li>
          <li>When the card is full, check your clips have copied, then delete the old ones using File Explorer or Finder.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Keeping films safe</h2>
        <p>
          <strong>Films live only in this browser, on this laptop.</strong> Clearing the browser's data deletes them, and so can a
          private window. We have no copy. Press <strong>Save my movie</strong> when a film is finished, and keep that file.
        </p>
        <p>You can come back and change a film later, using the same browser on the same laptop.</p>
      </section>
      <section className="panel">
        <h2>Sharing a film</h2>
        <p>
          When a movie is finished, <strong>Share my movie</strong> can open the laptop's own share menu, or make a copy small
          enough to email. It asks children to fetch you first. The movie goes only to the app and the people you choose. It never
          comes to us, and there is no public page of films here.
        </p>
        <p>Before you post or send one, ask the grown-ups of every child in it. Once a film is sent, you may not be able to get it back.</p>
      </section>
      <section className="panel">
        <h2>The AI helper (you don't need it)</h2>
        <p>Everything else works without it. If you switch it on, it suggests stories and makes a first version of the film, which the children can change.</p>
        <ul>
          <li>It is a computer program called Claude, not a person. It can get things wrong, so stay nearby when children use it.</li>
          <li>It is sent still pictures from the clips, which may show children. You check them before the first ones go. <a href="#/privacy">Read what is sent</a>.</li>
          <li>It needs an API key from your own Anthropic account, and that account pays. Set a monthly spending limit there first.</li>
          <li>To add a key, press <strong>✨ The AI helper</strong> at the bottom of My films.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Help</h2>
        <p>
          Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Say which browser you use, and the version at the bottom of this page.
          Please don't send videos or pictures of children, or your API key.
        </p>
      </section>
    </Page>
  );
}
