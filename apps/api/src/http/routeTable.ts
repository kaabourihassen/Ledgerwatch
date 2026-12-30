// The only place that may call router verb methods directly (ADR-002, revised).
import type { Application, RequestHandler, Router } from 'express';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface RouteEntry {
  method: Uppercase<HttpMethod>;
  path: string;
}

/** An Express app or a sub-router. */
export type RouteHost = Application | Router;

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  handlers: RequestHandler[];
}

const tables = new WeakMap<object, RouteEntry[]>();

function record(host: object, entry: RouteEntry): void {
  const table = tables.get(host) ?? [];
  table.push(entry);
  tables.set(host, table);
}

/** Registers the route on `host` and records {method, path} in the host's route table. */
export function defineRoute(host: RouteHost, def: RouteDefinition): void {
  // Application and Router share the verb methods; the cast only unifies the overloads.
  (host as Router)[def.method](def.path, ...def.handlers);
  record(host, { method: def.method.toUpperCase() as RouteEntry['method'], path: def.path });
}

/**
 * Mounts `router` at `prefix` on `app` and records each of the router's routes in the
 * app's table at its full path (prefix + path). Define the router's routes before mounting it.
 */
export function mountRouter(app: Application, prefix: string, router: Router): void {
  app.use(prefix, router);
  const base = prefix.replace(/\/+$/, '');
  for (const entry of tables.get(router) ?? []) {
    record(app, { method: entry.method, path: `${base}${entry.path}` || '/' });
  }
}

export function getRouteTable(host: RouteHost): readonly RouteEntry[] {
  return [...(tables.get(host) ?? [])];
}
