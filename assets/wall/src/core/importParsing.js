import { uniqueId } from "./slug.js";

// One item per line: "Text | student-friendly definition | listening ref (optional)"
// Blank lines and lines starting with # are skipped, so a pasted block can
// keep its section headers as comments. Pass the class file's existing ids
// (allIds) and a prefix so items in different units can never share an id.
export function parseTermList(text, { prefix = "term", usedIds = new Set() } = {}) {
  const terms = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const [termText, definition = "", listeningRef = ""] = line.split("|").map((p) => p.trim());
    if (!termText) continue;

    terms.push({
      id: uniqueId(prefix, termText, usedIds),
      text: termText,
      definition,
      listeningRef: listeningRef || null,
    });
  }
  return terms;
}

// One student name per line. Blank lines and #-prefixed lines are skipped.
export function parseRoster(text) {
  const usedIds = new Set();
  const students = [];
  for (const rawLine of text.split("\n")) {
    const name = rawLine.trim();
    if (!name || name.startsWith("#")) continue;
    students.push({ id: uniqueId("stu", name, usedIds), name, handle: null });
  }
  return students;
}
