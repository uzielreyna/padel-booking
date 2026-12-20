# Padel Booking

![CI](https://github.com/uzielreyna/padel-booking/actions/workflows/ci.yml/badge.svg)

Sistema de reservas de canchas de pádel. Los clientes ven la disponibilidad por fecha y reservan en segundos; el administrador gestiona canchas, horarios, bloqueos y la agenda del día.

**Demo en vivo:** https://padel-booking-fawn-five.vercel.app/

> El backend corre en el plan gratuito de Render, que se duerme tras unos minutos sin uso. La primera carga puede tardar hasta 30 segundos.

## Cuentas de prueba

| Rol | Email | Contraseña |
|---|---|---|
| Cliente | `ana@padel.test` | `anaperez123` |
| Administrador | `admin@padel.test` | `admin12345` |

Es un entorno de demostración: los datos pueden reiniciarse en cualquier momento.

## Capturas

![Reservar cancha](docs/screenshots/reservar.png)
![Mis reservas](docs/screenshots/mis-reservas.png)
![Agenda del administrador](docs/screenshots/agenda.png)

## Funcionalidades

**Cliente**
- Registro e inicio de sesión.
- Elegir una fecha (hasta 30 días adelante) y ver los horarios libres, ocupados y bloqueados de cada cancha.
- Reservar un turno de 60 minutos con confirmación inmediata.
- Ver "Mis reservas" y cancelar con al menos 24 horas de anticipación.

**Administrador**
- Crear, renombrar, cambiar el precio y desactivar canchas, con aviso si hay reservas futuras.
- Configurar el horario de atención.
- Ver la agenda de cada día y cancelar cualquier reserva.
- Bloquear un día o una franja (de una cancha o de todas), eligiendo si se cancelan las reservas afectadas.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite, TypeScript, React Router |
| Backend | Node.js, Express 5, TypeScript |
| Base de datos | PostgreSQL 16, Prisma |
| Validación | Zod |
| Autenticación | JWT + bcrypt |
| Seguridad | Helmet, rate limiting, CORS restringido |
| Tests | Vitest + Supertest (87 tests) |
| CI | GitHub Actions |
| Entorno local | Docker Compose |
| Deploy | Vercel (frontend), Render (backend), Neon (base de datos) |

## Arquitectura

```mermaid
flowchart LR
    U[Navegador] --> V[Vercel<br/>React + Vite]
    V -->|HTTPS + JWT| R[Render<br/>Express API]
    R --> N[(Neon<br/>PostgreSQL)]
```

## Decisiones técnicas

**Integridad ante reservas simultáneas.** La regla "una sola reserva activa por cancha y horario" la garantiza la base de datos con un índice único parcial (`UNIQUE (court_id, start_at) WHERE status = 'confirmed'`), no el código. Si dos solicitudes llegan a la vez, una gana y la otra recibe un 409. Al ser parcial, una reserva cancelada libera el horario. Hay un test que dispara 2 y 10 solicitudes simultáneas y comprueba que entra una sola.

**La disponibilidad se calcula, no se guarda.** No existe una tabla de turnos libres: se generan los slots del día a partir del horario de atención y se descuentan reservas, bloqueos y horarios pasados. Así no hay datos que sincronizar.

**Zonas horarias.** Todo se guarda como instantes UTC (`TIMESTAMPTZ`) y se convierte a la hora de Córdoba solo al mostrar. El horario de atención se guarda como hora local (`TIME`).

**Precio como copia.** Cada reserva guarda el precio vigente al reservar, en centavos enteros, para que un cambio de precio no altere reservas existentes ni haya errores de redondeo.

**Cancelar no es borrar.** Las reservas se marcan como canceladas con fecha y autor, lo que conserva el historial y registra si canceló el cliente o el administrador.

**Bloqueos transaccionales.** Crear un bloqueo y cancelar las reservas afectadas ocurre en una sola transacción: o se hace todo o no se hace nada. Sin la confirmación del administrador, la API responde 409 con la lista de reservas en conflicto.

**Autenticación y autorización.** Contraseñas con bcrypt; el login responde con el mismo mensaje y tiempo parecido si falla el email o la contraseña, para no revelar qué cuentas existen. El rol nunca se acepta desde el cliente. Las rutas de administrador responden 401 sin sesión y 403 sin permisos, y el frontend además redirige.

**Validación en el borde.** Todas las entradas se validan con Zod y los errores tienen forma consistente.

## Tests y CI

```bash
cd server
npm test
```

87 tests de integración y de lógica pura que cubren registro, login, control de acceso por rol, disponibilidad, reservas, cancelaciones, canchas, horario, bloqueos y concurrencia. Corren contra una base PostgreSQL real (no mocks). En cada push, GitHub Actions levanta PostgreSQL, aplica las migraciones, corre los tests y compila el cliente.

## Correrlo en local

Requisitos: Node.js 22 o superior, Docker Desktop y Git.

```bash
git clone https://github.com/uzielreyna/padel-booking.git
cd padel-booking
docker compose up -d
```

**Backend**

```bash
cd server
cp .env.example .env
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

El servidor queda en `http://localhost:3000`. El seed crea el horario (08:00 a 23:00), el administrador y tres canchas.

**Frontend** (en otra terminal)

```bash
cd client
npm install
npm run dev
```

La app queda en `http://localhost:5173`. Vite redirige `/api` al backend.

**Tests**

```bash
docker exec -it padel-db psql -U padel -d padel_booking -c "CREATE DATABASE padel_test;"
cd server
cp .env.test.example .env.test
npx dotenv -e .env.test -- npx prisma migrate deploy
npm test
```

## Variables de entorno

| Variable | Dónde | Descripción |
|---|---|---|
| `DATABASE_URL` | server | Cadena de conexión a PostgreSQL |
| `JWT_SECRET` | server | Secreto largo y aleatorio para firmar tokens |
| `PORT` | server | Puerto (por defecto 3000) |
| `CORS_ORIGIN` | server | Origen permitido del frontend (opcional en local) |
| `VITE_API_URL` | client | URL de la API en producción (en local se usa el proxy `/api`) |

## Estructura

```
padel-booking/
├── client/        React + Vite
├── server/        Express + Prisma
│   ├── prisma/    esquema, migraciones y seed
│   └── src/       auth, availability, bookings, courts, settings, blocks
├── db/            esquema SQL de referencia
├── docs/          historias de usuario y modelo de datos
└── docker-compose.yml
```

## Documentación

- [Historias de usuario](docs/user-stories.md)
- [Modelo de datos](docs/data-model.md)
- [Esquema de base de datos](db/schema.sql)

## Alcance y próximos pasos

Fuera del MVP: pagos online, emails y recordatorios, actualización en tiempo real, recuperación de contraseña, varios complejos, turnos de duración variable, reservas recurrentes y lista de espera.

## Licencia

MIT