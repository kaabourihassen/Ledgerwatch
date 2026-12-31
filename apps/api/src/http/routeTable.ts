// The only place that may call router verb methods directly (ADR-002, revised).
// Every route is registered at its full path: there are no mount prefixes.
import type { Application, RequestHandler, Router } from 'express';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface RouteEntry {
  method: Uppercase<HttpMethod>;
  path: string;
}

/** An Express app or a router. */
export type RouteHost = Application | Router;

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  handlers: RequestHandler[];
}

const records = new WeakMap<object, RouteEntry[]>();
const attached = new WeakMap<object, Router[]>();

/** Registers the route on `host` at its full path and records {method, path} in the host's route table. */
export function defineRoute(host: RouteHost, def: RouteDefinition): void {
  // Application and Router share the verb methods; the cast only unifies the overloads.
  (host as Router)[def.method](def.path, ...def.handlers);
  let table = records.get(host);
  if (!table) {
    table = [];
    records.set(host, table);
  }
  table.push({ method: def.method.toUpperCase() as RouteEntry['method'], path: def.path });
}

/**
 * Mounts `router` on `app` without a prefix and links it to the app's route table, so routes
 * defined on the router appear in getRouteTable(app). Routes still use their full paths.
 */
export function attachRouter(app: RouteHost, router: Router): void {
  app.use(router);
  const children = attached.get(app) ?? [];
  children.push(router);
  attached.set(app, children);
}

export function getRouteTable(host: RouteHost): readonly RouteEntry[] {
  const own = records.get(host) ?? [];
  return [...own, ...(attached.get(host) ?? []).flatMap((r) => getRouteTable(r))];
}
