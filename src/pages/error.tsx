import {TriangleAlert} from "lucide-react"
import {isRouteErrorResponse, Link, useRouteError} from "react-router"
import {Button} from "@/components/ui/button.tsx"
import {ApiError} from "@/lib/api.ts"

export default function ErrorPage() {
  const error = useRouteError()
  const isMissing = (isRouteErrorResponse(error) && error.status === 404) || (error instanceof ApiError && error.status === 404)
  const message = isMissing ? "Sahifa yoki yozuv topilmadi." : error instanceof Error ? error.message : "Kutilmagan xatolik yuz berdi."

  return <div className="flex min-h-[60svh] flex-col items-center justify-center gap-4 p-6 text-center">
    <TriangleAlert className="size-10 text-muted-foreground" />
    <h1 className="text-xl font-semibold">{isMissing ? "Topilmadi" : "Xatolik"}</h1>
    <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => window.location.reload()}>Qayta urinish</Button>
      <Button asChild><Link to="/">Bosh sahifa</Link></Button>
    </div>
  </div>
}
