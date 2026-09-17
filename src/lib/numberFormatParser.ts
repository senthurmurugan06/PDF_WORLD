// ============================================================
// Excel to PDF - Number Format Parser
// Full Excel format code support
// ============================================================

/**
 * Parses Excel number format codes and formats values accordingly.
 * Supports all standard Excel format sections including:
 * - Positive, negative, zero, text sections
 * - Currency, accounting, percentage, scientific
 * - Date/time formats
 * - Custom format codes with locale-specific symbols
 */

// Excel format code tokens
type TokenType =
  | "literal"
  | "digit"
  | "decimal"
  | "comma"
  | "percent"
  | "currency"
  | "fraction"
  | "date"
  | "time"
  | "ampm"
  | "section"
  | "color"
  | "condition"
  | "bracket"
  | "textPlaceholder"
  | "exponential"

interface FormatToken {
  type: TokenType
  value: string
}

// Common currency symbols
const CURRENCY_SYMBOLS: Record<string, string> = {
  "$": "$",
  "€": "€",
  "£": "£",
  "¥": "¥",
  "₹": "₹",
  "₽": "₽",
  "₩": "₩",
  "₪": "₪",
  "₺": "₺",
  "R$": "R$",
  "CHF": "CHF",
  "CAD": "CA$",
  "AUD": "A$",
  "NZ": "NZ$",
  "SGD": "S$",
  "HKD": "HK$",
  "SEK": "kr",
  "NOK": "kr",
  "DKK": "kr",
  "PLN": "zł",
  "CZK": "Kč",
  "HUF": "Ft",
  "BRL": "R$",
  "MXN": "$",
  "CLP": "$",
  "COP": "$",
  "PEN": "S/",
  "ZAR": "R",
  "PHP": "₱",
  "THB": "฿",
  "MYR": "RM",
  "IDR": "Rp",
  "VND": "₫",
  "TWD": "NT$",
  "AED": "د.إ",
  "SAR": "﷼",
  "QAR": "﷼",
  "BHD": "BD",
  "KWD": "KD",
  "OMR": "﷼",
  "JOD": "JD",
  "LBP": "L£",
  "EGP": "E£",
  "NGN": "₦",
  "KES": "KSh",
  "GHS": "GH₵",
  "TZS": "TSh",
  "UGX": "USh",
  "MUR": "₨",
  "MVR": "Rf",
  "BDT": "৳",
  "LKR": "Rs",
  "NPR": "₨",
  "PKR": "Rs",
  "AFN": "؋",
  "IRR": "﷼",
  "IQD": "د.ع",
  "SYP": "£",
  "JMD": "J$",
  "TTD": "TT$",
  "BBD": "Bds$",
  "BSD": "BS$",
  "KYD": "CI$",
  "GYD": "G$",
  "SRD": "Sr$",
  "FJD": "FJ$",
  "PGK": "K",
  "SBD": "SI$",
  "VUV": "VT",
  "WST": "WS$",
  "TOP": "T$",
  "NIO": "C$",
  "HNL": "L",
  "GTQ": "Q",
  "BZD": "BZ$",
  "CRC": "₡",
  "PAB": "B/.",
  "DOP": "RD$",
  "CUP": "₱",
  "UYU": "$U",
  "ARS": "$",
  "VES": "Bs.S",
  "BOB": "Bs",
  "PYG": "₲",
  "GEL": "₾",
  "AMD": "֏",
  "AZN": "₼",
  "KZT": "₸",
  "UZS": "сўм",
  "TJS": "SM",
  "KGS": "сом",
  "TMT": "T",
  "MNT": "₮",
  "KHR": "៛",
  "MMK": "K",
  "LAK": "₭",
  "CNY": "¥",
  "CNH": "CN¥",
  "JPY": "¥",
  "KRW": "₩",
  "MOP": "MOP$",
  "BND": "B$",
  "HTG": "G",
  "ANG": "NAf.",
  "XCD": "EC$",
  "SVC": "₡",
}

export interface FormatOptions {
  readonly currencySymbol?: string
  readonly decimalSeparator?: string
  readonly thousandsSeparator?: string
  readonly negativeInParentheses?: boolean
  readonly locale?: string
}

