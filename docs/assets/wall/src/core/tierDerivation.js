import { levelIndexOf } from "./masteryLevels.js";

const TIER_FOR_LEVEL = { 1: "C", 2: "B", 3: "A", 4: "S" };
const TIER_TO_LEVEL = { tray: 0, C: 1, B: 2, A: 3, S: 4 };

function countAtOrAbove(termId, students, mastery, level) {
  return students.filter((s) => levelIndexOf(mastery, s.id, termId) >= level).length;
}

// A term sits at the highest level that at least `thresholdProportion` of the
// enrolled class has reached. The denominator is every enrolled student,
// present or not (spec: absence affects marking, never the tier calculation).
export function deriveTermTier(termId, students, mastery, thresholdProportion) {
  const enrolled = students.length;
  if (enrolled === 0) {
    return { tier: "tray", atLevelCount: 0, enrolled: 0 };
  }

  for (let level = 4; level >= 1; level--) {
    const count = countAtOrAbove(termId, students, mastery, level);
    if (count / enrolled >= thresholdProportion) {
      return { tier: TIER_FOR_LEVEL[level], atLevelCount: count, enrolled };
    }
  }

  return { tier: "tray", atLevelCount: 0, enrolled };
}

// How many more students need to reach the next level up before the term's
// tier bumps. Returns null once the term is already at S (nothing above it).
export function studentsNeededForNextTier(termId, students, mastery, thresholdProportion) {
  const { tier, enrolled } = deriveTermTier(termId, students, mastery, thresholdProportion);
  const nextLevel = TIER_TO_LEVEL[tier] + 1;
  if (nextLevel > 4) return null;

  const needed = Math.ceil(thresholdProportion * enrolled);
  const have = countAtOrAbove(termId, students, mastery, nextLevel);
  return { nextTier: TIER_FOR_LEVEL[nextLevel], remaining: Math.max(0, needed - have) };
}
