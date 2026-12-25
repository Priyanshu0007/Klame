import { isNewer, type Version } from './versions';

export type CloudItem = {
  name: string;
  stamp: string;
  deleted: boolean;
  /** Versions this one replaces, still to be removed. */
  older: string[];
};

/** Files are never changed, only replaced by one with a later version in its name. */
export const recordName = (key: string, { stamp, deleted }: Version) =>
  `${key}.${stamp}.${deleted ? 'deleted' : 'json'}`;

export const paperName = (id: string, file: string) => `paper.${id}.${file.split('.').at(-1)}`;

const recordPattern = /^((?:folder|document)\.[\w-]+)\.(\d+-\w*)\.(json|deleted)$/;
const paperPattern = /^paper\.([\w-]+)\.\w+$/;

/** What a list of file names says about the cloud, without opening any of them. */
export function readNames(names: string[]) {
  const items = new Map<string, CloudItem>();
  const papers = new Map<string, string>();
  for (const name of names) {
    const paper = paperPattern.exec(name);
    if (paper) papers.set(paper[1], name);

    const record = recordPattern.exec(name);
    if (!record) continue;
    const [, key, stamp, ending] = record;
    const known = items.get(key);
    if (known && !isNewer(stamp, known.stamp)) {
      known.older.push(name);
      continue;
    }
    const older = known ? [...known.older, known.name] : [];
    items.set(key, { name, stamp, deleted: ending === 'deleted', older });
  }
  return { items, papers };
}
