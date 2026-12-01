# Historias de usuario

## Épica A: Cuentas

### US-01 Registro
Como visitante quiero crear una cuenta para poder reservar.
- Pide nombre, email y contraseña (mínimo 8 caracteres).
- No permite emails repetidos.
- La contraseña se guarda hasheada.
- Al registrarse queda con sesión iniciada y rol cliente.

### US-02 Inicio de sesión
Como usuario quiero iniciar sesión para acceder a mis datos.
- Con credenciales correctas accedo; con incorrectas veo un mensaje genérico.
- Puedo cerrar sesión.
- Si no estoy logueado, las pantallas privadas me redirigen al login.

## Épica B: Reservas (cliente)

### US-03 Ver disponibilidad
Como cliente quiero elegir una fecha y ver los horarios libres de cada cancha para decidir cuándo jugar.
- Solo puedo elegir fechas desde hoy hasta 30 días adelante.
- Veo cada cancha con sus horarios libres y ocupados.
- No aparecen horarios pasados, bloqueados ni de canchas inactivas.
- Se respeta el horario de atención configurado.

### US-04 Reservar un turno
Como cliente quiero reservar un horario libre para asegurar mi cancha.
- La reserva queda confirmada al instante.
- Veo una pantalla de confirmación con cancha, fecha, hora y precio.
- Si otra persona reservó ese horario antes, recibo un mensaje claro y la disponibilidad se refresca.
- No puedo reservar en el pasado ni a más de 30 días.

### US-05 Mis reservas
Como cliente quiero ver mis reservas para recordar cuándo juego.
- Separadas en próximas y pasadas/canceladas.
- Ordenadas por fecha.

### US-06 Cancelar reserva
Como cliente quiero cancelar una reserva si no puedo asistir, para liberar el horario.
- Solo si faltan 24 hs o más; si no, el botón está deshabilitado y explica por qué.
- Pide confirmación antes de cancelar.
- Al cancelar, el horario vuelve a estar disponible.
- No puedo cancelar reservas de otra persona.

## Épica C: Administración

### US-07 Gestionar canchas
Como admin quiero crear, editar y desactivar canchas para mantener la oferta actualizada.
- Campos: nombre (único), precio por turno, activa/inactiva.
- Desactivar una cancha la oculta de la disponibilidad pero no borra sus reservas pasadas.
- Si desactivo una cancha con reservas futuras, el sistema me avisa.

### US-08 Horario de atención
Como admin quiero definir la hora de apertura y cierre para que solo se ofrezcan turnos en ese rango.
- Configuro apertura y cierre.
- El cierre debe ser posterior a la apertura.
- Los turnos se generan en bloques de 60 minutos dentro del rango.

### US-09 Bloquear día o franja
Como admin quiero bloquear un día completo o una franja horaria (de una cancha o de todas) para casos como lluvia o mantenimiento.
- Elijo fecha, franja (o día completo) y cancha(s) afectada(s).
- Los horarios bloqueados no aparecen como disponibles.
- Si ya hay reservas en esa franja, el sistema me muestra cuáles y me deja decidir cancelarlas.
- Puedo eliminar un bloqueo.

### US-10 Agenda del día
Como admin quiero ver todas las reservas de una fecha para organizar la jornada.
- Vista por cancha y horario, con el nombre del cliente.
- Puedo navegar entre fechas.

### US-11 Cancelar cualquier reserva
Como admin quiero cancelar cualquier reserva sin restricción horaria para resolver imprevistos.
- Sin límite de 24 hs.
- Queda registrado que la canceló el admin.

## Épica D: Transversales

### US-12 Seguridad de acceso
Como sistema quiero restringir rutas por rol para que un cliente no pueda hacer acciones de admin.
- Un cliente que llama a un endpoint de admin recibe 403.
- Un usuario sin sesión recibe 401.

### US-13 Integridad de reservas
Como sistema quiero garantizar una única reserva activa por cancha y horario, incluso con solicitudes simultáneas.
- Dos solicitudes simultáneas al mismo horario: una gana y la otra recibe error de conflicto.
- Hay un test automatizado que lo demuestra.