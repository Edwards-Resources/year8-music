// Order is load-bearing: index doubles as the level's rank for tier derivation.
// These strings are rank keys, kept from the 2026 pilot so its marks carry
// over unchanged. What a level is called depends on the list it is in: see
// LADDERS. A goal at "met_it" reads as Started, never as "met it".
export const LEVELS = ["not_introduced", "met_it", "hear_it", "explain_it", "own_it"];

export const LEVEL_INDEX = Object.fromEntries(LEVELS.map((level, i) => [level, i]));

// One ladder per kind of list. `levels` labels each rank for the teacher
// window; `tiers` carries the board's row names and the criterion each row
// asks of a student, in their language.
export const LADDERS = {
  words: {
    noun: "word",
    levels: { not_introduced: "not introduced", met_it: "met it", hear_it: "hear it", explain_it: "explain it", own_it: "own it" },
    tiers: {
      S: { name: "Own it", criterion: "Use it in your analysis, or teach it to someone", emptyHint: "Nothing owned yet. Bump it up." },
      A: { name: "Explain it", criterion: "Say what it means in your own words" },
      B: { name: "Hear it", criterion: "Pick it by ear in a track" },
      C: { name: "Met it", criterion: "You have seen the word. That is the start." },
      tray: { name: "Not introduced", criterion: "Coming up this unit", emptyHint: "Every word is on the wall." },
    },
    asks: {
      C: "<strong>meet the word</strong> and it lands on the wall at C",
      B: "<strong>pick it by ear</strong> and it moves up to B",
      A: "<strong>explain it in your own words</strong> and it moves up to A",
      S: "<strong>use it in analysis or teach it</strong> and it tops the wall",
    },
    top: "Top of the wall. The class owns this word.",
    tally: (top, total) => `<strong>${top}</strong> of ${total} words owned`,
  },
  goals: {
    noun: "goal",
    levels: { not_introduced: "not started", met_it: "started", hear_it: "with help", explain_it: "on my own", own_it: "can show someone" },
    tiers: {
      S: { name: "Can show someone", criterion: "Show someone else how, or do it without being asked", emptyHint: "Nobody's showing it yet. Bump it up." },
      A: { name: "On my own", criterion: "Do it without help" },
      B: { name: "With help", criterion: "Do it with a model, or a hand from someone" },
      C: { name: "Started", criterion: "You have had a go. That is the start." },
      tray: { name: "Not started", criterion: "Coming up this unit", emptyHint: "Every goal is under way." },
    },
    asks: {
      C: "<strong>have a go</strong> and it lands on the wall at C",
      B: "<strong>do it with help</strong> and it moves up to B",
      A: "<strong>do it on your own</strong> and it moves up to A",
      S: "<strong>show someone else how</strong> and it tops the wall",
    },
    top: "Top of the wall. The class can show this one.",
    tally: (top, total) => `<strong>${top}</strong> of ${total} goals at the top`,
  },
};

export function levelOf(mastery, studentId, termId) {
  return mastery[studentId]?.[termId] ?? "not_introduced";
}

export function levelIndexOf(mastery, studentId, termId) {
  return LEVEL_INDEX[levelOf(mastery, studentId, termId)];
}
