# Padel Booking

![CI](https://github.com/uzielreyna/padel-booking/actions/workflows/ci.yml/badge.svg)

Sistema de reservas de canchas de pádel (fullstack).

## Alcance

Un complejo de pádel con varias canchas, un administrador y clientes que reservan.

### Roles

- **Cliente:** se registra, ve disponibilidad, reserva y cancela sus propios turnos.
- **Administrador:** gestiona canchas, horarios y bloqueos, ve la agenda del día y cancela cualquier reserva.

### Funcionalidades

**Cliente**
- Registrarse e iniciar sesión.
- Elegir una fecha y ver los horarios libres por cancha.
- Reservar un turno.
- Ver "Mis reservas" y cancelar una.

**Administrador**
- Crear y editar canchas (nombre, precio por turno, activa o inactiva).
- Definir el horario de atención.
- Bloquear un día o franja horaria.
- Ver la agenda del día y cancelar reservas.

### Reglas de negocio

- Los turnos duran 60 minutos.
- Un horario de una cancha solo puede tener una reserva activa.
- El cliente puede cancelar hasta 24 hs antes; el administrador puede cancelar siempre.
- No se puede reservar en el pasado ni con más de 30 días de anticipación.
- La reserva queda confirmada al instante; el pago se hace en el complejo.

### Fuera de alcance

Pagos online, emails y recordatorios, tiempo real, recuperación de contraseña, varios negocios, turnos de duración variable, reservas recurrentes, lista de espera y reseñas.

## Documentación

- [Historias de usuario](docs/user-stories.md)
- [Modelo de datos](docs/data-model.md)
- [Esquema de base de datos](db/schema.sql)