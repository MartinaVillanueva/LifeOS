# Mi panel

App personal para el celu: trabajo, facultad, finanzas, salud y hábitos, e iglesia, con calendario y avisos al iPhone.

- **App:** archivos estáticos (`index.html`, `app.js`, `styles.css`), publicada con GitHub Pages.
- **Datos:** Supabase (base de datos y cuenta con email y contraseña). Cada persona ve solo lo suyo.
- **Avisos:** un robot (`notifier/notify.mjs`) corre cada 15 minutos en GitHub Actions y manda las notificaciones.

Sin `SUPABASE_URL` en `config.js`, la app funciona en "modo prueba" y guarda todo solo en el dispositivo.

## Puesta en marcha (una sola vez)

### 1. Supabase (la base de datos)
1. Entrá a supabase.com, creá una cuenta gratis y un proyecto nuevo (región São Paulo).
2. En el proyecto: **SQL Editor > New query**, pegá todo `supabase/schema.sql` y tocá **Run**.
3. En **Authentication > Sign In / Providers > Email**, apagá **Confirm email** (así no tenés que confirmar por mail).
4. En **Project Settings > API** copiá:
   - **Project URL** → va en `config.js` como `SUPABASE_URL` y como secret de GitHub.
   - **anon public key** → va en `config.js` como `SUPABASE_ANON_KEY` (es pública, no pasa nada).
   - **service_role key** → es SECRETA: va solo como secret de GitHub, nunca en el código.

### 2. GitHub (el robot de avisos)
En el repositorio: **Settings > Secrets and variables > Actions > New repository secret**, cargá estos cuatro:

| Nombre | Valor |
|---|---|
| `SUPABASE_URL` | el Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | la service_role key |
| `VAPID_PUBLIC_KEY` | está en el archivo de claves que te pasé |
| `VAPID_PRIVATE_KEY` | está en el archivo de claves que te pasé |

Después, en la pestaña **Actions**, habilitá los workflows si te lo pide.

### 3. GitHub Pages (la app en internet)
**Settings > Pages > Source: Deploy from a branch > main / (root) > Save**. En un minuto queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

### 4. En el iPhone
1. Abrí esa dirección en **Safari**.
2. **Compartir > Agregar a pantalla de inicio**.
3. Abrí la app desde el ícono, creá tu cuenta.
4. Andá a **Ajustes (la tuerquita) > Activar notificaciones** y aceptá.

Necesitás iOS 16.4 o más nuevo.

## Cuándo llegan los avisos
- Tareas: el día que vencen a las 9, y 1 hora antes si tienen hora.
- Exámenes: 3 días antes (10 h), el día anterior (20 h) y el mismo día (8 h).
- Turnos y eventos de la iglesia: el día anterior (20 h) y 2 horas antes.
- Reuniones semanales de la iglesia: 1 hora antes.
- Gastos fijos: 2 días antes y el día del vencimiento (9 h), si no los marcaste pagados.
- Medicación: a la hora que pusiste, si no la marcaste tomada.
- Hábitos: a la hora que elijas en Ajustes, si te falta alguno.

GitHub puede atrasar el robot unos minutos; los avisos se mandan igual hasta 3 horas después.

## Probar el robot sin mandar nada
```
cd notifier && npm install && node notify.mjs --dry
```
