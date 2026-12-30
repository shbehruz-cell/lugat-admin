import {ArrowRight, Eye, EyeOff, Lock, TriangleAlert, User} from "lucide-react"
import {type KeyboardEvent, type SyntheticEvent, useEffect, useState} from "react"
import {Navigate, useNavigate} from "react-router"
import {ErrorAlert} from "@/components/page.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Checkbox} from "@/components/ui/checkbox.tsx"
import {Field, FieldGroup, FieldLabel} from "@/components/ui/field.tsx"
import {Input} from "@/components/ui/input.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {API_PREFIX, BASE, getToken, nextPath, saveToken} from "@/lib/api.ts"

function toError(status: number, result: {attempts_left?: number, retry_after?: number} | null) {
  if (status === 429) {
    return "Juda ko'p xato urinish. " + Math.ceil((result?.retry_after ?? 900) / 60) + " daqiqadan so'ng qayta urinib ko'ring."
  }

  if (status === 401) {
    return "Login yoki parol noto'g'ri." + (result?.attempts_left ? " " + result.attempts_left + " ta urinish qoldi." : "")
  }

  return "Serverda xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring."
}

const ENTRIES = [
  {word: "pearl", sound: "/pɜːl/", part: "noun", level: "B2", meaning: "marvarid", example: "She wore a string of pearls."},
  {word: "journey", sound: "/ˈdʒɜːni/", part: "noun", level: "A2", meaning: "safar", example: "It was a long journey home."},
  {word: "light", sound: "/laɪt/", part: "noun", level: "A1", meaning: "yorug'lik", example: "Turn on the light, please."},
  {word: "knowledge", sound: "/ˈnɒlɪdʒ/", part: "noun", level: "B1", meaning: "bilim", example: "Knowledge is power."},
]

