import { initializeClientSentry } from '@/lib/sentry-client'

// Keep Sentry out of the initial route chunks. The SDK is loaded only when a
// browser DSN is configured, while initialization remains global so automatic
// browser errors are observed on every client-rendered route.
initializeClientSentry()
