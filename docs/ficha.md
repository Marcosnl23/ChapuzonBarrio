# ChapuzónBarrio

## Para quién
Vecinos empadronados en el barrio (y familias con menores a su cargo) que quieren ir a la piscina municipal en verano, y el taquillero/socorrista que controla el acceso en la puerta y gestiona los abonos.

## Problema
En días de calor se forman colas en la taquilla sin saber si queda sitio dentro; los vecinos llegan y se encuentran el cartel de «aforo completo» tras desplazarse. Además, el control de bonos de 10 baños se hace tachando cartulinas a mano (que se pierden o mojan) y el taquillero no tiene previsión real de cuánta gente entrará en cada jornada.

## Reglas de negocio
- **Control estricto de aforo por jornada:** la piscina opera con jornada única diaria (`10:00–20:30` por defecto, con horario y aforo máximo configurables por fecha); una reserva o venta en taquilla debe rechazarse (`409 Conflict`) si supera las plazas libres de esa jornada.
- **Límite por vecino y día:** un vecino solo puede tener 1 reserva activa por jornada (día) y un máximo de 4 entradas por operación (1 titular + hasta 3 acompañantes o menores).
- **Gestión de bonos de baños:** las entradas pueden canjearse descontando usos de un bono activo (10 o 20 baños); un bono caducado o con usos insuficientes para el grupo debe rechazarse sin dejar saldo negativo.
- **Ventana de cancelación y liberación automática:** si un vecino cancela con al menos 2 horas de antelación respecto al inicio de la jornada (apertura del día), recupera el uso de su bono y la plaza vuelve al aforo disponible; pasada esa hora, el uso se pierde.
- **Precios y confirmación (pago simulado):** entrada 3,00 €/plaza de lunes a viernes y 4,50 €/plaza en sábado/domingo (según fecha de la jornada); bono 10 baños 20,00 € y bono 20 baños 35,00 € (precio fijo). El importe se muestra y se requiere confirmación antes de comprar bono, reservar, emitir bono o vender entrada; no hay pasarela real.

## Fuera de alcance
- Pasarela de pago real con tarjeta o Bizum (las compras de entradas o recargas de bonos se simulan o se marcan como «pagado en taquilla»).
- Venta de cursos de natación, alquiler de hamacas o gestión de bar/cafetería.
- App móvil nativa para iOS/Android (será web responsive en Angular con código QR en pantalla).
- Notificaciones por SMS o WhatsApp.

## Stack
Java 21, Spring Boot (Spring MVC, Spring Data JPA, Spring Security JWT), Angular (standalone + signals) y Supabase (PostgreSQL), con tests en JUnit 5 + Mockito y Vitest. Elegido porque es mi stack estándar de desarrollo full-stack y el que demandan las ofertas de backend/full-stack de mi perfil objetivo.

## Terminado significa
Desplegado con usuario de demo (rol Vecino y rol Taquillero), CI en verde, README con demo y 3 ADRs.