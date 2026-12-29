# Jarry Style — Reservas de barbería

Web/app de reservas en **Next.js 16 + React 19 + HeroUI v3 + Tailwind v4**, paleta blanco y negro.
Base de datos **Postgres en Supabase** con **Drizzle ORM** (todas las tablas con RLS activado: solo el servidor puede leer y escribir).

## Arrancar

```bash
npm install
cp .env.example .env.local   # pega DATABASE_URL y DIRECT_URL de Supabase, SESSION_SECRET y ADMIN_PASSWORD
npm run db:push              # crea las tablas en Supabase (con RLS)
npm run db:seed              # admin + catálogo de ejemplo   ← en una base nueva
# o, para traer lo que tenías en SQLite (en vez de db:seed):
npm run db:copy              # copia data/jarrystyle.db a Supabase
npm run dev
```

### Supabase
- `DATABASE_URL`: pooler **Transaction** (puerto 6543), lo usa la app. `DIRECT_URL`: pooler **Session** (5432) o conexión directa, lo usan `db:push`, `db:seed` y `db:copy`.
- RLS activado en todas las tablas y **sin políticas**: la `anon key` de Supabase no puede leer nada. La app no usa la API de Supabase, solo la conexión Postgres del servidor. No pongas la cadena de conexión en variables `NEXT_PUBLIC_`.
- Las reservas usan un candado por día (`pg_advisory_xact_lock`) para que dos personas no tomen la misma hora.

- Admin barbero: entra **solo** por `/adminbarber` con `ADMIN_EMAIL` / `ADMIN_PASSWORD` de `.env.local`.
  El login de clientes (`/ingresar`) rechaza al admin y `/adminbarber` rechaza a los clientes (sesiones y cookies separadas, 5 intentos fallidos bloquean 15 min, 2FA opcional en Seguridad).
- Limpiar datos: consola `/dev` → Base de datos → Limpiar datos.

## Subir a Vercel

1. Importa el repo en Vercel (Next.js se detecta solo).
2. En **Settings → Environment Variables** agrega (Production y Preview):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Supabase, pooler **Transaction** (6543) |
| `SESSION_SECRET` | 32+ caracteres aleatorios |
| `APP_URL` / `RP_ID` | `https://tu-dominio` / `tu-dominio` (huella/WebAuthn) |
| `CRON_SECRET` | texto aleatorio largo (protege el cron) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | llaves de notificaciones push (`npx web-push generate-vapid-keys`) |
| `NEXT_PUBLIC_ACCOUNT_DOMAIN` | dominio de los correos de clientes |
| `WHATSAPP_*` | opcional, WhatsApp Cloud API |

3. **Region** de las funciones (Settings → Functions) igual o cercana a la de tu proyecto Supabase.
4. **Cron:** `vercel.json` llama `/api/cron/reminders` una vez al día (lo que permite el plan Hobby). Para que los avisos de 24 h y 2 h lleguen a la hora, ejecuta `supabase/cron.sql` en Supabase: lo llama cada 5 minutos.

## Tres apps instalables

| App | Se instala desde | Abre en | Icono |
|---|---|---|---|
| **Jarry Style** (clientes) | `/ingresar` o la portada | `/cliente` | J blanca sobre negro |
| **Jarry Barbero** | `/adminbarber/ingresar` | `/adminbarber` | J negra sobre blanco |
| **Jarry Dev** | `/dev/ingresar` | `/dev` | `</>` verde |

Cada una tiene su manifest en `public/apps/` y su propio alcance: el barbero no ve la app de clientes y viceversa. En Android/PC aparece el botón «Instalar app» en el login; en iPhone: Compartir → «Agregar a inicio».

## Sin internet

- La app guarda los archivos y la **última versión de cada pantalla abierta**: sin señal se sigue viendo (agenda, ingresos, etc.). Una pantalla nunca abierta muestra `offline.html`.
- El barbero puede **cobrar reservas y registrar ventas sueltas sin internet**: se guardan en el equipo (IndexedDB) y se envían solas al volver la conexión (`/api/offline/sync`), con la fecha en que se hicieron y sin duplicar (cada operación tiene su id).
- Al cerrar sesión se borran las pantallas guardadas de ese equipo.

## Planes y ventas del sistema (dev)

En **Mis planes** cada plan es **Suscripción** (cada 1/2/3/6/12 meses) o **Pago único** (compra del sistema, sin mensualidades y sin código fuente). La venta única guarda lo que incluía al momento de vender, acepta pagos en partes (avisa mientras quede saldo) y tiene **Detalle de la venta** imprimible.

## Notificaciones push (como una app)

- Cada panel muestra «Activa las notificaciones». Llegan aunque la web esté cerrada (Android, PC, Mac). En **iPhone** primero hay que instalarla: Compartir → «Agregar a inicio» y abrirla desde ahí (iOS 16.4+).
- Cliente: confirmación al reservar, recordatorio 24 h y 2 h antes, aviso si la barbería cancela.
- Barbero: nueva reserva y cancelaciones al instante, y avisos de su plan.
- Dev: planes por vencer, vencidos y pagados.
- Probar: Configuración (cliente) o Seguridad (barbero) → «Probar».

Al ingresar, una ventana ofrece activarlas (`features/push/push-prompt.tsx`); después se prenden y apagan con el interruptor de Configuración / Seguridad.

