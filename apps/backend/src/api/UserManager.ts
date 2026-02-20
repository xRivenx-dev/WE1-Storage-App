import { add } from "date-fns";
import { and, eq, isNull } from "drizzle-orm";
import { decode } from "hono/jwt";
import { signAccessToken, signRefreshToken, tokenLifeTime, type UserPayload } from "../lib/auth";
import { isErrorOfType } from "../lib/utils";
import { db } from "../db";
import { isUniqueConstraintError, Schema, type OAuthAccount, type OAuthProvider, type User } from "@storage/database";
import { Logger } from "../lib/Logger";
import { createAuditLogEntry } from "../lib/monitoring/audit";

const logger = new Logger("UserManager");

enum LoginErrorCodes {
  Default,
  PasswordIncorrect,
}
export class LoginError extends Error {
  override message: string = "Missing password.";
  public static codes = LoginErrorCodes;
  code: LoginErrorCodes = LoginErrorCodes.Default;

  constructor(message?: string, code?: LoginErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, LoginError);
}

enum UserCreateErrorCodes {
  Default,
  AlreadyExists,
}
export class UserCreateError extends Error {
  override message: string = "Could not create user.";
  public static codes = UserCreateErrorCodes;
  code: UserCreateErrorCodes = UserCreateErrorCodes.Default;

  constructor(message?: string, code?: UserCreateErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, UserCreateError);
}

async function logUserOn(email: string, password: string, userAgent?: string): Promise<{ accessToken: string; refreshToken: string } | LoginError> {
  const [user] = await db
    .select()
    .from(Schema.users)
    .where(and(eq(Schema.users.email, email)));

  if (!user) {
    return new LoginError();
  }

  const passwordCorrect = await verifyPassword(password, user.password);
  if (!passwordCorrect) {
    return new LoginError("Password incorrect", LoginError.codes.PasswordIncorrect);
  }

  const userPayload = { id: user.id, email: user.email };
  const accessToken = await signAccessToken(userPayload);
  const refreshToken = await signRefreshToken(userPayload);

  const expiresAt = add(new Date(), { days: 7 });

  const [token] = await db
    .insert(Schema.refreshTokens)
    .values({
      userId: user.id,
      token: refreshToken,
      expiresAt: expiresAt,
      userAgent: userAgent,
    })
    .returning();

  if (token) {
    createAuditLogEntry({
      action: "CREATE",
      userId: user.id,
      recordId: token.id,
      tableName: "tokens",
      newValue: "User logged in",
    });
  }

  return { accessToken, refreshToken };
}

async function logUserOut(token: string) {
  const [oldToken] = await db.select().from(Schema.refreshTokens).where(eq(Schema.refreshTokens.token, token));
  if (oldToken) {
    createAuditLogEntry({
      action: "DELETE",
      userId: oldToken.userId,
      recordId: oldToken.id,
      tableName: "tokens",
      oldValue: oldToken,
    });
  }
  await db.delete(Schema.refreshTokens).where(eq(Schema.refreshTokens.token, token));
}

async function logAllUserOut(userId: User["id"]) {
  const oldTokens = await db.select().from(Schema.refreshTokens).where(eq(Schema.refreshTokens.userId, userId));

  await db.delete(Schema.refreshTokens).where(eq(Schema.refreshTokens.userId, userId));

  for (const oldToken of oldTokens) {
    createAuditLogEntry({
      action: "DELETE",
      userId: oldToken.userId,
      recordId: oldToken.id,
      tableName: "tokens",
      oldValue: oldToken,
    });
  }
}

