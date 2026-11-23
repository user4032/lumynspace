import test from "node:test"
import assert from "node:assert/strict"
import {
  AVAILABLE_LOCALES,
  DEFAULT_LOCALE,
  isAvailableLocale,
  isLocale,
  resolveLocale,
} from "../src/lib/i18n/config"
import { messages } from "../src/lib/i18n/messages"
import { translate } from "../src/lib/i18n/translate"
import { supportStatusLabel, supportDate } from "../src/lib/support-inbox"
import { formatSupportBytes, supportFileError, supportMediaHelp } from "../src/lib/support-media"
import { validateSupportFields } from "../src/lib/support-validation"

test("only Ukrainian, English, and Russian are selectable", () => {
  assert.deepEqual(AVAILABLE_LOCALES, ["uk", "en", "ru"])
  assert.equal(DEFAULT_LOCALE, "uk")
  for (const locale of AVAILABLE_LOCALES) {
    assert.equal(isAvailableLocale(locale), true)
    assert.equal(isLocale(locale), true)
  }
  assert.equal(isAvailableLocale("fi"), false)
  assert.equal(isLocale("fi"), true)
})

test("locale resolution rejects Finnish and accepts browser-style headers", () => {
  assert.equal(resolveLocale(null), "uk")
  assert.equal(resolveLocale("fi"), "uk")
  assert.equal(resolveLocale("fi-FI"), "uk")
  assert.equal(resolveLocale("fi, en;q=0.9"), "uk")
  assert.equal(resolveLocale("en-US"), "en")
  assert.equal(resolveLocale(" en-GB,uk;q=0.8 "), "en")
  assert.equal(resolveLocale("ru-RU;ru;q=0.9"), "ru")
  assert.equal(resolveLocale("xx-XX"), "uk")
})

test("English and Russian dictionaries cover every Ukrainian public key", () => {
  const publicPrefixes = ["pub.", "welcome.", "waitlist.", "about.", "contact.", "support."]
  const isPublicKey = (key: string) => key === "language.comingSoon" || publicPrefixes.some(prefix => key.startsWith(prefix))
  const ukKeys = Object.keys(messages.uk).filter(isPublicKey).sort()
  assert.ok(ukKeys.includes("language.comingSoon"))
  assert.ok(ukKeys.includes("welcome.metaTitle"))
  assert.ok(ukKeys.includes("support.thread.note"))
  for (const locale of AVAILABLE_LOCALES) {
    const localeKeys = Object.keys(messages[locale]).filter(isPublicKey).sort()
    assert.deepEqual(localeKeys, ukKeys, `missing or extra public keys in ${locale}`)
    for (const key of ukKeys) {
      assert.equal(typeof messages[locale][key as keyof typeof messages.uk], "string", `${locale}.${key}`)
      assert.ok(messages[locale][key as keyof typeof messages.uk]!.length > 0, `${locale}.${key} is empty`)
    }
  }
  assert.equal(translate("en", "language.comingSoon"), "Coming soon")
  assert.equal(translate("ru", "language.comingSoon"), "Скоро будет")
})

test("music setup points only to Spotify and profile tracks show localized progress and play count", () => {
  for (const locale of AVAILABLE_LOCALES) {
    const hint = messages[locale]["settings.style.lastfmHint"] ?? ""
    assert.doesNotMatch(hint, /Apple Music/i)
    assert.match(hint, /Spotify/)
    assert.ok(translate(locale, "profile.music.progress").length)
    const plays = translate(locale, "profile.music.plays", { count: 12 })
    assert.match(plays, /12/)
    assert.doesNotMatch(plays, /\{count\}/)
  }
  assert.equal(translate("fi", "profile.music.progress"), messages.en["profile.music.progress"])
})

test("Finnish keeps legacy strings but falls back to English for new keys", () => {
  assert.equal(translate(resolveLocale("fi"), "support.form.title"), messages.uk["support.form.title"])
  assert.equal(translate("fi", "support.api.sendFailed"), messages.en["support.api.sendFailed"])
  assert.equal(translate("fi", "support.thread.chatDesc"), messages.en["support.thread.chatDesc"])
})

test("support form validation errors follow the requested locale", () => {
  const invalid = { email: "person@", name: "", subject: "ab", message: "short" }
  assert.deepEqual(validateSupportFields({ email: "person@example.com", name: "Іван", subject: "Потрібна допомога", message: "Не працює завантаження відео." }, "en"), {})
  assert.match(validateSupportFields(invalid, "uk").email!, /повну email-адресу/)
  assert.match(validateSupportFields(invalid, "en").email!, /full email address/)
  assert.match(validateSupportFields(invalid, "ru").email!, /полный email/)
  assert.match(validateSupportFields(invalid, "en").subject!, /3 to 120 characters/)
  assert.match(validateSupportFields(invalid, "ru").message!, /от 10 до 5000 символов/)
})

test("support media errors, sizes, statuses, and dates follow the requested locale", () => {
  assert.equal(supportMediaHelp("en"), messages.en["support.media.help"])
  assert.match(supportFileError({ name: "bad.txt", size: 1 }, "en")!, /isn’t supported/)
  assert.match(supportFileError({ name: "photo.png", size: 0 }, "ru")!, /пустой/)
  assert.match(formatSupportBytes(2 * 1024 * 1024, "en"), /MB/)
  assert.match(formatSupportBytes(2 * 1024 * 1024, "ru"), /МБ/)
  assert.match(formatSupportBytes(512 * 1024, "en"), /KB/)
  assert.equal(supportStatusLabel("open", "en"), "New")
  assert.equal(supportStatusLabel("closed", "ru"), messages.ru["support.status.closed"])
  const createdAt = "2026-11-24T10:00:00.000Z"
  assert.notEqual(supportDate(createdAt, "en"), supportDate(createdAt, "uk"))
})
