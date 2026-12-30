import {Pencil, Plus, Trash2} from "lucide-react"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {DictionaryChoice, Missing} from "@/components/dictionary-gate.tsx"
import {emptyExample, exampleForm, ExampleSheet} from "@/components/entity-forms.tsx"
import {Choice, Combobox} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can} from "@/lib/api.ts"
import {pickDictionary, rememberDictionary, scope, USAGES, useContent, useFilters} from "@/lib/content.ts"
import type {IExample} from "@/lib/types.ts"

export default function Examples() {
  const content = useContent()
  const editor = useEditor<typeof emptyExample, IExample>(emptyExample)
  const filters = useFilters()
  const dictionary = pickDictionary(content.dictionaries, window.location.href)

  if (!dictionary) {
    return <Missing title="Lug'at yo'q" to="/dictionaries" action="Lug'at qo'shish" />
  }

  const own = scope(content, dictionary.id)
  const meaningId = filters.get("meaning")
  const usage = filters.get("usage")
  const rows = own.examples.filter((example) => (!meaningId || String(example.meaning_id) === meaningId) && (!usage || example.usage === usage))
  const usages = [...new Set([...USAGES, ...own.examples.map((item) => item.usage)])]
  const meaningOptions = own.meanings.map((meaning) => ({
    value: String(meaning.id),
    title: meaning.short_value || meaning.value,
    hint: own.words.find((word) => word.id === meaning.word_id)?.value,
  }))
  const meaningOf = (id: number) => meaningOptions.find((item) => item.value === String(id))
  const deleting = editor.deleting

  return <>
    <PageHeader title="Misollar" description={dictionary.title + " lug'atidagi misol gaplar."}>
      <Button onClick={() => editor.openCreate({...emptyExample, meaning_id: meaningId})} disabled={!can("examples:create")}><Plus />Misol qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={rows}
      rowKey={(example) => example.id}
      searchText={(example) => example.value + " " + (meaningOf(example.meaning_id)?.hint ?? "")}
      searchPlaceholder="Misol qidirish..."
      filters={<>
        <DictionaryChoice value={dictionary.id} onChange={(id) => {
          rememberDictionary(id)
          filters.set({dictionary: id, meaning: ""})
        }} />
        <Combobox className="w-52" label="Ma'no" placeholder="Barchasi" value={meaningId} onChange={(meaning) => filters.set({meaning})} options={[{value: "", title: "Barchasi"}, ...meaningOptions]} />
        <Choice className="w-52" label="Qo'llanishi" value={usage} onChange={(value) => filters.set({usage: value})} options={[{value: "", title: "Barchasi"}, ...usages.map((item) => ({value: item, title: item}))]} />
      </>}
      columns={[
        {title: "Misol", sort: (example) => example.value, className: "max-w-md whitespace-normal", cell: (example) => <span className="italic">{example.value}</span>},
        {title: "So'z", sort: (example) => meaningOf(example.meaning_id)?.hint ?? "", cell: (example) => <span className="font-medium">{meaningOf(example.meaning_id)?.hint}</span>},
        {title: "Ma'no", className: "max-w-48", cell: (example) => <span className="block truncate text-muted-foreground">{meaningOf(example.meaning_id)?.title}</span>},
        {title: "Qo'llanishi", sort: (example) => example.usage, cell: (example) => <Badge variant="secondary">{example.usage}</Badge>},
      ]}
      actions={(example) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(example.id, exampleForm(example)), disabled: !can("examples:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(example), disabled: !can("examples:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <ExampleSheet editor={editor} meanings={meaningOptions} />}

    {deleting && <Confirm
      name={deleting.value}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/examples")}
    />}
  </>
}
