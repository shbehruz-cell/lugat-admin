import {Moon, Sun} from "lucide-react"
import {createContext, type ReactNode, useContext, useEffect, useState} from "react"
import {Button} from "@/components/ui/button.tsx"

type Theme = "light" | "dark"

const KEY = "blackpearl-admin-theme"
const ThemeContext = createContext<{theme: Theme, toggle: () => void}>({theme: "light", toggle: () => undefined})

export const useTheme = () => useContext(ThemeContext)

export function ThemeProvider({children}: {children: ReactNode}) {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(KEY) as Theme | null) ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"))

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.style.colorScheme = theme
  }, [theme])

  function toggle() {
    const next = theme === "dark" ? "light" : "dark"
    localStorage.setItem(KEY, next)
    setTheme(next)
  }

  return <ThemeContext.Provider value={{theme, toggle}}>{children}</ThemeContext.Provider>
}

export default function ThemeToggle() {
  const {toggle} = useTheme()
  return <Button variant="ghost" size="icon" onClick={toggle} aria-label="Mavzuni almashtirish">
    <Sun className="dark:hidden" />
    <Moon className="hidden dark:block" />
  </Button>
}
