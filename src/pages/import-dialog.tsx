import {Upload} from "lucide-react"
import {type DragEvent, useEffect, useRef, useState} from "react"
import {useRevalidator} from "react-router"
import {Choice} from "@/components/form.tsx"
import {ErrorAlert} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from "@/components/ui/dialog.tsx"
import {Progress} from "@/components/ui/progress.tsx"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table.tsx"
import {errorMessage, request} from "@/lib/api.ts"
import {CEFR_LEVELS, downloadCsv, formatNumber, pickDictionary, useContent} from "@/lib/content.ts"
import {detectField, FIELDS, parseFile, type ITable} from "@/lib/parse.ts"
import type {IMeaning, IPartOfSpeech, IWord} from "@/lib/types.ts"
import {cn} from "@/lib/utils.ts"

const SAMPLE = [FIELDS.map((field) => field.key), ["light", "n", "yorug'lik", "Narsalarni ko'rish imkonini beruvchi tabiiy energiya", "a2", "The light was too bright."]]

interface IFile extends ITable {
  name: string
}

export default function ImportDialog({onClose}: {onClose: () => void}) {
  const content = useContent()
  const revalidator = useRevalidator()
  const [dictionaryId, setDictionaryId] = useState(String(pickDictionary(content.dictionaries, window.location.href)?.id ?? ""))
  const [file, setFile] = useState<IFile | null>(null)
  const [mapping, setMapping] = useState<string[]>([])
  const [partsOfSpeech, setPartsOfSpeech] = useState<IPartOfSpeech[]>([])
  const [error, setError] = useState("")
  const [isRunning, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{words: number, meanings: number, examples: number, errors: string[]} | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const dictionary = content.dictionaries.find((item) => String(item.id) === dictionaryId)
  const languageId = dictionary?.source_language_id

  useEffect(() => {
    let isCancelled = false
    setPartsOfSpeech([])
    if (languageId) {
      request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + languageId)
        .then((items) => !isCancelled && setPartsOfSpeech(items))
        .catch((e) => !isCancelled && setError(errorMessage(e)))
    }

    return () => {
      isCancelled = true
    }
  }, [languageId])

  async function load(selected: File | undefined) {
    if (!selected) {
      return
    }

    setError("")
    setResult(null)
    try {
      const table = await parseFile(selected)
      setFile({name: selected.name, ...table})
      setMapping(table.headers.map(detectField))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  function drop(e: DragEvent) {
    e.preventDefault()
    load(e.dataTransfer.files[0])
  }

  const missing = FIELDS.filter((field) => field.required && !mapping.includes(field.key))
  const rows = (file?.records ?? []).map((record, index) => {
    const cell = (key: string) => (record[mapping.indexOf(key)] ?? "").trim()
    const pos = cell("part_of_speech")
    const part = partsOfSpeech.find((item) => item.short_title?.toLowerCase() === pos.toLowerCase() || item.title.toLowerCase() === pos.toLowerCase())
    const row = {line: index + 2, value: cell("value"), pos, short: cell("short_value"), meaning: cell("meaning"), cefr: cell("cefr").toLowerCase(), example: cell("example"), posId: part?.id ?? 0, error: ""}
    row.error = !row.value ? "So'z bo'sh"
      : row.value.length > 128 ? "So'z 128 belgidan uzun"
        : !part ? "So'z turi topilmadi: " + (pos || "bo'sh")
          : !row.meaning ? "Ma'no bo'sh"
            : row.short.length > 128 ? "Qisqa ma'no 128 belgidan uzun"
              : row.cefr && !CEFR_LEVELS.includes(row.cefr) ? "CEFR noto'g'ri: " + row.cefr
                : ""
    return row
  })
  const validRows = rows.filter((row) => !row.error)
  const invalidRows = rows.filter((row) => row.error)

  async function run() {
    if (!dictionary) {
      return
    }

    setRunning(true)
    setError("")
    const total = {words: 0, meanings: 0, examples: 0, errors: [] as string[]}
    const key = (value: string, id: number) => value.toLowerCase() + "|" + id
    const wordMap = new Map(content.words.filter((word) => word.dictionary_id === dictionary.id).map((word) => [key(word.value, word.part_of_speech_id), word.id]))
    const meaningMap = new Map(content.meanings.map((meaning) => [key(meaning.value, meaning.word_id), meaning.id]))
    const exampleSet = new Set(content.examples.map((example) => key(example.value, example.meaning_id)))

    for (const [index, row] of validRows.entries()) {
      try {
        let wordId = wordMap.get(key(row.value, row.posId))
        if (!wordId) {
          wordId = (await request<IWord>("/words", "POST", {dictionary_id: dictionary.id, part_of_speech_id: row.posId, value: row.value, normalized_value: row.value.toLowerCase()})).id
          wordMap.set(key(row.value, row.posId), wordId)
          total.words++
        }

        let meaningId = meaningMap.get(key(row.meaning, wordId))
        if (!meaningId) {
          meaningId = (await request<IMeaning>("/meanings", "POST", {word_id: wordId, short_value: row.short || null, value: row.meaning, cefr_level: row.cefr || null})).id
          meaningMap.set(key(row.meaning, wordId), meaningId)
          total.meanings++
        }

        if (row.example && !exampleSet.has(key(row.example, meaningId))) {
          await request("/examples", "POST", {meaning_id: meaningId, value: row.example, usage: "umumiy"})
          exampleSet.add(key(row.example, meaningId))
          total.examples++
        }
      } catch (e) {
        total.errors.push(row.line + "-qator: " + errorMessage(e))
      }

      setProgress(index + 1)
    }

    await revalidator.revalidate()
    setResult(total)
    setRunning(false)
  }

  return <Dialog open onOpenChange={(open) => !open && !isRunning && onClose()}>
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl" showCloseButton={!isRunning} onInteractOutside={(e) => file && e.preventDefault()}>
      <DialogHeader>
        <DialogTitle>So'zlarni import qilish</DialogTitle>
        <DialogDescription>CSV yoki JSON fayldan so'z, ma'no va misollarni birdaniga qo'shing.</DialogDescription>
      </DialogHeader>
      <ErrorAlert error={error} />

      <Choice label="Lug'at" value={dictionaryId} onChange={setDictionaryId} options={content.dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />

      <input ref={input} type="file" accept=".csv,.tsv,.txt,.json" className="hidden" onChange={(e) => {
        load(e.target.files?.[0])
        e.target.value = ""
      }} />

      {!file && <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={drop} className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center hover:border-primary hover:bg-muted/50">
        <Upload className="size-6 text-muted-foreground" />
        <span className="font-medium">Faylni tanlang yoki shu yerga tashlang</span>
        <span className="text-xs text-muted-foreground">Ustunlar: {FIELDS.map((field) => field.key).join(", ")}</span>
      </button>}

      {file && <>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted p-3">
          <span className="min-w-0 truncate font-medium">{file.name} · {formatNumber(file.records.length)} qator</span>
          {!isRunning && !result && <Button variant="link" size="sm" onClick={() => setFile(null)}>Boshqa fayl</Button>}
        </div>

        {!result && <div className="grid gap-2 sm:grid-cols-2">
          {file.headers.map((header, index) => <Choice
            key={index}
            label={header}
            value={mapping[index] ?? ""}
            onChange={(value) => setMapping(mapping.map((item, i) => i === index ? value : item === value ? "" : item))}
            options={[{value: "", title: "— o'tkazib yuborish"}, ...FIELDS.map((field) => ({value: field.key, title: field.title}))]}
          />)}
        </div>}

        {missing.length > 0 && <p className="text-sm text-amber-600">Majburiy maydonlar tanlanmagan: {missing.map((field) => field.title).join(", ")}</p>}

        {!missing.length && !result && <>
          <div className="flex gap-2">
            <Badge variant="secondary">{formatNumber(validRows.length)} to'g'ri</Badge>
            <Badge variant={invalidRows.length ? "destructive" : "secondary"}>{formatNumber(invalidRows.length)} xato</Badge>
          </div>
          <div className="max-h-56 overflow-auto rounded-lg border">
            <Table>
              <TableHeader><TableRow><TableHead>№</TableHead><TableHead>So'z</TableHead><TableHead>Turi</TableHead><TableHead>Ma'no / xato</TableHead><TableHead>CEFR</TableHead></TableRow></TableHeader>
              <TableBody>
                {[...invalidRows, ...validRows].slice(0, 30).map((row) => <TableRow key={row.line} className={cn(row.error && "bg-destructive/10")}>
                  <TableCell className="text-muted-foreground">{row.line}</TableCell>
                  <TableCell className="max-w-32 truncate font-medium">{row.value}</TableCell>
                  <TableCell>{row.pos}</TableCell>
                  <TableCell className={cn("max-w-56 truncate", row.error && "text-destructive")}>{row.error || row.short || row.meaning}</TableCell>
                  <TableCell className="uppercase">{row.cefr}</TableCell>
                </TableRow>)}
              </TableBody>
            </Table>
          </div>
        </>}

        {isRunning && <div className="flex flex-col gap-2">
          <p className="text-sm">Import qilinmoqda: {progress} / {validRows.length}. Sahifani yopmang.</p>
          <Progress value={validRows.length ? progress / validRows.length * 100 : 0} />
        </div>}

        {result && <div className="flex flex-col gap-2 text-sm">
          <p className="font-medium">{result.words} so'z, {result.meanings} ma'no, {result.examples} misol qo'shildi.</p>
          {result.errors.length > 0 && <div className="max-h-32 overflow-y-auto rounded-lg bg-destructive/10 p-3 text-destructive">
            {result.errors.map((item) => <p key={item}>{item}</p>)}
          </div>}
        </div>}
      </>}

      <DialogFooter className="sm:justify-between">
        <Button variant="link" onClick={() => downloadCsv("namuna.csv", SAMPLE)}>Namuna fayl</Button>
        {result
          ? <Button onClick={onClose}>Yopish</Button>
          : <Button onClick={run} disabled={!file || isRunning || missing.length > 0 || !validRows.length || !partsOfSpeech.length}>Import qilish</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
