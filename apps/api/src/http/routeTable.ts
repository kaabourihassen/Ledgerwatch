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

export function getRouteTable(host: RouteHost): readonly RouteEntry[] {
  return [...(records.get(host) ?? [])];
}
