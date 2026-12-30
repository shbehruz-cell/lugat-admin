import {Ban, TriangleAlert} from "lucide-react"
import {type ReactNode, useState} from "react"
import {ErrorAlert} from "@/components/page.tsx"
import {Alert, AlertDescription} from "@/components/ui/alert.tsx"
import {AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from "@/components/ui/alert-dialog.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Input} from "@/components/ui/input.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"

interface ConfirmProps {
  name: string
  title?: string
  description?: string
  /** O'chirishga to'sqinlik qiluvchi sabab: tugma o'chiriladi */
  blocked?: ReactNode
  warning?: string
  requireName?: boolean
  submitText?: string
  isPending: boolean
  error: string
  onClose: () => void
  onConfirm: () => void
}

export default function Confirm({name, title, description, blocked, warning, requireName, submitText, isPending, error, onClose, onConfirm}: ConfirmProps) {
  const [typed, setTyped] = useState("")

  return <AlertDialog open onOpenChange={(open) => !open && !isPending && onClose()}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{title ?? "O'chirishni tasdiqlang"}</AlertDialogTitle>
        <AlertDialogDescription className="break-words">{description ?? "«" + name + "» butunlay o'chiriladi. Bu amalni ortga qaytarib bo'lmaydi."}</AlertDialogDescription>
      </AlertDialogHeader>
      {blocked && <Alert><Ban /><AlertDescription>{blocked}</AlertDescription></Alert>}
      {!blocked && warning && <Alert variant="destructive"><TriangleAlert /><AlertDescription>{warning}</AlertDescription></Alert>}
      {!blocked && requireName && <label className="flex flex-col gap-2 text-sm">
        <span>Tasdiqlash uchun <b>{name}</b> deb yozing</span>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
      </label>}
      <ErrorAlert error={error} />
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>{blocked ? "Yopish" : "Bekor qilish"}</AlertDialogCancel>
        {!blocked && <Button variant="destructive" onClick={onConfirm} disabled={isPending || (requireName && typed.trim() !== name.trim())}>
          {isPending && <Spinner />}
          {submitText ?? "Ha, o'chirish"}
        </Button>}
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}
