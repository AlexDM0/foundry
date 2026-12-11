/**
 * The one list of the file agents' roles: exactly the four roles a file's session runs as are document agent roles, and a job is a document
 * agent only when its kind is one too, so the Bouncer and the board read the same list.
 */
import { describe, expect, test } from 'bun:test';

import type { JobRole }         from '../@types/Job.ts';
import { JOB_ROLES }            from '../constants/JobStates.ts';
import { DocumentAgentJobUtil } from './DocumentAgentJobUtil.ts';

const FILE_AGENT_ROLES: JobRole[] = ['spec-agent', 'plan-agent', 'ticket-writer', 'editing-agent'];

describe('roleIsADocumentAgentRole', () => {
  test.each(FILE_AGENT_ROLES)('the role %s is a document agent role', (role) => {
    expect(DocumentAgentJobUtil.roleIsADocumentAgentRole(role)).toBe(true);
  });

  test('every other role, and no role, is not', () => {
    const otherRoles = JOB_ROLES.filter((role) => !FILE_AGENT_ROLES.includes(role));
    expect(otherRoles.length).toBeGreaterThan(0);
    for (const role of otherRoles) expect(DocumentAgentJobUtil.roleIsADocumentAgentRole(role), role).toBe(false);
    expect(DocumentAgentJobUtil.roleIsADocumentAgentRole(null)).toBe(false);
  });
});

describe('agentRoleOf', () => {
  test('a document agent job answers its role; a job of another kind with the same role, or another role, answers none', () => {
    expect(DocumentAgentJobUtil.agentRoleOf({ kind: 'document-agent', role: 'editing-agent' })).toBe('editing-agent');
    expect(DocumentAgentJobUtil.agentRoleOf({ kind: 'build', role: 'editing-agent' })).toBeNull();
    expect(DocumentAgentJobUtil.agentRoleOf({ kind: 'document-agent', role: 'builder' })).toBeNull();
  });
});
