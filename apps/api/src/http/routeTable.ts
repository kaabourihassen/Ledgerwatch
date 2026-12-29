// The only place that may call router verb methods directly (ADR-002, revised).
import type { Application, RequestHandler } from 'express';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface RouteEntry {
  method: Uppercase<HttpMethod>;
  path: string;
}

/**
 * Routes are registered on the Application only, so the recorded path is the full path
 * and the table belongs to the app. Sub-routers are not supported by design.
 */
export type RouteHost = Application;

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  handlers: RequestHandler[];
}

const tables = new WeakMap<object, RouteEntry[]>();

export function defineRoute(app: RouteHost, def: RouteDefinition): void {
  app[def.method](def.path, ...def.handlers);
  const table = tables.get(app) ?? [];
  table.push({ method: def.method.toUpperCase() as RouteEntry['method'], path: def.path });
  tables.set(app, table);
}

export function getRouteTable(app: RouteHost): readonly RouteEntry[] {
  return [...(tables.get(app) ?? [])];
}
