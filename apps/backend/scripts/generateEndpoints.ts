import path from "node:path";
import {
  isReferenceObject,
  type ComponentsObject,
  type HeaderObject,
  type HeadersObject,
  type OpenAPIObject,
  type OperationObject,
  type ParameterObject,
  type PathItemObject,
  type ReferenceObject,
  type RequestBodyObject,
  type ResponseObject,
  type SchemaObject,
  type SecuritySchemeObject,
} from "openapi3-ts/oas31";
import * as md from "ts-markdown-builder";
import app, { openApiConfig } from "../src/app";

// #region Helper Functions

function ensurePrefix(str: string, prefix = "/"): string {
  return str.startsWith(prefix) ? str : prefix + str;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase().concat(str.substring(1));
}

function jsonCode(text: string): string {
  return `<pre>${text}</pre>`;
}

function transformIfExists<T, V extends any | undefined | null>(value: V, transformer: (val: NonNullable<V>) => T, defaultValue: T): T {
  if (value == null || (Array.isArray(value) && value.length <= 0)) return defaultValue;
  return transformer(value);
}

// #endregion

// #region Type Definitions

type Route = {
  uri: string;
  method: string;
  securities: string[];
  description: string;
  request: {
    json: SchemaObject | ReferenceObject | undefined;
    headers: string[];
  };
  responses: {
    code: string;
    description: string;
    headers: string[];
    content: {
      json: SchemaObject | ReferenceObject | undefined;
    };
  }[];
};

// #endregion

const tableHeaders = ["Method", "URI", "Description", "Request", "Response"];

function resolveComponentRef<T>(ref: string | undefined, components: ComponentsObject): T | undefined {
  if (!ref || !ref.startsWith("#/components/")) {
    return undefined;
  }
  const [, , componentType, componentName] = ref.split("/");
  if (!componentType || !componentName) {
    return undefined;
  }
  const category = components[componentType as keyof ComponentsObject] as Record<string, any>;
  return category?.[componentName];
}

function componentSchemaToJson(schema: SchemaObject | ReferenceObject | undefined, components: ComponentsObject): any {
  if (!schema) {
    return undefined;
  }
  if (("$ref" in schema && schema.$ref) || isReferenceObject(schema)) {
    return componentSchemaToJson(resolveComponentRef<SchemaObject>(schema.$ref, components), components);
  }
  if (schema.example) {
    return schema.example;
  }
  switch (schema.type) {
    case "object": {
      const json: Record<string, any> = {};
      if (schema.properties) {
        for (const key in schema.properties) {
          json[key] = componentSchemaToJson(schema.properties[key], components);
        }
      }
      return json;
    }
    case "array":
      return schema.items ? [componentSchemaToJson(schema.items, components)] : [];
    case "string":
      return "";
    case "number":
    case "integer":
      return 0;
    case "boolean":
      return false;
    default:
      return undefined;
  }
}

function createRouteInfo(routeName: string, routes: Route[], components: ComponentsObject) {
  const routeMd = [md.heading(capitalize(routeName))];

  const transformJsonIfExists = (data: SchemaObject | ReferenceObject | undefined, defaultStr = "") =>
    transformIfExists(
      data,
      (d) => {
        const json = componentSchemaToJson(d, components);
        return json != null ? jsonCode(JSON.stringify(json, null, 2)) : null;
      },
      defaultStr,
    );

  const transformHeadersIfExists = (data: string[] | null, route: Route, defaultStr = "") =>
    transformIfExists(
      data,
      (d) => {
        console.log({ routeName, d, route });
        return jsonCode(`[Headers] \n${d.join("\n")}`);
      },
      defaultStr,
    );

  const rows = routes.flatMap((route, index) => {
    const requestParts = [
      transformHeadersIfExists(route.securities, route),
      transformHeadersIfExists(route.request.headers, route),
      transformJsonIfExists(route.request.json),
    ];

    const requestDescription = requestParts.filter((p) => p !== "").join("");

    const responseDescription = route.responses
      .map((resp) => {
        const content = transformJsonIfExists(resp.content?.json, jsonCode("{}"));
        const headers = transformHeadersIfExists(resp.headers, route);
        return `${resp.code} ${headers}${content}`;
      })
      .join("<br/>\n");

    const row = [route.method.toUpperCase(), ensurePrefix(route.uri), route.description, requestDescription, responseDescription];

    if (index < routes.length - 1) {
      return [row, new Array(tableHeaders.length).fill("")]; // Separator row
    }
    return [row];
  });

  routeMd.push(md.table(tableHeaders, rows, { compact: true }));
  return routeMd;
}

