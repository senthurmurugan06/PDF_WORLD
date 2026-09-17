// ============================================================
// PDFWorld Security Headers Middleware
// ============================================================

import { Request, Response, NextFunction } from 'express';

export interface SecurityConfig {
  contentSecurityPolicy?: string;
  crossOriginEmbedderPolicy?: boolean;
  crossOriginOpenerPolicy?: boolean;
  crossOriginResourcePolicy?: string;
  dnsPrefetchControl?: boolean;
  frameguard?: string | { action: string };
  hidePoweredBy?: boolean;
  hsts?: boolean | { maxAge?: number; includeSubDomains?: boolean; preload?: boolean };
  ieNoOpen?: boolean;
  noSniff?: boolean;
  referrerPolicy?: string;
  xssFilter?: boolean;
}

const defaultConfig: SecurityConfig = {
  contentSecurityPolicy: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';",
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: 'same-origin',
  dnsPrefetchControl: true,
  frameguard: 'SAMEORIGIN',
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  ieNoOpen: true,
  noSniff: true,
  referrerPolicy: 'strict-origin-when-cross-origin',
  xssFilter: true
};

export function securityHeaders(config: SecurityConfig = {}) {
  const options = { ...defaultConfig, ...config };

  return (req: Request, res: Response, next: NextFunction) => {
    // Content Security Policy
    if (options.contentSecurityPolicy) {
      res.setHeader('Content-Security-Policy', options.contentSecurityPolicy);
    }

    // Cross-Origin Embedder Policy
    if (options.crossOriginEmbedderPolicy) {
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    }

    // Cross-Origin Opener Policy
    if (options.crossOriginOpenerPolicy) {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    }

    // Cross-Origin Resource Policy
    if (options.crossOriginResourcePolicy) {
      res.setHeader('Cross-Origin-Resource-Policy', options.crossOriginResourcePolicy);
    }

    // DNS Prefetch Control
    if (options.dnsPrefetchControl) {
      res.setHeader('X-DNS-Prefetch-Control', 'off');
    }

    // Frameguard
    if (options.frameguard) {
      if (typeof options.frameguard === 'string') {
        res.setHeader('X-Frame-Options', options.frameguard);
      } else {
        res.setHeader('X-Frame-Options', options.frameguard.action);
      }
    }

    // Hide X-Powered-By
    if (options.hidePoweredBy) {
      res.removeHeader('X-Powered-By');
    }

    // HSTS
    if (options.hsts) {
      if (typeof options.hsts === 'object') {
        const maxAge = options.hsts.maxAge || 31536000;
        const includeSubDomains = options.hsts.includeSubDomains !== false;
        const preload = options.hsts.preload || false;
        res.setHeader('Strict-Transport-Security', `max-age=${maxAge}; includeSubDomains; preload`);
      } else {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      }
    }

    // IE No Open
    if (options.ieNoOpen) {
      res.setHeader('X-Download-Options', 'noopen');
    }

    // No Sniff
    if (options.noSniff) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }

    // Referrer Policy
    if (options.referrerPolicy) {
      res.setHeader('Referrer-Policy', options.referrerPolicy);
    }

    // XSS Filter
    if (options.xssFilter) {
      res.setHeader('X-XSS-Protection', '1; mode=block');
    }

    next();
  };
}

export default securityHeaders;
