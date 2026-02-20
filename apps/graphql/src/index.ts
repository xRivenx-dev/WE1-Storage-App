import { createSchema, createYoga } from "graphql-yoga";
import { verify } from "hono/jwt";
import type { GraphQLContext } from "./context";
import { runMigrations } from "./db";
import { env, isDevelopment, printEnvStatus, securityConfig } from "./lib/config/env";
import { resolvers } from "./resolvers";
import { typeDefs } from "./schema";

printEnvStatus();

await runMigrations();

const schema = createSchema({
  typeDefs,
  resolvers,
});

const yoga = createYoga<GraphQLContext>({
  schema,
  graphqlEndpoint: "/graphql",
  graphiql: isDevelopment(),
  cors: {
    origin: env.FRONTEND_URL.split(",").map((url: string) => url.trim()),
    credentials: true,
  },
  context: async ({ request }): Promise<GraphQLContext> => {
    const authHeader = request.headers.get("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return { user: null };
    }

    const token = authHeader.slice(7);

    try {
      const payload = await verify(token, securityConfig.jwtSecret);
      return {
        user: {
          id: payload["id"] as number,
          email: payload["email"] as string,
        },
      };
    } catch {
      return { user: null };
    }
  },
});

const port = Number(Bun.env["GRAPHQL_PORT"] ?? 4000);

const server = Bun.serve({
  port,
  fetch: (req: Request) => yoga.fetch(req),
  reusePort: isDevelopment(),
});

console.info(`GraphQL server is running at ${server.url}graphql`);

process.on("SIGINT", () => {
  console.log("\nReceived SIGINT, shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\nReceived SIGTERM, shutting down...");
  process.exit(0);
});