function getHeadersFromParameters(parameters: (ReferenceObject | ParameterObject)[] | undefined, components: ComponentsObject): ParameterObject[] {
  if (!parameters) return [];
  return parameters
    .map((p): ParameterObject | undefined => {
      const resolved = isReferenceObject(p) ? resolveComponentRef<ParameterObject>(p.$ref, components) : p;
      return resolved;
    })
    .filter((p): p is ParameterObject => !!p && p.in === "header");
}

function getHeadersFromHeadersObject(headerObject: ResponseObject["headers"] | undefined, components: ComponentsObject): (HeaderObject & { name: string })[] {
  if (!headerObject) return [];
  return Object.entries(headerObject)
    .map(([headerName, headerDef]) => {
      const resolvedHeader = isReferenceObject(headerDef) ? resolveComponentRef<HeadersObject>(headerDef.$ref, components) : headerDef;
      if (!resolvedHeader) return null;
      return { name: headerName, ...resolvedHeader };
    })
    .filter((h): h is HeaderObject & { name: string } => h !== null);
}

function getSchemaValueString(schema: SchemaObject | ReferenceObject | undefined, components: ComponentsObject): string {
  if (!schema) return "...";
  const resolvedSchema = isReferenceObject(schema) ? resolveComponentRef<SchemaObject>(schema.$ref, components) : schema;

  if (resolvedSchema?.example) {
    return resolvedSchema.example;
  }

  return resolvedSchema?.type === "string" ? `"..."` : "...";
}

// #region Main script execution
const openApiSpec = app.getOpenAPI31Document(openApiConfig) as OpenAPIObject;

if (!openApiSpec.paths) {
  console.error("No paths found in OpenAPI spec.");
  process.exit(1);
}

const components = openApiSpec.components ?? {};
const blocks: any[] = [];

for (const tag of openApiSpec.tags ?? []) {
  const tagPaths = Object.entries(openApiSpec.paths ?? {}).filter(([, pathDef]) => {
    const path = pathDef as PathItemObject;
    return Object.values(path).some((operation) => (operation as OperationObject).tags?.includes(tag.name));
  });

  if (tagPaths.length === 0) continue;

  const routes: Route[] = tagPaths.flatMap(([pathKey, pathDef]) => {
    const path = pathDef as PathItemObject;
    return Object.entries(path).map(([methodKey, methodDef]) => {
      const operation = methodDef as OperationObject;
      const requestBody = operation.requestBody as RequestBodyObject;
      const requestHeaders = getHeadersFromParameters(operation.parameters, components).map((p) => `${p.name}=${getSchemaValueString(p.schema, components)}`);

      console.log({ pathKey, methodKey, requestHeaders });

      return {
        uri: pathKey,
        method: methodKey,
        description: operation.description ?? "",
        securities: (operation.security?.flatMap((sec) => Object.keys(sec)) ?? [])
          .map((secName) => resolveComponentRef<SecuritySchemeObject>(`#/components/securitySchemes/${secName}`, components))
          .filter((sec): sec is SecuritySchemeObject => !!sec)
          .map((sec) => {
            console.log({ sec });
            if (sec.in === "cookie" && (Array.isArray(sec.type) ? sec.type[0] : (sec.type as string)) === "apiKey") {
              return `Cookie: ${sec.name}=...`;
            }
            if (sec.scheme === "bearer" && sec.bearerFormat === "JWT" && (Array.isArray(sec.type) ? sec.type[0] : (sec.type as string)) === "http") {
              return `Authorization: Bearer ...`;
            }
            if (!("in" in sec && "type" in sec && "name" in sec)) return "";
            return `${sec.in}: ${sec.name}=${sec.type}`;
          }),
        request: {
          headers: requestHeaders,
          json: requestBody?.content?.["application/json"]?.schema,
        },
        responses: Object.entries(operation.responses ?? {}).map(([code, responseDef]) => {
          const response = responseDef as ResponseObject;
          const responseHeaders = getHeadersFromHeadersObject(response.headers, components).map(
            (h) => `${h.name}: ${getSchemaValueString(h.schema, components)}`,
          );

          return {
            code,
            description: response.description ?? "",
            headers: responseHeaders,
            content: {
              json: response.content?.["application/json"]?.schema,
            },
          };
        }),
      };
    });
  });

  blocks.push(...createRouteInfo(tag.name, routes, components));
}

const outputPath = path.join(process.cwd(), process.argv.length > 2 ? process.argv[process.argv.length - 1]! : "./Endpunkte.md");
Bun.write(outputPath, md.joinBlocks(blocks));
console.log(`API documentation generated at ${outputPath}`);
// #endregion
