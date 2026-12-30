import {ArrowDown, ArrowLeft, ArrowUp, CircleCheck, Circle, ExternalLink, Plus, Save, Trash2} from "lucide-react"
import {useEffect, useRef, useState} from "react"
import {Link, type LoaderFunctionArgs, redirect, useBlocker, useLocation, useNavigate} from "react-router"
import {toast} from "sonner"
import AudioField from "@/components/audio.tsx"
import Confirm from "@/components/confirm.tsx"
import {Missing} from "@/components/dictionary-gate.tsx"
import {AreaField, ChipsField, ChoiceField, Combobox, Choice, TextField} from "@/components/form.tsx"
import {ErrorAlert, PageHeader} from "@/components/page.tsx"
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from "@/components/ui/alert-dialog.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card.tsx"
import {Input} from "@/components/ui/input.tsx"
import {Progress} from "@/components/ui/progress.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {Textarea} from "@/components/ui/textarea.tsx"
import {can, errorMessage, list, request, SITE_URL} from "@/lib/api.ts"
import {CEFR_LEVELS, pickDictionary, USAGES, usePageData} from "@/lib/content.ts"
import type {IDictionary, IExample, IMeaning, IPartOfSpeech, IPronunciation, IPronunciationCategory, IThesaurus, IWord} from "@/lib/types.ts"
import {countRemoved, emptyDraft, type IDraft, type IMeaningDraft, newExample, newMeaning, newPronunciation, newRelation, saveDraft, snapshot, toDraft, validate} from "@/lib/word-draft.ts"

/** id bo'lmasa — yangi so'z */
export async function wordLoader({params, request: req}: LoaderFunctionArgs) {
  const word = params.id ? await request<IWord>("/words/" + params.id) : null
  const dictionary = word
    ? await request<IDictionary>("/dictionaries/" + word.dictionary_id)
    : pickDictionary(await list<IDictionary>("/dictionaries"), req.url) ?? null
  if (!word && !can("words:create")) {
    return redirect("/words")
  }

  if (!dictionary) {
    return {word, dictionary, partsOfSpeech: [], categories: [], pronunciations: [], meanings: [], examples: [], thesaurus: null, words: []}
  }

  const [partsOfSpeech, categories, pronunciations, meanings, thesaurus, words] = await Promise.all([
    list<IPartOfSpeech>("/parts-of-speech?language_id=" + dictionary.source_language_id),
    list<IPronunciationCategory>("/pronunciation-categories?language_id=" + dictionary.source_language_id),
    word ? list<IPronunciation>("/pronunciations?word_id=" + word.id) : [],
    word ? list<IMeaning>("/meanings?word_id=" + word.id) : [],
    word ? request<IThesaurus>("/thesaurus/" + word.id).catch(() => null) : null,
    list<IWord>("/words?dictionary_id=" + dictionary.id),
  ])
  meanings.sort((a, b) => a.position - b.position)
  const examples = await Promise.all(meanings.map((meaning) => list<IExample>("/examples?meaning_id=" + meaning.id)))
  return {word, dictionary, partsOfSpeech, categories, pronunciations, meanings, examples, thesaurus, words}
}

type Data = Exclude<Awaited<ReturnType<typeof wordLoader>>, Response>

const RELATIONS = [
  {value: "synonym", title: "Sinonim"},
  {value: "antonym", title: "Antonim"},
  {value: "hyponym", title: "Giponim"},
  {value: "hypernym", title: "Giperonim"},
  {value: "related", title: "Bog'liq"},
]

export default function Word() {
  const data = usePageData<Data>()
  // saqlangandan keyin sahifa serverdagi holatdan qayta boshlanadi
  const {key} = useLocation()

  if (!data.dictionary) {
    return <Missing title="Lug'at yo'q" to="/dictionaries" action="Lug'at qo'shish" />
  }

  return <WordForm key={key} {...data} dictionary={data.dictionary} />
}

