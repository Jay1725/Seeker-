/**
 * Security Rules Specification & Dirty Dozen Verification Matrix
 * Documents the 12 adversarial payloads that firestore.rules must reject with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Write',
    targetPath: '/resumes/res_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: { ownerId: 'user_a', title: 'CV', templateId: 'classic-professional', status: 'draft' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Owner Spoofing on Create',
    targetPath: '/resumes/res_2',
    operation: 'create',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { ownerId: 'victim_uid', title: 'Spoofed CV', templateId: 'minimalist', status: 'draft' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on User Profile',
    targetPath: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_a', displayName: 'Ada', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path ID Poisoning',
    targetPath: `/resumes/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', title: 'CV' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client-Forged Timestamp on Create',
    targetPath: '/resumes/res_5',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', title: 'CV', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-User Resume Read',
    targetPath: '/resumes/victim_resume',
    operation: 'get',
    auth: { uid: 'attacker_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-User Private PII Read',
    targetPath: '/users/victim_uid/private/info',
    operation: 'get',
    auth: { uid: 'attacker_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unscoped Collection List',
    targetPath: '/resumes',
    operation: 'list',
    auth: { uid: 'attacker_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Owner Transfer on Update',
    targetPath: '/resumes/res_9',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_b' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal Conversation State Mutation',
    targetPath: '/conversations/completed_conv_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { title: 'Reopened illegally', status: 'in_progress' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Job Analysis Referencing Foreign Resume',
    targetPath: '/jobAnalyses/analysis_11',
    operation: 'create',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { ownerId: 'attacker_uid', resumeId: 'victim_resume' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Oversized Title Value Poisoning',
    targetPath: '/resumes/res_12',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', title: 'x'.repeat(500) },
    expectedResult: 'PERMISSION_DENIED',
  },
];
