import path from "node:path";
import type {
  ComponentsObject,
  OpenAPIObject,
  OperationObject,
  ParameterObject,
  PathItemObject,
  ReferenceObject,
  RequestBodyObject,
  SchemaObject,
  SecurityRequirementObject,
  SecuritySchemeObject,
} from "openapi3-ts/oas31";
import app, { openApiConfig } from "../src/app";

import {
  AuthTarget,
  type AuthWithInherited,
  type Collection,
  type Color,
  type Environment,
  type HTTPieExportFormat,
  type Request as HttpieRequest,
  type IconName,
  type ListItem,
  type RequestBody,
  RequestBodyType,
  RequestMimeType,
  type Variable,
} from "schema/versions/1.0.0/schema";
import { definitions } from "schema/versions/1.0.0/schema.json";

function getRandomElement<T extends any[]>(elements: T): T[number] {
  return elements[Math.floor(Math.random() * elements.length)];
}

function getRandomHttpieColor(): Color {
  return getRandomElement(definitions.Color.enum) as Color;
}

function getRandomHttpieIcon(): IconName {
  return getRandomElement(definitions.IconName.enum) as IconName;
}

// #region OpenAPI Helper Functions

function isReferenceObject(obj: any): obj is ReferenceObject {
  return obj && "$ref" in obj;
}

function resolveComponentRef<T>(ref: string | undefined, components: ComponentsObject): T | undefined {
  if (!ref || !ref.startsWith("#/components/")) return undefined;
  const [, , componentType, componentName] = ref.split("/");
  if (!componentType || !componentName) return undefined;
  const category = components[componentType as keyof ComponentsObject] as Record<string, any>;
  return category?.[componentName] as T;
}

