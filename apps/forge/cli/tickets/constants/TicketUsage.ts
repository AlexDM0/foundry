import { PRODUCT_NAMES } from '../../../src/shared/constants/ProductNames.ts';

export const TICKET_USAGE = [
  'add "<title>" --type ticket|bug|research [--priority low|normal|high] [--size XS|S|M|L|XL|XXL] [--model <m>] [--effort <e>] '
  + '[--track <key> | --new-track <key> --track-title "<title>" [--track-kind normal|proto] [--track-reason <text>]] '
  + '[--depends-on <ids>] [--epic <keys>] [--network <domains>] [--introduced-by <id>] [--found-in-review <id>] [--body <markdown> | --body-file <path|->] '
  + '[--at <when>]',
  'list [--status <s>] [--priority <p>] [--json]',
  'show <id> [--json]',
  'edit <id> [--title "<title>"] [--request <markdown> | --request-file <path|->] [--at <when>] [--json]',
  'abandon <id> [--branch <b>] [--commit <sha>] [--reason <text>] [--tokens <n>] [--at <when>]',
  'reopen <id> [--branch <b>] [--reason <text>] [--tokens <n>] [--at <when>]',
  'deliver <id> --by-hand [--branch <b>] [--commit <sha>] [--at <when>]',
  'rereview <id> --start-review [--owner <who>] [--note <text>] [--at <when>]',
  'ready <id> [<id>...] [--at <when>] [--json]',
  'unready <id> [--at <when>] [--json]',
  'submit <id> [<id>...] [--at <when>] [--json]',
  'park <id> [--incident <I>] -- <reason> [--at <when>] [--json]',
  'rerun-hook|move-past-hook|accept-red <id> <hook-id> --reason <text> [--at <when>] [--json]',
  'move-past-approval <id> --reason <text> [--at <when>] [--json]',
  'sign-off <id> [<file>...] [--code] | --all [--at <when>] [--json]',
  'rereview <id> [--at <when>]',
  'status <id> <status> [...same options]',
  'link <ticketId> <taskId> [--force]',
  'depends <id> [<id>...] | --add <ids> | --remove <ids> [--json]',
  'epic <id> [<key>...] | --add <keys> | --remove <keys> [--at <when>] [--json]',
  'introduced-by <id> [<cause id>] [--at <when>] [--json]',
  'priority <id> low|normal|high [--at <when>]',
  'size <id> XS|S|M|L|XL|XXL [--at <when>]',
  'network <id> <domain>... | --clear [--at <when>] [--json]',
  'track <id> [<id>...] --main-line | --on <key> | --new <key> --title "<title>" [--kind normal|proto] [--reason <text>] [--at <when>] [--json]',
  'agent <id> [--model <m>] [--effort <e>] [--at <when>]',
  'hold <id> [--reason <text>] [--at <when>]',
  'unhold <id> [--at <when>]',
].map((usage) => `${PRODUCT_NAMES.PROGRAM} ticket ${usage}`).join('\n         ');