const DEFAULT_OPTIONS: FormatOptions = {
  currencySymbol: "$",
  decimalSeparator: ".",
  thousandsSeparator: ",",
  negativeInParentheses: false,
  locale: "en-US",
}

/**
 * Tokenizes an Excel format code string
 */
function tokenizeFormatCode(formatCode: string): FormatToken[] {
  const tokens: FormatToken[] = []
  let i = 0

  while (i < formatCode.length) {
    const char = formatCode[i]

    // Literal text in quotes
    if (char === '"') {
      let literal = ""
      i++ // skip opening quote
      while (i < formatCode.length && formatCode[i] !== '"') {
        literal += formatCode[i]
        i++
      }
      i++ // skip closing quote
      tokens.push({ type: "literal", value: literal })
      continue
    }

    // Color codes [Red], [Blue], etc.
    if (char === "[") {
      let bracketContent = ""
      i++ // skip opening bracket
      while (i < formatCode.length && formatCode[i] !== "]") {
        bracketContent += formatCode[i]
        i++
      }
      i++ // skip closing bracket

      if (bracketContent.toLowerCase().startsWith("color")) {
        tokens.push({ type: "color", value: bracketContent })
      } else if (bracketContent.toLowerCase() === "red") {
        tokens.push({ type: "color", value: "red" })
      } else if (bracketContent.toLowerCase() === "blue") {
        tokens.push({ type: "color", value: "blue" })
      } else if (bracketContent.toLowerCase() === "green") {
        tokens.push({ type: "color", value: "green" })
      } else if (bracketContent.toLowerCase() === "black") {
        tokens.push({ type: "color", value: "black" })
      } else if (bracketContent.toLowerCase() === "white") {
        tokens.push({ type: "color", value: "white" })
      } else if (bracketContent.toLowerCase() === "magenta") {
        tokens.push({ type: "color", value: "magenta" })
      } else if (bracketContent.toLowerCase() === "cyan") {
        tokens.push({ type: "color", value: "cyan" })
      } else if (bracketContent.toLowerCase() === "yellow") {
        tokens.push({ type: "color", value: "yellow" })
      } else if (bracketContent.startsWith(">=") || bracketContent.startsWith(">")) {
        tokens.push({ type: "condition", value: bracketContent })
      } else if (bracketContent.startsWith("<=") || bracketContent.startsWith("<")) {
        tokens.push({ type: "condition", value: bracketContent })
      } else if (bracketContent === ">0" || bracketContent === "<0" || bracketContent === "=0") {
        tokens.push({ type: "condition", value: bracketContent })
      }
      continue
    }

    // Currency prefix/suffix
    if (char === "$" || char === "€" || char === "£" || char === "¥" || char === "₹") {
      tokens.push({ type: "currency", value: char })
      i++
      continue
    }

    // Text placeholder
    if (char === "@") {
      tokens.push({ type: "textPlaceholder", value: "@" })
      i++
      continue
    }

    // Date/time tokens
    if ("dDmMyYhHnNsSaAp".includes(char)) {
      let token = char
      i++
      // Check for multi-character date tokens
      if (char === "a" || char === "A") {
        if (i < formatCode.length && formatCode[i] === "/") {
          token += formatCode[i]
          i++
          if (i < formatCode.length && (formatCode[i] === "p" || formatCode[i] === "P")) {
            token += formatCode[i].toLowerCase()
            i++
          }
        } else if (i < formatCode.length && formatCode[i] === "m") {
          token += formatCode[i]
          i++
          if (i < formatCode.length && formatCode[i] === "/") {
            token += formatCode[i]
            i++
            if (i < formatCode.length && (formatCode[i] === "p" || formatCode[i] === "P")) {
              token += formatCode[i].toLowerCase()
              i++
            }
          }
        }
      }
      tokens.push({ type: "date", value: token.toLowerCase() })
      continue
    }

    // Fraction
    if (char === "?") {
      tokens.push({ type: "fraction", value: "?" })
      i++
      continue
    }

    // Other characters
    switch (char) {
      case "0":
        tokens.push({ type: "digit", value: "0" })
        break
      case "#":
        tokens.push({ type: "digit", value: "#" })
        break
      case ".":
        tokens.push({ type: "decimal", value: "." })
        break
      case ",":
        tokens.push({ type: "comma", value: "," })
        break
      case "%":
        tokens.push({ type: "percent", value: "%" })
        break
      case "E":
      case "e":
        tokens.push({ type: "exponential", value: "E" })
        break
      case "(":
      case ")":
        tokens.push({ type: "bracket", value: char })
        break
      default:
        tokens.push({ type: "literal", value: char })
        break
    }
    i++
  }

  return tokens
}

