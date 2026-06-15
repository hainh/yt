declare module 'archiver' {
  import { Stream } from 'stream';

  interface EntryData {
    name?: string;
    prefix?: string;
    stats?: any;
    date?: Date | string;
    mode?: number;
  }

  interface Archiver extends Stream {
    pipe<T extends NodeJS.WritableStream>(destination: T, options?: { end?: boolean }): T;
    file(filename: string, data: EntryData): this;
    directory(dirpath: string, destpath: string | false, data?: EntryData | ((entry: EntryData) => EntryData | false)): this;
    finalize(): this;
    on(event: 'error', listener: (err: Error) => void): this;
  }

  type Format = 'zip' | 'tar' | 'json';

  interface Options {
    zlib?: { level: number };
    highWaterMark?: number;
  }

  function archiver(format: Format, options?: Options): Archiver;

  export = archiver;
}
