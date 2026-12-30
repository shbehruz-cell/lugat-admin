import {useState} from "react"
import {useAction} from "@/hooks/use-action.ts"

/** Qo'shish / tahrirlash oynasi va o'chirish tasdig'i uchun umumiy holat */
export function useEditor<TForm extends object, TItem extends {id: number}>(empty: TForm) {
  const action = useAction()
  const [editing, setEditing] = useState<{id: number | null, initial: TForm} | null>(null)
  const [form, setForm] = useState(empty)
  const [deleting, setDeleting] = useState<TItem | null>(null)

  function open(id: number | null, values: TForm) {
    action.setError("")
    setEditing({id, initial: values})
    setForm(values)
  }

  function close() {
    action.setError("")
    setEditing(null)
  }

  async function save(url: string, body: unknown) {
    if (!editing) {
      return
    }

    const isNew = editing.id === null
    if (await action.send(isNew ? url : url + "/" + editing.id, isNew ? "POST" : "PATCH", body, isNew ? "Qo'shildi" : "Saqlandi")) {
      close()
    }
  }

  function askDelete(item: TItem) {
    action.setError("")
    setDeleting(item)
  }

  async function confirmDelete(url: string) {
    if (deleting && await action.send(url + "/" + deleting.id, "DELETE", undefined, "O'chirildi")) {
      setDeleting(null)
    }
  }

  return {
    ...action,
    form,
    setForm,
    patch: (changes: Partial<TForm>) => setForm((current) => ({...current, ...changes})),
    isOpen: editing !== null,
    editId: editing?.id ?? null,
    isDirty: editing !== null && JSON.stringify(form) !== JSON.stringify(editing.initial),
    openCreate: (values: TForm = empty) => open(null, values),
    openEdit: (id: number, values: TForm) => open(id, values),
    close,
    save,
    deleting,
    askDelete,
    cancelDelete: () => setDeleting(null),
    confirmDelete,
  }
}
