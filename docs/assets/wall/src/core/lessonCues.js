// A lesson's bump cues, from the site's units.json. Each unit there may carry
// `lessons`: [{ n, title, cues: [{ id, to }] }], where id is a word or goal id
// in that unit and `to` a stored level key (masteryLevels.js). Lessons are
// read fresh from units.json every time and never stored in a class file, so
// a cue the site rewrites never leaves a stale copy behind. A cue suggests
// only: the teacher still taps every bump.

export function unitLessons(siteData, unitId) {
  return siteData?.units?.find((u) => u.id === unitId)?.lessons ?? [];
}

// Where the class is up to, if the site says and it is in this unit.
export function defaultLesson(siteData, unitId) {
  const cur = siteData?.current;
  if (!cur || cur.unit !== unitId) return null;
  return unitLessons(siteData, unitId).some((l) => l.n === cur.lesson) ? cur.lesson : null;
}

export function cuesFor(siteData, unitId, lessonN) {
  if (lessonN == null) return [];
  return unitLessons(siteData, unitId).find((l) => l.n === lessonN)?.cues ?? [];
}

// The cue for one item, or null.
export function cueFor(cues, itemId) {
  return cues.find((c) => c.id === itemId) ?? null;
}

// Each cue with the class file item it names and which list that item is on.
// A cue whose item is not in the class file (the site's units were never
// loaded, or the teacher removed it) comes back with item null.
export function resolveCues(cues, unit) {
  return cues.map((c) => {
    for (const kind of ["words", "goals"]) {
      const item = unit?.[kind]?.find((i) => i.id === c.id);
      if (item) return { ...c, kind, item };
    }
    return { ...c, kind: null, item: null };
  });
}
