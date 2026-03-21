# Required package.json Changes for Workspace Integration

To make this TimeClock app workspace-compatible, you need to manually update `package.json` with the following changes:

## Changes to Make

Replace the current `package.json` header section with:

```json
{
  "name": "@timeclock-kit/timeclock",
  "version": "0.1.0",
  "description": "Portable time clock system for workforce management",
  "type": "module",
  "license": "MIT",
  "private": false,
```

Add the following fields after `"private": false,`:

```json
  "files": [
    "shared",
    "server",
    "client",
    "components.json",
    "tailwind.config.ts",
    "postcss.config.js",
    "vite.config.ts",
    "tsconfig.json"
  ],
  "exports": {
    "./shared": "./shared/index.ts",
    "./shared/schema": "./shared/schema.ts",
    "./shared/rules": "./shared/rules.ts",
    "./shared/licensing": "./shared/licensing.ts",
    "./server": "./server/exports.ts",
    "./client": "./client/src/timeclock-exports.ts",
    "./config/tailwind": "./tailwind.config.ts",
    "./config/components": "./components.json",
    "./vite.config": "./vite.config.ts"
  },
```

Move the following to `peerDependencies` (create this section if it doesn't exist):

```json
  "peerDependencies": {
    "react": "^18",
    "react-dom": "^18",
    "express": "^4",
    "drizzle-orm": "^0.39",
    "@neondatabase/serverless": "^0.10"
  },
```

## Full Example

Here's what the key sections should look like:

```json
{
  "name": "@timeclock-kit/timeclock",
  "version": "0.1.0",
  "description": "Portable time clock system for workforce management",
  "type": "module",
  "license": "MIT",
  "private": false,
  "files": [
    "shared",
    "server",
    "client",
    "components.json",
    "tailwind.config.ts",
    "postcss.config.js",
    "vite.config.ts",
    "tsconfig.json"
  ],
  "exports": {
    "./shared": "./shared/index.ts",
    "./shared/schema": "./shared/schema.ts",
    "./shared/rules": "./shared/rules.ts",
    "./shared/licensing": "./shared/licensing.ts",
    "./server": "./server/exports.ts",
    "./client": "./client/src/timeclock-exports.ts",
    "./config/tailwind": "./tailwind.config.ts",
    "./config/components": "./components.json",
    "./vite.config": "./vite.config.ts"
  },
  "scripts": {
    "dev": "NODE_ENV=development tsx server/index.ts",
    "build": "vite build && esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist",
    "start": "NODE_ENV=production node dist/index.js",
    "check": "tsc",
    "db:push": "drizzle-kit push"
  },
  "peerDependencies": {
    "react": "^18",
    "react-dom": "^18",
    "express": "^4",
    "drizzle-orm": "^0.39",
    "@neondatabase/serverless": "^0.10"
  },
  "dependencies": {
    "@hookform/resolvers": "^3.10.0",
    // ... rest of your dependencies (keep all existing ones)
  },
  "devDependencies": {
    // ... keep all existing devDependencies
  }
}
```

## Why These Changes?

1. **name**: Changed to scoped package name for workspace compatibility
2. **private**: Set to `false` to allow workspace consumption
3. **files**: Specifies which source files to include when consumed as a package
4. **exports**: Defines explicit import paths for different parts of the kit (raw .ts files)
5. **peerDependencies**: Prevents duplicate React/Express installations in the host app

## Important Notes

- **No build step required**: This package exports raw TypeScript source files (`.ts`) which the host app will compile
- **TypeScript configuration**: The host app needs to configure TypeScript to include this workspace's paths
- **Vite/bundler**: The host app's Vite/bundler will handle transpilation

## Next Steps

After making these changes:

1. Commit the package.json changes to your TimeClock repository

2. Follow the INTEGRATION_GUIDE.md to integrate into TimeKeeper

3. The host app (TimeKeeper) will handle TypeScript compilation - no build step needed here
