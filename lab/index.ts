// Add each phase 0 test page here as it is built.
const pages: { href: string; label: string }[] = [
  { href: "./import.html", label: "2. Import from a camera or folder" },
  { href: "./export.html", label: "3. Render and export" },
  { href: "./ai.html", label: "4. AI plan" },
  { href: "./speech.html", label: "5. Speech to text" },
];

const list = document.getElementById("pages");
for (const page of pages) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = page.href;
  link.textContent = page.label;
  item.append(link);
  list?.append(item);
}
if (pages.length === 0 && list) list.textContent = "No test pages yet.";
