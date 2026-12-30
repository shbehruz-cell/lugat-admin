import {useRef, useState} from "react"
import {useRevalidator} from "react-router"
import {toast} from "sonner"
import {errorMessage, type Method, request} from "@/lib/api.ts"

/** Yozish amallari: ikki marta yuborishni to'sadi, ro'yxatni yangilaydi, natijani ko'rsatadi */
export function useAction() {
  const revalidator = useRevalidator()
  const [error, setError] = useState("")
  const [isPending, setPending] = useState(false)
  const busy = useRef(false)

  async function run(action: () => Promise<unknown>, success?: string) {
    if (busy.current) {
      return false
    }

    busy.current = true
    setPending(true)
    setError("")
    try {
      await action()
      if (success) {
        toast.success(success)
      }

      return true
    } catch (e) {
      const message = errorMessage(e)
      setError(message)
      toast.error(message)
      return false
    } finally {
      // qisman bajarilgan amaldan keyin ham ekran serverdagi holatni ko'rsatsin
      await revalidator.revalidate()
      busy.current = false
      setPending(false)
    }
  }

  function send(url: string, method: Method, body?: unknown, success?: string) {
    return run(() => request(url, method, body), success)
  }

  return {error, setError, isPending, run, send}
}
