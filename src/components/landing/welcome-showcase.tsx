"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, ArrowRightFromLine, CalendarClock, Check, CheckCheck, ChevronDown, FileJson, Laptop, Music2, QrCode, ShieldCheck, Smartphone } from "lucide-react"
import { PostCard } from "@/components/feed/post-card"
import { NowPlaying } from "@/components/profile/profile-widgets"
import { UserAvatar } from "@/components/user-avatar"
import { Button } from "@/components/ui/button"
import { usePublicAccount } from "@/components/public-account"
import { LogoMark } from "@/components/logo"
import type { Post, User } from "@/types"

const AUTHOR: User = { id: "welcome-showcase-author", username: "olena", name: "Олена Коваль", bio: "Дизайн, музика й думки між справами", status: "", joinedAt: "2026-01-01T12:00:00.000Z", followers: 0, following: 0, postsCount: 0, accentColor: "#609b8b" }
const EXAMPLE: Post = { id: "welcome-import-example", author: AUTHOR, content: "Зібрала першу версію свого проєкту. Залишаю тут — і йду гуляти.", media: [], createdAt: "2026-11-23T12:00:00.000Z", lights: 0, lit: false, replies: 0, reposts: 0, reposted: false, mode: "permanent", audience: "public" }

function FeatureLink({ href, children }: { href: string; children: ReactNode }) {
  const account = usePublicAccount()
  return <Link className="welcome-story-link" href={account.status === "signed-in" ? href : `/login?next=${encodeURIComponent(href)}`}>{children}<ArrowRight aria-hidden/></Link>
}

function ImportScene() {
  const [after, setAfter] = useState(false)
  return <div className="welcome-scene welcome-import-scene" data-import-scene>
    <div className="welcome-scene-toolbar"><FileJson aria-hidden/><span>Перенесення допису</span><span className="welcome-example-label">Приклад</span></div>
    <div className="welcome-scene-switch" aria-label="Вигляд прикладу перенесення">
      <button type="button" aria-pressed={!after} onClick={() => setAfter(false)}>Архів X</button>
      <button type="button" aria-pressed={after} onClick={() => setAfter(true)}>У Lumyn</button>
    </div>
    <div className="welcome-import-content" data-import-result>
      {after ? <div key="lumyn" data-surface-reveal><div className="welcome-import-result"><Check aria-hidden/>Той самий текст — у вашій стрічці</div><div inert aria-hidden="true"><PostCard post={EXAMPLE}/></div></div> : <div key="archive" data-surface-reveal>
        <div className="welcome-archive-file"><FileJson aria-hidden/><div><strong>tweets.js</strong><span>Текст допису з вашого архіву</span></div><Check aria-hidden/></div>
        <blockquote>{EXAMPLE.content}</blockquote>
        <div className="welcome-import-path"><span>X</span><ArrowRight aria-hidden/><LogoMark/><span>Lumyn</span></div>
      </div>}
    </div>
    <p className="welcome-scene-caption">До 25 текстових дописів за імпорт. Медіа не переноситься.</p>
  </div>
}

function MusicScene() {
  return <div className="welcome-scene welcome-music-scene">
    <div className="welcome-scene-toolbar"><Music2 aria-hidden/><span>Музика у профілі</span><span className="welcome-example-label">Приклад</span></div>
    <div className="welcome-music-profile" style={{ ["--accent-user" as string]: "#67a18c" }}>
      <div className="welcome-music-cover"><span>У своєму ритмі</span><Music2 aria-hidden/></div>
      <div className="welcome-music-person"><UserAvatar user={AUTHOR} size="xl"/><div><strong>{AUTHOR.name}</strong><span>@{AUTHOR.username}</span></div></div>
      <p>{AUTHOR.bio}</p>
      <NowPlaying track={{title:"Нічне місто",artist:"Lumyn FM"}}/>
    </div>
    <div className="welcome-music-path"><span>Spotify</span><ArrowRight aria-hidden/><span>Last.fm</span><ArrowRight aria-hidden/><span>Lumyn</span></div>
    <p className="welcome-scene-caption">Демонстраційний трек. Ваш статус підтягується через Last.fm.</p>
  </div>
}

