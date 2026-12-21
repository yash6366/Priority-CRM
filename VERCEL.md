# Deploying Priority CRM to Vercel

1. Import this repository into Vercel and choose **Other** as the Framework Preset.
2. Keep the Build Command as `npm run build` and the Output Directory as `dist/static`.
3. Add these Environment Variables to Preview and Production:
   - `DATABASE_URL`: pooled Neon Postgres connection string.
   - `CHANNEL_KEY`: optional during owner setup; required only when connecting social or calling providers. Use base64 encoding of 32 random bytes, and keep it unchanged after connecting providers.
   - `CRM_SETUP_CODE`: a random one-time setup code, at least 32 characters. Set it before the first deployment so concurrent serverless instances use the same setup code.
   - `CRM_EXTERNAL`: set to `enabled` only when external integrations should be available.
   - `OPENAI_API_KEY`: optional; needed for call transcription and AI summaries.
4. Redeploy after adding the variables. Vercel does not read the local `.env` file.

The Node function uses Vercel's request host as the app origin so production and
preview URLs work without a hard-coded `CRM_ORIGIN`. Files are stored in Neon
Postgres. The upload limit is 4 MB to stay below Vercel's default 4.5 MB function
request-body limit.

Set the Function Region close to the Neon database region to reduce database
latency. If `CRM_SETUP_CODE` is set, use that value for first-time owner setup.
If it is omitted, the generated setup code is printed in Function logs when the
API initializes against an unconfigured database and expires after 30 minutes.

If you plan to connect external channels, generate `CHANNEL_KEY` locally and
paste it directly into Vercel Project Settings (do not commit it):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Use the first value for `CHANNEL_KEY`. Use the second for `CRM_SETUP_CODE` if
you want a stable first-owner setup code across serverless instances.
