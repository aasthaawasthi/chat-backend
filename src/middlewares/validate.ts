import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

type Schemas = {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
};

/**
 * Validates req.body / req.params / req.query with zod and stores the parsed,
 * typed values on res.locals so controllers never touch unvalidated input.
 */
export const validate =
  (schemas: Schemas) => (req: Request, res: Response, next: NextFunction) => {
    if (schemas.body) res.locals.body = schemas.body.parse(req.body);
    if (schemas.params) res.locals.params = schemas.params.parse(req.params);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    next();
  };
