package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.security.PreciosProperties;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PrecioServiceTest {

    private final PrecioService precioService = new PrecioService(new PreciosProperties());

    @Test
    void deberia_aplicar_precio_entre_semana_de_lunes_a_viernes() {
        // 2026-07-13 es lunes
        for (int i = 0; i < 5; i++) {
            assertThat(precioService.precioEntradaCentimos(LocalDate.of(2026, 7, 13).plusDays(i)))
                    .isEqualTo(300);
        }
    }

    @Test
    void deberia_aplicar_precio_fin_de_semana_en_sabado_y_domingo() {
        assertThat(precioService.precioEntradaCentimos(LocalDate.of(2026, 7, 18))).isEqualTo(450);
        assertThat(precioService.precioEntradaCentimos(LocalDate.of(2026, 7, 19))).isEqualTo(450);
    }

    @Test
    void deberia_usar_precios_configurados() {
        PreciosProperties props = new PreciosProperties();
        props.setEntradaEntreSemanaCentimos(111);
        props.setEntradaFinSemanaCentimos(222);
        props.setBonoDiezCentimos(333);
        props.setBonoVeinteCentimos(444);
        PrecioService servicio = new PrecioService(props);

        assertThat(servicio.precioEntradaCentimos(LocalDate.of(2026, 7, 15))).isEqualTo(111);
        assertThat(servicio.precioEntradaCentimos(LocalDate.of(2026, 7, 18))).isEqualTo(222);
        assertThat(servicio.precioBonoCentimos(TipoBono.DIEZ_BANOS)).isEqualTo(333);
        assertThat(servicio.precioBonoCentimos(TipoBono.VEINTE_BANOS)).isEqualTo(444);
    }

    @Test
    void deberia_devolver_precio_por_tipo_de_bono() {
        assertThat(precioService.precioBonoCentimos(TipoBono.DIEZ_BANOS)).isEqualTo(2000);
        assertThat(precioService.precioBonoCentimos(TipoBono.VEINTE_BANOS)).isEqualTo(3500);
    }

    @Test
    void deberia_rechazar_tipo_de_bono_nulo() {
        assertThatThrownBy(() -> precioService.precioBonoCentimos(null))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
