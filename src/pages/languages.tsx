import {Pencil, Plus, Trash2} from "lucide-react"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {ChipsField, FormSheet, SwitchField, TextField} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can} from "@/lib/api.ts"
import {useContent} from "@/lib/content.ts"
import type {ILanguage} from "@/lib/types.ts"

const PRESETS = [
  {title: "English", native_title: "English", short_code: "en", is_rtl: false},
  {title: "O'zbek", native_title: "O'zbekcha", short_code: "uz", is_rtl: false},
  {title: "Rus", native_title: "Русский", short_code: "ru", is_rtl: false},
  {title: "Arab", native_title: "العربية", short_code: "ar", is_rtl: true},
]
const EMPTY = {title: "", native_title: "", short_code: "", is_rtl: false}

export default function Languages() {
  const {languages, dictionaries} = useContent()
  const editor = useEditor<typeof EMPTY, ILanguage>(EMPTY)
  const used = (id: number) => dictionaries.filter((item) => item.source_language_id === id || item.target_language_id === id).length
  const deleting = editor.deleting

  return <>
    <PageHeader title="Tillar" description="Lug'atlar, so'z turlari va talaffuz turlari shu tillarga bog'lanadi.">
      <Button onClick={() => editor.openCreate()} disabled={!can("languages:create")}><Plus />Til qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={languages}
      rowKey={(item) => item.id}
      searchText={(item) => item.title + " " + item.native_title + " " + item.short_code}
      searchPlaceholder="Til qidirish..."
      columns={[
        {title: "Nomi", sort: (item) => item.title, cell: (item) => <div className="flex flex-col">
          <span className="font-medium">{item.title}</span>
          <span className="text-xs text-muted-foreground" dir={item.is_rtl ? "rtl" : "ltr"}>{item.native_title}</span>
        </div>},
        {title: "Kod", sort: (item) => item.short_code, cell: (item) => <Badge variant="outline" className="uppercase">{item.short_code}</Badge>},
        {title: "Yozuv", cell: (item) => item.is_rtl ? "O'ngdan chapga" : "Chapdan o'ngga"},
        {title: "Lug'atlar", sort: (item) => used(item.id), cell: (item) => <span className="tabular-nums">{used(item.id)}</span>},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(item.id, {title: item.title, native_title: item.native_title, short_code: item.short_code, is_rtl: item.is_rtl}), disabled: !can("languages:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("languages:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <FormSheet
      title={editor.editId ? "Tilni tahrirlash" : "Yangi til"}
      error={editor.error}
      isPending={editor.isPending}
      isDirty={editor.isDirty}
      onClose={editor.close}
      onSubmit={() => editor.save("/languages", editor.form)}
    >
      {!editor.editId && <ChipsField label="Tez tanlash" value={editor.form.short_code} options={PRESETS.map((item) => ({value: item.short_code, title: item.title}))} onChange={(code) => editor.patch(PRESETS.find((item) => item.short_code === code) ?? {})} />}
      <TextField label="Nomi" value={editor.form.title} onChange={(title) => editor.patch({title})} placeholder="English" required maxLength={64} />
      <TextField label="O'z tilidagi nomi" value={editor.form.native_title} onChange={(native_title) => editor.patch({native_title})} required maxLength={64} />
      <TextField label="Qisqa kod" value={editor.form.short_code} onChange={(short_code) => editor.patch({short_code})} placeholder="en" required maxLength={8} />
      <SwitchField label="O'ngdan chapga yoziladi" hint="Arab, fors kabi tillar uchun" checked={editor.form.is_rtl} onChange={(is_rtl) => editor.patch({is_rtl})} />
    </FormSheet>}

    {deleting && <Confirm
      name={deleting.title}
      blocked={used(deleting.id) > 0 && "Bu til " + used(deleting.id) + " ta lug'atda ishlatilgan."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/languages")}
    />}
  </>
}
