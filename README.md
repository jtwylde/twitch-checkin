# Twitch Dynamic Checkin Webapp

Frontend for a Supabase DB that manages custom user assets for Twitch reward checkins

Hosted on Netlify w/ Supabase as backend for OIDC + storage
Frontend with Astro, using SSR & static rendering


# Development
Run the dev server with `npm run dev`

## ngrok
ngrok can be used to serve a mock version of the database to the internet, used exclusively for testing webhook events
`ngrok http 54321 --url https://<url>`

## Supabase
Currently the staging env & the production env share a db, so changes are pushed manually

Running supabase locally requires a docker engine & for the supabase CLI to be installed/linked to the project
Run the dev supabase server with `npx supabase start`
Serve functions with `npx supabase functions serve`

When making changes to the database locally, they must be pushed to the production db


Use `npx supabase db diff -f <migration-name>` to create a migration file for SQL changes. 
Use `npx supabase db push --remote` to push all migrations to the production database


Function changes are pushed by running `npx supabase functions deploy`
