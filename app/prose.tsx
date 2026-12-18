import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Interview references as written by the interview pipeline
// (docs/interviews.md): "[p1 12:34]" = recording p1 at 12m34s. A run of them
// ("[p1 0:43] [p1 1:03]") becomes one small tappable marker so long
// biographies stay readable on a phone.
const REF = /\[(p\w*) (\d{1,2}(?::\d{2}){1,2})\]/g;
const REF_RUN = /(?:\s*\[p\w* \d{1,2}(?::\d{2}){1,2}\])+/g;

// Minimal mdast shapes; avoids depending on @types/mdast directly.
interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
}

function refsNode(run: string): MdNode {
  const refs = [...run.matchAll(REF)].map((m) => `${m[1]} ${m[2]}`);
  const mark = refs.length > 1 ? `${refs[0]} +${refs.length - 1}` : refs[0];
  const text = (value: string) => ({ type: "text", value });
  return {
    type: "interviewRefs",
    data: {
      hName: "span",
      hProperties: {
        className: ["refs"],
        tabIndex: 0,
        role: "note",
        title: refs.join(", "),
        "aria-label": `Interview references: ${refs.join(", ")}`,
      },
      hChildren: [
        { type: "element", tagName: "span", properties: { className: ["refs-mark"] }, children: [text(mark)] },
        { type: "element", tagName: "span", properties: { className: ["refs-list"] }, children: [text(refs.join(" · "))] },
      ],
    },
  };
}

function splitRefs(node: MdNode) {
  if (!node.children) return;
  const out: MdNode[] = [];
  for (const child of node.children) {
    if (child.type !== "text" || !child.value || !REF_RUN.test(child.value)) {
      splitRefs(child);
      out.push(child);
      continue;
    }
    REF_RUN.lastIndex = 0;
    let last = 0;
    for (const m of child.value.matchAll(REF_RUN)) {
      if (m.index > last) out.push({ type: "text", value: child.value.slice(last, m.index) });
      out.push(refsNode(m[0]));
      last = m.index + m[0].length;
    }
    if (last < child.value.length) out.push({ type: "text", value: child.value.slice(last) });
  }
  node.children = out;
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function plainText(node: MdNode): string {
  if (node.value) return node.value;
  return (node.children ?? []).map(plainText).join("");
}

function remarkFamilyWiki() {
  return (tree: MdNode) => {
    REF_RUN.lastIndex = 0;
    splitRefs(tree);
    for (const node of tree.children ?? []) {
      if (node.type === "heading") {
        node.data = { ...node.data, hProperties: { id: slugify(plainText(node)) } };
      }
    }
  };
}

/** Level-2 headings, for a contents list. */
export function sectionsOf(markdown: string) {
  return [...markdown.matchAll(/^## (.+)$/gm)].map((m) => {
    const title = m[1].replace(/[*_`]/g, "").trim();
    return { title, id: slugify(title) };
  });
}

export function Prose({ markdown }: { markdown: string }) {
  return (
    <div className="prose-book">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkFamilyWiki]}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

export function Contents({ markdown }: { markdown: string }) {
  const sections = sectionsOf(markdown);
  if (sections.length < 4) return null;
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
        Contents
        <span className="text-muted transition-transform group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>
      <ol className="border-t border-border px-4 py-2 font-serif text-[17px]">
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="block py-1.5 hover:text-accent">
              {s.title}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}
