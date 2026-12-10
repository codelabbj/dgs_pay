"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/contexts/language-context"
import { onTotpPrompt } from "@/utils/totp-prompt"

/** Fenêtre « code 2FA » ouverte par smartFetch quand une action sensible l'exige. */
export function TotpPromptHost() {
  const { language } = useLanguage()
  const en = language === "en"
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const resolver = useRef<((code: string | null) => void) | null>(null)

  useEffect(
    () =>
      onTotpPrompt(
        (req) => {
          resolver.current?.(null)
          resolver.current = req.resolve
          setInvalid(req.invalid)
          setBusy(false)
          setCode("")
          setOpen(true)
        },
        () => {
          resolver.current = null
          setBusy(false)
          setOpen(false)
        }
      ),
    []
  )

  // Valider : la fenêtre reste ouverte (vérification en cours) jusqu'à la réponse du serveur.
  const finish = (value: string | null) => {
    const resolve = resolver.current
    resolver.current = null
    if (value) setBusy(true)
    else setOpen(false)
    resolve?.(value)
  }

  const clean = code.trim().replace(/\s/g, "")
  return (
    <Dialog open={open} onOpenChange={(v) => !v && !busy && finish(null)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {en ? "Two-factor authentication" : "Double authentification"}
          </DialogTitle>
          <DialogDescription>
            {en
              ? "Enter the 6-digit code from your authenticator app (or a backup code)."
              : "Saisissez le code à 6 chiffres de votre application d'authentification (ou un code de secours)."}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (clean.length >= 6 && !busy) finish(clean)
          }}
          className="space-y-2"
        >
          <Input
            autoFocus
            inputMode="text"
            autoComplete="one-time-code"
            maxLength={12}
            value={code}
            disabled={busy}
            onChange={(e) => setCode(e.target.value)}
            className="h-12 text-center font-mono text-lg tracking-[0.4em]"
            placeholder="000000"
          />
          {invalid && !busy && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {en ? "Invalid code, try again." : "Code incorrect, réessayez."}
            </p>
          )}
          <DialogFooter className="gap-2 pt-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => finish(null)} disabled={busy}>
              {en ? "Cancel" : "Annuler"}
            </Button>
            <Button type="submit" disabled={busy || clean.length < 6}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : en ? "Confirm" : "Valider"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
