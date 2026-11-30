// A class file holds one class for a whole year: the class list once, then
// every unit, each with a list of words and a list of goals. Marks are kept
// per student per item, and item ids are unique across the whole file, so
// the mastery map stays flat and tier derivation never needs to know which
// unit or list an item belongs to.
//
// Version 1 (the 2026 pilot) held one term set and no goals. migrate() turns
// it into a one-unit version 2 file without touching a single mark.

export const CURRENT_SCHEMA_VERSION = 2;
export const DEFAULT_THRESHOLD_PROPORTION = 2 / 3;
export const KINDS = ["words", "goals"];

function now() {
  return new Date().toISOString();
}

function touch(classFile, changes) {
  return { ...classFile, ...changes, meta: { ...classFile.meta, updatedAt: now() } };
}

// Random rather than derived from the class name: it keys the browser's
// working copy, and two teachers can both call a class "8MUS1".
export function newClassId() {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return "cls_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createClassFile({ className = "", id = newClassId() } = {}) {
  const stamp = now();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    className,
    meta: { createdAt: stamp, updatedAt: stamp },
    settings: { thresholdProportion: DEFAULT_THRESHOLD_PROPORTION },
    students: [],
    units: [],
    mastery: {},
  };
}

function fromVersion1(raw) {
  const unitId = (raw.termSet?.id || "unit").replace(/^termset_/, "unit_");
  return {
    schemaVersion: 2,
    id: newClassId(),
    className: "",
    meta: raw.meta,
    settings: raw.settings,
    students: raw.students,
    units: [{ id: unitId, name: raw.termSet?.name || "Unit 1", words: raw.terms, goals: [] }],
    mastery: raw.mastery,
  };
}

// Upgrades a raw parsed class file to the current schema shape. Every future
// field change adds a step here rather than changing the shape teachers
// already have saved on disk.
export function migrate(raw) {
  if (raw.schemaVersion === CURRENT_SCHEMA_VERSION) return raw;
  if (raw.schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Class file schemaVersion ${raw.schemaVersion} is newer than this app supports (${CURRENT_SCHEMA_VERSION}).`
    );
  }
  if (raw.schemaVersion === 1) return fromVersion1(raw);
  throw new Error(`No migration path from schemaVersion ${raw.schemaVersion}.`);
}

// ---------------------------------------------------------------- lookups

export function findUnit(classFile, unitId) {
  return classFile.units.find((u) => u.id === unitId) ?? null;
}

export function itemsOf(classFile, unitId, kind) {
  return findUnit(classFile, unitId)?.[kind] ?? [];
}

// Every id in the file, so a new student, unit or item can never collide with
// one already there.
export function allIds(classFile) {
  const ids = new Set(classFile.students.map((s) => s.id));
  for (const unit of classFile.units) {
    ids.add(unit.id);
    for (const kind of KINDS) for (const item of unit[kind]) ids.add(item.id);
  }
  return ids;
}

// ---------------------------------------------------------------- units and items

export function addUnit(classFile, { id, name }) {
  return touch(classFile, { units: [...classFile.units, { id, name, words: [], goals: [] }] });
}

function dropMastery(mastery, itemIds) {
  const next = {};
  for (const [studentId, byItem] of Object.entries(mastery)) {
    const kept = Object.fromEntries(Object.entries(byItem).filter(([id]) => !itemIds.has(id)));
    if (Object.keys(kept).length > 0) next[studentId] = kept;
  }
  return next;
}

// Removing a unit drops every mark against its words and goals, so a unit
// added again later starts clean rather than inheriting stale marks.
export function removeUnit(classFile, unitId) {
  const unit = findUnit(classFile, unitId);
  if (!unit) return classFile;
  const gone = new Set(KINDS.flatMap((k) => unit[k].map((i) => i.id)));
  return touch(classFile, {
    units: classFile.units.filter((u) => u.id !== unitId),
    mastery: dropMastery(classFile.mastery, gone),
  });
}

export function addItem(classFile, unitId, kind, { id, text, definition = "", listeningRef = null }) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown list "${kind}".`);
  if (!findUnit(classFile, unitId)) throw new Error(`No unit "${unitId}".`);
  return touch(classFile, {
    units: classFile.units.map((u) =>
      u.id === unitId ? { ...u, [kind]: [...u[kind], { id, text, definition, listeningRef }] } : u
    ),
  });
}

