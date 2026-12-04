/** What a run made its files from: each file of the ticket it read, with its version, and the main line's commit it started from. */
export interface MadeFrom {
  files:      { fileName: string; version: string }[];
  /** `null` for a run that started from no commit forge read. */
  mainCommit: string | null;
}
