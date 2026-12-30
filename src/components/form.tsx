import {type ReactNode, type SyntheticEvent, useId, useState} from "react"
import {Check, ChevronsUpDown} from "lucide-react"
import {ErrorAlert} from "@/components/page.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from "@/components/ui/command.tsx"
import {Field, FieldDescription, FieldLabel} from "@/components/ui/field.tsx"
import {Input} from "@/components/ui/input.tsx"
import {Popover, PopoverContent, PopoverTrigger} from "@/components/ui/popover.tsx"
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "@/components/ui/select.tsx"
import {Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle} from "@/components/ui/sheet.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {Switch} from "@/components/ui/switch.tsx"
import {Textarea} from "@/components/ui/textarea.tsx"
import {ToggleGroup, ToggleGroupItem} from "@/components/ui/toggle-group.tsx"
import {cn} from "@/lib/utils.ts"

export interface IOption {
  value: string
  title: string
  hint?: string
}

interface FormSheetProps {
  title: string
  description?: string
  submitText?: string
  isPending: boolean
  isDirty?: boolean
  disabled?: boolean
  error: string
  onClose: () => void
  onSubmit: () => void
  children: ReactNode
}

export function FormSheet({title, description, submitText = "Saqlash", isPending, isDirty, disabled, error, onClose, onSubmit, children}: FormSheetProps) {
  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    onSubmit()
  }

  return <Sheet open onOpenChange={(open) => !open && !isPending && onClose()}>
    <SheetContent
      className="w-full gap-0 data-[side=right]:sm:max-w-lg"
      // to'ldirilgan forma tasodifiy bosishdan yopilib ketmasin
      onInteractOutside={(e) => isDirty && e.preventDefault()}
    >
      <SheetHeader className="border-b">
        <SheetTitle className="text-lg">{title}</SheetTitle>
        <SheetDescription className={cn(!description && "sr-only")}>{description ?? title}</SheetDescription>
      </SheetHeader>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <ErrorAlert error={error} />
          {children}
        </div>
        <SheetFooter className="flex-row items-center justify-end border-t">
          {isDirty && <p className="mr-auto text-xs text-amber-600">Saqlanmagan o'zgarishlar bor</p>}
          <Button type="button" variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button type="submit" disabled={isPending || disabled}>
            {isPending && <Spinner />}
            {submitText}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
}

interface TextProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  maxLength?: number
  hint?: string
  autoFocus?: boolean
}

export function TextField({label, value, onChange, hint, ...props}: TextProps) {
  const id = useId()
  return <Field>
    <FieldLabel htmlFor={id}>{label}{props.required && <span className="text-destructive">*</span>}</FieldLabel>
    <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    {hint && <FieldDescription>{hint}</FieldDescription>}
  </Field>
}

export function AreaField({label, value, onChange, hint, type: _type, ...props}: TextProps) {
  const id = useId()
  return <Field>
    <FieldLabel htmlFor={id}>{label}{props.required && <span className="text-destructive">*</span>}</FieldLabel>
    <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    {hint && <FieldDescription>{hint}</FieldDescription>}
  </Field>
}

export function SwitchField({label, hint, checked, onChange}: {label: string, hint?: string, checked: boolean, onChange: (checked: boolean) => void}) {
  const id = useId()
  return <Field orientation="horizontal" className="justify-between rounded-lg border p-3">
    <div className="flex flex-col gap-0.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </div>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </Field>
}

const NONE = "__none"

/** Qisqa ro'yxatlar uchun tanlash. "" qiymatli variant ham bo'lishi mumkin. */
export function Choice({value, onChange, options, placeholder, label, className, id}: {value: string, onChange: (value: string) => void, options: IOption[], placeholder?: string, label?: string, className?: string, id?: string}) {
  const hasEmpty = options.some((option) => option.value === "")
  return <Select value={value || (hasEmpty ? NONE : "")} onValueChange={(next) => onChange(next === NONE ? "" : next)}>
    <SelectTrigger id={id} className={cn("w-full *:data-[slot=select-value]:mr-auto", className)} aria-label={label ?? placeholder}>
      {label && <span className="text-muted-foreground">{label}:</span>}
      <SelectValue placeholder={placeholder ?? "Tanlang"} />
    </SelectTrigger>
    <SelectContent position="popper">
      {options.map((option) => <SelectItem key={option.value || NONE} value={option.value || NONE}>{option.title}</SelectItem>)}
    </SelectContent>
  </Select>
}

