# Deploy del frontend en Render

El frontend es un Next.js (App Router) que consume la API a través de un
rewrite `/v1/*` y `/v2/*` definido en `next.config.ts`. No hay CORS: el
navegador siempre habla con el dominio de Render del frontend y el servidor de
Next proxea al backend.

## Servicio en Render

- **Servicio:** `humbol-stats-web` (`srv-dbuh3sijnfac73d7n2ig`)
- **URL:** https://humbol-stats-web.onrender.com
- **Repo / rama:** `wadimaluf/humbol-stats-front`, `main`
- **Runtime:** Node
- **Build command:** `npm ci && npm run build`
- **Start command:** `npm start`
- **Health check:** `/`
- **Auto deploy:** configurado en Render sobre `main` (verificar en Deployments; si no arranca, lanzarlo manualmente)

El servicio está configurado desde el dashboard de Render (no usa
`render.yaml`).

## 1. Variables de entorno

| Variable | Valor | Notas |
|---|---|---|
| `BACKEND_URL` | `https://humbol-stats-api.onrender.com` (sin `/` final) | Obligatoria |
| `INGEST_TOKEN` | token compartido con el backend | Escrituras de roster/partidos |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | OAuth Web client | Drive Picker |
| `NEXT_PUBLIC_GOOGLE_API_KEY` | API key restringida a Picker | Drive Picker |
| `NEXT_PUBLIC_GOOGLE_APP_ID` | Project number | Drive Picker |

Sin `BACKEND_URL`, `next.config.ts` **falla el build** cuando detecta
`process.env.RENDER`. Esto evita publicar un sitio que apunte silenciosamente a
`http://localhost:8000`.

### Importante: los rewrites se fijan en el build

Next resuelve `destination` al compilar. Si cambiás `BACKEND_URL` en el
dashboard de Render, tenés que hacer un **nuevo build** (guardar con
**Save, rebuild, and deploy**, o **Manual Deploy → Deploy latest commit**)
para que el proxy apunte al nuevo backend. Un deploy que solo reinicia el
proceso reutiliza los rewrites del build anterior.

## 2. Deploy

El repo está conectado al servicio con auto-deploy configurado en la rama
`main`, pero puede no dispararse con el push (los deploys recientes se
lanzaron por API). Después de pushear, revisar Render → servicio →
**Deployments** y, si no arrancó, deployar manualmente.

```bash
git push origin main
```

Deploy manual con Render CLI autenticada (`render whoami`):

```bash
render services -o json           # obtener el service id
render deploys create <service-id> --confirm --wait
```

También se puede usar Dashboard → servicio → **Manual Deploy → Deploy latest
commit**.

## 3. Verificar

Con la URL de Render (`https://humbol-stats-web.onrender.com`):

```bash
curl -s "https://humbol-stats-web.onrender.com/v1/health"
curl -s "https://humbol-stats-web.onrender.com/v1/matches"
# Un asset proxeado (debe devolver image/png):
curl -sI "https://humbol-stats-web.onrender.com/v1/matches/20250701/assets/pitch-image"
```

Abrir también:

- `/partidos/20250603` → dashboard con sprints.
- `/partidos/20250603/roster` → galería del roster.
- `/partidos/20250610/cancha` → imagen de cancha.
- `/partidos/20250722/cancha` → placeholder (no hay imagen de cancha).

## Notas

- El deploy es público y sin auth (demo v1).
- Plan Free: el servicio hiberna tras inactividad y la primera request puede
  tardar unos segundos en despertarlo. Si responde 429/502/503 durante el cold
  start, la app reintenta los GET automáticamente.
- Las variables `NEXT_PUBLIC_*` se inlinean en el build: si cambian, hay que
  redeployar.
- El backend también corre en Render (`https://humbol-stats-api.onrender.com`).
