export const typeDefs = `#graphql
  enum QuestCategory {
    DAILY
    MAIN
    SIDE
  }

  enum QuestDifficulty {
    E
    D
    C
    B
    A
    S
  }

  type User {
    id: ID!
    username: String!
    email: String!
    level: Int!
    currentXp: Int!
    gold: Int!
    createdAt: String!
  }

  type Quest {
    id: ID!
    title: String!
    description: String
    category: QuestCategory!
    difficulty: QuestDifficulty!
    xpReward: Int!
    completed: Boolean!
    dueLabel: String
    userId: String!
    createdAt: String!
  }

  type Reward {
    id: ID!
    name: String!
    cost: Int!
    createdAt: String!
  }

  type Query {
    me: User
    quests(category: QuestCategory, completed: Boolean): [Quest!]!
    rewards: [Reward!]!
  }
`;
