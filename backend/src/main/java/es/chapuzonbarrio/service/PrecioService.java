package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.security.PreciosProperties;
import java.time.DayOfWeek;
import java.time.LocalDate;
import org.springframework.stereotype.Service;

@Service
public class PrecioService {

    private final PreciosProperties precios;

    public PrecioService(PreciosProperties precios) {
        this.precios = precios;
    }

    public int precioEntradaCentimos(LocalDate fechaJornada) {
        DayOfWeek dia = fechaJornada.getDayOfWeek();
        boolean finDeSemana = dia == DayOfWeek.SATURDAY || dia == DayOfWeek.SUNDAY;
        return finDeSemana ? precios.getEntradaFinSemanaCentimos() : precios.getEntradaEntreSemanaCentimos();
    }

    public int precioBonoCentimos(TipoBono tipo) {
        if (tipo == TipoBono.DIEZ_BANOS) return precios.getBonoDiezCentimos();
        if (tipo == TipoBono.VEINTE_BANOS) return precios.getBonoVeinteCentimos();
        throw new IllegalArgumentException("El tipo de bono es obligatorio");
    }

    public PreciosProperties getPrecios() {
        return precios;
    }
}
