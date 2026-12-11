# Lines from L-S to L-F

Paths are from `apps/gaia/`.

1. **`page/board/shared/BoardClock.ts`, the file's docblock.** It says what the board clock gives "is only shown, never compared to
   decide anything", and lists its readers as the Agents view, the header's activity strip, live elapsed times and passing marks. Since
   L-S, `page/board/views/ticket-artifacts/ArtifactFrame.tsx` also reads it: `after` times the grace in which the artifact frame's load
   witness must answer, and its end takes the frame down. That is a timeout, which the conventions allow a clock (section 8), but the
   docblock no longer holds. It should name the artifact frame's grace among its readers and say that a timer may end a wait, while `now`
   is only shown. If L-F has closed when this line is read, L-G takes it.
