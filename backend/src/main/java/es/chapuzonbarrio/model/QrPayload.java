package es.chapuzonbarrio.model;

import java.time.LocalDate;

public record QrPayload(long reservaId, long turnoId, LocalDate fecha, int plazas) {
}
