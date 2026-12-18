# DuskVorn Music

DuskVorn Music is integrated into the main DuskVorn application. It is not a separate package that needs to be copied into the repository or installed with a bootstrap script.

## Implementation

- Prisma data models are maintained in `prisma/schema.prisma`.
- Audio and artwork upload handling is part of the shared UploadThing router in `src/lib/uploadthing.ts`.
- Music API routes live under `src/app/api/music/`.
- The web Music experience lives under `src/app/music/` and `src/components/music/`.
- Native client implementations live in `android-native/` and `ios-native/`.

## Development

Use the repository's normal workflow:

```bash
npm install
npx prisma generate
npm run build
npm test
```

Do not run an old one-time integration script or apply an ad-hoc schema append. Database schema changes must follow the documented Prisma/Railway deployment process and must never be applied destructively to production.

## Storage

Music audio and artwork use the shared DuskVorn UploadThing integration. The configured audio upload limit is defined in `src/lib/uploadthing.ts`; verify the account's current storage limits before changing it.
