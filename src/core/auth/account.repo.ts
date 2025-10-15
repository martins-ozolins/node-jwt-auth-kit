import { prisma } from "#config/prisma.js";
import type { Account, Prisma, User } from "@prisma/client";

export const AccountRepo = {
  /** Create a credentials account (store hash on Account; starts with email unverified). */
  createCredentialsLink(
    userId: string,
    passwordHash: string,
    emailVerified = false
  ): Promise<Account> {
    return prisma.account.create({
      data: {
        userId,
        provider: "credentials",
        providerAccountId: userId,
        passwordHash,
        emailVerified,
      },
    });
  },

  /** Create an OAuth account (Google, GitHub, etc.). */
  createOAuthLink(
    userId: string,
    provider: string,
    providerAccountId: string,
    profile?: Record<string, unknown>,
    emailVerified = true
  ): Promise<Account> {
    return prisma.account.create({
      data: {
        userId,
        provider,
        providerAccountId,
        // profile,
        emailVerified,
        passwordHash: null,
      },
    });
  },

  /** Find an account by provider + providerAccountId (no include). */
  findByProvider(
    provider: string,
    providerAccountId: string
  ): Promise<Account | null> {
    return prisma.account.findFirst({
      where: { provider, providerAccountId },
    });
  },

  /** Find a credentials Account by userId (do they already have password login?). */
  findCredentialsAccount(userId: string): Promise<Account | null> {
    return prisma.account.findFirst({
      where: { userId, provider: "credentials" },
    });
  },

  /** Find a credentials Account by email; include User (for tokenVersion etc.). */
  findCredentialsByEmail(
    email: string
  ): Promise<(Account & { user: User }) | null> {
    return prisma.account.findFirst({
      where: { provider: "credentials", user: { email: email.toLowerCase() } },
      include: { user: true },
    });
  },

  /** Mark the user's credentials account as verified (if it exists). */
  async verifyCredentialsForUser(userId: string): Promise<void> {
    const acc = await prisma.account.findFirst({
      where: { userId, provider: "credentials" },
      select: { id: true },
    });
    if (acc) {
      await prisma.account.update({
        where: { id: acc.id },
        data: { emailVerified: true },
      });
    }
  },

  /** Update credentials password hash for a user (if they have credentials account). */
  async updateCredentialsPassword(
    userId: string,
    newHash: string
  ): Promise<void> {
    const acc = await prisma.account.findFirst({
      where: { userId, provider: "credentials" },
      select: { id: true },
    });
    if (!acc) return;
    await prisma.account.update({
      where: { id: acc.id },
      data: { passwordHash: newHash },
    });
  },

  /** All linked accounts for a user (optional helper). */
  findAllByUser(userId: string): Promise<Account[]> {
    return prisma.account.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  /** Unlink specific provider account (composite unique assumed). */
  deleteLink(provider: string, providerAccountId: string): Promise<Account> {
    return prisma.account.delete({
      where: {
        provider_providerAccountId: { provider, providerAccountId },
      },
    });
  },

  updateAccount(id: string, data: Prisma.AccountUpdateInput): Promise<Account> {
    return prisma.account.update({
      where: { id },
      data,
    });
  },
};

export default AccountRepo;
