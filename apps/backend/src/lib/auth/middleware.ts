import { HTTPException } from "hono/http-exception";
import UserManager from "../../api/UserManager";
import { createMiddleware } from "../createApp";

export const adminOnlyMiddleware = createMiddleware(async (c, next) => {
  const userPayload = c.get("jwtPayload");
  if (!userPayload) {
    throw new HTTPException(401, { message: "Unauthorized" });
  }
  const user = await UserManager.getUserFromId(userPayload.id);
  if (!user || user.role !== "ADMIN") {
    throw new HTTPException(403, { message: "Forbidden" });
  }
  return next();
});
