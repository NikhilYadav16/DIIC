import type { Request } from "express";
import { isValidObjectId } from "mongoose";
import { fieldErrors } from "@diic/shared";
import type { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input ?? {});
  if (!r.success) throw new HttpError(422, "Some details need fixing.", fieldErrors(r.error));
  return r.data;
}

export function idParam(req: Request): string {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw new HttpError(404, "Not found.");
  return id;
}

export function paging(req: Request, max = 50) {
  const int = (v: unknown, d: number) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n > 0 ? n : d;
  };
  const page = Math.min(int(req.query.page, 1), 10_000);
  const limit = Math.min(int(req.query.limit, 20), max);
  return { page, limit, skip: (page - 1) * limit };
}

export const isDuplicate = (e: unknown) => (e as { code?: number })?.code === 11000;
