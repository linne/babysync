import type { Express } from "express";
import { isAuthenticated } from "../auth/authService";
import { family } from "../access";
import { getUploadUrl } from "../storage/supabaseStorage";

export function registerUploadRoutes(app: Express) {
  app.post(
    "/api/uploads/request-url",
    isAuthenticated,
    async (req: any, res) => {
      const { contentType, size, purpose, householdId } = req.body;
      const scope =
        purpose === "profile"
          ? req.user.id
          : (await family(req.user.id, householdId, "write")).id;
      res.json(await getUploadUrl(scope, req.user.id, contentType, size));
    },
  );
}
