package es.chapuzonbarrio.model;

import java.time.LocalDate;

public record BonoResponse(
        Long id,
        Long usuarioId,
        TipoBono tipo,
        int usosTotales,
        int usosRestantes,
        LocalDate fechaCompra,
        LocalDate fechaCaducidad,
        EstadoBono estado,
        int precioCentimos) {

    public static BonoResponse desde(Bono bono, LocalDate hoy) {
        return new BonoResponse(
                bono.getId(),
                bono.getUsuario().getId(),
                bono.getTipo(),
                bono.getUsosTotales(),
                bono.getUsosRestantes(),
                bono.getFechaCompra(),
                bono.getFechaCaducidad(),
                EstadoBono.calcular(bono.getFechaCaducidad(), bono.getUsosRestantes(), hoy),
                bono.getPrecioCentimos());
    }
}