export function ChoiceField({label, required, hint, ...props}: {label: string, required?: boolean, hint?: string, value: string, onChange: (value: string) => void, options: IOption[], placeholder?: string}) {
  const id = useId()
  return <Field>
    <FieldLabel htmlFor={id}>{label}{required && <span className="text-destructive">*</span>}</FieldLabel>
    <Choice id={id} {...props} />
    {hint && <FieldDescription>{hint}</FieldDescription>}
  </Field>
}

/** Bitta bosishda tanlanadigan variantlar */
export function ChipsField({label, value, onChange, options}: {label: string, value: string, onChange: (value: string) => void, options: IOption[]}) {
  if (!options.length) {
    return null
  }

  return <Field>
    <FieldLabel>{label}</FieldLabel>
    <ToggleGroup type="single" variant="outline" size="sm" spacing={2} className="flex-wrap" value={value || NONE} onValueChange={(next) => next && onChange(next === NONE ? "" : next)}>
      {options.map((option) => <ToggleGroupItem key={option.value || NONE} value={option.value || NONE} className="data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary">
        {option.title}
      </ToggleGroupItem>)}
    </ToggleGroup>
  </Field>
}

const MAX_SHOWN = 50

/** Uzun ro'yxatlar (so'zlar, ma'nolar) uchun qidiruvli tanlash */
export function Combobox({value, onChange, options, placeholder = "Tanlang", label, className, id}: {value: string, onChange: (value: string) => void, options: IOption[], placeholder?: string, label?: string, className?: string, id?: string}) {
  const [isOpen, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const found = options.filter((option) => (option.title + " " + (option.hint ?? "")).toLowerCase().includes(query))
  const selected = options.find((option) => option.value === value)

  return <Popover
    open={isOpen}
    onOpenChange={(open) => {
      setOpen(open)
      setSearch("")
    }}
    modal
  >
    <PopoverTrigger asChild>
      <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={isOpen} className={cn("w-full justify-between gap-2 font-normal", className)}>
        <span className="flex min-w-0 gap-1">
          {label && <span className="text-muted-foreground">{label}:</span>}
          <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.title ?? placeholder}</span>
        </span>
        <ChevronsUpDown className="opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-72 p-0">
      <Command shouldFilter={false}>
        <CommandInput value={search} onValueChange={setSearch} placeholder="Qidirish..." />
        <CommandList>
          <CommandEmpty>Topilmadi</CommandEmpty>
          <CommandGroup>
            {found.slice(0, MAX_SHOWN).map((option) => <CommandItem
              key={option.value}
              value={option.value || NONE}
              onSelect={() => {
                onChange(option.value)
                setOpen(false)
                setSearch("")
              }}
            >
              <Check className={cn(option.value !== value && "opacity-0")} />
              <span className="truncate">{option.title}</span>
              {option.hint && <span className="ml-auto truncate text-xs text-muted-foreground">{option.hint}</span>}
            </CommandItem>)}
          </CommandGroup>
          {found.length > MAX_SHOWN && <p className="px-3 py-2 text-xs text-muted-foreground">Yana {found.length - MAX_SHOWN} ta — qidiruvni aniqlashtiring</p>}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>
}

export function ComboboxField({label, required, ...props}: {label: string, required?: boolean, value: string, onChange: (value: string) => void, options: IOption[], placeholder?: string}) {
  const id = useId()
  return <Field>
    <FieldLabel htmlFor={id}>{label}{required && <span className="text-destructive">*</span>}</FieldLabel>
    <Combobox id={id} {...props} />
  </Field>
}