function WordForm({word, dictionary, partsOfSpeech, categories, pronunciations, meanings, examples, thesaurus, words}: Data & {dictionary: IDictionary}) {
  const navigate = useNavigate()
  const defaultCategory = categories.length ? String(categories[0].id) : ""
  const [initial] = useState<IDraft>(() => word ? toDraft(word, pronunciations, meanings, examples, thesaurus) : emptyDraft(defaultCategory))
  const [draft, setDraft] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [error, setError] = useState("")
  const [isSaving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<Record<number, boolean>>({})
  const [isConfirming, setConfirming] = useState(false)
  const [isDeleting, setDeleting] = useState(false)
  const isLeaving = useRef(false)
  const isDirty = snapshot(draft) !== snapshot(saved)
  const isUploading = Object.values(uploading).some(Boolean)
  const blocker = useBlocker(() => isDirty && !isLeaving.current)
  const related = words.filter((item) => item.id !== draft.id).map((item) => ({value: String(item.id), title: item.value}))

  useEffect(() => {
    if (!isDirty) {
      return
    }

    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [isDirty])

  const patch = (changes: Partial<IDraft>) => setDraft((current) => ({...current, ...changes}))
  const patchMeaning = (key: number, changes: Partial<IMeaningDraft>) => setDraft((current) => ({...current, meanings: current.meanings.map((item) => item.key === key ? {...item, ...changes} : item)}))
  const patchPronunciation = (key: number, changes: object) => setDraft((current) => ({...current, pronunciations: current.pronunciations.map((item) => item.key === key ? {...item, ...changes} : item)}))

  function move(index: number, step: number) {
    const next = [...draft.meanings]
    const [item] = next.splice(index, 1)
    next.splice(index + step, 0, item)
    patch({meanings: next.map((meaning, i) => ({...meaning, position: i + 1}))})
  }

  function addMeaning() {
    patch({meanings: [...draft.meanings, newMeaning(Math.max(0, ...draft.meanings.map((item) => item.position)) + 1)]})
  }

  function submit() {
    const message = validate(draft)
    setError(message)
    if (message) {
      toast.error(message)
      return
    }

    if (countRemoved(saved, draft)) {
      setConfirming(true)
      return
    }

    save()
  }

  async function save() {
    setConfirming(false)
    setSaving(true)
    setError("")
    const next = structuredClone(draft)
    const stored = structuredClone(saved)
    try {
      await saveDraft(next, stored, dictionary.id)
      toast.success(word ? "Saqlandi" : "So'z qo'shildi")
      isLeaving.current = true
      navigate("/words/" + next.id, {replace: true})
    } catch (e) {
      // saqlanib ulgurgan qismlar esda qoladi
      setDraft(next)
      setSaved(stored)
      setError("Saqlash to'xtadi: " + errorMessage(e) + ". Oldingi qismlar saqlandi — tuzatib, yana \"Saqlash\"ni bosing.")
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    try {
      await request("/words/" + draft.id, "DELETE")
      isLeaving.current = true
      navigate("/words?dictionary=" + dictionary.id)
    } catch (e) {
      setError(errorMessage(e))
      setDeleting(false)
    }
  }

  const filledMeanings = draft.meanings.filter((item) => item.value.trim())
  const checks = [
    {title: "So'z va turi", isDone: Boolean(draft.value.trim() && draft.partOfSpeechId)},
    {title: "Talaffuz", isDone: draft.pronunciations.some((item) => item.value.trim())},
    {title: "Audio", isDone: draft.pronunciations.some((item) => item.audio)},
    {title: "Ma'no", isDone: filledMeanings.length > 0},
    {title: "Har bir ma'noda misol", isDone: filledMeanings.length > 0 && filledMeanings.every((item) => item.examples.some((example) => example.value.trim()))},
    {title: "CEFR darajasi", isDone: filledMeanings.length > 0 && filledMeanings.every((item) => item.cefr)},
  ]
  const done = checks.filter((check) => check.isDone).length
  const canSaveWord = draft.id ? can("words:update") : can("words:create")
  const hasChildren = saved.meanings.length + saved.pronunciations.length > 0
  // yangi qator uchun "create", mavjudi uchun "update" va "delete" ruxsati kerak
  const locked = (resource: string, id?: number) => !can(resource + (id ? ":update" : ":create"))
  const fixed = (resource: string, id?: number) => Boolean(id) && !can(resource + ":delete")

  return <form noValidate onSubmit={(e) => {
    e.preventDefault()
    submit()
  }} className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="ghost" size="sm" asChild><Link to={"/words?dictionary=" + dictionary.id}><ArrowLeft />So'zlar ro'yxati</Link></Button>
      {word && <Button type="button" variant="outline" size="sm" asChild><a href={SITE_URL + "/words/" + word.id + "?dictionary=" + dictionary.id} target="_blank" rel="noreferrer"><ExternalLink />Saytda ko'rish</a></Button>}
    </div>

    <PageHeader title={word ? word.value : "Yangi so'z"} description={dictionary.title + " · so'zga tegishli barcha ma'lumotlar shu sahifada kiritiladi."}>
      {draft.id && <Button type="button" variant="destructive" size="icon" aria-label="So'zni o'chirish" disabled={!can("words:delete")} onClick={() => setDeleting(true)}><Trash2 /></Button>}
    </PageHeader>

    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card>
          <CardHeader><CardTitle>So'z</CardTitle></CardHeader>
          <CardContent>
            <fieldset disabled={!canSaveWord} className="grid gap-4 sm:grid-cols-2">
              <TextField label="So'z" value={draft.value} onChange={(value) => patch({value})} placeholder="light" required maxLength={128} autoFocus={!word} />
              <ChoiceField label="So'z turi" value={draft.partOfSpeechId} onChange={(partOfSpeechId) => patch({partOfSpeechId})} options={partsOfSpeech.map((item) => ({value: String(item.id), title: item.title}))} required hint={partsOfSpeech.length ? undefined : "Bu til uchun so'z turi yo'q. Avval \"So'z turlari\" bo'limida qo'shing."} />
              <TextField label="Normallashgan shakli" value={draft.normalized} onChange={(normalized) => patch({normalized})} hint="Bo'sh qolsa, kichik harflarda olinadi" maxLength={128} />
            </fieldset>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Talaffuzlar</CardTitle>
            <CardDescription>{categories.length ? "Transkripsiya va audio" : "Bu til uchun talaffuz turi yo'q. Avval \"Talaffuz turlari\" bo'limida qo'shing."}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {draft.pronunciations.map((item) => <fieldset key={item.key} disabled={locked("pronunciations", item.id)} className="flex flex-col gap-3 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Choice className="w-32 shrink-0" value={item.categoryId} onChange={(categoryId) => patchPronunciation(item.key, {categoryId})} placeholder="Turi" options={categories.map((category) => ({value: String(category.id), title: category.title}))} />
                <Input aria-label="Transkripsiya" placeholder="/laɪt/" maxLength={128} value={item.value} onChange={(e) => patchPronunciation(item.key, {value: e.target.value})} />
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Talaffuzni o'chirish" disabled={fixed("pronunciations", item.id)} onClick={() => patch({pronunciations: draft.pronunciations.filter((entry) => entry.key !== item.key)})}><Trash2 /></Button>
              </div>
              <AudioField value={item.audio} onChange={(audio) => patchPronunciation(item.key, {audio})} onBusyChange={(isBusy) => setUploading((current) => ({...current, [item.key]: isBusy}))} />
            </fieldset>)}
            <Button type="button" variant="outline" size="sm" className="w-fit border-dashed" disabled={!can("pronunciations:create")} onClick={() => patch({pronunciations: [...draft.pronunciations, newPronunciation(defaultCategory)]})}><Plus />Talaffuz qo'shish</Button>
          </CardContent>
        </Card>

        {draft.meanings.map((meaning, index) => <Card key={meaning.key}>
          <CardHeader>
            <CardTitle>{index + 1}-ma'no</CardTitle>
            <CardAction className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Yuqoriga" disabled={index === 0 || !can("meanings:update")} onClick={() => move(index, -1)}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Pastga" disabled={index === draft.meanings.length - 1 || !can("meanings:update")} onClick={() => move(index, 1)}><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Ma'noni o'chirish" disabled={fixed("meanings", meaning.id)} onClick={() => patch({meanings: draft.meanings.filter((item) => item.key !== meaning.key)})}><Trash2 /></Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <fieldset disabled={locked("meanings", meaning.id)} className="flex flex-col gap-4">
              <TextField label="Qisqa ma'no" value={meaning.shortValue} onChange={(shortValue) => patchMeaning(meaning.key, {shortValue})} placeholder="yorug'lik" maxLength={128} />
              <AreaField label="To'liq ma'no" value={meaning.value} onChange={(value) => patchMeaning(meaning.key, {value})} required />
              <ChipsField label="CEFR darajasi" value={meaning.cefr} onChange={(cefr) => patchMeaning(meaning.key, {cefr})} options={[{value: "", title: "Yo'q"}, ...CEFR_LEVELS.map((level) => ({value: level, title: level.toUpperCase()}))]} />
              <details open={Boolean(meaning.notes || meaning.normalized)}>
                <summary className="cursor-pointer text-sm text-muted-foreground">Izoh va qo'shimcha maydonlar</summary>
                <div className="mt-3 flex flex-col gap-4">
                  <AreaField label="Izoh" value={meaning.notes} onChange={(notes) => patchMeaning(meaning.key, {notes})} placeholder="Masalan: ko'pincha ko'plikda ishlatiladi" />
                  <TextField label="Normallashgan shakli" value={meaning.normalized} onChange={(normalized) => patchMeaning(meaning.key, {normalized})} />
                </div>
              </details>
            </fieldset>

            <div className="flex flex-col gap-2 border-t pt-4">
              <p className="text-sm font-medium">Misollar</p>
              {meaning.examples.map((example) => <fieldset key={example.key} disabled={locked("examples", example.id)} className="flex flex-wrap items-start gap-2">
                <Textarea aria-label="Misol" placeholder="Turn on the light, please." className="min-h-9 min-w-48 flex-1" value={example.value} onChange={(e) => patchMeaning(meaning.key, {examples: meaning.examples.map((item) => item.key === example.key ? {...item, value: e.target.value} : item)})} />
                <Input aria-label="Qo'llanishi" list="usages" className="w-32" value={example.usage} onChange={(e) => patchMeaning(meaning.key, {examples: meaning.examples.map((item) => item.key === example.key ? {...item, usage: e.target.value} : item)})} />
                <Button type="button" variant="ghost" size="icon" aria-label="Misolni o'chirish" disabled={fixed("examples", example.id)} onClick={() => patchMeaning(meaning.key, {examples: meaning.examples.filter((item) => item.key !== example.key)})}><Trash2 /></Button>
              </fieldset>)}
              <Button type="button" variant="outline" size="sm" className="w-fit border-dashed" disabled={!can("examples:create")} onClick={() => patchMeaning(meaning.key, {examples: [...meaning.examples, newExample()]})}><Plus />Misol</Button>
            </div>

            <div className="flex flex-col gap-2 border-t pt-4">
              <p className="text-sm font-medium">Bog'liq so'zlar (tezaurus)</p>
              {meaning.relations.map((relation) => {
                const change = (changes: object) => patchMeaning(meaning.key, {relations: meaning.relations.map((item) => item.key === relation.key ? {...item, ...changes} : item)})
                // saqlangan bog'lanish o'zgartirilmaydi, faqat o'chiriladi
                return <div key={relation.key} className="flex items-center gap-2">
                  {relation.id
                    ? <p className="min-w-0 flex-1 truncate rounded-lg border px-3 py-1.5 text-sm">
                      {related.find((item) => item.value === relation.wordId)?.title ?? "#" + relation.wordId}
                      <span className="text-muted-foreground"> · {RELATIONS.find((item) => item.value === relation.type)?.title ?? relation.type}</span>
                    </p>
                    : <>
                      <Choice className="w-36 shrink-0" value={relation.type} onChange={(type) => change({type})} options={RELATIONS} />
                      <Combobox className="min-w-0 flex-1" value={relation.wordId} onChange={(wordId) => change({wordId})} options={related} placeholder="So'zni tanlang" />
                    </>}
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Bog'lanishni o'chirish" disabled={fixed("meaning-relations", relation.id)} onClick={() => patchMeaning(meaning.key, {relations: meaning.relations.filter((item) => item.key !== relation.key)})}><Trash2 /></Button>
                </div>
              })}
              <Button type="button" variant="outline" size="sm" className="w-fit border-dashed" disabled={!can("meaning-relations:create")} onClick={() => patchMeaning(meaning.key, {relations: [...meaning.relations, newRelation()]})}><Plus />Bog'liq so'z</Button>
            </div>
          </CardContent>
        </Card>)}

        <Button type="button" variant="outline" className="border-dashed" disabled={!can("meanings:create")} onClick={addMeaning}><Plus />Yana ma'no qo'shish</Button>
      </div>

      <Card className="max-lg:hidden lg:sticky lg:top-20">
        <CardHeader>
          <CardTitle>So'z to'liqligi</CardTitle>
          <CardDescription>{done} / {checks.length} bajarildi</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Progress value={done / checks.length * 100} />
          {checks.map((check) => <div key={check.title} className="flex items-center gap-2 text-sm">
            {check.isDone ? <CircleCheck className="size-4 text-emerald-600" /> : <Circle className="size-4 text-muted-foreground" />}
            <span className={check.isDone ? "text-muted-foreground" : ""}>{check.title}</span>
          </div>)}
        </CardContent>
      </Card>
    </div>

    <datalist id="usages">{USAGES.map((usage) => <option key={usage} value={usage} />)}</datalist>

    <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t bg-background/95 p-4 backdrop-blur md:-mx-8 md:px-8">
      <ErrorAlert error={error} />
      <div className="flex items-center justify-end gap-2">
        {isDirty && <p className="mr-auto text-xs text-amber-600">Saqlanmagan o'zgarishlar bor</p>}
        <Button type="button" variant="outline" disabled={!isDirty || isSaving} onClick={() => {
          setDraft(saved)
          setError("")
        }}>Bekor qilish</Button>
        <Button type="submit" disabled={isSaving || isUploading || !isDirty}>
          {isSaving ? <Spinner /> : <Save />}
          Saqlash
        </Button>
      </div>
    </div>

    <AlertDialog open={isConfirming || blocker.state === "blocked"}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isConfirming ? "O'chirishlar saqlansinmi?" : "Sahifadan chiqilsinmi?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {isConfirming ? countRemoved(saved, draft) + " ta yozuv butunlay o'chiriladi. Buni ortga qaytarib bo'lmaydi." : "Saqlanmagan o'zgarishlar yo'qoladi."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => isConfirming ? setConfirming(false) : blocker.reset?.()}>Qaytish</AlertDialogCancel>
          <AlertDialogAction onClick={() => isConfirming ? save() : blocker.proceed?.()}>{isConfirming ? "Ha, saqlash" : "Chiqish"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {isDeleting && <Confirm
      name={saved.value}
      blocked={hasChildren ? "Avval barcha ma'no va talaffuzlarni o'chirib, saqlang." : undefined}
      error={error}
      isPending={false}
      onClose={() => setDeleting(false)}
      onConfirm={remove}
    />}
  </form>
}
