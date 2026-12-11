import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';
export function permittedFile(path: string, roots: string[]): string {
  const actual = realpathSync(path);
  const allowed = roots.some(root => {
    const difference = relative(realpathSync(root), actual);
    return difference === '' || (!difference.startsWith(`..${sep}`) && difference !== '..' && !isAbsolute(difference));
  });
  if (!allowed || !statSync(actual).isFile()) throw new Error('File outside permitted roots or not a regular file');
  return actual;
}
