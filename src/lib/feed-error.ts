/** PostgREST returns plain error objects rather than Error instances. */
export function feedErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = String(error.code)
    if (code === "25006") return "Сервіс стрічки тимчасово недоступний. Спробуйте пізніше."
    if (code === "42501") return "Немає доступу до стрічки. Спробуйте вийти та увійти знову."
    if (code === "P0001" && "message" in error && String(error.message).includes("rate_limit_exceeded")) return "Забагато запитів. Зачекайте хвилину та спробуйте знову."
    if (code.startsWith("PGRST")) return "Не вдалося отримати стрічку з бази. Спробуйте ще раз пізніше."
  }
  if (error instanceof Error && /fetch|network|load failed/i.test(error.message)) return "Не вдалося з’єднатися із сервером. Перевірте інтернет і повторіть спробу."
  return "Не вдалося завантажити дописи. Повторіть спробу."
}
