import { jpeg } from '@/scan/test-jpeg';

/**
 * Stands in for expo-file-system in tests, with a disk that only exists in memory. Like the real one
 * it throws for a file that is not there, or that the system will not let go of.
 */
const ROOT = 'file:///';

export const disk = {
  /** The size of every file, by path. */
  files: new Map<string, number>(),
  folders: new Set<string>(),
  /** Files that cannot be deleted. */
  locked: new Set<string>(),
  clear() {
    disk.files.clear();
    disk.locked.clear();
    disk.folders.clear();
    for (const path of ['app/Documents/files', 'app/Documents/pages', 'app/Caches']) disk.folders.add(path);
  },
};
disk.clear();

type Part = string | Entry;

abstract class Entry {
  readonly path: string;
  constructor(...parts: Part[]) {
    const path = parts.map((part) => (typeof part === 'string' ? part : part.path)).join('/');
    this.path = path.replace(ROOT, '').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
  }
  get name() {
    return Paths.basename(this.path);
  }
  get uri() {
    return ROOT + this.path;
  }
  get parentDirectory() {
    return new Directory(this.path.split('/').slice(0, -1).join('/'));
  }
}

export class File extends Entry {
  get exists() {
    return disk.files.has(this.path);
  }
  get size() {
    return disk.files.get(this.path) ?? 0;
  }
  write(text: string) {
    disk.files.set(this.path, text.length);
  }
  create() {
    this.write('');
  }
  open() {
    const add = async (bytes: Uint8Array) => void disk.files.set(this.path, this.size + bytes.length);
    return { writeBytes: add, close: () => {} };
  }
  /** Every file is a picture to those who look inside. */
  async bytes() {
    if (!this.exists) throw new Error(`There is no file at ${this.path}`);
    return jpeg(1200, 1600);
  }
  delete() {
    if (!this.exists) throw new Error(`There is no file at ${this.path}`);
    if (disk.locked.has(this.path)) throw new Error(`${this.path} cannot be deleted`);
    disk.files.delete(this.path);
  }
  async copy(to: File) {
    if (!this.exists) throw new Error(`There is no file at ${this.path}`);
    disk.files.set(to.path, this.size);
  }
  async move(to: File) {
    await this.copy(to);
    disk.files.delete(this.path);
  }
}

export class Directory extends Entry {
  private get inside() {
    const isInside = (path: string) => path.startsWith(`${this.path}/`);
    return {
      files: [...disk.files.keys()].filter(isInside),
      folders: [...disk.folders].filter(isInside),
    };
  }
  get exists() {
    const { files, folders } = this.inside;
    return disk.folders.has(this.path) || files.length > 0 || folders.length > 0;
  }
  create() {
    disk.folders.add(this.path);
  }
  delete() {
    if (!this.exists) throw new Error(`There is no folder at ${this.path}`);
    const { files, folders } = this.inside;
    for (const path of files) new File(path).delete();
    for (const path of [this.path, ...folders]) disk.folders.delete(path);
  }
  list(): (File | Directory)[] {
    const { files, folders } = this.inside;
    const names = new Set([...files, ...folders].map((path) => path.slice(this.path.length + 1).split('/')[0]));
    return [...names].map((name) => {
      const path = `${this.path}/${name}`;
      return disk.files.has(path) ? new File(path) : new Directory(path);
    });
  }
}

export const FileMode = { WriteOnly: 'w' };

export const Paths = {
  document: new Directory('app/Documents'),
  cache: new Directory('app/Caches'),
  availableDiskSpace: 1e9,
  basename: (path: string) => path.split('/').at(-1) ?? '',
};
