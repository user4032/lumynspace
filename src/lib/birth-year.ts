export function calendarYear() { return new Date().getUTCFullYear() }

export function validBirthYear(value: number, year = calendarYear()) {
  return Number.isInteger(value) && value >= year - 100 && value <= year - 16
}
