import { CONTACT } from "../../site.ts";
import { Instruction } from "../ui/Say.tsx";
import { Page } from "./Page.tsx";

export function Privacy() {
  return (
    <Page title="Privacy">
      <section className="panel">
        <Instruction auto={false}>
          <h2>For directors</h2>
          <p>Your clips and films stay on this laptop. We can't see them.</p>
          <p>We don't ask for your name, and you don't need a password.</p>
          <p>If a grown-up switches on the AI helper, it looks at some pictures from your clips. It is a computer program, not a person.</p>
          <p>Ask a grown-up before you show your film to other people.</p>
        </Instruction>
      </section>
      <section className="panel">
        <h2>For grown-ups</h2>
        <h3>What stays on the laptop</h3>
        <p>
          Clips, films, voice recordings and settings are kept in this browser, on this laptop. We never upload them.
          If you press Share my movie, the finished movie goes to the app you pick, and that app's own rules cover it from there.
          A new film starts with the names from your last one, and words from your other films are offered again. You can change or clear them. Delete a film and its words go too, but names already in a newer film stay there.
          There are no accounts, cookies, adverts or analytics, and no code from other companies runs on the page.
        </p>
        <h3>What is sent if you switch on the AI helper</h3>
        <p>The AI helper is off until a grown-up adds their own key. When it's used, this goes straight from the browser to Anthropic, the company that makes Claude:</p>
        <ul>
          <li>Small still pictures from the clips. You see them before the first ones are sent, and can take any out.</li>
          <li>The story the children type or say, as text.</li>
          <li>What is said in the clips, as text, if you agree to listening. The sound itself stays on the laptop.</li>
          <li>Each clip's length and shape, and where it's loud or quiet.</li>
        </ul>
        <p>
          Videos, file names and the names on the “Directed by” card are not sent. A name said out loud in a clip, or typed in the
          story, would be. Children may be seen in the pictures. None of it passes through our servers. Your own agreement with
          Anthropic, and its <a href="https://www.anthropic.com/legal/privacy" rel="noreferrer">privacy policy</a>, cover what happens to it there.
        </p>
        <p>Your key is sent only to Anthropic. It's forgotten when the tab closes, unless you choose to remember it on this laptop.</p>
        <h3>What we can see</h3>
        <p>
          Cloudflare delivers this site for us. Like any web host, it handles connection details such as IP addresses to send the
          pages and keep them safe. We don't use them to work out who anyone is. If you email us, we have your address and your
          message. We use them only to answer you.
        </p>
        <h3>Deleting everything</h3>
        <p>
          Deleting a film also deletes the clips only it used. To remove everything, including a remembered key, clear the data for
          directedby.kids in the browser's settings. That can't be undone, so save finished movies first.
        </p>
        <h3>Who we are</h3>
        <p>
          Directed by Kids is a free site made by Keith Lawrence in the UK. For questions, or to report a problem, email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. You can also contact the Information Commissioner's Office at ico.org.uk.
        </p>
        <p className="note">Last changed: 28 December 2026.</p>
      </section>
    </Page>
  );
}
