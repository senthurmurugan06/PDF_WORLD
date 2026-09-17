// ============================================================
// PDF Forms - Validation Engine
// ============================================================

import type {
  FormField,
  ValidationRule,
  ValidationRuleType,
} from "@/types/pdfForms"

// --- Validation Result ---
export interface ValidationResult {
  readonly isValid: boolean
  readonly errors: readonly ValidationError[]
}

export interface ValidationError {
  readonly fieldId: string
  readonly fieldName: string
  readonly rule: ValidationRuleType
  readonly message: string
}

// --- Regex Patterns ---
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const PHONE_REGEX = /^\+?[\d\s\-()]{7,20}$/
const URL_REGEX = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/
const NUMBER_REGEX = /^-?\d+(\.\d+)?$/
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/


// --- Single Rule Validation ---
function validateRule(
  value: string,
  rule: ValidationRule,
  fieldType: string
): string | null {
  const trimmed = value.trim()

  // Skip validation for empty non-required values
  if (!trimmed && rule.type !== "required") {
    return null
  }

  switch (rule.type) {
    case "required": {
      if (!trimmed) return rule.message || "This field is required"
      // For checkboxes, check if checked
      if (fieldType === "checkbox" && (value === "false" || value === "")) {
        return rule.message || "This field is required"
      }
      // For radio/dropdown, check if selected
      if ((fieldType === "radio" || fieldType === "dropdown") && !value) {
        return rule.message || "Please select an option"
      }
      return null
    }

    case "minLength": {
      const min = Number(rule.value) || 0
      if (trimmed.length < min) {
        return rule.message || `Minimum ${min} characters required`
      }
      return null
    }

    case "maxLength": {
      const max = Number(rule.value) || Infinity
      if (trimmed.length > max) {
        return rule.message || `Maximum ${max} characters allowed`
      }
      return null
    }

    case "minNumber": {
      const minNum = Number(rule.value)
      const num = Number(trimmed)
      if (isNaN(num) || num < minNum) {
        return rule.message || `Minimum value is ${minNum}`
      }
      return null
    }

    case "maxNumber": {
      const maxNum = Number(rule.value)
      const numVal = Number(trimmed)
      if (isNaN(numVal) || numVal > maxNum) {
        return rule.message || `Maximum value is ${maxNum}`
      }
      return null
    }

    case "pattern": {
      if (rule.customRegex) {
        try {
          const regex = new RegExp(rule.customRegex)
          if (!regex.test(trimmed)) {
            return rule.message || "Invalid format"
          }
        } catch {
          return null // Invalid regex, skip
        }
      }
      return null
    }

    case "email": {
      if (trimmed && !EMAIL_REGEX.test(trimmed)) {
        return rule.message || "Please enter a valid email address"
      }
      return null
    }

    case "phone": {
      if (trimmed && !PHONE_REGEX.test(trimmed)) {
        return rule.message || "Please enter a valid phone number"
      }
      return null
    }

    case "url": {
      if (trimmed && !URL_REGEX.test(trimmed)) {
        return rule.message || "Please enter a valid URL"
      }
      return null
    }

    case "number": {
      if (trimmed && !NUMBER_REGEX.test(trimmed)) {
        return rule.message || "Please enter a valid number"
      }
      return null
    }

    case "date": {
      if (trimmed && !DATE_REGEX.test(trimmed)) {
        return rule.message || "Please enter a valid date (YYYY-MM-DD)"
      }
      return null
    }

    case "custom": {
      if (trimmed && rule.customRegex) {
        try {
          const regex = new RegExp(rule.customRegex)
          if (!regex.test(trimmed)) {
            return rule.message || "Invalid value"
          }
        } catch {
          return null
        }
      }
      return null
    }

    default:
      return null
  }
}

// --- Validate Single Field ---
export function validateField(field: FormField): ValidationResult {
  const errors: ValidationError[] = []

  for (const rule of field.validation) {
    const error = validateRule(field.value, rule, field.type)
    if (error) {
      errors.push({
        fieldId: field.id,
        fieldName: field.name,
        rule: rule.type,
        message: error,
      })
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

// --- Validate Multiple Fields ---
export function validateFields(
  fields: readonly FormField[]
): ValidationResult {
  const allErrors: ValidationError[] = []

  for (const field of fields) {
    if (field.hidden || field.disabled || field.readOnly) continue
    const result = validateField(field)
    allErrors.push(...result.errors)
  }

  return {
    isValid: allErrors.length === 0,
    errors: allErrors,
  }
}

// --- Validate Page ---
export function validatePage(
  fields: readonly FormField[],
  pageNumber: number
): ValidationResult {
  const pageFields = fields.filter((f) => f.page === pageNumber)
  return validateFields(pageFields)
}

// --- Get Auto Validation Rules for Field Type ---
export function getAutoValidationRules(
  fieldType: string,
  required: boolean
): readonly ValidationRule[] {
  const rules: ValidationRule[] = []

  if (required) {
    rules.push({ type: "required", message: "This field is required" })
  }

  switch (fieldType) {
    case "email":
      rules.push({ type: "email", message: "Please enter a valid email address" })
      break
    case "phone":
      rules.push({ type: "phone", message: "Please enter a valid phone number" })
      break
    case "url":
      rules.push({ type: "url", message: "Please enter a valid URL" })
      break
    case "number":
    case "currency":
      rules.push({ type: "number", message: "Please enter a valid number" })
      break
    case "date":
      rules.push({ type: "date", message: "Please enter a valid date (YYYY-MM-DD)" })
      break
    case "password":
      rules.push({ type: "minLength", value: 6, message: "Password must be at least 6 characters" })
      break
  }

  return rules
}

// --- Format Validation Error for Display ---
export function formatValidationError(error: ValidationError): string {
  return `${error.fieldName}: ${error.message}`
}

// --- Check if Field Has Errors ---
export function fieldHasError(
  fieldId: string,
  errors: readonly ValidationError[]
): boolean {
  return errors.some((e) => e.fieldId === fieldId)
}

// --- Get Errors for Field ---
export function getFieldErrors(
  fieldId: string,
  errors: readonly ValidationError[]
): readonly ValidationError[] {
  return errors.filter((e) => e.fieldId === fieldId)
}
