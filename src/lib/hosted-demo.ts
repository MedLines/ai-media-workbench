/**
 * Set NEXT_PUBLIC_HOSTED_DEMO=1 to deploy only the static /demo (for example on Vercel). Every other
 * route needs the local database, media files and models, so next.config.ts redirects them to /demo
 * and the header drops the links that lead there.
 */
export const isHostedDemo = process.env.NEXT_PUBLIC_HOSTED_DEMO === '1'
