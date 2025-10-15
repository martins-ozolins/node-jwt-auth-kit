import { Router } from "express";
import { googleVerify } from "./auth.google.controller.js";

const router = Router();
router.post("/google/verify", googleVerify);
export default router;