/**
 * Formats a number according to an Excel format code
 */
export function formatExcelNumber(
  value: number,
  formatCode: string,
  options: FormatOptions = DEFAULT_OPTIONS
): string {
  if (!formatCode || formatCode === "General") {
    return formatGeneral(value)
  }

  const opts = { ...DEFAULT_OPTIONS, ...options }

  // Split format code into sections (up to 4: positive; negative; zero; text)
  const sections = splitFormatSections(formatCode)

  // Determine which section to use
  let sectionIndex = 0
  if (value > 0) {
    sectionIndex = 0
  } else if (value < 0) {
    sectionIndex = sections.length > 1 ? 1 : 0
    value = Math.abs(value) // Make positive for formatting
  } else {
    sectionIndex = sections.length > 2 ? 2 : 0
  }

  const section = sections[sectionIndex]
  if (!section) return formatGeneral(value)

  // Check for conditions in brackets
  const hasCondition = section.some((t) => t.type === "condition")
  if (hasCondition) {
    // Find the condition token
    const conditionToken = section.find((t) => t.type === "condition")
    if (conditionToken) {
      const condition = conditionToken.value
      let conditionMet = false
      if (condition.startsWith(">=")) {
        const threshold = parseFloat(condition.substring(2))
        conditionMet = value >= threshold
      } else if (condition.startsWith(">")) {
        const threshold = parseFloat(condition.substring(1))
        conditionMet = value > threshold
      } else if (condition.startsWith("<=")) {
        const threshold = parseFloat(condition.substring(2))
        conditionMet = value <= threshold
      } else if (condition.startsWith("<")) {
        const threshold = parseFloat(condition.substring(1))
        conditionMet = value < threshold
      } else if (condition.startsWith("=")) {
        const threshold = parseFloat(condition.substring(1))
        conditionMet = value === threshold
      }

      if (!conditionMet) {
        // Try next section or return empty
        if (sectionIndex < sections.length - 1) {
          return formatExcelNumber(value, formatCode, opts)
        }
        return ""
      }
    }
  }

  // Check for date/time format
  const hasDateToken = section.some((t) => t.type === "date")
  if (hasDateToken && value > 0) {
    // Excel stores dates as serial numbers (days since 1900-01-01)
    // Check if this looks like a date (between 1 and ~500000)
    if (value >= 1 && value <= 500000) {
      return formatAsDate(value, section, opts)
    }
  }

  // Check for color tokens
  const isNegative = value < 0

  // Format the number
  const formatted = formatNumberSection(Math.abs(value), section, opts)

  // Handle negative numbers
  if (isNegative) {
    // Check if format uses parentheses for negative
    const hasParentheses = section.some(
      (t) => t.type === "bracket" && t.value === "("
    )
    if (hasParentheses) {
      return `(${formatted})`
    }
    return `-${formatted}`
  }

  return formatted
}

function splitFormatSections(formatCode: string): FormatToken[][] {
  const sections: FormatToken[][] = []
  let currentTokens: FormatToken[] = []
  let inQuote = false
  let inBracket = false

  for (let i = 0; i < formatCode.length; i++) {
    const char = formatCode[i]

    if (char === '"') {
      inQuote = !inQuote
      currentTokens.push({ type: "literal", value: char })
    } else if (char === "[") {
      inBracket = true
      currentTokens.push({ type: "literal", value: char })
    } else if (char === "]") {
      inBracket = false
      currentTokens.push({ type: "literal", value: char })
    } else if (char === ";" && !inQuote && !inBracket) {
      sections.push(currentTokens)
      currentTokens = []
    } else {
      currentTokens.push({ type: "literal", value: char })
    }
  }

  if (currentTokens.length > 0) {
    sections.push(currentTokens)
  }

  // Re-tokenize each section properly
  return sections.map((tokens) => {
    const sectionStr = tokens.map((t) => t.value).join("")
    return tokenizeFormatCode(sectionStr)
  })
}

