import type { NextFunction, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';

export function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers['x-request-id'] as string) ?? uuid();
  req.requestId = id;
  res.setHeader('x-request-id', id);
  next();
}