## Novedades (anunciar una actualización)

Agrega un bloque ARRIBA de la lista del panel que corresponda en `src/features/news/releases.ts` y su portada en `public/novedades/` (captura clara, 1800 px de ancho).
Sale una vez por persona en cada equipo como tarjeta «Novedad»; «Ver más» la abre a pantalla completa y queda guardada en el menú «Novedades».

## Qué hace

| Rol | Rutas | Funciones |
|---|---|---|
| Público | `/`, `/reservar` | Landing, **calendario universal** (se ven horas ocupadas, nunca quién reservó), reserva como invitado con nombre + celular |
| Cliente | `/cliente/*` | Inicio estilo app, reservar con **descuentos automáticos**, mis reservas (cancelar), promociones, tipos de corte, **recordatorios automáticos** (24 h y 2 h antes), perfil, configuración: **contraseñas**, **dos pasos (TOTP)**, **huella (WebAuthn/passkeys)** |
| Admin barbero | `/adminbarber/*` | Resumen (ingresos hoy/mes por **Yape y efectivo**, reservas, clientes, top servicios), agenda con cobro en 1 toque, clientes, **carpetas anidadas** (ej. Spa → Promos Spa) con servicios y su **tiempo de demora**, promociones/descuentos, condiciones (días, horario, intervalo, descanso entre cortes, días bloqueados) |

## Arquitectura (por features)

```
src/
  app/                 rutas (delgadas: solo cargan datos y componen)
    (public)/ (auth)/  cliente/  admin/  api/cron/reminders
  features/            lógica por dominio
    booking/           availability.ts (pura) · queries · actions · components
    catalog/           árbol de carpetas, promociones, mejor descuento
    auth/              registro/login/2FA, passkeys, formularios de seguridad
    admin/  client/    queries, actions y componentes de cada panel
  server/
    db/                schema.ts (Postgres), cliente, seed
    auth/              sesión JWT (cookie httpOnly), DAL (requireUser/requireAdmin)
  components/          UI compartida (shell con sidebar + barra píldora móvil)
  lib/                 fechas en America/Lima, dinero PEN, política de contraseñas
  proxy.ts             protección de /admin y /cliente
```

- Cada reserva se valida en una transacción contra las ocupadas (evita doble reserva).
- Recordatorios: se crean al reservar; `/api/cron/reminders` (con `CRON_SECRET`) es el punto para conectar WhatsApp/SMS/Push.
- Huella: en producción define `APP_URL=https://tu-dominio` y `RP_ID=tu-dominio` (WebAuthn exige HTTPS).

## Tres entradas separadas

| Entrada | Quién | Cuenta |
|---|---|---|
| `/ingresar` | Clientes | se registran en `/registro` solo con nombre y celular; el sistema crea su correo (`nombre.1234@jarrystyle.pe`, dominio en `NEXT_PUBLIC_ACCOUNT_DOMAIN`) y una contraseña segura. Entran con ese correo o con su celular |
| `/adminbarber` | Barbero (admin) | `ADMIN_EMAIL` / `ADMIN_PASSWORD` en `.env.local` |
| `/dev` | Desarrollador | `DEV_EMAIL` / `DEV_PASSWORD` en `.env.local` (entre comillas si lleva `#`) |

Cada puerta solo acepta su rol y tiene su propia cookie. La consola `/dev` muestra en vivo: visitas, en línea, actividad, usuarios, intentos de ingreso, base de datos y el **enganche del video** de la portada (retención cada 5 %, abandonos, partes repetidas y clics en «Reservar»). La telemetría se guarda en la tabla `events` sin datos personales.

- **Base de datos → Limpiar datos**: vacía por grupos (reservas y cobros, telemetría, días bloqueados, reclamos, promociones, catálogo, clientes…). «Marcar dejar limpio» elige los datos de prueba; las cuentas del admin y del dev, sus planes y las Condiciones nunca se borran. Pide la contraseña del dev.
- **Mis planes** (`/dev/planes`): catálogo de planes que vendes (precio por cobro, cada 1/2/3/6/12 meses, días gratis, instalación, beneficios, recomendado, orden). Cambiar un plan no cambia el precio ya pactado con un admin.
- **Admins y cobros** (`/dev/admins`): crea barberos admin, asigna su plan mensual, registra pagos (corre el vencimiento) y suspende/reactiva (suspendido = no entra a `/adminbarber`). Avisos automáticos 3 días antes, el día del cobro y al vencer: salen en la consola en vivo (toast + notificación del navegador), como aviso en el panel del admin y por **WhatsApp Cloud API** si defines `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` y `WHATSAPP_TEMPLATE`. Sin API, el botón abre WhatsApp con el mensaje listo. El cron `/api/cron/reminders` también los dispara.

## Video de lanzamiento

`public/video/jarry-style.mp4` (20 s, 1080p) y su portada `jarry-style.jpg`. Fuente y plan en `brag-output/` (las capturas usan nombres ficticios).

## Disco externo / NTFS

Trabaja siempre desde el disco interno (`~/Documentos/JarryStyle`). En el disco NTFS externo la primera compilación tardaba más de 3 minutos y `next dev` no veía los cambios; en el disco interno arranca en menos de 1 s, compila una página en ~1-2 s y recarga los cambios en ~0,1 s. `npm run dev:poll` solo hace falta si vuelves a usar un disco NTFS/externo.
