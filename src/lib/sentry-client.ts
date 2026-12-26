type SentryClient = typeof import('@sentry/nextjs')

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

let sentryClientPromise: Promise<SentryClient | null> | undefined

function loadSentryClient() {
  if (!dsn) return Promise.resolve(null)

  sentryClientPromise ??= import('@sentry/nextjs')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        enabled: true,
        replaysOnErrorSampleRate: 0,
        replaysSessionSampleRate: 0,
        tracesSampleRate: 0,
      })

      return Sentry
    })
    .catch(() => null)

  return sentryClientPromise
}

export function initializeClientSentry() {
  void loadSentryClient()
}

export async function captureClientException(error: unknown) {
  const Sentry = await loadSentryClient()
  Sentry?.captureException(error)
}
