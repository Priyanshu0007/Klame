import { isNewer, type Version } from './versions';

export type CloudItem = {
  name: string;
  stamp: string;
  deleted: boolean;
  /** Which upload of the paper this record was written for. */
  upload: string | undefined;
  /** Name of that upload, when it is there. It is whole then: the record is written after it. */
  paper: string | undefined;
  /** Older versions and unused uploads, still to be removed. */
  leftovers: string[];
};

/** Files are never changed, only replaced by one with a later version in its name. */
export const recordName = (key: string, { stamp, deleted }: Version, upload?: string) =>
  [key, stamp, ...(upload && !deleted ? [upload] : []), deleted ? 'deleted' : 'json'].join('.');

export const paperName = (id: string, upload: string, file: string) =>
  `paper.${id}.${upload}.${file.split('.').at(-1)}`;

/** Says when it began, as the cloud's list has names only. */
export const newUpload = () =>
  `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;

export const startOf = (upload: string) => parseInt(upload, 36);

const stampPattern = String.raw`(\d+-\w*)`;
const recordPatterns = [
  new RegExp(String.raw`^(folder\.[\w-]+)\.${stampPattern}\.json$`),
  new RegExp(String.raw`^(document\.[\w-]+)\.${stampPattern}\.(\w+)\.json$`),
];
const deletedPattern = new RegExp(String.raw`^((?:folder|document)\.[\w-]+)\.${stampPattern}\.deleted$`);
const paperPattern = /^paper\.([\w-]+)\.(\w+)\.\w+$/;

/** An upload of a paper that has no record at all. It is on its way, or it was cut off. */
export type Unlisted = { name: string; key: string; upload: string };

/** What a list of file names says about the cloud, without opening any of them. */
export function readNames(names: string[]) {
  const uploads = new Map<string, Map<string, string>>();
  for (const name of names) {
    const [, id, upload] = paperPattern.exec(name) ?? [];
    if (!id) continue;
    const key = `document.${id}`;
    uploads.set(key, (uploads.get(key) ?? new Map<string, string>()).set(upload, name));
  }

  const items = new Map<string, CloudItem>();
  for (const name of names) {
    const deletion = deletedPattern.exec(name);
    const record = deletion ?? recordPatterns.map((p) => p.exec(name)).find((match) => match);
    if (!record) continue;
    const [, key, stamp, upload] = record;
    const item: CloudItem = {
      name,
      stamp,
      deleted: deletion !== null,
      upload,
      paper: uploads.get(key)?.get(upload),
      leftovers: [],
    };
    const known = items.get(key);
    if (known && !replaces(item, known)) {
      known.leftovers.push(name);
      continue;
    }
    if (known) item.leftovers = [...known.leftovers, known.name];
    items.set(key, item);
  }

  for (const [key, item] of items) {
    // Until the paper is safe, another upload may be the one that is on its way.
    if (!item.deleted && !item.paper) continue;
    const others = [...(uploads.get(key)?.values() ?? [])].filter((name) => name !== item.paper);
    item.leftovers.push(...others);
  }
  const unlisted: Unlisted[] = [...uploads]
    .filter(([key]) => !items.has(key))
    .flatMap(([key, names]) => [...names].map(([upload, name]) => ({ name, key, upload })));
  return { items, unlisted };
}

function replaces(item: CloudItem, known: CloudItem) {
  if (item.stamp !== known.stamp) return isNewer(item.stamp, known.stamp);
  // Two phones can send the same version at once, each with its own upload.
  if (!item.paper !== !known.paper) return item.paper !== undefined;
  return item.name > known.name;
}
