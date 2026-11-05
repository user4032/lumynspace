export type SupportField = "email" | "name" | "subject" | "message"
export type SupportFields = Record<SupportField, string>
export type SupportFieldErrors = Partial<Record<SupportField, string>>
const emailPattern = /^[^\s<>@,;:"()[\]\\\r\n]+@(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i

export function validSupportEmail(value: string) { return value.length <= 254 && emailPattern.test(value) }

export function validateSupportFields(input: SupportFields): SupportFieldErrors {
  const errors: SupportFieldErrors = {}
  const email = input.email.trim(), name = input.name.trim(), subject = input.subject.trim(), message = input.message.trim()
  if (!email) errors.email = "Вкажіть email, на який надіслати відповідь."
  else if (!validSupportEmail(email)) errors.email = "Вкажіть повну email-адресу, наприклад name@example.com."
  if (name.length > 80 || /[\r\n\x00-\x1f\x7f]/.test(name)) errors.name = "Вкажіть ім’я до 80 символів, без перенесення рядків."
  if (!subject) errors.subject = "Додайте тему звернення."
  else if (subject.length < 3 || subject.length > 120 || /[\r\n\x00-\x1f\x7f]/.test(subject)) errors.subject = "Тема має містити від 3 до 120 символів в одному рядку."
  if (!message) errors.message = "Опишіть ваше питання або проблему."
  else if (message.length < 10 || message.length > 5000 || /\x00/.test(message)) errors.message = "Повідомлення має містити від 10 до 5000 символів."
  return errors
}
