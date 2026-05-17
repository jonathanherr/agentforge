# Security Specification for AgentForge

## Data Invariants
1. A user can only edit their own profile.
2. An agent's `creatorId` must match the authenticated user during creation and remains immutable.
3. Users can only read public agents or agents they created.
4. Users can only read conversations and messages where they are the `userId`.
5. System prompts are private and should not be readable by anyone except the creator or someone who has purchased the agent (though for simplicity in this MVP, we might keep it accessible to users who own it).
6. Transitions (purchases) must be atomic if we had Cloud Functions, but for client-side only, we will enforce basic integrity.

## The Dirty Dozen Payloads (Rejection Tests)
1. **Identity Spoofing**: Creating an agent with someone else's `creatorId`.
2. **Shadow Field Injection**: Adding `isAdmin: true` to a user profile update.
3. **Prompt Theft**: Attempting to read `systemPrompt` of a private agent owned by another user.
4. **Chat Hijacking**: Reading someone else's conversation messages.
5. **Price Manipulation**: Updating an agent's price to 0 by a non-owner.
6. **Self-Rating inflation**: (Not fully preventable without complex logic, but we can restrict state).
7. **Bypassing Purchase**: Creating a conversation for a paid agent without a purchase record.
8. **Orphaned Message**: Creating a message in a conversation the user doesn't own.
9. **Junk ID Poisoning**: Using a 1MB string as a document ID.
10. **Immutable field update**: Changing `createdAt` on an agent.
11. **Unauthorized Deletion**: Deleting someone else's agent.
12. **System Prompt Overwrite**: Non-owner trying to update an agent's prompt.

## Implementation Details
- `isValidUser(data)`: Enforces `balance`, `role`, `email`, `displayName`.
- `isValidAgent(data)`: Enforces `creatorId`, `name`, `systemPrompt`, `price`.
- `isValidConversation(data)`: Enforces `userId`, `agentId`.
- `isValidMessage(data)`: Enforces `role`, `content`, `timestamp`.
- `isValidPurchase(data)`: Enforces `buyerId`, `sellerId`, `agentId`, `price`.