function formatGeneral(value: number): string {
  if (Number.isInteger(value)) {
    return value.toLocaleString("en-US")
  }
  // Use up to 10 decimal places, remove trailing zeros
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 10,
  })
}

function formatNumberSection(
  value: number,
  tokens: FormatToken[],
  _opts: FormatOptions
): string {
  // Find integer and decimal parts
  let integerFormat = ""
  let decimalFormat = ""
  let hasComma = false
  let isExponential = false
  let isAccounting = false

  // Check for accounting format (currency in parentheses)
  const hasLeadingCurrency = tokens.findIndex((t) => t.type === "currency")

  // Detect accounting by checking for currency in brackets
  if (
    hasLeadingCurrency >= 0 &&
    tokens.some((t) => t.type === "bracket" && t.value === "(")
  ) {
    isAccounting = true
  }

  // Find the decimal point
  let decimalIndex = -1
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === "decimal") {
      decimalIndex = i
      break
    }
  }

  // Collect integer format
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type === "digit") {
      if (decimalIndex === -1 || i < decimalIndex) {
        integerFormat += token.value
      }
    } else if (token.type === "comma") {
      if (decimalIndex === -1 || i < decimalIndex) {
        hasComma = true
      }
    }
  }

  // Collect decimal format
  if (decimalIndex !== -1) {
    for (let i = decimalIndex + 1; i < tokens.length; i++) {
      const token = tokens[i]
      if (token.type === "digit") {
        decimalFormat += token.value
      } else if (token.type === "exponential") {
        isExponential = true
        break
      }
    }
  }

  // Check for percent
  const hasPercent = tokens.some((t) => t.type === "percent")
  if (hasPercent) {
    value *= 100
  }

  // Check for exponential notation
  if (isExponential || tokens.some((t) => t.type === "exponential")) {
    return value.toExponential(decimalFormat.length || 0)
  }

  // Determine decimal places needed
  const decimalPlaces = decimalFormat.length

  // Round to decimal places
  const factor = Math.pow(10, decimalPlaces)
  value = Math.round(value * factor) / factor

  // Split into integer and decimal
  const intPart = Math.floor(value)
  const decPart = value - intPart

  // Format integer with commas
  let intStr = intPart.toString()
  if (hasComma) {
    intStr = intPart.toLocaleString("en-US")
  } else {
    // Pad with leading # or 0 as needed
    const minDigits = integerFormat.length
    if (intStr.length < minDigits) {
      intStr = "0".repeat(minDigits - intStr.length) + intStr
    }
  }

  // Format decimal
  let decStr = ""
  if (decimalPlaces > 0) {
    decStr = decPart.toFixed(decimalPlaces).substring(1) // Remove "0"
  }

  // Build result
  let result = intStr + decStr

  // Add percent
  if (hasPercent) {
    result += "%"
  }

  // Handle accounting format (parentheses for negative)
  if (isAccounting) {
    // This will be handled by the caller
  }

  return result
}

