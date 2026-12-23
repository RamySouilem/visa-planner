import { createHash } from 'node:crypto';
import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * The extension creates a random 256-bit key on install and sends it with every saved-jobs
 * request. It identifies one browser without an account; the API stores only its SHA-256.
 * Anyone with the key can read that browser's saved jobs, so it is treated like a password.
 */
export const CLIENT_KEY_HEADER = 'x-client-key';

/** 32 random bytes in base64url without padding. */
const KEY_FORMAT = /^[A-Za-z0-9_-]{43}$/;

type WithClient = Request & { clientKeyHash?: string };

export function hashClientKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

@Injectable()
export class ClientKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<WithClient>();
    const key = request.header(CLIENT_KEY_HEADER);
    if (!key || !KEY_FORMAT.test(key)) {
      throw new UnauthorizedException(`${CLIENT_KEY_HEADER} must be 32 random bytes in base64url`);
    }
    request.clientKeyHash = hashClientKey(key);
    return true;
  }
}

/** The SHA-256 of the caller's client key; use on routes guarded by ClientKeyGuard. */
export const ClientKeyHash = createParamDecorator((_: unknown, context: ExecutionContext): string => {
  const hash = context.switchToHttp().getRequest<WithClient>().clientKeyHash;
  if (!hash) throw new UnauthorizedException('Missing client key');
  return hash;
});
