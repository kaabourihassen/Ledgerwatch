// The only place that may call router verb methods directly (ADR-002, revised).
import type { RequestHandler, Router } from 'express';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface RouteEntry {
  method: Uppercase<HttpMethod>;
  path: string;
}

/** Anything with Express verb methods: an Application or a Router. */
export type RouteHost = Pick<Router, HttpMethod>;

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  handlers: RequestHandler[];
}

const tables = new WeakMap<object, RouteEntry[]>();

export function defineRoute(router: RouteHost, def: RouteDefinition): void {
  router[def.method](def.path, ...def.handlers);
  const table = tables.get(router) ?? [];
  table.push({ method: def.method.toUpperCase() as RouteEntry['method'], path: def.path });
  tables.set(router, table);
}

export function getRouteTable(app: RouteHost): readonly RouteEntry[] {
  return [...(tables.get(app) ?? [])];
}
