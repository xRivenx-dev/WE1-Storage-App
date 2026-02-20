import path from "node:path";
import openapiTS, { astToString } from "openapi-typescript";
import app, { openApiConfig } from "../src/app";

/**
 * Converts Hono-style path parameters (:param) to OpenAPI-style ({param})
 * This is necessary because openapi-fetch expects {param} format for type inference
 */
function convertHonoPathsToOpenAPI(spec: Record<string, unknown>): Record<string, unknown> {
  const paths = spec.paths as Record<string, unknown>;
  if (!paths) return spec;

  const convertedPaths: Record<string, unknown> = {};

  for (const [pathKey, pathValue] of Object.entries(paths)) {
    // Convert :param to {param}
    const openApiPath = pathKey.replace(/:(\w+)/g, "{$1}");
    convertedPaths[openApiPath] = pathValue;
  }

  return {
    ...spec,
    paths: convertedPaths,
  };
}

async function generateApiClient(outputPath: string) {
  console.log("Generating OpenAPI TypeScript types...");

  // Get the OpenAPI spec from the Hono app
  const openApiSpec = app.getOpenAPI31Document(openApiConfig);

  // Convert Hono-style paths (:id) to OpenAPI-style ({id})
  const convertedSpec = convertHonoPathsToOpenAPI(openApiSpec as Record<string, unknown>);

  // Generate TypeScript AST nodes
  const ast = await openapiTS(convertedSpec as any);

  // Convert AST to string
  const output = astToString(ast);

  // Resolve the output path
  const resolvedPath = path.resolve(process.cwd(), outputPath);

  // Write the output file
  await Bun.write(resolvedPath, output);

  console.log(`API client types generated at ${resolvedPath}`);
}

// Parse command line arguments
const outputPath = process.argv[2];

if (!outputPath) {
  console.log("No output path defined");
  process.exit(1);
}
generateApiClient(outputPath).catch((error) => {
  console.error("Failed to generate API client types:", error);
  process.exit(1);
});
