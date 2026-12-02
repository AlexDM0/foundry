# Lines from 1.B to 1.D

1.D owns `apps/forge/docs/reference/refusals.md` in stage 1. The record's validation adds no refusal code of its own: a
stored definition or board settings record that is not readable reaches a command as today's `malformed-pipeline`, its
sentence the problem's. The problem codes below are new; they reach a command inside that sentence, and in a draft
edit's refusal at its field where 1.D's check runs the edited definition through `PipelineFile.definitionReadingOf`.

| Problem code | When | Sentence |
| --- | --- | --- |
| `has-no-name` | a step's, gate's or prepare step's name is empty | `<record> has no name`, the record that holds `name` |
| `has-no-command` | a gate's or prepare step's command is empty | `<record> has no command`, the record that holds `command` |
| `under-one` | a re-review threshold is under one | `<field> is under one` |
| `reaches-no-domain` | a gate's or prepare step's network is on with no domain | `<field> reaches the network and names no domain` |
| `not-an-identifier` | a gate or prepare step id is not of its form | `<field> is not an identifier of the form gate-<number>` |
| `holds-an-identifier-twice` | two gates or prepare steps hold one id | `<field> holds the identifier "gate-1" twice` |
| `identifier-not-issued` | an id above the counters issued | `<field> is "gate-3", a number not issued yet; the counter is at 2` |
| `unknown-board-settings-key` | the board settings hold a key they do not know | `"<key>" is not a board settings key; the keys are ...` |
| `names-no-gate`, `names-twice` | a gate step places an unknown gate, or a gate twice | as today, naming the gate's id |

In `refusals.md`, the row of `malformed-pipeline` ("Repair or delete the file") follows the store of 1.C: a malformed
version file is set up again over the unreadable pipeline (1.A section 2), never repaired by hand.

The `gate` verbs' refusals `names-more-than-one-gate` and `names-more-than-one-prepare-step` are 1.D's (1.A section 8),
since names may now repeat.

A dialog marks the field of `has-no-name` at the record's `name` and of `has-no-command` at its `command`.

The Ticket step's dialog offers no model or effort in stage 1: no job runs the Ticket step's agent yet, and the product
owner keeps forge's fixed pair [179]. `save-agent-step` for `ticket` keeps the stored pair.

A prepare step a `gate prepare` verb or "Add a prepare step" creates does not reach the network (1.A section 5.3). An
install step needs its registry's domains named; until 1.E's runner reads the step's `network`, every prepare step
still runs with the whole network, so a board that names none sees no change in stage 1.
