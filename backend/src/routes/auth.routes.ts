import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { authMiddleware, AuthRequest } from "../middlewares/auth.middleware";

const router = Router();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret";

// Register an account (POST /api/auth/register)
router.post("/register", async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    // Basic input validation
    if (!username || !email || !password) {
      res
        .status(400)
        .json({ error: "Username, email, and password are required." });
      return;
    }
    if (password.length < 6) {
      res
        .status(400)
        .json({ error: "Password must be at least 6 characters long." });
      return;
    }

    // Check email/username duplicate
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existingUser) {
      res
        .status(409)
        .json({ error: "Email or username is already registered." });
      return;
    }

    // Hash password (salt rounds = 10)
    const passwordHash = await bcrypt.hash(password, 10);

    // Save the new user to DB
    const newUser = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
      },
    });

    // Generate JWT token (expires after 7 days)
    const token = jwt.sign(
      { userId: newUser.id, email: newUser.email },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Return user and token (without passwordHash)
    const { passwordHash: _, ...userWithoutPassword } = newUser;
    res.status(201).json({
      message: "Hunter registered successfully",
      token,
      user: userWithoutPassword,
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Internal server error during registration." });
  }
});

// Login (POST /api/auth/login)
router.post("/login", async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }

    // Find user by email
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Generate JWT token
    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: "7d",
    });

    const { passwordHash: _, ...userWithoutPassword } = user;
    res.json({
      message: "Login successful",
      token,
      user: userWithoutPassword,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error during login." });
  }
});

// Get current session info (GET /api/auth/me)
router.get(
  "/me",
  authMiddleware,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const user = await prisma.user.findUnique({
        where: { id: userId },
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

      if (!user) {
        res.status(404).json({ error: "User not found." });
        return;
      }

      res.json({ user });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user session." });
    }
  },
);

export default router;
