# Developer City

A Next.js portfolio for Poorna Chandra with an original Three.js city, guided missions, free roam, a recruiter view and an owner-only editor. The application uses a **private GitHub repository** for persistent content and media. It requires no database.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The public site uses verified seed records until the GitHub environment is configured. The active owner dashboard and public GitHub-backed portfolio require the credentials below.

- **Story** takes you through each district. Follow the mission or pick a map pin.
- **Free roam** uses W/S to move and A/D to turn. Arrow keys and touch controls also work. Use Drive to explore faster.
- **Recruiter view** provides the same published content in an accessible HTML layout. A browser without WebGL can still use the guide and map to open district exhibits.

## Private GitHub content

1. Use the existing private [developer-portfolio-content](https://github.com/poornachandra3217-glitch/developer-portfolio-content) repository or create a private personal repository, initialize it with a README and use a SHA-1 branch such as `main`.
2. In GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens**, select only this repository. Set repository **Contents: Read and write**. GitHub includes Metadata read access. Give the token an expiry and keep it in a password manager.
3. Copy `.env.example` to `.env.local`. Fill `GITHUB_OWNER`, `GITHUB_CONTENT_REPO`, `GITHUB_BRANCH`, and `GITHUB_TOKEN`. Values for the created repository are `poornachandra3217-glitch`, `developer-portfolio-content` and `main`.
4. For a fresh repository, run `node --env-file=.env.local scripts/seed.mjs`. It creates missing JSON files and preserves existing content.
5. To import the bundled originals into a fresh repository, run `node --env-file=.env.local scripts/import-originals.mjs` after seeding. It stores original bytes and attaches the files to owner-only drafts. Skip this if the originals are already staged. Review the résumé and certificates for any details you prefer to keep private before publishing.

GitHub's Contents API handles file reads and updates with the current file SHA. [GitHub Contents API documentation](https://docs.github.com/en/rest/repos/contents)

## Owner login

Set `ADMIN_EMAIL` to the email you want to sign in with. Choose a unique password of at least 16 characters. In Bash, generate the password hash and signing secret without writing the plaintext password to history.

```bash
read -rs portfolio_password
printf '%s' "$portfolio_password" | node scripts/password.mjs
unset portfolio_password
```

In PowerShell:

```powershell
$portfolioPassword = Read-Host "Portfolio password" -MaskInput
$portfolioPassword | node scripts/password.mjs
Remove-Variable portfolioPassword
```

Copy the printed values to the corresponding server environment variables. Keep the generated values private. Set `NEXT_PUBLIC_SITE_URL` to the exact origin you open in the browser, for example `http://localhost:3000`. Open `/admin/login`.

## Deploy to Vercel

1. Import this source as a Next.js project in Vercel or run `npx vercel --prod` from this folder. If you use Git, the source repository is separate from the content repository. Keep `owner-originals/` excluded from the source repository and Vercel.
2. In the Vercel project's **Settings → Environment Variables**, set the GitHub variables and the three owner variables from `.env.example`. Add the values to Production. Set `NEXT_PUBLIC_SITE_URL` to the exact HTTPS production URL, then redeploy with the new variables.
3. Before enabling the owner credentials, add a Vercel Firewall rule matching **Request Path equals /api/owner/login** and **Request Method equals POST**. Set the action to **Rate Limit → Deny**, counted by IP. Use 5 requests per 60 seconds, or the closest stricter limit the plan supports. Verify that repeated failed requests are blocked. If your plan lacks rate limiting, keep production credentials unset until a supported hosting-level rule is available.
4. Run the acceptance checks below on the deployment. Routine content edits appear on the next visit or reload after Publish, without a source redeploy. Public pages cache GitHub reads briefly and invalidate the cache on successful publish, unpublish, delete and restore. Media eligibility is checked against the current GitHub record on every public request.

[Vercel WAF rate-limiting documentation](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

## Deploy to Render

Create a Node web service from the application source repository on the `main` branch. This project uses no database or persistent disk.

| Render setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start -- --hostname 0.0.0.0` |
| Health check path | `/api/health` |
| Node version | `24.14.0` through the `NODE_VERSION` environment variable |

Render provides the listening port through `PORT`. Set `NEXT_PUBLIC_SITE_URL` to your exact public HTTPS origin when you enable owner access. Enter the GitHub content variables and owner secrets in Render's **Environment** panel. Use the dedicated private content repository for drafts and originals.

Before configuring production owner credentials, apply a hosting-edge rate limit to `POST /api/owner/login` and make sure traffic cannot bypass it through the default service hostname. The pricing tier for serving the portfolio can be selected independently of the login protection.

[Deploy a Next.js App on Render](https://render.com/docs/deploy-nextjs-app)

## Owner guide

- In **Projects**, select **New**, enter the project title, description, technology stack, algorithms and links, and upload an image or attach an existing file. The first image is used as the cover. Use **Move first** to change the cover, **Display order** to arrange records, and **Featured** to prioritize exhibits. **Preview** shows the draft.
- **Save draft** keeps an existing published version live. **Publish** replaces it. **Unpublish** removes it from public views and keeps an editable copy. **Duplicate saved record** makes a draft. GitHub confirms the save before the dashboard reports success.
- **Certifications** and **Achievements** accept PDFs and images. A published attachment can be opened full screen or downloaded. The original documents start private.
- In **Résumé**, edit the existing record, select or upload the replacement PDF, preview and publish. The upload replaces that record’s current attachment. If there are multiple published records, the lowest display order supplies the main download button. Version history can restore a prior PDF and metadata together.
- **World Settings** controls title, intro, accent, billboard, graphics, default lighting and whether the sound toggle is offered. Playback always starts muted until a visitor opts in. **3D Locations** configures each district's name, mission and visibility. Major geometry is in `components/city-scene.js`.
- Add a professional email under **Edit Profile** and social profiles under **Social Links**. Visitors use those links to contact you. Counts reflect the content records.

### Backup and restore

**Content Backup** exports JSON including drafts. Keep exports private. To preserve absolute history and original media, use a Git mirror clone of the private content repository kept in private storage. **Version history** shows the latest 20 commits for that category. Restoring a commit restores all records in that category, with their publication statuses, and creates a new commit. If another session writes first, reload the category before retrying. Detaching or deleting a record keeps the original in the private Media Library and history, allowing older content versions to remain restorable.

### Security and limits

- Scrypt verifies the password server-side. The signed, HTTP-only cookie lasts four hours, uses SameSite Strict and is Secure in production. Signing binds the session to the configured credentials. Logout clears the browser cookie. Rotate the signing secret for immediate global revocation.
- Owner APIs check the session independently. Changes require a matching Origin header. The app uses predefined categories and validated GitHub paths. The token is server-only, and repository metadata is checked for private visibility. Public output contains published snapshots, never the owner's media index or drafts.
- Uploads accept WebP, PNG, JPEG and PDF up to 3.5 MB, maximum 20 megapixels for images. Images are decoded and PDFs are structurally parsed before the original is stored. Media is served with explicit MIME types, sandboxed PDF responses and no public cache. Records support up to 12 attachments, with up to 120 records and a 700 KB JSON limit per category.
- Owner drafts and unpublished files remain private. Once a visitor downloads a public file, they keep that copy. Choose your public contact details and review each personal document before publishing.
- Keep `.env.local` outside Git. If a token is exposed, revoke it on GitHub, issue a replacement and redeploy. Password recovery is a coordinated change to the configured hash and signing secret.
- Visitor analytics and email delivery can be configured through the hosting provider or a future integration. This build uses direct public contact links.

## Verify

```sh
npm test
npm run build
npm run test:e2e
```

Unit and integration tests use generated media and a GitHub API fixture. The production HTTP test verifies the owner cookie, authorization, image/PDF publication, résumé replacement and persistence across an application restart. On the actual deployment, sign in as owner, publish a project with a screenshot, and check both the recruiter view and Developer Garage in a signed-out window. Repeat for a certificate and résumé. Confirm that an old résumé link and draft media return 404, and that `/admin` requires sign-in.

## Asset rights

See [ASSET_LICENSES.md](ASSET_LICENSES.md). The city, districts, character, vehicle and tone generator are original. The owner documents are supplied materials, retained for the owner's use.
