import { execFileSync } from 'node:child_process';

/**
 * Which code a build was made from, for an error report's version: git's short id of the src/ folder,
 * or `local` outside a checkout. Not the commit's: the nightly publish commits a new map file alone,
 * and a commit's id in the page's code would give every phone a new version, and its Reload, for
 * code that hadn't changed. Ten characters always: git's own choice of length grows with the
 * repository. The commit that brought the folder to this state on a branch, `origin/main` say:
 *
 *   git log -m --first-parent --format=%h --find-object=<id> <branch> | tail -1
 */
export function buildId(root: string): string {
  try {
    return execFileSync('git', ['rev-parse', '--short=10', 'HEAD:src'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // Not a checkout, or no git: a build made by hand.
    return 'local';
  }
}