function componentSchemaToJson(schema: SchemaObject | ReferenceObject | undefined, components: ComponentsObject): any {
  if (!schema) return undefined;

  if (isReferenceObject(schema)) {
    return componentSchemaToJson(resolveComponentRef<SchemaObject>(schema.$ref, components), components);
  }

  if (schema.example) return schema.example;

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

function processParameters(parameters: (ReferenceObject | ParameterObject)[] | undefined, components: ComponentsObject) {
  const result = {
    queryParams: [] as ListItem[],
    pathParams: [] as ListItem[],
    headers: [] as ListItem[],
  };

  if (!parameters) return result;

  parameters.forEach((param) => {
    const resolvedParam = isReferenceObject(param) ? resolveComponentRef<ParameterObject>(param.$ref, components) : param;

    if (!resolvedParam) return;

    const entry: ListItem = {
      name: resolvedParam.name,
      value: `{{${resolvedParam.name}}}`, // Use a placeholder
      enabled: true,
    };

    switch (resolvedParam.in) {
      case "query":
        result.queryParams.push(entry);
        break;
      case "path":
        result.pathParams.push(entry);
        break;
      case "header":
        result.headers.push(entry);
        break;
    }
  });

  return result;
}

function processSecuritySchemes(
  security: SecurityRequirementObject[] | undefined,
  components: ComponentsObject,
): { headers: ListItem[]; queryParams: ListItem[]; auth: AuthWithInherited } {
  const result = {
    headers: [] as ListItem[],
    queryParams: [] as ListItem[],
    auth: { type: "inherited" } as AuthWithInherited, // Default auth
  };

  if (!security) return result;

  security.forEach((securityRequirement) => {
    for (const schemeName in securityRequirement) {
      const securityScheme = resolveComponentRef<SecuritySchemeObject>(`#/components/securitySchemes/${schemeName}`, components);

      if (!securityScheme) continue;

      if (securityScheme.type === "apiKey") {
        const valuePlaceholder = `{{${securityScheme.name || "API_KEY"}}}`;
        const entry: ListItem = {
          name: securityScheme.name || "API_KEY",
          value: valuePlaceholder,
          enabled: true,
        };

        switch (securityScheme.in) {
          case "header":
            result.headers.push(entry);
            break;
          case "query":
            result.queryParams.push(entry);
            break;
          case "cookie":
            // For cookie-based API keys, add a "Cookie" header
            result.headers.push({
              name: "Cookie",
              value: `${securityScheme.name}=${valuePlaceholder}`,
              enabled: true,
            });
            break;
        }
        // If any apiKey is found, set auth type to apiKey, but the key itself
        // is still handled by headers/queryParams. The schema doesn't provide
        // fields for name/in under auth.credentials for apiKey type.
        // For now, sticking with 'inherited' as that's often how HTTPie handles this.
      }

      if (securityScheme.type === "http") {
        const valuePlaceholder = `{{${securityScheme.name || "HTTP_KEY"}}}`;
        switch (securityScheme.scheme) {
          case "bearer":
            result.auth.type = "bearer";
            result.auth.credentials = { password: valuePlaceholder, username: "" };
            result.auth.target = AuthTarget.HEADERS;
            break;
        }
      }
      // Future: Handle 'http' (basic/bearer) and 'oauth2' here
    }
  });

  return result;
}

function processRequestBody(requestBody: ReferenceObject | RequestBodyObject | undefined, components: ComponentsObject): RequestBody {
  const defaultBody: RequestBody = { type: RequestBodyType.None };
  if (!requestBody) return defaultBody;

  const resolvedBody = isReferenceObject(requestBody) ? resolveComponentRef<RequestBodyObject>(requestBody.$ref, components) : requestBody;

  const jsonContent = resolvedBody?.content?.["application/json"];
  if (jsonContent?.schema) {
    const exampleJson = componentSchemaToJson(jsonContent.schema, components);
    if (exampleJson) {
      return {
        type: RequestBodyType.Text,
        text: {
          value: JSON.stringify(exampleJson, null, 2),
          format: RequestMimeType.Json,
        },
      };
    }
  }

  return defaultBody;
}

// #endregion

function createRequestEntry(pathKey: string, methodKey: string, operation: OperationObject, baseUrl: string, components: ComponentsObject): HttpieRequest {
  // Process standard parameters (query, path, header)
  const { queryParams: standardQueryParams, pathParams: standardPathParams, headers: standardHeaders } = processParameters(operation.parameters, components);

  // Process security schemes (apiKey in header/query/cookie, etc.)
  const { headers: securityHeaders, queryParams: securityQueryParams, auth: securityAuth } = processSecuritySchemes(operation.security, components);

  // Combine them
  const combinedHeaders = [...standardHeaders, ...securityHeaders];
  const combinedQueryParams = [...standardQueryParams, ...securityQueryParams];

  const body = processRequestBody(operation.requestBody, components);

  return {
    name: operation.summary || `${methodKey.toUpperCase()} ${pathKey}`,
    url: `${baseUrl}${pathKey}`,
    method: methodKey.toUpperCase(),
    headers: combinedHeaders,
    queryParams: combinedQueryParams,
    pathParams: standardPathParams,
    auth: securityAuth, // This will be 'inherited' unless other auth types are implemented
    body,
  };
}

// #region Main script execution

const openApiSpec = app.getOpenAPI31Document(openApiConfig) as OpenAPIObject;

if (!openApiSpec.paths) {
  console.error("No paths found in OpenAPI spec.");
  process.exit(1);
}

const baseUrl = openApiSpec.servers?.[0]?.url || "http://localhost:3000";
const components = openApiSpec.components ?? {};

const requests = Object.entries(openApiSpec.paths).flatMap(([pathKey, pathDef]) => {
  const path = pathDef as PathItemObject;
  return Object.entries(path).map(([methodKey, methodDef]) => {
    const operation = methodDef as OperationObject;
    return { pathKey, methodKey, operation, baseUrl, components, tag: operation.tags?.[0] ?? "default" };
  });
});

const collections: Collection[] =
  openApiSpec.tags
    ?.map(({ name }) => name)
    .map((tag) => ({
      name: tag,
      icon: { name: getRandomHttpieIcon(), color: getRandomHttpieColor() },
      auth: { type: "none" },
      requests: requests
        .filter(({ tag: requestTag }) => tag === requestTag)
        .map(({ pathKey, methodKey, operation, baseUrl, components }) => {
          return createRequestEntry(pathKey, methodKey, operation, baseUrl, components);
        }),
    })) ?? [];

const environmentVariables: Variable[] = collections
  .reduce((pre, { requests }) => {
    requests.forEach(({ headers, pathParams, queryParams, auth }) => {
      const authPlaceholders = auth.credentials?.password;
      if (authPlaceholders) {
        pre.add(authPlaceholders);
      }
      [...headers, ...pathParams, ...queryParams].forEach((item) => {
        pre.add(item.value);
      });
    });
    return pre;
  }, new Set<string>())
  .values()
  .toArray()
  .map((variable) => {
    const match = variable.match(/\{\{(?<name>.+)\}\}/);

    if (!match?.groups?.name) return { name: variable, value: "", isSecret: false };
    return { name: match.groups.name, value: "", isSecret: false };
  });
console.log({ environmentVariables });
const environments: Environment[] = [{ name: "Defaults", color: "gray", isDefault: true, isLocalOnly: true, variables: environmentVariables }];

const httpieCollection: HTTPieExportFormat = {
  meta: {
    format: "httpie",
    version: "1.0.0",
    contentType: "workspace",
    schema: "https://schema.httpie.io/1.0.0.json",
    docs: "https://httpie.io/r/help/export-from-httpie",
    source: "Generated from OpenAPI",
  },
  entry: {
    name: openApiSpec.info.title || "HTTPie Collection",
    icon: { name: "globe", color: "pink" },
    // auth: { type: "none" }, // Top-level collection auth uses AuthTypeWithoutInherited
    // requests,
    collections,
    environments,
    drafts: [],
  },
};

const outputFilePath = path.resolve(__dirname, "../httpie-collection.json");
Bun.write(outputFilePath, JSON.stringify(httpieCollection, null, 2));

console.log(process.argv);

console.log(`HTTPie collection saved to ${outputFilePath}`);

// #endregion