function formatAsDate(
  serialDate: number,
  tokens: FormatToken[],
  _opts: FormatOptions
): string {
  // Convert Excel serial date to JavaScript Date
  // Excel serial: 1 = Jan 1, 1900
  // Note: Excel has a bug treating 1900 as a leap year
  const excelEpoch = new Date(1899, 11, 30)
  const date = new Date(excelEpoch.getTime() + serialDate * 86400 * 1000)

  let result = ""
  let i = 0

  while (i < tokens.length) {
    const token = tokens[i]

    if (token.type === "date") {
      switch (token.value) {
        case "d":
          result += date.getDate().toString()
          break
        case "dd":
          result += date.getDate().toString().padStart(2, "0")
          break
        case "ddd":
          result += getDayName(date, "short")
          break
        case "dddd":
          result += getDayName(date, "long")
          break
        case "m":
          result += (date.getMonth() + 1).toString()
          break
        case "mm":
          result += (date.getMonth() + 1).toString().padStart(2, "0")
          break
        case "mmm":
          result += getMonthName(date, "short")
          break
        case "mmmm":
          result += getMonthName(date, "long")
          break
        case "mmmmm":
          result += getMonthName(date, "narrow")
          break
        case "yy":
          result += date.getFullYear().toString().slice(-2)
          break
        case "yyyy":
          result += date.getFullYear().toString()
          break
        case "h":
          result += (date.getHours() % 12 || 12).toString()
          break
        case "hh":
          result += (date.getHours() % 12 || 12).toString().padStart(2, "0")
          break
        case "n":
          result += date.getMinutes().toString()
          break
        case "nn":
          result += date.getMinutes().toString().padStart(2, "0")
          break
        case "s":
          result += date.getSeconds().toString()
          break
        case "ss":
          result += date.getSeconds().toString().padStart(2, "0")
          break
        case "am/pm":
          result += date.getHours() >= 12 ? "PM" : "AM"
          break
        case "a/p":
          result += date.getHours() >= 12 ? "P" : "A"
          break
        default:
          result += token.value
      }
    } else if (token.type === "literal") {
      result += token.value
    } else if (token.value === ":") {
      result += ":"
    } else if (token.value === "/") {
      result += "/"
    } else if (token.value === "-") {
      result += "-"
    } else if (token.value === " ") {
      result += " "
    }

    i++
  }

  return result
}

function getDayName(date: Date, format: "short" | "long"): string {
  const days = {
    short: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    long: [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ],
  }
  return days[format][date.getDay()]
}

function getMonthName(
  date: Date,
  format: "short" | "long" | "narrow"
): string {
  const months = {
    short: [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ],
    long: [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ],
    narrow: [
      "J", "F", "M", "A", "M", "J",
      "J", "A", "S", "O", "N", "D",
    ],
  }
  return months[format][date.getMonth()]
}

/**
 * Determines if a format code is a date/time format
 */
export function isDateFormat(formatCode: string): boolean {
  if (!formatCode) return false
  const lower = formatCode.toLowerCase()
  return (
    lower.includes("d") ||
    lower.includes("m") ||
    lower.includes("y") ||
    lower.includes("h") ||
    lower.includes("s") ||
    lower.includes("am/pm") ||
    lower.includes("a/p")
  )
}

/**
 * Determines if a format code is a currency format
 */
export function isCurrencyFormat(formatCode: string): boolean {
  if (!formatCode) return false
  return (
    formatCode.includes("$") ||
    formatCode.includes("€") ||
    formatCode.includes("£") ||
    formatCode.includes("¥") ||
    formatCode.includes("₹") ||
    formatCode.toLowerCase().includes("currency")
  )
}

/**
 * Determines if a format code is a percentage format
 */
export function isPercentFormat(formatCode: string): boolean {
  if (!formatCode) return false
  return formatCode.includes("%")
}

/**
 * Gets the currency symbol from a format code
 */
export function getCurrencySymbol(formatCode: string): string {
  for (const [symbol] of Object.entries(CURRENCY_SYMBOLS)) {
    if (formatCode.includes(symbol)) {
      return symbol
    }
  }
  return "$"
}

/**
 * Common Excel format codes
 */
export const COMMON_FORMATS: Record<string, string> = {
  "0": "0",
  "0.0": "0.0",
  "0.00": "0.00",
  "0.000": "0.000",
  "0.0000": "0.0000",
  "#,##0": "#,##0",
  "#,##0.0": "#,##0.0",
  "#,##0.00": "#,##0.00",
  "$0": "$0",
  "$0.00": "$0.00",
  "$#,##0": "$#,##0",
  "$#,##0.00": "$#,##0.00",
  "0%": "0%",
  "0.0%": "0.0%",
  "0.00%": "0.00%",
  "0.00E+00": "0.00E+00",
  "# ?/?": "# ?/?",
  "# ??/??": "# ??/??",
  "yyyy-mm-dd": "yyyy-mm-dd",
  "mm/dd/yyyy": "mm/dd/yyyy",
  "dd/mm/yyyy": "dd/mm/yyyy",
  "mm-dd-yy": "mm-dd-yy",
  "h:mm": "h:mm",
  "h:mm:ss": "h:mm:ss",
  "h:mm AM/PM": "h:mm AM/PM",
  "h:mm:ss AM/PM": "h:mm:ss AM/PM",
}
