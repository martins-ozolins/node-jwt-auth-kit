import { describe, it, expect } from "vitest";
import {
  createSha256Hash,
  hashPassword,
  verifyPassword,
  createNewUUID,
} from "#utils/crypto.js";

describe("crypto utilities", () => {
  describe("createSha256Hash", () => {
    it("should create a consistent SHA256 hash for the same input", () => {
      const input = "test-string";
      const hash1 = createSha256Hash(input);
      const hash2 = createSha256Hash(input);

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    });

    it("should create different hashes for different inputs", () => {
      const hash1 = createSha256Hash("input1");
      const hash2 = createSha256Hash("input2");

      expect(hash1).not.toBe(hash2);
    });

    it("should handle empty strings", () => {
      const hash = createSha256Hash("");

      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("should create expected hash for known input", () => {
      // SHA256 of "hello" is known
      const hash = createSha256Hash("hello");
      const expectedHash =
        "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";

      expect(hash).toBe(expectedHash);
    });
  });

  describe("hashPassword", () => {
    it("should hash a password", async () => {
      const password = "mySecurePassword123";
      const hash = await hashPassword(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe("string");
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(0);
    });

    it("should create different hashes for the same password (due to salt)", async () => {
      const password = "samePassword";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it("should hash different passwords differently", async () => {
      const hash1 = await hashPassword("password1");
      const hash2 = await hashPassword("password2");

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("verifyPassword", () => {
    it("should verify correct password", async () => {
      const password = "testPassword123";
      const hash = await hashPassword(password);

      const result = await verifyPassword(password, hash);

      expect(result).toBe(true);
    });

    it("should reject incorrect password", async () => {
      const password = "correctPassword";
      const wrongPassword = "wrongPassword";
      const hash = await hashPassword(password);

      const result = await verifyPassword(wrongPassword, hash);

      expect(result).toBe(false);
    });

    it("should reject empty password against valid hash", async () => {
      const hash = await hashPassword("validPassword");

      const result = await verifyPassword("", hash);

      expect(result).toBe(false);
    });

    it("should reject empty hash against valid password", async () => {
      const result = await verifyPassword("123", "");

      expect(result).toBe(false);
    });
  });

  describe("createNewUUID", () => {
    it("should create a valid UUID v4", () => {
      const uuid = createNewUUID();

      // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(uuid).toMatch(uuidRegex);
    });

    it("should create unique UUIDs", () => {
      const uuid1 = createNewUUID();
      const uuid2 = createNewUUID();
      const uuid3 = createNewUUID();

      expect(uuid1).not.toBe(uuid2);
      expect(uuid2).not.toBe(uuid3);
      expect(uuid1).not.toBe(uuid3);
    });

    it("should always include version 4 identifier", () => {
      const uuid = createNewUUID();
      const parts = uuid.split("-");

      // The third part should start with '4' for UUID v4
      expect(parts[2][0]).toBe("4");
    });
  });
});
