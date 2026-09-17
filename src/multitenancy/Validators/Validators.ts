// ============================================================
// PDFWorld Multi-Tenant - Validators
// ============================================================

import { Organization, Invitation } from '../types';

export class Validators {
  static validateOrganizationName(name: string): {
    valid: boolean;
    error?: string;
  } {
    if (!name || name.trim().length === 0) {
      return { valid: false, error: 'Organization name is required' };
    }

    if (name.length < 2) {
      return {
        valid: false,
        error: 'Organization name must be at least 2 characters',
      };
    }

    if (name.length > 100) {
      return {
        valid: false,
        error: 'Organization name must be less than 100 characters',
      };
    }

    const nameRegex = /^[a-zA-Z0-9\s\-_.]+$/;
    if (!nameRegex.test(name)) {
      return {
        valid: false,
        error: 'Organization name can only contain letters, numbers, spaces, hyphens, underscores, and periods',
      };
    }

    return { valid: true };
  }

  static validateEmail(email: string): {
    valid: boolean;
    error?: string;
  } {
    if (!email || email.trim().length === 0) {
      return { valid: false, error: 'Email is required' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { valid: false, error: 'Invalid email format' };
    }

    return { valid: true };
  }

  static validateWorkspaceName(name: string): {
    valid: boolean;
    error?: string;
  } {
    if (!name || name.trim().length === 0) {
      return { valid: false, error: 'Workspace name is required' };
    }

    if (name.length < 2) {
      return {
        valid: false,
        error: 'Workspace name must be at least 2 characters',
      };
    }

    if (name.length > 50) {
      return {
        valid: false,
        error: 'Workspace name must be less than 50 characters',
      };
    }

    return { valid: true };
  }

  static validatePassword(password: string): {
    valid: boolean;
    error?: string;
  } {
    if (!password) {
      return { valid: false, error: 'Password is required' };
    }

    if (password.length < 8) {
      return {
        valid: false,
        error: 'Password must be at least 8 characters',
      };
    }

    if (password.length > 128) {
      return {
        valid: false,
        error: 'Password must be less than 128 characters',
      };
    }

    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);


    if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
      return {
        valid: false,
        error: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
      };
    }

    return { valid: true };
  }

  static validateApiKeyScopes(scopes: string[]): {
    valid: boolean;
    error?: string;
  } {
    const validScopes = [
      'documents.read',
      'documents.write',
      'conversions.read',
      'conversions.write',
      'ai.read',
      'ai.write',
      'users.read',
      'users.write',
      'billing.read',
      'billing.write',
      '*',
    ];

    for (const scope of scopes) {
      if (!validScopes.includes(scope)) {
        return {
          valid: false,
          error: `Invalid scope: ${scope}`,
        };
      }
    }

    return { valid: true };
  }

  static validateOrganizationSlug(slug: string): {
    valid: boolean;
    error?: string;
  } {
    if (!slug || slug.trim().length === 0) {
      return { valid: false, error: 'Slug is required' };
    }

    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    if (!slugRegex.test(slug)) {
      return {
        valid: false,
        error: 'Slug can only contain lowercase letters, numbers, and hyphens',
      };
    }

    if (slug.length < 3) {
      return {
        valid: false,
        error: 'Slug must be at least 3 characters',
      };
    }

    if (slug.length > 50) {
      return {
        valid: false,
        error: 'Slug must be less than 50 characters',
      };
    }

    return { valid: true };
  }

  static validateDomain(domain: string): {
    valid: boolean;
    error?: string;
  } {
    if (!domain || domain.trim().length === 0) {
      return { valid: true };
    }

    const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/;
    if (!domainRegex.test(domain)) {
      return { valid: false, error: 'Invalid domain format' };
    }

    return { valid: true };
  }

  static validateQuotaLimit(limit: number): {
    valid: boolean;
    error?: string;
  } {
    if (typeof limit !== 'number' || limit < 0) {
      return { valid: false, error: 'Quota limit must be a non-negative number' };
    }

    if (!Number.isInteger(limit)) {
      return { valid: false, error: 'Quota limit must be an integer' };
    }

    return { valid: true };
  }

  static validateUserInvitation(invitation: Partial<Invitation>): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!invitation.email) {
      errors.push('Email is required');
    } else {
      const emailValidation = this.validateEmail(invitation.email);
      if (!emailValidation.valid) {
        errors.push(emailValidation.error!);
      }
    }

    if (!invitation.role) {
      errors.push('Role is required');
    }

    if (!invitation.organizationId) {
      errors.push('Organization ID is required');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  static validateOrganizationUpdate(
    updates: Partial<Organization>
  ): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (updates.name) {
      const nameValidation = this.validateOrganizationName(updates.name);
      if (!nameValidation.valid) {
        errors.push(nameValidation.error!);
      }
    }

    if (updates.domain) {
      const domainValidation = this.validateDomain(updates.domain);
      if (!domainValidation.valid) {
        errors.push(domainValidation.error!);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