async function refreshAccessToken(oldToken: string, userAgent?: string) {
  let decoded: ReturnType<typeof decode> | null = null;
  try {
    decoded = decode(oldToken);
  } catch (error) {
    if (error) return null;
  }

  if (!decoded) {
    return null;
  }

  const payload = decoded.payload as UserPayload;

  const [tokenRecord] = await db
    .select()
    .from(Schema.refreshTokens)
    .where(and(eq(Schema.refreshTokens.userId, payload.id), eq(Schema.refreshTokens.token, oldToken)));

  if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
    if (payload.id) {
      await db.delete(Schema.refreshTokens).where(eq(Schema.refreshTokens.userId, payload.id));
    }
    return null;
  }

  await db.delete(Schema.refreshTokens).where(eq(Schema.refreshTokens.id, tokenRecord.id));
  createAuditLogEntry({
    action: "DELETE",
    userId: tokenRecord.userId,
    recordId: tokenRecord.id,
    tableName: "tokens",
    oldValue: tokenRecord,
  });

  const user = await db.query.users.findFirst({ where: eq(Schema.users.id, payload.id) });
  if (!user) return null;

  const userPayload = { id: user.id, email: user.email };
  const newAccessToken = await signAccessToken(userPayload);
  const newRefreshToken = await signRefreshToken(userPayload);

  const [newToken] = await db
    .insert(Schema.refreshTokens)
    .values({
      userId: user.id,
      token: newRefreshToken,
      expiresAt: add(new Date(), tokenLifeTime.refreshToken),
      userAgent: userAgent,
    })
    .returning();

  if (newToken) {
    createAuditLogEntry({
      action: "CREATE",
      userId: newToken.userId,
      recordId: newToken.id,
      tableName: "tokens",
      newValue: newToken,
    });
  }

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

async function getUserFromId(userId: User["id"]): Promise<User | undefined> {
  const [user] = await db.select().from(Schema.users).where(eq(Schema.users.id, userId));
  return user;
}

async function getUserFromEmail(email: User["email"]): Promise<User | undefined> {
  const [user] = await db.select().from(Schema.users).where(eq(Schema.users.email, email));
  return user;
}

async function getUserFromProps(props: Partial<User>): Promise<User | undefined> {
  if (Object.keys(props).length === 0) {
    return undefined;
  }

  const conditions = Object.entries(props).map(([key, value]) => {
    const column = Schema.users[key as keyof typeof Schema.users._.columns];
    if (value === null) {
      return isNull(column);
    } else {
      return eq(column, value);
    }
  });

  const [user] = await db
    .select()
    .from(Schema.users)
    .where(and(...conditions));

  return user;
}

async function createUser({
  email,
  name,
  password,
  role,
}: Pick<User, "email" | "name" | "password"> & { role?: User["role"] }): Promise<UserCreateError | true> {
  const hashedPassword = await hashPassword(password);

  try {
    const insertedUsers = await db.insert(Schema.users).values({ email, name, password: hashedPassword, role }).returning();

    if (insertedUsers.length !== 1) {
      return new UserCreateError();
    }
    const newUser = insertedUsers[0];
    if (newUser) {
      createAuditLogEntry({
        action: "CREATE",
        userId: newUser.id,
        recordId: newUser.id,
        tableName: "users",
        newValue: clean(newUser),
      });
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new UserCreateError("User already exists!", UserCreateError.codes.AlreadyExists);
    }

    return new UserCreateError("Error when creating user.");
  }

  return true;
}

function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, {
    algorithm: "argon2id",
  });
}

function verifyPassword(password: string, hash: string): Promise<boolean> {
  return Bun.password.verify(password, hash);
}

function clean(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    lowStockNotify: user.lowStockNotify,
    emailNotify: user.emailNotify,
  } satisfies Partial<User>;
}

async function findUserByOAuth(provider: OAuthProvider, providerId: string): Promise<User | undefined> {
  const result = await db
    .select({ user: Schema.users })
    .from(Schema.oauthAccounts)
    .innerJoin(Schema.users, eq(Schema.oauthAccounts.userId, Schema.users.id))
    .where(and(eq(Schema.oauthAccounts.provider, provider), eq(Schema.oauthAccounts.providerId, providerId)));

  return result[0]?.user;
}

async function getOAuthAccountsForUser(userId: User["id"]): Promise<OAuthAccount[]> {
  return db.select().from(Schema.oauthAccounts).where(eq(Schema.oauthAccounts.userId, userId));
}