// Wherever the item sits, it goes, and so do its marks.
export function removeItem(classFile, itemId) {
  return touch(classFile, {
    units: classFile.units.map((u) => {
      const next = { ...u };
      for (const kind of KINDS) next[kind] = u[kind].filter((i) => i.id !== itemId);
      return next;
    }),
    mastery: dropMastery(classFile.mastery, new Set([itemId])),
  });
}

// ---------------------------------------------------------------- students and marks

export function addStudent(classFile, { id, name, handle = null }) {
  return touch(classFile, { students: [...classFile.students, { id, name, handle }] });
}

// Removing a student drops their mastery record entirely. Tier derivation
// uses the enrolled list as its denominator, so items may bump or drop as a
// direct consequence. That is correct, not a bug.
export function removeStudent(classFile, studentId) {
  const { [studentId]: _dropped, ...mastery } = classFile.mastery;
  return touch(classFile, {
    students: classFile.students.filter((s) => s.id !== studentId),
    mastery,
  });
}

// Sets a single student/item mastery level, returning a new class file. The
// mastery map stays sparse: entries are only ever written, never pre-filled.
export function setMastery(classFile, studentId, itemId, level) {
  const studentMastery = { ...(classFile.mastery[studentId] ?? {}), [itemId]: level };
  return touch(classFile, { mastery: { ...classFile.mastery, [studentId]: studentMastery } });
}

// ---------------------------------------------------------------- what the board gets

// The board window is told only what it shows: one list of one unit, and the
// marks for it, with students as bare ids. Names never cross to the screen
// the class can see, not even into the board window's memory.
export function boardView(classFile, unitId, kind) {
  const unit = findUnit(classFile, unitId);
  const items = unit ? unit[kind] : [];
  const ids = new Set(items.map((i) => i.id));
  const mastery = {};
  const students = classFile.students.map((s, n) => ({ id: `s${n}` }));
  classFile.students.forEach((s, n) => {
    const marks = Object.fromEntries(Object.entries(classFile.mastery[s.id] ?? {}).filter(([id]) => ids.has(id)));
    if (Object.keys(marks).length > 0) mastery[`s${n}`] = marks;
  });
  return {
    unitId: unit?.id ?? null,
    unitName: unit?.name ?? "",
    kind,
    items,
    students,
    mastery,
    settings: classFile.settings,
  };
}

// ---------------------------------------------------------------- the site's unit lists

// Turns one item from the site's units.json into a class file item.
function fromSite(kind, item) {
  return kind === "words"
    ? { id: item.id, text: item.text, definition: item.definition || "", listeningRef: item.listen || null }
    : { id: item.id, text: item.text, definition: item.detail || "", listeningRef: null };
}

// Loads the site's units (units.json, built from the course data) into a
// class file. Every unit and item has a stable id, so loading twice matches
// what is already there: new units and items are added, reworded ones are
// updated in place with their marks kept, and nothing is ever removed, so a
// teacher's own items and a unit dropped from the site keep their marks.
export function mergeSiteUnits(classFile, siteUnits) {
  const counts = { units: 0, words: 0, goals: 0, updated: 0 };
  const units = classFile.units.map((u) => ({ ...u }));
  for (const su of siteUnits) {
    let unit = units.find((u) => u.id === su.id);
    if (!unit) {
      unit = { id: su.id, name: su.name, words: [], goals: [] };
      units.push(unit);
      counts.units++;
    }
    for (const kind of KINDS) {
      const list = [...unit[kind]];
      for (const raw of su[kind] ?? []) {
        const item = fromSite(kind, raw);
        const at = list.findIndex((i) => i.id === item.id);
        if (at === -1) {
          list.push(item);
          counts[kind]++;
        } else if (list[at].text !== item.text || list[at].definition !== item.definition || list[at].listeningRef !== item.listeningRef) {
          list[at] = item;
          counts.updated++;
        }
      }
      unit[kind] = list;
    }
  }
  const changed = counts.units + counts.words + counts.goals + counts.updated > 0;
  return { classFile: changed ? touch(classFile, { units }) : classFile, counts };
}
