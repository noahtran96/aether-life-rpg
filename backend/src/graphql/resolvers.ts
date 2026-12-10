import { PrismaClient } from "@prisma/client";
import { GraphQLError } from "graphql";

export interface GraphQLContext {
  prisma: PrismaClient;
  userId: string | null;
}

interface QuestsArgs {
  category?: "DAILY" | "MAIN" | "SIDE";
  completed?: boolean;
}

export const resolvers = {
  Query: {
    me: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      if (!ctx.userId) {
        throw new GraphQLError(
          "Unauthorized: Please provide a valid Bearer token",
          {
            extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
          },
        );
      }

      return ctx.prisma.user.findUnique({
        where: { id: ctx.userId },
        select: {
          id: true,
          username: true,
          email: true,
          level: true,
          currentXp: true,
          gold: true,
          createdAt: true,
        },
      });
    },

    quests: async (_parent: unknown, args: QuestsArgs, ctx: GraphQLContext) => {
      if (!ctx.userId) {
        throw new GraphQLError(
          "Unauthorized: Please provide a valid Bearer token",
          {
            extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
          },
        );
      }

      return ctx.prisma.quest.findMany({
        where: {
          userId: ctx.userId,
          ...(args.category ? { category: args.category } : {}),
          ...(typeof args.completed === "boolean"
            ? { completed: args.completed }
            : {}),
        },
        orderBy: { createdAt: "desc" },
      });
    },

    rewards: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      return ctx.prisma.reward.findMany({
        orderBy: { cost: "asc" },
      });
    },
  },

  User: {
    createdAt: (parent: { createdAt: Date | string }) =>
      parent.createdAt instanceof Date
        ? parent.createdAt.toISOString()
        : parent.createdAt,
  },

  Quest: {
    createdAt: (parent: { createdAt: Date | string }) =>
      parent.createdAt instanceof Date
        ? parent.createdAt.toISOString()
        : parent.createdAt,
  },
  Reward: {
    createdAt: (parent: { createdAt: Date | string }) =>
      parent.createdAt instanceof Date
        ? parent.createdAt.toISOString()
        : parent.createdAt,
  },
};
