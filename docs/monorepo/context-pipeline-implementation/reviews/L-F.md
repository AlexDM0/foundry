# Review findings of L-F

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-F-D1 | minor | Item 18: with the profile stream removed, the docblocks of `page/@types/board/ConversationDocument.ts` and `src/shared/@types/board/BoardConversation.ts` still said the conversation streams carry a gate profile run's output lines | fixed | both name the job stream's transcript entries alone |
| L-F-D2 | minor | Item 21: the folder opener runs `/usr/bin/open -a Finder .` through process-run, but `gaia.md`'s boundary list, owned by L-D this round, does not name that program | escalated | `lines/L-F-to-L-D.md` item 3 |
| L-F-D3 | minor | Items 18 and 21 changed files L-D owns this round (Gaia's forge-api adapters, page-server routes, the version raise to 4.22) instead of writing lines for them; the items need the route removed and added in one change, and L-D has no commit yet, so nothing conflicts | escalated | `lines/L-F-to-L-D.md` items 1 and 2 name every such file and the raise for L-D to take at its merge |
| L-F-C1 | major | Item 21: `FolderOpener` checked only the path the forge names, so a ticket folder that is a link to an `.app` package passed the plain-folder check by its own name, and `open -a Finder .` run in it would launch the package (conventions section 1, fail closed) | fixed | the opener follows the folder's links and checks the resolved path again before it runs `open` there; a spec plants a link to `Example.app` and sees nothing run; `bun run record folder-opener` taken again matched the stamped recording byte for byte |