async function linkOAuthAccount(userId: User["id"], provider: OAuthProvider, providerId: string): Promise<boolean> {
  try {
    const [inserted] = await db.insert(Schema.oauthAccounts).values({ userId, provider, providerId }).returning();

    if (inserted) {
      createAuditLogEntry({
        action: "CREATE",
        userId,
        recordId: inserted.id,
        tableName: "oauth-accounts",
        newValue: { provider, providerId },
      });
    }

    return true;
  } catch (error) {
    logger.error("Failed to link OAuth account:", error);
    return false;
  }
}

async function unlinkOAuthAccount(userId: User["id"], provider: OAuthProvider): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(Schema.oauthAccounts)
    .where(and(eq(Schema.oauthAccounts.userId, userId), eq(Schema.oauthAccounts.provider, provider)));

  if (!existing) {
    return false;
  }

  await db.delete(Schema.oauthAccounts).where(and(eq(Schema.oauthAccounts.userId, userId), eq(Schema.oauthAccounts.provider, provider)));

  createAuditLogEntry({
    action: "DELETE",
    userId,
    recordId: existing.id,
    tableName: "oauth-accounts",
    oldValue: { provider, providerId: existing.providerId },
  });

  return true;
}

enum OAuthUserCreateErrorCodes {
  Default,
  EmailExists,
  LinkFailed,
}

export class OAuthUserCreateError extends Error {
  override message: string = "Could not create OAuth user.";
  public static codes = OAuthUserCreateErrorCodes;
  code: OAuthUserCreateErrorCodes = OAuthUserCreateErrorCodes.Default;

  constructor(message?: string, code?: OAuthUserCreateErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, OAuthUserCreateError);
}

async function createUserFromOAuth(name: string, email: string, provider: OAuthProvider, providerId: string): Promise<User | OAuthUserCreateError> {
  const existingUser = await getUserFromEmail(email);
  if (existingUser) {
    return new OAuthUserCreateError("A user with this email already exists.", OAuthUserCreateError.codes.EmailExists);
  }

  const randomPassword = crypto.randomUUID();
  const hashedPassword = await hashPassword(randomPassword);

  try {
    const [newUser] = await db.insert(Schema.users).values({ email, name, password: hashedPassword, role: "USER" }).returning();

    if (!newUser) {
      return new OAuthUserCreateError("Failed to create user.");
    }

    createAuditLogEntry({
      action: "CREATE",
      userId: newUser.id,
      recordId: newUser.id,
      tableName: "users",
      newValue: clean(newUser),
    });

    const linked = await linkOAuthAccount(newUser.id, provider, providerId);
    if (!linked) {
      await db.delete(Schema.users).where(eq(Schema.users.id, newUser.id));
      return new OAuthUserCreateError("Failed to link OAuth account.", OAuthUserCreateError.codes.LinkFailed);
    }

    return newUser;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new OAuthUserCreateError("A user with this email already exists.", OAuthUserCreateError.codes.EmailExists);
    }
    return new OAuthUserCreateError("Error when creating OAuth user.");
  }
}

async function issueTokensForUser(user: User, userAgent?: string): Promise<{ accessToken: string; refreshToken: string }> {
  const userPayload = { id: user.id, email: user.email };
  const accessToken = await signAccessToken(userPayload);
  const refreshToken = await signRefreshToken(userPayload);

  const expiresAt = add(new Date(), { days: 7 });

  const [token] = await db
    .insert(Schema.refreshTokens)
    .values({
      userId: user.id,
      token: refreshToken,
      expiresAt: expiresAt,
      userAgent: userAgent,
    })
    .returning();

  if (token) {
    createAuditLogEntry({
      action: "CREATE",
      userId: user.id,
      recordId: token.id,
      tableName: "tokens",
      newValue: "OAuth login",
    });
  }

  return { accessToken, refreshToken };
}

export default {
  clean,
  createUser,
  logUserOn,
  logUserOut,
  logAllUserOut,
  hashPassword,
  verifyPassword,
  getUserFromId,
  getUserFromEmail,
  refreshAccessToken,
  getUserFromProps,
  findUserByOAuth,
  getOAuthAccountsForUser,
  linkOAuthAccount,
  unlinkOAuthAccount,
  createUserFromOAuth,
  issueTokensForUser,
};
