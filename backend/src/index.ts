import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express4";
import authRoutes from "./routes/auth.routes";
import { authMiddleware, AuthRequest } from "./middlewares/auth.middleware";
import { typeDefs } from "./graphql/schema";
import { resolvers, GraphQLContext } from "./graphql/resolvers";

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret";

app.use(cors());
app.use(express.json());

// Root route
app.get("/", (_req: Request, res: Response) => {
  res.json({
    message: "Welcome to Aether Core API Server!",
    version: "1.0.0",
    endpoints: {
      health: "/api/health",
      auth: "/api/auth",
      quests: "/api/quests",
      rewards: "/api/rewards",
      graphql: "/graphql",
    },
  });
});

// Health check
app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    const userCount = await prisma.user.count();
    res.json({
      status: "ONLINE",
      system: "Aether Core API",
      database: "CONNECTED",
      activeHunters: userCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      message: "Database connection failed",
      error: String(error),
    });
  }
});

// Auth routes
app.use("/api/auth", authRoutes);

// Quests API (protected)
// Get quest list
app.get(
  "/api/quests",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const quests = await prisma.quest.findMany({
        where: { userId: req.user!.userId },
        orderBy: { createdAt: "desc" },
      });
      res.json(quests);
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  },
);

// Create new quest
app.post(
  "/api/quests",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, description, category, difficulty, xpReward, dueLabel } =
        req.body;
      const newQuest = await prisma.quest.create({
        data: {
          title,
          description,
          category: category || "DAILY",
          difficulty: difficulty || "E",
          xpReward: xpReward || 10,
          dueLabel,
          userId: req.user!.userId,
        },
      });
      res.status(201).json(newQuest);
    } catch (error) {
      res.status(400).json({ error: String(error) });
    }
  },
);

// Rewards API
// Get reward list
app.get("/api/rewards", async (_req: Request, res: Response) => {
  try {
    const rewards = await prisma.reward.findMany();
    res.json(rewards);
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

// Create new reward
app.post("/api/rewards", async (req: Request, res: Response) => {
  try {
    const { name, cost } = req.body;
    const newReward = await prisma.reward.create({
      data: { name, cost },
    });
    res.status(201).json(newReward);
  } catch (error) {
    res.status(400).json({ error: String(error) });
  }
});

// GraphQL BFF server
async function startServer() {
  const apolloServer = new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
  });

  await apolloServer.start();

  app.use(
    "/graphql",
    expressMiddleware(apolloServer, {
      context: async ({ req }): Promise<GraphQLContext> => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          return { prisma, userId: null };
        }

        const token = authHeader.split(" ")[1];
        try {
          const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
          return { prisma, userId: decoded.userId };
        } catch {
          return { prisma, userId: null };
        }
      },
    }),
  );

  app.listen(PORT, () => {
    console.log(`Aether Backend Server running on http://localhost:${PORT}`);
    console.log(`GraphQL BFF ready at http://localhost:${PORT}/graphql`);
  });
}

startServer();
