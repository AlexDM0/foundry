/** The words of a hand-over's answer, one line per kind of file, so a worker sees what it can still repair before its run ends. */
import type { HandOverAnswer } from '../../src/shared/@types/ArtifactHandOver.ts';

function namesOf(fileNames: readonly string[]): string {
  return fileNames.join(', ');
}

function linesOf(answer: HandOverAnswer): string[] {
  return [
    ...(answer.stored.length === 0 ? [] : [`Stored: ${namesOf(answer.stored)}.`]),
    ...(answer.unchanged.length === 0 ? [] : [`Unchanged, already stored: ${namesOf(answer.unchanged)}.`]),
    ...(answer.withdrawn.length === 0 ? [] : [`Withdrawn, no longer in the folder: ${namesOf(answer.withdrawn)}; their versions stay readable.`]),
    ...(answer.missing.length === 0 ? [] : [`Missing: ${namesOf(answer.missing)}. Write the file into the folder and hand over again.`]),
    ...(answer.empty.length === 0 ? [] : [`Empty: ${namesOf(answer.empty)}.`]),
    ...(answer.tooLarge.length === 0 ? [] : [
      `Too large to store: ${answer.tooLarge.map((file) => `${file.fileName} (${file.byteCount} bytes)`).join(', ')}.`,
    ]),
    ...(answer.tooMany.length === 0 ? [] : [`More files than the step takes: ${namesOf(answer.tooMany)}.`]),
    ...(answer.unreadable.length === 0 ? [] : [`Could not be read: ${namesOf(answer.unreadable)}.`]),
    ...(answer.ignored.length === 0 ? [] : [`Ignored, the step delivers no such file: ${namesOf(answer.ignored)}.`]),
  ];
}

/** At least one line: a hand-over of a step that delivers nothing, from an empty folder, says so. */
export function handOverAnswerTextOf(answer: HandOverAnswer): string {
  const lines = linesOf(answer);
  return lines.length === 0 ? 'Nothing to hand over: the folder holds no file and the step expects none.' : lines.join('\n');
}
