// If a screen breaks, say so kindly instead of showing a blank page. Nothing is reported anywhere.
import { Component, type ReactNode } from "react";
import { BUILD, CONTACT } from "../../site.ts";
import { Brand } from "./Brand.tsx";
import { Message } from "./Message.tsx";

export class Crash extends Component<{ children: ReactNode; fallback?: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return (
      <main className="films" data-testid="crash">
        <Brand />
        <Message kind="problem">Oops, this page stopped working. It isn't your fault. Your films are still on this laptop.</Message>
        <div className="actions">
          <button type="button" className="main" onClick={() => location.reload()}>Try again</button>
          <button type="button" onClick={() => {
            location.hash = "";
            location.reload();
          }}>← My films</button>
        </div>
        <p className="note">Grown-ups: if it keeps happening, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and say version {BUILD}.</p>
      </main>
    );
  }
}
