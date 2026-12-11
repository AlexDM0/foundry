/**
 * Which paths the folder opener opens, pure: an absolute path with no `.` or `..` step, whose last name carries no extension, since macOS
 * opens a folder such as an `.app` bundle as a program rather than showing it.
 */
const FOLDER_STEPS = new Set(['.', '..']);
const NAME_WITH_AN_EXTENSION = /^.+\.[A-Za-z0-9]+$/;
const PATH_SEPARATOR = '/';

function isPlainFolderPath(folder: string): boolean {
  if (!folder.startsWith(PATH_SEPARATOR)) return false;
  const names = folder.split(PATH_SEPARATOR).filter((name) => name !== '');
  const lastName = names.at(-1);
  if (lastName === undefined) return false;
  return names.every((name) => !FOLDER_STEPS.has(name)) && !NAME_WITH_AN_EXTENSION.test(lastName);
}

export const FolderPathUtil = Object.freeze({ isPlainFolderPath });
