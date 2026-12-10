/**
 * Double authentification (2FA) : quand le serveur exige un code (totp_required / totp_invalid),
 * smartFetch ouvre la fenêtre de saisie (TotpPromptHost) puis rejoue la requête avec X-TOTP-Code.
 */

export const TOTP_SETUP_PATH = "/two-factor"
/** 2FA vérifié actif pour cette session (évite de redemander le statut à chaque page). */
export const TOTP_OK_KEY = "dgs_totp_ok"

type Request = { resolve: (code: string | null) => void; invalid: boolean }
let listener: ((req: Request) => void) | null = null
let doneListener: (() => void) | null = null

/** Branché par <TotpPromptHost /> : ask ouvre (ou garde ouverte) la fenêtre, done la ferme. */
export function onTotpPrompt(fn: (req: Request) => void, done: () => void) {
  listener = fn
  doneListener = done
  return () => {
    if (listener === fn) listener = null
    if (doneListener === done) doneListener = null
  }
}

/** Fin de la saisie (action passée, ou abandon) : ferme la fenêtre restée ouverte pendant la vérification. */
export function totpPromptDone() {
  doneListener?.()
}

/** Demande un code à l'utilisateur ; null s'il annule. */
export function askTotpCode(invalid = false): Promise<string | null> {
  if (!listener) return Promise.resolve(null)
  return new Promise((resolve) => listener!({ resolve, invalid }))
}

/** Code d'erreur 2FA d'une réponse (Django : error/code, FastAPI : detail.code). */
export function totpErrorCode(data: any): string | undefined {
  const raw = data?.code || (typeof data?.error === "string" ? data.error : undefined) || data?.detail?.code
  return typeof raw === "string" && raw.startsWith("totp") ? raw : undefined
}

export async function readTotpErrorCode(res: Response): Promise<string | undefined> {
  if (res.status !== 403 && res.status !== 401) return undefined
  try {
    return totpErrorCode(await res.clone().json())
  } catch {
    return undefined
  }
}

export function goToTotpSetup() {
  if (typeof window !== "undefined" && window.location.pathname !== TOTP_SETUP_PATH) {
    window.location.href = TOTP_SETUP_PATH
  }
}
