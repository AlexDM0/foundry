#!/usr/bin/env bun
/*
 * Compiles the concept post (agentic-software-factory-2.md) and the foundry post (agentic-software-factory-3.md) into
 * their .html pages, as drafts with the comment layer; pass --final to leave the layer out. Both use template/ with
 * template-2/ laid over it, so the first post's template stays as it is. Each post names its eyebrow in its front matter,
 * and a post with a strip in template-2/heroes/<post>.svg gets that strip in its header in place of the concept's.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const blogDirectory = dirname(fileURLToPath(import.meta.url));
const compileScript = join(homedir(), '.claude', 'skills', 'html-with-comments', 'scripts', 'compile-markdown-page.mjs');
const additionsDirectory = join(blogDirectory, 'template-2');
const mergedTemplateDirectory = mkdtempSync(join(tmpdir(), 'blog-template-'));

cpSync(join(blogDirectory, 'template'), mergedTemplateDirectory, { recursive: true });
cpSync(join(additionsDirectory, 'widgets'), join(mergedTemplateDirectory, 'widgets'), { recursive: true });
appendFileSync(join(mergedTemplateDirectory, 'styles.css'), `\n${readFileSync(join(additionsDirectory, 'styles-additions.css'), 'utf8')}`);
appendFileSync(join(mergedTemplateDirectory, 'interactions.js'), `\n${readFileSync(join(additionsDirectory, 'interactions-additions.js'), 'utf8')}`);

const mergedPagePath = join(mergedTemplateDirectory, 'page.html');
const sharedPage = readFileSync(mergedPagePath, 'utf8').replace(/<p class="eyebrow">[^<]*<\/p>/, '<p class="eyebrow">{{eyebrow}}</p>');
const conceptStripPattern = /<svg class="hero-strip"[\s\S]*?<\/svg>/;

const postSources = ['agentic-software-factory-2.md', 'agentic-software-factory-3.md'];
const finalFlags = process.argv.slice(2).filter((argument) => argument === '--final');
const failedPosts = postSources.filter((postSource) => {
  const heroStripPath = join(additionsDirectory, 'heroes', postSource.replace(/\.md$/, '.svg'));
  const postPage = existsSync(heroStripPath) ? sharedPage.replace(conceptStripPattern, () => readFileSync(heroStripPath, 'utf8').trim()) : sharedPage;
  writeFileSync(mergedPagePath, postPage);
  const compileRun = spawnSync('bun', [compileScript, join(blogDirectory, postSource), '--template', mergedTemplateDirectory, ...finalFlags], { stdio: 'inherit' });
  return compileRun.status !== 0;
});
rmSync(mergedTemplateDirectory, { recursive: true, force: true });
process.exit(failedPosts.length === 0 ? 0 : 1);
