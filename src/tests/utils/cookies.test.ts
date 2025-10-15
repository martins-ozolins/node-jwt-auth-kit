import { describe, it, expect, vi, beforeEach } from "vitest";
import { Request, Response } from "express";
import {
  setRefreshCookie,
  clearRefreshCookie,
  getRefreshCookie,
} from "#utils/cookies.js";

describe("cookies utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("setRefreshCookie", () => {
    it("should set refresh token cookie with correct options", () => {
      const mockCookie = vi.fn();
      const res = {
        cookie: mockCookie,
      } as unknown as Response;

      const token = "test-refresh-token";
      setRefreshCookie(res, token);

      expect(mockCookie).toHaveBeenCalledWith("rt", token, {
        httpOnly: true,
        secure: false, // NODE_ENV is not production in test
        path: "/auth",
        maxAge: expect.any(Number),
      });
    });

    it("should calculate correct maxAge (30 days default)", () => {
      const mockCookie = vi.fn();
      const res = {
        cookie: mockCookie,
      } as unknown as Response;

      setRefreshCookie(res, "token");

      const expectedMs = 30 * 24 * 60 * 60 * 1000; // 30 days
      expect(mockCookie).toHaveBeenCalledWith("rt", "token", {
        httpOnly: true,
        secure: false,
        path: "/auth",
        maxAge: expectedMs,
      });
    });
  });

  describe("clearRefreshCookie", () => {
    it("should clear refresh token cookie with correct options", () => {
      const mockClearCookie = vi.fn();
      const res = {
        clearCookie: mockClearCookie,
      } as unknown as Response;

      clearRefreshCookie(res);

      expect(mockClearCookie).toHaveBeenCalledWith("rt", {
        path: "/auth",
        httpOnly: true,
        secure: false,
      });
    });
  });

  describe("getRefreshCookie", () => {
    it("should return token when present in cookies", () => {
      const req = {
        cookies: {
          rt: "test-token-value",
        },
      } as unknown as Request;

      const result = getRefreshCookie(req);

      expect(result).toBe("test-token-value");
    });

    it("should return null when cookies object is missing", () => {
      const req = {} as Request;

      const result = getRefreshCookie(req);

      expect(result).toBeNull();
    });

    it("should return null when rt cookie is not present", () => {
      const req = {
        cookies: {
          other: "value",
        },
      } as unknown as Request;

      const result = getRefreshCookie(req);

      expect(result).toBeNull();
    });

    it("should return null when rt cookie is empty string", () => {
      const req = {
        cookies: {
          rt: "",
        },
      } as unknown as Request;

      const result = getRefreshCookie(req);

      expect(result).toBeNull();
    });

    it("should return null when rt cookie is not a string", () => {
      const req = {
        cookies: {
          rt: 123,
        },
      } as unknown as Request;

      const result = getRefreshCookie(req);

      expect(result).toBeNull();
    });
  });
});
