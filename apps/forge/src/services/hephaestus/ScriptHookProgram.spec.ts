/**
 * Where a script hook's program and files come from: a word with a `/` is the main line's file, copied and handed by its copy's path, a
 * program path the main line lacks is refused rather than found in the working directory, and a bare or absolute program is the machine's,
 * resolved with the folders of a ticket's code forbidden. Options, bare words and anything else stay as written.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join }                               from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ExecutableResolution, ExecutableResolver }  from '../../lib/executable-resolver/ExecutableResolver.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { type ScriptHookCommandFacts, ScriptHookProgram } from './ScriptHookProgram.ts';

const MAIN_TIP = 'c'.repeat(40);
const FORBIDDEN_ROOTS = ['/example/repository/.forge-worktrees', '/example/snapshot'];
const PERMISSION_BITS = 0o777;

const MAIN_LINE_FILES: Readonly<Record<string, string>> = {
  'scripts/post-to-slack.ts': 'console.log("posted");\n',
  'scripts/notify.sh':        '#!/bin/sh\necho notified\n',
  'config/smoke.json':        '{"url":"https://staging.example.com"}\n',
};

interface ResolverCall {
  call:           'absolutePathOf' | 'programAt';
  nameOrPath:     string;
  forbiddenRoots: readonly string[];
}

function recordingResolver(answer: (nameOrPath: string) => ExecutableResolution): { resolver: ExecutableResolver; calls: ResolverCall[] } {
  const calls: ResolverCall[] = [];
  return {
    calls,
    resolver: {
      absolutePathOf: (name, forbiddenRoots) => {
        calls.push({ call: 'absolutePathOf', nameOrPath: name, forbiddenRoots });
        return answer(name);
      },
      programAt: (path, forbiddenRoots) => {
        calls.push({ call: 'programAt', nameOrPath: path, forbiddenRoots });
        return answer(path);
      },
    },
  };
}

const FOUND_ON_THE_MACHINE = (nameOrPath: string): ExecutableResolution => ({ verdict: 'found', path: nameOrPath.startsWith('/') ? nameOrPath : `/example/machine/${nameOrPath}` });

let scratchFolder = '';
let copiesFolder = '';
const textAtCalls: string[] = [];

function factsWith(resolver: ExecutableResolver): ScriptHookCommandFacts {
  return {
    mainLineReads: {
      textAt: (mainTip, path) => {
        textAtCalls.push(`${mainTip}:${path}`);
        return Object.hasOwn(MAIN_LINE_FILES, path) ? MAIN_LINE_FILES[path] ?? null : null;
      },
    },
    executableResolver: resolver,
    mainLineTip:        MAIN_TIP,
    copiesFolder,
    forbiddenRoots:     FORBIDDEN_ROOTS,
  };
}

beforeEach(() => {
  scratchFolder = createScratchDirectory('script-hook-program');
  copiesFolder = join(scratchFolder, 'main-line');
  textAtCalls.length = 0;
});

afterEach(() => {
  removeScratchDirectory(scratchFolder);
});

describe('a script hook\'s program', () => {
  test('a bare name is the machine\'s, found on its search path with every folder of a ticket\'s code forbidden', () => {
    const { resolver, calls } = recordingResolver(FOUND_ON_THE_MACHINE);
    const command = ScriptHookProgram.commandOf(factsWith(resolver), 'bun', ['run', 'smoke:staging']);
    expect(command).toEqual({ verdict: 'resolved', argv: ['/example/machine/bun', 'run', 'smoke:staging'] });
    expect(calls).toEqual([{ call: 'absolutePathOf', nameOrPath: 'bun', forbiddenRoots: FORBIDDEN_ROOTS }]);
    expect(textAtCalls).toEqual([]);
  });

  test('an absolute path is the machine\'s program as named, with the same folders forbidden', () => {
    const { resolver, calls } = recordingResolver(FOUND_ON_THE_MACHINE);
    expect(ScriptHookProgram.commandOf(factsWith(resolver), '/example/tools/notify', [])).toEqual({ verdict: 'resolved', argv: ['/example/tools/notify'] });
    expect(calls).toEqual([{ call: 'programAt', nameOrPath: '/example/tools/notify', forbiddenRoots: FORBIDDEN_ROOTS }]);
  });

  test('a machine program the resolver refuses, such as one inside a ticket\'s worktree, is refused with its reason', () => {
    const refusal = { cause: 'inside-forbidden-root', path: '/example/snapshot/bin/tool', forbiddenRoot: '/example/snapshot' } as const;
    const { resolver } = recordingResolver(() => ({ verdict: 'refused', ...refusal }));
    expect(ScriptHookProgram.commandOf(factsWith(resolver), 'tool', [])).toEqual({ verdict: 'refused', failure: { cause: 'program-refused', refusal } });
  });

  test('a path is read from the main line at its tip and runs as a copy the program may run but not change', () => {
    const { resolver, calls } = recordingResolver(FOUND_ON_THE_MACHINE);
    const command = ScriptHookProgram.commandOf(factsWith(resolver), './scripts/notify.sh', ['--channel', 'storefront']);
    const copyPath = join(copiesFolder, 'scripts', 'notify.sh');
    expect(command).toEqual({ verdict: 'resolved', argv: [copyPath, '--channel', 'storefront'] });
    expect(readFileSync(copyPath, 'utf8')).toBe(MAIN_LINE_FILES['scripts/notify.sh'] ?? '');
    expect(statSync(copyPath).mode & PERMISSION_BITS).toBe(0o555);
    expect(textAtCalls).toEqual([`${MAIN_TIP}:scripts/notify.sh`]);
    expect(calls).toEqual([]);
  });

  test('a path the main line lacks is refused, never found in the working directory where the branch\'s code may be', () => {
    const { resolver, calls } = recordingResolver(FOUND_ON_THE_MACHINE);
    for (const program of ['scripts/missing.sh', '../outside.sh', '.forge/tickets/007/run.sh', 'bin\\tool/x']) {
      expect(ScriptHookProgram.commandOf(factsWith(resolver), program, [])).toEqual({ verdict: 'refused', failure: { cause: 'program-not-on-the-main-line', program } });
    }
    expect(calls).toEqual([]);
  });
});

describe('a script hook\'s arguments', () => {
  test('a word with a slash that names a file of the main line is handed as the path of its copy, read only', () => {
    const { resolver } = recordingResolver(FOUND_ON_THE_MACHINE);
    const command = ScriptHookProgram.commandOf(factsWith(resolver), 'bun', ['scripts/post-to-slack.ts', '--config', './config/smoke.json']);
    const scriptCopy = join(copiesFolder, 'scripts', 'post-to-slack.ts');
    const configCopy = join(copiesFolder, 'config', 'smoke.json');
    expect(command).toEqual({ verdict: 'resolved', argv: ['/example/machine/bun', scriptCopy, '--config', configCopy] });
    expect(readFileSync(configCopy, 'utf8')).toBe(MAIN_LINE_FILES['config/smoke.json'] ?? '');
    expect(statSync(configCopy).mode & PERMISSION_BITS).toBe(0o444);
  });

  test('options, bare words, absolute paths, addresses and paths the main line lacks stay as written', () => {
    const { resolver } = recordingResolver(FOUND_ON_THE_MACHINE);
    const words = ['--out=report/smoke.md', 'staging', '/example/absolute/file', 'https://staging.example.com/health', 'out/report.md', '../up.md'];
    expect(ScriptHookProgram.commandOf(factsWith(resolver), 'bun', words)).toEqual({ verdict: 'resolved', argv: ['/example/machine/bun', ...words] });
    expect(textAtCalls).toEqual([`${MAIN_TIP}:out/report.md`]);
  });

  test('a file named twice is copied once and handed by the same path', () => {
    const { resolver } = recordingResolver(FOUND_ON_THE_MACHINE);
    const command = ScriptHookProgram.commandOf(factsWith(resolver), 'scripts/notify.sh', ['config/smoke.json', './config/smoke.json']);
    const configCopy = join(copiesFolder, 'config', 'smoke.json');
    expect(command).toEqual({ verdict: 'resolved', argv: [join(copiesFolder, 'scripts', 'notify.sh'), configCopy, configCopy] });
  });

  test('each resolution starts from an empty folder, so no copy of an earlier launch is handed on', () => {
    const { resolver } = recordingResolver(FOUND_ON_THE_MACHINE);
    ScriptHookProgram.commandOf(factsWith(resolver), 'bun', ['config/smoke.json']);
    ScriptHookProgram.commandOf(factsWith(resolver), 'bun', ['scripts/post-to-slack.ts']);
    expect(existsSync(join(copiesFolder, 'config', 'smoke.json'))).toBe(false);
    expect(existsSync(join(copiesFolder, 'scripts', 'post-to-slack.ts'))).toBe(true);
  });
});
