import {Pencil, Plus, Quote, Trash2} from "lucide-react"
import {useState} from "react"
import {Link, useNavigate} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {DictionaryChoice, Missing} from "@/components/dictionary-gate.tsx"
import {emptyExample, emptyMeaning, ExampleSheet, meaningForm, MeaningSheet} from "@/components/entity-forms.tsx"
import {Choice, Combobox} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can} from "@/lib/api.ts"
import {countBy, pickDictionary, rememberDictionary, scope, useContent, useFilters} from "@/lib/content.ts"
import type {IExample, IMeaning} from "@/lib/types.ts"

export default function Meanings() {
  const content = useContent()
  const editor = useEditor<typeof emptyMeaning, IMeaning>(emptyMeaning)
  const exampleEditor = useEditor<typeof emptyExample, IExample>(emptyExample)
  const [exampleMeaningId, setExampleMeaningId] = useState(0)
  const filters = useFilters()
  const navigate = useNavigate()
  const dictionary = pickDictionary(content.dictionaries, window.location.href)

  if (!dictionary) {
    return <Missing title="Lug'at yo'q" to="/dictionaries" action="Lug'at qo'shish" />
  }

  const own = scope(content, dictionary.id)
  const exampleCounts = countBy(own.examples, (item) => item.meaning_id)
  const wordId = filters.get("word")
  const issue = filters.get("issue")
  const rows = own.meanings.filter((meaning) =>
    (!wordId || String(meaning.word_id) === wordId) &&
    (issue !== "no-examples" || !exampleCounts.has(meaning.id)) &&
    (issue !== "no-cefr" || !meaning.cefr_level)
  )
  const wordTitle = (id: number) => own.words.find((word) => word.id === id)?.value ?? ""
  const wordOptions = own.words.map((word) => ({value: String(word.id), title: word.value}))
  const deleting = editor.deleting

  function addExample(meaning: IMeaning) {
    setExampleMeaningId(meaning.id)
    exampleEditor.openCreate()
  }

  return <>
    <PageHeader title="Ma'nolar" description={dictionary.title + " lug'atidagi ma'nolar."}>
      <Button onClick={() => editor.openCreate({...emptyMeaning, word_id: wordId})} disabled={!can("meanings:create")}><Plus />Ma'no qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={rows}
      rowKey={(meaning) => meaning.id}
      searchText={(meaning) => meaning.value + " " + (meaning.short_value ?? "") + " " + wordTitle(meaning.word_id)}
      searchPlaceholder="Ma'no yoki so'z qidirish..."
      filters={<>
        <DictionaryChoice value={dictionary.id} onChange={(id) => {
          rememberDictionary(id)
          filters.set({dictionary: id, word: ""})
        }} />
        <Combobox className="w-44" label="So'z" placeholder="Barchasi" value={wordId} onChange={(word) => filters.set({word})} options={[{value: "", title: "Barchasi"}, ...wordOptions]} />
        <Choice className="w-48" label="Holat" value={issue} onChange={(value) => filters.set({issue: value})} options={[{value: "", title: "Barchasi"}, {value: "no-examples", title: "Misoli yo'q"}, {value: "no-cefr", title: "CEFR yo'q"}]} />
      </>}
      columns={[
        {title: "Ma'no", sort: (meaning) => meaning.short_value || meaning.value, className: "max-w-sm", cell: (meaning) => <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{meaning.short_value || meaning.value}</span>
          <span className="truncate text-xs text-muted-foreground">{meaning.short_value ? meaning.value : meaning.notes}</span>
        </div>},
        {title: "So'z", sort: (meaning) => wordTitle(meaning.word_id), cell: (meaning) => <Link to={"/words/" + meaning.word_id} className="hover:underline">{wordTitle(meaning.word_id)}</Link>},
        {title: "CEFR", sort: (meaning) => meaning.cefr_level ?? "", cell: (meaning) => meaning.cefr_level ? <Badge className="uppercase">{meaning.cefr_level}</Badge> : <Badge variant="destructive">yo'q</Badge>},
        {title: "Misollar", sort: (meaning) => exampleCounts.get(meaning.id) ?? 0, cell: (meaning) => exampleCounts.has(meaning.id)
          ? <Button variant="link" size="sm" className="px-0" onClick={() => navigate("/examples?dictionary=" + dictionary.id + "&meaning=" + meaning.id)}>{exampleCounts.get(meaning.id)} ta</Button>
          : <Button variant="outline" size="sm" disabled={!can("examples:create")} onClick={() => addExample(meaning)}><Plus />Misol</Button>},
        {title: "Tartib", sort: (meaning) => meaning.position, cell: (meaning) => <span className="tabular-nums">{meaning.position}</span>},
      ]}
      actions={(meaning) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(meaning.id, meaningForm(meaning)), disabled: !can("meanings:update")},
        {title: "Misol qo'shish", icon: <Quote />, onClick: () => addExample(meaning), disabled: !can("examples:create")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(meaning), disabled: !can("meanings:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <MeaningSheet editor={editor} words={wordOptions} />}
    {exampleEditor.isOpen && <ExampleSheet editor={exampleEditor} meaningId={exampleMeaningId} />}

    {deleting && <Confirm
      name={deleting.short_value || deleting.value}
      blocked={exampleCounts.has(deleting.id) && "Avval bu ma'noning " + exampleCounts.get(deleting.id) + " ta misolini o'chiring."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/meanings")}
    />}
  </>
}
