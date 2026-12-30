import {ThemeProvider} from "@/components/theme.tsx"
import {StrictMode} from "react"
import {createRoot} from "react-dom/client"
import {createBrowserRouter, redirect, RouterProvider} from "react-router"
import Shell from "@/components/shell.tsx"
import {Toaster} from "@/components/ui/sonner.tsx"
import {Spinner} from "@/components/ui/spinner.tsx"
import {TooltipProvider} from "@/components/ui/tooltip.tsx"
import {BASE, canManageAccess, getToken, loginPath, renewToken} from "@/lib/api.ts"
import {loadContent} from "@/lib/content.ts"
import Access, {accessLoader} from "@/pages/access.tsx"
import Dashboard from "@/pages/dashboard.tsx"
import Dictionaries from "@/pages/dictionaries.tsx"
import ErrorPage from "@/pages/error.tsx"
import Examples from "@/pages/examples.tsx"
import Languages from "@/pages/languages.tsx"
import Login from "@/pages/login.tsx"
import Meanings from "@/pages/meanings.tsx"
import PartsOfSpeech, {partsOfSpeechLoader} from "@/pages/parts-of-speech.tsx"
import PronunciationCategories, {pronunciationCategoriesLoader} from "@/pages/pronunciation-categories.tsx"
import Pronunciations, {pronunciationsLoader} from "@/pages/pronunciations.tsx"
import Properties, {propertiesLoader} from "@/pages/properties.tsx"
import Word, {wordLoader} from "@/pages/word.tsx"
import Words, {wordsLoader} from "@/pages/words.tsx"
import "./index.css"

setInterval(renewToken, 240000)

const router = createBrowserRouter([
  {path: "/login", element: <Login />},
  {
    id: "root",
    path: "/",
    element: <Shell />,
    loader: () => getToken() ? loadContent() : redirect(loginPath()),
    errorElement: <ErrorPage />,
    HydrateFallback: () => <div className="flex min-h-svh items-center justify-center"><Spinner className="size-6" /></div>,
    children: [{
      // xato bo'lsa yon panel joyida qoladi
      errorElement: <ErrorPage />,
      children: [
        {index: true, element: <Dashboard />},
        {path: "dictionaries", element: <Dictionaries />},
        {path: "words", element: <Words />, loader: wordsLoader},
        {path: "words/new", element: <Word />, loader: wordLoader},
        {path: "words/:id", element: <Word />, loader: wordLoader},
        {path: "meanings", element: <Meanings />},
        {path: "examples", element: <Examples />},
        {path: "pronunciations", element: <Pronunciations />, loader: pronunciationsLoader},
        {path: "pronunciation-categories", element: <PronunciationCategories />, loader: pronunciationCategoriesLoader},
        {path: "parts-of-speech", element: <PartsOfSpeech />, loader: partsOfSpeechLoader},
        {path: "properties", element: <Properties />, loader: propertiesLoader},
        {path: "languages", element: <Languages />},
        {path: "access", element: <Access />, loader: () => canManageAccess() ? accessLoader() : redirect("/")},
        {path: "*", loader: () => redirect("/")},
      ],
    }],
  },
], {basename: BASE || "/"})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <TooltipProvider>
        <RouterProvider router={router} />
        <Toaster position="bottom-right" richColors />
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>
)
