// The script library: text files under scripts/, listed in scripts/index.json
// as [{ "title": "...", "file": "name.txt" }], newest first. The app offers them
// in a list (handy on a phone, where opening a file is awkward); `npm run add`
// copies a script in and updates the index.

export const LIBRARY_DIR = 'scripts';
export const LIBRARY_INDEX = `${LIBRARY_DIR}/index.json`;

const SAFE_FILE = /^[a-z0-9][a-z0-9._-]*\.txt$/;

/** The valid entries of a parsed index; anything malformed is dropped. */
export function parseLibrary(data) {
  if (!Array.isArray(data)) return [];
  return data.filter((e) => e && typeof e.title === 'string' && e.title.trim()
    && typeof e.file === 'string' && SAFE_FILE.test(e.file));
}

/** A file name for a script, from its title: "01 — My first video" -> "01-my-first-video.txt". */
export function scriptFileName(title) {
  const slug = String(title).normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) throw new Error(`no file name can be made from the title "${title}"`);
  return `${slug}.txt`;
}

/** The index with `entry` first, replacing any entry for the same file. */
export function upsertEntry(entries, entry) {
  return [entry, ...entries.filter((e) => e.file !== entry.file)];
}
