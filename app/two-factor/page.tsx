"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Copy, Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/contexts/language-context"
import { smartFetch } from "@/utils/auth"
import { TOTP_OK_KEY } from "@/utils/totp-prompt"

const AUTH = `${process.env.NEXT_PUBLIC_BASE_URL}/v1/api`

function message(data: any, fallback: string) {
  const d = data?.detail
  if (typeof d === "string") return d
  if (d?.message) return d.message
  return data?.message || fallback
}

/** Activation obligatoire de la double authentification (Google Authenticator). */
export default function TwoFactorSetupPage() {
  const router = useRouter()
  const { language } = useLanguage()
  const en = language === "en"
  const tr = (fr: string, eng: string) => (en ? eng : fr)
  const [loading, setLoading] = useState(true)
  const [qr, setQr] = useState("")
  const [secret, setSecret] = useState("")
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    ;(async () => {
      try {
        const status = await (await smartFetch(`${AUTH}/totp/status`)).json()
        if (status?.totp_enabled) {
          sessionStorage.setItem(TOTP_OK_KEY, "1")
          router.replace("/")
          return
        }
        const res = await smartFetch(`${AUTH}/totp/setup`, { method: "POST" })
        const data = await res.json()
        if (!res.ok) throw new Error(message(data, tr("Impossible de préparer le 2FA.", "Could not prepare 2FA.")))
        setQr(data.qr_code)
        setSecret(data.secret)
      } catch (e) {
        setError(e instanceof Error ? e.message : tr("Erreur réseau.", "Network error."))
      } finally {
        setLoading(false)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const verify = async () => {
    setBusy(true)
    setError("")
    try {
      const res = await smartFetch(`${AUTH}/totp/verify-setup`, {
        method: "POST",
        body: JSON.stringify({ totp_code: code.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(message(data, tr("Code invalide.", "Invalid code.")))
      sessionStorage.setItem(TOTP_OK_KEY, "1")
      setBackupCodes(data.backup_codes || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Code invalide.", "Invalid code."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-primary" />
          <CardTitle className="text-xl">{tr("Activez la double authentification", "Turn on two-factor authentication")}</CardTitle>
          <CardDescription>
            {tr(
              "Obligatoire pour accéder au dashboard : un code de votre téléphone sera demandé à chaque connexion, pour les retraits et pour régénérer vos clés API.",
              "Required to use the dashboard: a code from your phone will be asked at every sign-in, for withdrawals and to regenerate your API keys."
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : backupCodes ? (
            <div className="space-y-4">
              <p className="flex items-center gap-2 font-semibold text-emerald-600">
                <CheckCircle2 className="h-5 w-5" /> {tr("Double authentification activée.", "Two-factor authentication is on.")}
              </p>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Gardez ces codes de secours en lieu sûr : chacun permet une connexion si vous perdez votre téléphone. Ils ne seront plus affichés.",
                  "Keep these backup codes somewhere safe: each one lets you sign in once if you lose your phone. They won't be shown again."
                )}
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 font-mono text-sm">
                {backupCodes.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigator.clipboard?.writeText(backupCodes.join("\n")).then(() => setCopied(true))
                }}
              >
                <Copy className="h-4 w-4" /> {copied ? tr("Copiés", "Copied") : tr("Copier les codes", "Copy codes")}
              </Button>
              <Button className="w-full" onClick={() => router.replace("/")}>
                {tr("Continuer vers le dashboard", "Continue to dashboard")}
              </Button>
            </div>
          ) : (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>{tr("Installez Google Authenticator (ou une app équivalente).", "Install Google Authenticator (or a similar app).")}</li>
                <li>{tr("Scannez ce QR code avec l'application.", "Scan this QR code with the app.")}</li>
                <li>{tr("Saisissez le code à 6 chiffres affiché.", "Enter the 6-digit code it shows.")}</li>
              </ol>
              {qr ? <img src={qr} alt="QR code 2FA" className="mx-auto h-48 w-48 rounded-lg border bg-white p-2" /> : null}
              {secret ? (
                <p className="break-all text-center text-xs text-muted-foreground">
                  {tr("Clé manuelle :", "Manual key:")} <span className="font-mono">{secret}</span>
                </p>
              ) : null}
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (code.trim().length === 6) verify()
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="totp-setup-code">{tr("Code à 6 chiffres", "6-digit code")}</Label>
                  <Input
                    id="totp-setup-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    className="h-12 text-center font-mono text-lg tracking-[0.4em]"
                  />
                </div>
                {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
                <Button type="submit" className="h-11 w-full" disabled={busy || code.trim().length !== 6}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tr("Activer", "Turn on")}
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