/** Katta ekranda chap tomondagi bezak qism */
function Showcase() {
  const [index, setIndex] = useState(0)
  const entry = ENTRIES[index]

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return
    }

    const timer = setInterval(() => setIndex((current) => (current + 1) % ENTRIES.length), 4500)
    return () => clearInterval(timer)
  }, [])

  return <aside className="relative hidden w-full max-w-md flex-col gap-8 lg:flex">
    <div className="flex items-center gap-3">
      <img src={BASE + "/logo.svg"} alt="" className="size-12" />
      <span className="text-2xl font-semibold">BlackPearl</span>
    </div>

    <div className="flex flex-col gap-8">
      <h2 className="max-w-md text-4xl leading-tight font-semibold text-balance">Har bir so'z shu yerdan boshlanadi</h2>

      <div aria-hidden className="max-w-md rounded-2xl bg-white/8 p-6 ring-1 ring-white/15 backdrop-blur">
        <div key={entry.word} className="flex animate-in flex-col gap-3 duration-700 fade-in slide-in-from-bottom-3 motion-reduce:animate-none">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs">{entry.part}</span>
            <span className="rounded-full bg-[oklch(0.82_0.1_185)] px-2.5 py-1 text-xs font-semibold text-[oklch(0.25_0.045_190)]">{entry.level}</span>
          </div>
          <p className="font-[Georgia,serif] text-5xl">{entry.word}</p>
          <p className="text-sm text-white/60">{entry.sound}</p>
          <p className="text-xl font-medium text-[oklch(0.85_0.09_185)]">{entry.meaning}</p>
          <p className="border-l-2 border-white/20 pl-3 text-sm text-white/70 italic">{entry.example}</p>
        </div>
      </div>

      <div aria-hidden className="flex gap-1.5">
        {ENTRIES.map((item, i) => <span key={item.word} className={"h-1.5 rounded-full transition-all duration-500 " + (i === index ? "w-8 bg-white" : "w-1.5 bg-white/30")} />)}
      </div>
    </div>

    <p className="text-sm text-white/55">Lug'atlar, so'zlar, ma'nolar va talaffuzlarni bitta joydan boshqaring.</p>
  </aside>
}

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [isShown, setShown] = useState(false)
  const [isRemembered, setRemembered] = useState(false)
  const [error, setError] = useState("")
  const [isPending, setPending] = useState(false)
  const [isCapsOn, setCapsOn] = useState(false)

  if (getToken() && !isPending) {
    return <Navigate to={nextPath(window.location.search)} replace />
  }

  const checkCaps = (e: KeyboardEvent) => setCapsOn(e.getModifierState?.("CapsLock") ?? false)

  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setPending(true)
    try {
      const response = await fetch(API_PREFIX + "/auth/login", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({username, password}),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        setError(toError(response.status, result))
        setPending(false)
        return
      }

      saveToken(result.data.access_token, isRemembered)
      navigate(nextPath(window.location.search), {replace: true})
    } catch {
      setError("Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.")
      setPending(false)
    }
  }

  // butun sahifa bitta to'q fonda, shuning uchun mavzudan qat'i nazar "dark"
  return <div className="dark relative flex min-h-svh items-center justify-center gap-20 overflow-clip bg-[oklch(0.25_0.045_190)] p-4 text-white sm:p-8">
    <div aria-hidden className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.09)_1px,transparent_1px)] bg-size-[22px_22px]" />
    <div aria-hidden className="absolute -top-32 -left-24 size-96 rounded-full bg-[oklch(0.6_0.11_185)] opacity-35 blur-3xl motion-safe:animate-[drift_14s_ease-in-out_infinite]" />
    <div aria-hidden className="absolute -right-24 -bottom-32 size-112 rounded-full bg-[oklch(0.5_0.12_220)] opacity-35 blur-3xl motion-safe:animate-[drift_18s_ease-in-out_infinite_reverse]" />

    <Showcase />

    <main className="relative w-full max-w-md">
      <div className="flex animate-in flex-col gap-7 rounded-3xl bg-white/8 p-6 shadow-2xl shadow-black/30 ring-1 ring-white/15 backdrop-blur-xl duration-500 fade-in slide-in-from-bottom-4 motion-reduce:animate-none sm:p-9">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src={BASE + "/logo.svg"} alt="BlackPearl" className="size-16" />
          <h1 className="text-3xl font-semibold">Xush kelibsiz</h1>
          <p className="text-sm text-white/65">Boshqaruv paneliga kirish uchun hisobingiz ma'lumotlarini kiriting.</p>
        </div>

        <form onSubmit={submit}>
          <FieldGroup className="gap-5">
            <ErrorAlert error={error} />
            <Field>
              <FieldLabel htmlFor="username">Login</FieldLabel>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Foydalanuvchi nomi" autoFocus required className="h-11 border-white/15 pl-10" />
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Parol</FieldLabel>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="password" type={isShown ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={checkCaps} onKeyUp={checkCaps} onBlur={() => setCapsOn(false)} autoComplete="current-password" placeholder="Parolingiz" required className="h-11 border-white/15 px-10" />
                <button type="button" onClick={() => setShown(!isShown)} aria-label={isShown ? "Parolni yashirish" : "Parolni ko'rsatish"} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground">
                  {isShown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {isCapsOn && <p className="flex items-center gap-1.5 text-xs text-amber-600"><TriangleAlert className="size-3.5" />Caps Lock yoqilgan</p>}
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="remember" checked={isRemembered} onCheckedChange={(value) => setRemembered(value === true)} />
              <FieldLabel htmlFor="remember" className="font-normal">Meni eslab qol</FieldLabel>
            </Field>
            <Button type="submit" size="lg" disabled={isPending} className="group h-11 text-base">
              {isPending && <Spinner />}
              {isPending ? "Tekshirilmoqda..." : "Kirish"}
              {!isPending && <ArrowRight className="transition-transform group-hover:translate-x-1" />}
            </Button>
          </FieldGroup>
        </form>

        <p className="text-center text-xs text-white/55">Parolni unutgan bo'lsangiz, bosh administratorga murojaat qiling.</p>
      </div>
    </main>
  </div>
}
