package es.chapuzonbarrio;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.SpringBootApplication;

class ChapuzonBarrioSmokeTest {

    @Test
    void deberia_declarar_aplicacion_spring_boot() {
        assertThat(ChapuzonBarrioApplication.class)
                .hasAnnotation(SpringBootApplication.class);
    }
}
