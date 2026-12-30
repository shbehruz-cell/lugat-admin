import {Trash2, Upload, Volume2} from "lucide-react"
import {type DragEvent, useRef, useState} from "react"
import {toast} from "sonner"
import {Button} from "@/components/ui/button.tsx"
import {Field, FieldLabel} from "@/components/ui/field.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {errorMessage, request} from "@/lib/api.ts"
import {cn} from "@/lib/utils.ts"

const MAX_SIZE = 5 * 1024 * 1024

export function playAudio(url: string) {
  new Audio(url).play().catch(() => toast.error("Audioni ijro etib bo'lmadi"))
}

export function PlayButton({url}: {url: string}) {
  return <Button type="button" variant="outline" size="icon-sm" className="rounded-full" onClick={() => playAudio(url)} aria-label="Eshitish">
    <Volume2 />
  </Button>
}

export default function AudioField({value, onChange, onBusyChange}: {value: string, onChange: (value: string) => void, onBusyChange: (isBusy: boolean) => void}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState("")
  const [isUploading, setUploading] = useState(false)
  const [isDragging, setDragging] = useState(false)

  async function upload(file: File | undefined) {
    if (!file || isUploading) {
      return
    }

    setError("")
    if (!file.type.startsWith("audio/")) {
      setError("Faqat audio fayl tanlang (mp3, wav, ogg, m4a)")
      return
    }

    if (file.size > MAX_SIZE) {
      setError("Fayl hajmi 5 MB dan oshmasligi kerak")
      return
    }

    const body = new FormData()
    body.append("file", file)
    setUploading(true)
    onBusyChange(true)
    try {
      onChange((await request<{url: string}>("/pronunciations/audio", "POST", body)).url)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
      onBusyChange(false)
    }
  }

  function drop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    upload(e.dataTransfer.files[0])
  }

  return <Field>
    <FieldLabel>Audio (ixtiyoriy)</FieldLabel>
    <input
      ref={input}
      type="file"
      accept="audio/*"
      className="hidden"
      onChange={(e) => {
        upload(e.target.files?.[0])
        e.target.value = ""
      }}
    />
    {value
      ? <div className="flex flex-col gap-2 rounded-lg border p-3">
        <audio key={value} src={value} controls preload="metadata" className="h-9 w-full" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>{isUploading ? <Spinner /> : <Upload />}Almashtirish</Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => onChange("")}><Trash2 />Olib tashlash</Button>
        </div>
      </div>
      : <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn("flex flex-col items-center gap-1.5 rounded-lg border border-dashed p-5 text-center hover:border-primary hover:bg-muted/50", isDragging && "border-primary bg-primary/5")}
      >
        {isUploading ? <Spinner className="size-5" /> : <Upload className="size-5 text-muted-foreground" />}
        <span className="text-sm font-medium">{isUploading ? "Yuklanmoqda..." : "Faylni tanlang yoki shu yerga tashlang"}</span>
        <span className="text-xs text-muted-foreground">MP3, WAV, OGG, M4A · 5 MB gacha</span>
      </button>}
    {error && <p className="text-xs text-destructive">{error}</p>}
  </Field>
}
