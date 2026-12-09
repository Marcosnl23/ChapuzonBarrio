package es.chapuzonbarrio.model;

import java.time.LocalDate;

public enum EstadoBono {

    ACTIVO,
    AGOTADO,
    CADUCADO;

    public static EstadoBono calcular(LocalDate fechaCaducidad, int usosRestantes, LocalDate hoy) {
        if (hoy.isAfter(fechaCaducidad)) {
            return CADUCADO;
        }
        if (usosRestantes == 0) {
            return AGOTADO;
        }
        return ACTIVO;
    }
}