function DraftScene() {
  return <div className="welcome-scene welcome-draft-scene">
    <div className="welcome-scene-toolbar"><CalendarClock aria-hidden/><span>Ваші публікації</span><span className="welcome-example-label">Приклад</span></div>
    <div className="welcome-draft-timeline">
      <div className="welcome-draft-row"><span className="welcome-timeline-dot"/><div><span>Зараз · чернетка</span><h3>Думка після робочого дня</h3><p>Повернуся до тексту, коли буде час.</p></div><FileJson aria-hidden/></div>
      <div className="welcome-draft-row"><span className="welcome-timeline-dot is-scheduled"/><div><span>Завтра, 18:30 · заплановано</span><h3>Перша версія мого проєкту</h3><p>Готово до публікації у вибраний час.</p></div><CalendarClock aria-hidden/></div>
      <div className="welcome-draft-summary"><CheckCheck aria-hidden/><p>Одна думка зараз.<br/><strong>Допис — коли ви вирішите.</strong></p></div>
    </div>
    <p className="welcome-scene-caption">Приклад центру публікацій. Нічого не публікується з цієї сторінки.</p>
  </div>
}

function DeviceScene() {
  const [state, setState] = useState<"pending" | "approved" | "rejected">("pending")
  return <div className="welcome-scene welcome-device-scene" data-device-demo>
    <div className="welcome-scene-toolbar"><QrCode aria-hidden/><span>Підтвердження з телефона</span><span className="welcome-example-label">Демо</span></div>
    <div className="welcome-device-card">
      <div className="welcome-device-icons"><Laptop aria-hidden/><ArrowRight aria-hidden/><Smartphone aria-hidden/></div>
      <h3>Це ви входите в Lumyn?</h3><p>Новий пристрій · Windows</p>
      <div className="welcome-device-code"><span>Звірте код на обох пристроях</span><strong>1 0 6 9</strong></div>
      <div className="welcome-device-response" aria-live="polite">
        {state === "pending" ? <div className="welcome-device-actions"><Button type="button" variant="outline" onClick={() => setState("rejected")}>Це не я</Button><Button type="button" onClick={() => setState("approved")}>Це я <Check aria-hidden/></Button></div> : <div data-surface-reveal key={state}><ShieldCheck aria-hidden/><strong>{state === "approved" ? "Вхід підтверджено" : "Вхід відхилено"}</strong><button type="button" onClick={() => setState("pending")}>Спробувати ще раз</button></div>}
      </div>
    </div>
    <p className="welcome-scene-caption">Інтерактивний приклад. Він не виконує вхід і не підключає пристрій.</p>
  </div>
}

export function WelcomeShowcase() {
  return <section className="welcome-stories" id="welcome-features" aria-labelledby="welcome-stories-title">
    <div data-surface-reveal className="welcome-stories-heading"><p className="welcome-section-label">Уже в Lumyn</p><h2 id="welcome-stories-title">Дописи з X.<br/>Ваш Spotify у профілі.</h2><p>Переносьте свої тексти, показуйте музику, плануйте публікації та підтверджуйте вхід із телефона.</p></div>
    <article data-surface-reveal className="welcome-story" id="welcome-x">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><ArrowRightFromLine aria-hidden/>Перенесення з X</p><h3>Ваші думки<br/>не мають загубитися</h3><p>Тексти, які ви вже написали, можуть стати початком вашої стрічки у Lumyn. Завантажте архів X, відкрийте файл tweets.js і перегляньте дописи перед перенесенням.</p><ul><li><Check aria-hidden/>До 25 текстових дописів за один імпорт</li><li><Check aria-hidden/>Без пароля або підключення акаунта X</li><li><Check aria-hidden/>Звичайні постійні дописи у вашому профілі</li></ul><FeatureLink href="/settings/privacy#x-import">Перенести дописи</FeatureLink></div>
      <ImportScene/>
    </article>
    <article data-surface-reveal className="welcome-story is-reversed" id="welcome-music">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><Music2 aria-hidden/>Spotify у профілі</p><h3>Музика теж<br/>розповідає про вас</h3><p>Нехай друзі побачать, що зараз у ваших навушниках. Підключіть Spotify до Last.fm, а свій нік Last.fm додайте у налаштуваннях Lumyn — трек підтягнеться у профіль.</p><p className="welcome-story-note">Так само можна підключити інший музичний сервіс, який передає прослуховування в Last.fm, або вказати трек вручну.</p><FeatureLink href="/settings#style">Налаштувати музику</FeatureLink></div>
      <MusicScene/>
    </article>
    <article data-surface-reveal className="welcome-story" id="welcome-drafts">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><CalendarClock aria-hidden/>Чернетки та планування</p><h3>Думка приходить зараз.<br/>Допис може зачекати.</h3><p>Збережіть незавершений текст у чернетках, допрацюйте його пізніше або виберіть час публікації. Усе зібрано в одному центрі публікацій.</p><ul><li><Check aria-hidden/>Чернетки видно лише вам</li><li><Check aria-hidden/>Можна повернутися до тексту з іншого пристрою</li><li><Check aria-hidden/>Публікація у вибраний час</li></ul><FeatureLink href="/projects/drafts">Відкрити чернетки</FeatureLink></div>
      <DraftScene/>
    </article>
    <article data-surface-reveal className="welcome-story is-reversed" id="welcome-devices">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><QrCode aria-hidden/>Вхід через телефон</p><h3>Новий пристрій.<br/>Ваше підтвердження.</h3><p>Відкрийте Lumyn на комп’ютері, відскануйте QR-код телефоном і підтвердьте вхід зі свого акаунта. Перед підтвердженням звірте пристрій і код.</p><p className="welcome-story-note">Ваш двофакторний захист залишається активним. Переглядати й завершувати сесії можна в налаштуваннях пристроїв.</p><FeatureLink href="/settings/devices">Переглянути пристрої</FeatureLink></div>
      <DeviceScene/>
    </article>
  </section>
}

