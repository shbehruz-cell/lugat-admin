import {Copy, Download, Pencil, Plus, Power, Trash2, Type, Upload} from "lucide-react"
import {useState} from "react"
import {Link, useNavigate} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {AreaField, ChipsField, Choice, ChoiceField, FormSheet, SwitchField, TextField} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {Switch} from "@/components/ui/switch.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, request} from "@/lib/api.ts"
import {downloadCsv, formatNumber, nullable, scope, useContent} from "@/lib/content.ts"
import type {IDictionary, IPartOfSpeech} from "@/lib/types.ts"
import ImportDialog from "@/pages/import-dialog.tsx"

const EMPTY = {title: "", description: "", source_language_id: "", target_language_id: "", is_active: false}

export default function Dictionaries() {
  const content = useContent()
  const {dictionaries, languages} = content
  const editor = useEditor<typeof EMPTY, IDictionary>(EMPTY)
  const navigate = useNavigate()
  const [status, setStatus] = useState("")
  const [progress, setProgress] = useState("")
  const [isImporting, setImporting] = useState(false)
  const rows = dictionaries.filter((item) => !status || (status === "active") === Boolean(item.is_active))
  const languageOptions = languages.map((item) => ({value: String(item.id), title: item.title}))
  const code = (id: number) => languages.find((item) => item.id === id)?.short_code.toUpperCase() ?? "?"
  const pairs = languages.flatMap((source) => languages.filter((target) => target.id !== source.id).map((target) => ({
    value: source.id + "-" + target.id,
    title: source.short_code.toUpperCase() + " → " + target.short_code.toUpperCase(),
  }))).slice(0, 6)
  const deleting = editor.deleting

  function edit(item: IDictionary) {
    editor.openEdit(item.id, {
      title: item.title,
      description: item.description ?? "",
      source_language_id: String(item.source_language_id),
      target_language_id: String(item.target_language_id),
      is_active: Boolean(item.is_active),
    })
  }

  function submit() {
    const {form} = editor
    if (!form.source_language_id || !form.target_language_id) {
      editor.setError("Manba va tarjima tilini tanlang")
      return
    }

    editor.save("/dictionaries", {
      title: form.title.trim(),
      description: nullable(form.description),
      source_language_id: Number(form.source_language_id),
      target_language_id: Number(form.target_language_id),
      is_active: form.is_active,
    })
  }

  function toggle(item: IDictionary) {
    editor.send("/dictionaries/" + item.id, "PATCH", {is_active: !item.is_active}, item.is_active ? "Lug'at o'quvchilardan yashirildi" : "Lug'at faollashtirildi")
  }

  function exportCsv(item: IDictionary) {
    editor.run(async () => {
      const partsOfSpeech = await request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + item.source_language_id)
      const own = scope(content, item.id)
      const lines = [["value", "part_of_speech", "short_value", "meaning", "cefr", "example"]]
      for (const word of own.words) {
        const part = partsOfSpeech.find((entry) => entry.id === word.part_of_speech_id)
        const meanings = own.meanings.filter((meaning) => meaning.word_id === word.id)
        for (const meaning of meanings.length ? meanings : [null]) {
          const examples = meaning ? own.examples.filter((example) => example.meaning_id === meaning.id) : []
          for (const example of examples.length ? examples : [null]) {
            lines.push([word.value, part?.short_title || part?.title || "", meaning?.short_value ?? "", meaning?.value ?? "", meaning?.cefr_level ?? "", example?.value ?? ""])
          }
        }
      }

      downloadCsv(item.title + ".csv", lines)
    })
  }

  async function duplicate(item: IDictionary) {
    const own = scope(content, item.id)
    await editor.run(async () => {
      const copy = await request<IDictionary>("/dictionaries", "POST", {
        title: (item.title + " (nusxa)").slice(0, 128),
        description: item.description,
        source_language_id: item.source_language_id,
        target_language_id: item.target_language_id,
        is_active: false,
      })
      for (const [index, word] of own.words.entries()) {
        setProgress("Nusxalanmoqda: " + (index + 1) + " / " + own.words.length)
        const created = await request<{id: number}>("/words", "POST", {dictionary_id: copy.id, part_of_speech_id: word.part_of_speech_id, value: word.value, normalized_value: word.normalized_value})
        for (const pronunciation of own.pronunciations.filter((entry) => entry.word_id === word.id)) {
          await request("/pronunciations", "POST", {word_id: created.id, category_id: pronunciation.category_id, value: pronunciation.value, audio: pronunciation.audio})
        }

        for (const meaning of own.meanings.filter((entry) => entry.word_id === word.id)) {
          const next = await request<{id: number}>("/meanings", "POST", {word_id: created.id, short_value: meaning.short_value, value: meaning.value, normalized_value: meaning.normalized_value, notes: meaning.notes, cefr_level: meaning.cefr_level, position: meaning.position})
          for (const example of own.examples.filter((entry) => entry.meaning_id === meaning.id)) {
            await request("/examples", "POST", {meaning_id: next.id, value: example.value, usage: example.usage})
          }
        }
      }
    }, "Nusxa yaratildi")
    setProgress("")
  }

  return <>
    <PageHeader title="Lug'atlar" description="Lug'atlarni yarating, faollashtiring va eksport qiling.">
      <Button variant="outline" onClick={() => setImporting(true)} disabled={!can("words:create") || !dictionaries.length}><Upload />Import</Button>
      <Button onClick={() => editor.openCreate()} disabled={!can("dictionaries:create")}><Plus />Lug'at qo'shish</Button>
    </PageHeader>

    {progress && <p className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 text-sm"><Spinner />{progress}. Sahifani yopmang.</p>}

    <DataTable
      rows={rows}
      rowKey={(item) => item.id}
      searchText={(item) => item.title + " " + (item.description ?? "")}
      searchPlaceholder="Lug'at qidirish..."
      filters={<Choice label="Holat" className="w-44" value={status} onChange={setStatus} options={[{value: "", title: "Barchasi"}, {value: "active", title: "Faol"}, {value: "inactive", title: "Faol emas"}]} />}
      columns={[
        {title: "Nomi", sort: (item) => item.title, cell: (item) => <div className="flex min-w-0 flex-col">
          <Link to={"/words?dictionary=" + item.id} className="font-medium hover:underline">{item.title}</Link>
          <span className="max-w-xs truncate text-xs text-muted-foreground">{item.description}</span>
        </div>},
        {title: "Yo'nalish", cell: (item) => <Badge variant="outline">{code(item.source_language_id)} → {code(item.target_language_id)}</Badge>},
        {title: "So'zlar", sort: (item) => item.word_count, cell: (item) => <span className="tabular-nums">{formatNumber(item.word_count)}</span>},
        {title: "Faol", cell: (item) => <Switch checked={Boolean(item.is_active)} onCheckedChange={() => toggle(item)} disabled={!can("dictionaries:update") || editor.isPending} aria-label={item.title + " faolligi"} />},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => edit(item), disabled: !can("dictionaries:update")},
        {title: "So'zlarni ko'rish", icon: <Type />, onClick: () => navigate("/words?dictionary=" + item.id)},
        {title: item.is_active ? "Faolsizlantirish" : "Faollashtirish", icon: <Power />, onClick: () => toggle(item), disabled: !can("dictionaries:update")},
        {title: "Nusxa ko'chirish", icon: <Copy />, onClick: () => duplicate(item), disabled: !can("dictionaries:create") || editor.isPending},
        {title: "CSV eksport", icon: <Download />, onClick: () => exportCsv(item)},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("dictionaries:delete"), danger: true},
      ]} />}
      empty="Birinchi lug'atni qo'shing."
    />

    {editor.isOpen && <FormSheet
      title={editor.editId ? "Lug'atni tahrirlash" : "Yangi lug'at"}
      submitText={editor.editId ? "Saqlash" : "Yaratish"}
      error={editor.error}
      isPending={editor.isPending}
      isDirty={editor.isDirty}
      onClose={editor.close}
      onSubmit={submit}
    >
      {!editor.editId && <ChipsField
        label="Tez tanlash"
        value={editor.form.source_language_id + "-" + editor.form.target_language_id}
        options={pairs}
        onChange={(value) => {
          const [source_language_id, target_language_id] = value.split("-")
          editor.patch({source_language_id, target_language_id})
        }}
      />}
      <TextField label="Nomi" value={editor.form.title} onChange={(title) => editor.patch({title})} placeholder="Inglizcha–o'zbekcha" required maxLength={128} />
      <div className="grid gap-4 sm:grid-cols-2">
        <ChoiceField label="Manba tili" value={editor.form.source_language_id} onChange={(source_language_id) => editor.patch({source_language_id})} options={languageOptions} required />
        <ChoiceField label="Tarjima tili" value={editor.form.target_language_id} onChange={(target_language_id) => editor.patch({target_language_id})} options={languageOptions} required />
      </div>
      <AreaField label="Tavsif" value={editor.form.description} onChange={(description) => editor.patch({description})} />
      <SwitchField label="Faol" hint="O'chiq bo'lsa, o'quvchilarga ko'rinmaydi" checked={editor.form.is_active} onChange={(is_active) => editor.patch({is_active})} />
    </FormSheet>}

    {deleting && <Confirm
      name={deleting.title}
      requireName
      blocked={deleting.word_count > 0 && <>
        Lug'atda {formatNumber(deleting.word_count)} ta so'z bor, server uni o'chirishga ruxsat bermaydi. Avval <Link to={"/words?dictionary=" + deleting.id} className="underline">so'zlarini o'chiring</Link> yoki lug'atni faolsizlantiring.
      </>}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/dictionaries")}
    />}

    {isImporting && <ImportDialog onClose={() => setImporting(false)} />}
  </>
}
