package es.chapuzonbarrio.model;

import java.time.LocalDate;

public record QrPayload(long reservaId, long jornadaId, LocalDate fecha, int plazas) {
}
