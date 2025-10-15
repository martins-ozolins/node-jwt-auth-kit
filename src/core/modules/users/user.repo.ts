import { prisma } from "#config/prisma.js";
import type { Prisma, User } from "@prisma/client";

export const UserRepo = {
  /**
   * Find a user by their unique email address.
   */
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  },

  /**
   * Find a user by their unique ID.
   */
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  /**
   * Create a new user (identity only, no credentials).
   * Credentials are managed separately in the Account model.
   */
  async createUser(email: string): Promise<User> {
    return prisma.user.create({
      data: {
        email: email.toLowerCase(),
      },
    });
  },

  /**
   * Update user fields (generic).
   * Note: passwordHash is no longer on User - use AccountRepo for credentials.
   */
  async updateUser(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return prisma.user.update({
      where: { id },
      data,
    });
  },

  /**
   * Bump token version (for global logout / token invalidation).
   */
  async bumpTokenVersion(userId: string): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  },

  /**
   * Delete a user by ID.
   * (Usually not exposed publicly, but handy for cleanup/testing)
   */
  async deleteById(id: string): Promise<User> {
    return prisma.user.delete({
      where: { id },
    });
  },

  /**
   * Optional: Get all users (use pagination or filters in real apps).
   */
  async findAll(): Promise<User[]> {
    return prisma.user.findMany({
      orderBy: { createdAt: "desc" },
    });
  },
};

export default UserRepo;
