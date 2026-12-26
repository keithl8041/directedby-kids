// The app's picture and name, at the top of every page outside the editor.
export function Brand() {
  return (
    <h1 className="brand">
      <img src="/favicon.svg" alt="" width="64" height="64" />
      <span>Directed by Kids</span>
    </h1>
  );
}
