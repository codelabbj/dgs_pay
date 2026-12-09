"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useLanguage } from "@/contexts/language-context"
import { 
  smartFetch,
  startBackgroundTokenRefresh, 
  stopBackgroundTokenRefresh
} from "@/utils/auth"
import { TOTP_OK_KEY, TOTP_SETUP_PATH } from "@/utils/totp-prompt"

interface AuthGuardProps {
  children: React.ReactNode
}

// Client-side only wrapper to prevent hydration issues
function ClientOnly({ children }: { children: React.ReactNode }) {
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  if (!hasMounted) {
    return null
  }

  return <>{children}</>
}

export function AuthGuard({ children }: AuthGuardProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useLanguage()

  // Simple authentication check
  const checkAuth = () => {
    const accessToken = localStorage.getItem("access")
    const refreshToken = localStorage.getItem("refresh")
    const hasTokens = !!(accessToken && refreshToken)
    
    
    setIsAuthenticated(hasTokens)
    setIsLoading(false)
  }

  // Check authentication on mount and pathname change
  useEffect(() => {
    checkAuth()
    
    return () => {
      stopBackgroundTokenRefresh()
    }
  }, [pathname])

  // Listen for authentication state changes
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      // Only handle changes to auth-related keys
      if (e.key === 'access' || e.key === 'refresh' || e.key === 'exp') {
        
        // Only recheck if we're adding tokens, not removing them
        if (e.newValue && !e.oldValue) {
          setTimeout(checkAuth, 100)
        } else if (!e.newValue && e.oldValue) {
          // Don't recheck if tokens are being removed (logout scenario)
        }
      }
    }

    const handleAuthStateChange = (e: CustomEvent) => {
      setTimeout(checkAuth, 100)
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('authStateChanged', handleAuthStateChange as EventListener)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('authStateChanged', handleAuthStateChange as EventListener)
    }
  }, [])

  // Handle redirects based on authentication state
  useEffect(() => {
    if (isLoading) return

    const publicRoutes = ["/login", "/register", "/forgot-password"]
    const isPublicRoute = publicRoutes.includes(pathname)


    if (isAuthenticated) {
      // User is authenticated
      if (isPublicRoute) {
        // User is on public route but authenticated, redirect to dashboard
        router.push("/")
        return
      } else {
        // 2FA obligatoire : tant qu'il n'est pas activé, seule la page d'activation est accessible.
        if (pathname !== TOTP_SETUP_PATH && sessionStorage.getItem(TOTP_OK_KEY) !== "1") {
          smartFetch(`${process.env.NEXT_PUBLIC_BASE_URL}/v1/api/totp/status`)
            .then((r) => (r.ok ? r.json() : null))
            .then((s) => {
              if (!s) return
              if (s.totp_enabled || s.totp_required === false) sessionStorage.setItem(TOTP_OK_KEY, "1")
              else router.replace(TOTP_SETUP_PATH)
            })
            .catch(() => undefined)
        }
      }
    } else {
      // User is not authenticated - double-check before redirecting
      const currentAccessToken = localStorage.getItem("access")
      const currentRefreshToken = localStorage.getItem("refresh")
      const hasCurrentTokens = !!(currentAccessToken && currentRefreshToken)
      
      
      if (hasCurrentTokens) {
        // Tokens exist but state is wrong, update state
        setIsAuthenticated(true)
        return
      }
      
      if (!isPublicRoute) {
        // User is on protected route but not authenticated, redirect to login
        router.push("/login")
        return
      } else {
        // User is on public route and not authenticated, allow rendering
      }
    }
  }, [isAuthenticated, isLoading, pathname, router])

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen bg-muted/50 flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 border-4 border-border border-t-blue-600 rounded-full animate-spin"></div>
          <span className="text-lg font-medium text-blue-600">{t("loading")}</span>
        </div>
      </div>
    )
  }

  // Don't render anything while redirecting
  const publicRoutes = ["/login", "/register", "/forgot-password"]
  const isPublicRoute = publicRoutes.includes(pathname)
  
  if (!isPublicRoute && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-muted/50 flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 border-4 border-border border-t-blue-600 rounded-full animate-spin"></div>
          <span className="text-lg font-medium text-blue-600">{t("loading")}</span>
        </div>
      </div>
    )
  }

  return <ClientOnly>{children}</ClientOnly>
}
