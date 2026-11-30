const COMBINING_DIACRITICS = new RegExp("[\\u0300-\\u036f]", "g");

export function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(COMBINING_DIACRITICS, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// Builds an id from a prefix + slugified text, disambiguating collisions
// (e.g. two students both named "Sam") with a numeric suffix.
export function uniqueId(prefix, text, usedIds) {
  const base = `${prefix}_${slugify(text)}`;
  let id = base;
  let n = 2;
  while (usedIds.has(id)) {
    id = `${base}_${n}`;
    n++;
  }
  usedIds.add(id);
  return id;
}
