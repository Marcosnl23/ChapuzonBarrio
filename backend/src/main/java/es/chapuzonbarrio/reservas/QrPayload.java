package es.chapuzonbarrio.reservas;

import java.time.LocalDate;

public record QrPayload(long reservaId, long turnoId, LocalDate fecha, int plazas) {
}
