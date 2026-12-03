# Seeker Phase 2 Security Specification

## 1. Data Invariants
1. **Verified Identity Gate**: No user may read or write `users`, `users/*/private`, `resumes`, `conversations`, `conversations/*/messages`, or `jobAnalyses` without a valid Firebase Auth session where `request.auth.token.email_verified == true`.
2. **Strict Ownership**: Every document in `resumes`, `conversations`, `messages`, and `jobAnalyses` carries an immutable `ownerId` matching `request.auth.uid`.
3. **PII Isolation**: User email addresses are stored exclusively inside `users/{userId}/private/info` and are readable and writable only by `userId == request.auth.uid`.
4. **Master Gate & Parent Integrity**: Subcollection messages under `conversations/{conversationId}/messages/{messageId}` require parent ownership (`get(.../conversations/{conversationId}).data.ownerId == request.auth.uid`). Job match analyses require an existing resume owned by `request.auth.uid`.
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time` on creation, `createdAt` and `ownerId`/`uid` are immutable on update, and `updatedAt` must equal `request.time` on update.
6. **Terminal State Locking**: Once a conversation reaches `status == 'completed'`, subsequent updates to that conversation are blocked.
7. **Zero-Trust Query Enforcement**: Every `allow list` rule validates `resource.data.ownerId == request.auth.uid` directly without relying on client-side filtering or `get()` calls.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Unverified Email Write**: Creating a resume while `email_verified == false`.
2. **Owner Spoofing on Create**: Creating a resume with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
3. **Shadow Field Injection**: Creating a user profile with an unexpected `"isAdmin": true` or `"role": "admin"` field.
4. **Path ID Poisoning**: Creating a resume at `/resumes/../../etc/passwd` or a 1,500-character document ID.
5. **Immutable Timestamp Backdating**: Creating a resume with a forged past `createdAt` instead of `request.time`.
6. **Cross-User Resume Read**: Reading `/resumes/{victimResumeId}` while signed in as a different verified user.
7. **Cross-User PII Read**: Reading `/users/{victimUid}/private/info` as another verified user.
8. **Unscoped Collection List**: Listing `/resumes` without filtering by `ownerId == request.auth.uid`.
9. **Owner Transfer on Update**: Updating a resume's `ownerId` field to another user's UID.
10. **Terminal Conversation Tampering**: Updating a conversation whose `existing().status == 'completed'`.
11. **Orphaned Job Analysis**: Creating a `jobAnalyses` document referencing a non-existent or another user's `resumeId`.
12. **Value Poisoning / Oversized Payload**: Writing a `title` exceeding 140 characters or a `content` string exceeding 16,000 characters.