const COMPARISONS = {
  feed: { names:["Підписки","Для тебе"], rows:[
    ["Автори","Ті, кого ви читаєте, та проєкти, за якими стежите","Знайомі й нові автори з обраним вами балансом"],
    ["Порядок","За часом публікації","Рекомендації з поясненням, чому ви їх бачите"],
    ["Керування","Ви обираєте, на кого підписатися","Два повзунки: знайомі / нові та текст / медіа"],
  ]},
  posts: { names:["Звичайний допис","Glow"], rows:[
    ["Термін","Зберігається постійно","Починається з 24 годин від публікації"],
    ["Світло","Подяка автору","Кожне світло додає годину, до 72 годин загалом"],
    ["25 світел","Залишається постійним","Стає постійним; прибирання світла це не скасовує"],
  ]},
}

export function WelcomeComparisons({ glow, tuner }: { glow: ReactNode; tuner: ReactNode }) {
  const [mode, setMode] = useState<"feed" | "posts">("feed")
  const comparison = COMPARISONS[mode]
  return <section data-surface-reveal className="welcome-comparisons" id="welcome-compare" aria-labelledby="welcome-compare-title">
    <div className="welcome-stories-heading"><p className="welcome-section-label">Різниця, яку варто знати</p><h2 id="welcome-compare-title">Оберіть свій спосіб<br/>бути у Lumyn</h2><p>Дві стрічки та два формати допису. Кожен — для своєї ситуації.</p></div>
    <div className="welcome-compare-switch" aria-label="Що порівняти"><button type="button" aria-pressed={mode === "feed"} onClick={() => setMode("feed")}>Режими стрічки</button><button type="button" aria-pressed={mode === "posts"} onClick={() => setMode("posts")}>Формати дописів</button></div>
    <div className="welcome-compare-layout"><div className="welcome-compare-table"><table><caption className="sr-only">Порівняння: {comparison.names.join(" та ")}</caption><thead><tr><th scope="col">Що важливо</th>{comparison.names.map(name => <th scope="col" key={name}>{name}</th>)}</tr></thead><tbody>{comparison.rows.map(([label,first,second]) => <tr key={label}><th scope="row">{label}</th><td>{first}</td><td>{second}</td></tr>)}</tbody></table></div>
      <div className="welcome-compare-demo"><div hidden={mode !== "feed"}>{tuner}</div><div hidden={mode !== "posts"}>{glow}</div></div>
    </div>
  </section>
}

export function WelcomeFaq() {
  return <section data-surface-reveal className="welcome-faq" aria-labelledby="welcome-faq-title"><div><p className="welcome-section-label">Перед першим дописом</p><h2 id="welcome-faq-title">Кілька відповідей</h2></div><div>
    {[
      ["Як приєднатися?","Lumyn працює за запрошеннями, з 16 років. Якщо у вас є код — відкрийте «Увійти з кодом». Якщо коду немає, можна забронювати нік на цій сторінці."],
      ["Мої дописи зникають без світла?","Звичайні дописи залишаються постійно, незалежно від реакцій. Тимчасовий формат Glow ви обираєте окремо під час створення допису."],
      ["Як додати Spotify до профілю?","Спочатку підключіть Spotify до Last.fm. Потім у Lumyn відкрийте «Налаштування → Стиль» і вкажіть нік Last.fm. Замість автоматичного статусу можна ввести назву треку й виконавця вручну."],
      ["Чи перенесуться фотографії з X?","Наявний імпорт переносить текст із файлу tweets.js, до 25 дописів за раз. Фотографії, відео та відповіді з архіву не переносяться."],
    ].map(([question,answer]) => <details key={question}><summary>{question}<ChevronDown aria-hidden/></summary><p>{answer}</p></details>)}
  </div></section>
}
