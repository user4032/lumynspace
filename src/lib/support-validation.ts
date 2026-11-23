import { DEFAULT_LOCALE, type Locale } from "./i18n/config"
import { translate } from "./i18n/translate"

export type SupportField = "email" | "name" | "subject" | "message"
export type SupportFields = Record<SupportField, string>
export type SupportFieldErrors = Partial<Record<SupportField, string>>
const emailPattern = /^[^\s<>@,;:"()[\]\\\r\n]+@(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i

export function validSupportEmail(value: string) { return value.length <= 254 && emailPattern.test(value) }

export function validateSupportFields(input: SupportFields, locale: Locale = DEFAULT_LOCALE): SupportFieldErrors {
  const errors: SupportFieldErrors = {}
  const email = input.email.trim(), name = input.name.trim(), subject = input.subject.trim(), message = input.message.trim()
  if (!email) errors.email = translate(locale, "support.error.emailRequired")
  else if (!validSupportEmail(email)) errors.email = translate(locale, "support.error.emailInvalid")
  if (name.length > 80 || /[\r\n\x00-\x1f\x7f]/.test(name)) errors.name = translate(locale, "support.error.nameInvalid")
  if (!subject) errors.subject = translate(locale, "support.error.subjectRequired")
  else if (subject.length < 3 || subject.length > 120 || /[\r\n\x00-\x1f\x7f]/.test(subject)) errors.subject = translate(locale, "support.error.subjectInvalid")
  if (!message) errors.message = translate(locale, "support.error.messageRequired")
  else if (message.length < 10 || message.length > 5000 || /\x00/.test(message)) errors.message = translate(locale, "support.error.messageInvalid")
  return errors
}
