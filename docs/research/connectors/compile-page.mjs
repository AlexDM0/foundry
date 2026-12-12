#!/usr/bin/env bun
/*
 * Compiles jira-connector.md and template/ into jira-connector.html, without the draft comment layer.
 * The compiler is the html-with-comments skill's script; run it without --final to get the comment layer back.
 */
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pageDirectory = dirname(fileURLToPath(import.meta.url));
const compileScript = join(homedir(), '.claude', 'skills', 'html-with-comments', 'scripts', 'compile-markdown-page.mjs');
const compileRun = spawnSync('bun', [compileScript, join(pageDirectory, 'jira-connector.md'), '--final'], { stdio: 'inherit' });
process.exit(compileRun.status ?? 1);
