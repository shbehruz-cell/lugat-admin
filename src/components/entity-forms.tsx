import {useState} from "react"
import AudioField from "@/components/audio.tsx"
import {AreaField, ChipsField, ChoiceField, ComboboxField, FormSheet, type IOption, TextField} from "@/components/form.tsx"
import {CEFR_LEVELS, nullable, optionalNumber, USAGES} from "@/lib/content.ts"
import type {useEditor} from "@/hooks/use-editor.ts"
import type {IExample, IMeaning, IPronunciation, IPronunciationCategory} from "@/lib/types.ts"

export const emptyMeaning = {word_id: "", short_value: "", value: "", normalized_value: "", notes: "", cefr_level: "", position: ""}
export const meaningForm = (meaning: IMeaning) => ({
  word_id: String(meaning.word_id),
  short_value: meaning.short_value ?? "",
  value: meaning.value,
  normalized_value: meaning.normalized_value ?? "",
  notes: meaning.notes ?? "",
  cefr_level: meaning.cefr_level ?? "",
  position: String(meaning.position),
})

export const emptyExample = {meaning_id: "", value: "", usage: USAGES[0]}
export const exampleForm = (example: IExample) => ({meaning_id: String(example.meaning_id), value: example.value, usage: example.usage})

export const emptyPronunciation = {word_id: "", category_id: "", value: "", audio: ""}
export const pronunciationForm = (item: IPronunciation) => ({word_id: String(item.word_id), category_id: String(item.category_id), value: item.value, audio: item.audio ?? ""})

type Editor<T extends object> = Omit<ReturnType<typeof useEditor<T, {id: number}>>, "askDelete" | "deleting">

/** words berilsa so'z tanlanadi, aks holda wordId ishlatiladi */
export function MeaningSheet({editor, words, wordId}: {editor: Editor<typeof emptyMeaning>, words?: IOption[], wordId?: number}) {
  const {form, patch} = editor

  function submit() {
    const target = wordId ?? Number(form.word_id)
    if (!target) {
      editor.setError("So'zni tanlang")
      return
    }

    editor.save("/meanings", {
      word_id: target,
      short_value: nullable(form.short_value),
      value: form.value.trim(),
      normalized_value: nullable(form.normalized_value),
      notes: nullable(form.notes),
      cefr_level: form.cefr_level || null,
      position: optionalNumber(form.position),
    })
  }

  return <FormSheet
    title={editor.editId ? "Ma'noni tahrirlash" : "Yangi ma'no"}
    description="Qisqa ma'no ro'yxatlarda, to'liq ma'no so'z sahifasida ko'rinadi."
    error={editor.error}
    isPending={editor.isPending}
    isDirty={editor.isDirty}
    onClose={editor.close}
    onSubmit={submit}
  >
    {words && <ComboboxField label="So'z" value={form.word_id} onChange={(word_id) => patch({word_id})} options={words} required />}
    <TextField label="Qisqa ma'no" value={form.short_value} onChange={(short_value) => patch({short_value})} placeholder="yorug'lik" maxLength={128} />
    <AreaField label="To'liq ma'no" value={form.value} onChange={(value) => patch({value})} required />
    <ChipsField label="CEFR darajasi" value={form.cefr_level} onChange={(cefr_level) => patch({cefr_level})} options={[{value: "", title: "Yo'q"}, ...CEFR_LEVELS.map((level) => ({value: level, title: level.toUpperCase()}))]} />
    <AreaField label="Izoh" value={form.notes} onChange={(notes) => patch({notes})} placeholder="Masalan: ko'pincha ko'plikda ishlatiladi" />
    <TextField label="Normallashgan shakli" value={form.normalized_value} onChange={(normalized_value) => patch({normalized_value})} />
    <TextField label="Tartib raqami" type="number" value={form.position} onChange={(position) => patch({position})} />
  </FormSheet>
}

export function ExampleSheet({editor, meanings, meaningId}: {editor: Editor<typeof emptyExample>, meanings?: IOption[], meaningId?: number}) {
  const {form, patch} = editor

  function submit() {
    const target = meaningId ?? Number(form.meaning_id)
    if (!target) {
      editor.setError("Ma'noni tanlang")
      return
    }

    editor.save("/examples", {meaning_id: target, value: form.value.trim(), usage: form.usage.trim()})
  }

  return <FormSheet
    title={editor.editId ? "Misolni tahrirlash" : "Yangi misol"}
    error={editor.error}
    isPending={editor.isPending}
    isDirty={editor.isDirty}
    onClose={editor.close}
    onSubmit={submit}
  >
    {meanings && <ComboboxField label="Ma'no" value={form.meaning_id} onChange={(meaning_id) => patch({meaning_id})} options={meanings} required />}
    <AreaField label="Misol" value={form.value} onChange={(value) => patch({value})} placeholder="Turn on the light, please." required autoFocus />
    <ChipsField label="Tez tanlash" value={form.usage} onChange={(usage) => patch({usage})} options={USAGES.map((usage) => ({value: usage, title: usage}))} />
    <TextField label="Qo'llanishi" value={form.usage} onChange={(usage) => patch({usage})} required />
  </FormSheet>
}

export function PronunciationSheet({editor, categories, words, wordId}: {editor: Editor<typeof emptyPronunciation>, categories: IPronunciationCategory[], words?: IOption[], wordId?: number}) {
  const {form, patch} = editor
  const [isUploading, setUploading] = useState(false)

  function submit() {
    const target = wordId ?? Number(form.word_id)
    if (!target) {
      editor.setError("So'zni tanlang")
      return
    }

    if (!form.category_id) {
      editor.setError("Talaffuz turini tanlang")
      return
    }

    editor.save("/pronunciations", {word_id: target, category_id: Number(form.category_id), value: form.value.trim(), audio: nullable(form.audio)})
  }

  return <FormSheet
    title={editor.editId ? "Talaffuzni tahrirlash" : "Yangi talaffuz"}
    error={editor.error}
    isPending={editor.isPending}
    isDirty={editor.isDirty}
    disabled={isUploading}
    onClose={editor.close}
    onSubmit={submit}
  >
    {words && <ComboboxField label="So'z" value={form.word_id} onChange={(word_id) => patch({word_id})} options={words} required />}
    <ChoiceField label="Talaffuz turi" value={form.category_id} onChange={(category_id) => patch({category_id})} options={categories.map((item) => ({value: String(item.id), title: item.title}))} required hint={categories.length ? undefined : "Bu til uchun talaffuz turi yo'q. Avval \"Talaffuz turlari\" bo'limida qo'shing."} />
    <TextField label="Transkripsiya" value={form.value} onChange={(value) => patch({value})} placeholder="/laɪt/" required maxLength={128} />
    <AudioField value={form.audio} onChange={(audio) => patch({audio})} onBusyChange={setUploading} />
  </FormSheet>
}
