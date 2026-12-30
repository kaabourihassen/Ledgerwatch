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

interface HostRecord {
  own: RouteEntry[];
  children: { prefix: string; host: RouteHost }[];
}

const records = new WeakMap<object, HostRecord>();

function recordOf(host: object): HostRecord {
  let rec = records.get(host);
  if (!rec) {
    rec = { own: [], children: [] };
    records.set(host, rec);
  }
  return rec;
}

/** Registers the route on `host` and records {method, path} in the host's route table. */
export function defineRoute(host: RouteHost, def: RouteDefinition): void {
  // Application and Router share the verb methods; the cast only unifies the overloads.
  (host as Router)[def.method](def.path, ...def.handlers);
  recordOf(host).own.push({ method: def.method.toUpperCase() as RouteEntry['method'], path: def.path });
}

/**
 * Mounts `router` at `prefix` on `host` (an app or another router). Full paths are resolved
 * when getRouteTable is called, so routes defined before or after mounting, and nested
 * routers, all appear.
 */
export function mountRouter(host: RouteHost, prefix: string, router: Router): void {
  (host as Router).use(prefix, router);
  recordOf(host).children.push({ prefix: prefix.replace(/\/+$/, ''), host: router });
}

export function getRouteTable(host: RouteHost): readonly RouteEntry[] {
  const rec = records.get(host);
  if (!rec) return [];
  const out: RouteEntry[] = [...rec.own];
  for (const child of rec.children) {
    for (const e of getRouteTable(child.host)) {
      const path = e.path === '/' && child.prefix ? child.prefix : `${child.prefix}${e.path}`;
      out.push({ method: e.method, path: path || '/' });
    }
  }
  return out;
}
