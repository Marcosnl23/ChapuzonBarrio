package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class MigracionV5IT {

    private static final String ESQUEMA = "migracion_v5";

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Test
    void deberia_consolidar_turnos_en_una_jornada_por_fecha_conservando_reservas() {
        flyway().target(MigrationVersion.fromVersion("4")).load().migrate();

        JdbcTemplate jdbc = jdbcTemplate();
        jdbc.update("INSERT INTO " + ESQUEMA + ".usuarios "
                + "(nombre, email, password_hash, rol) VALUES "
                + "('Vecino Uno', 'v1@demo.es', '$2a$10$hash', 'VECINO'), "
                + "('Vecino Dos', 'v2@demo.es', '$2a$10$hash', 'VECINO')");
        jdbc.update("INSERT INTO " + ESQUEMA + ".bonos "
                + "(usuario_id, tipo, usos_totales, usos_restantes, fecha_compra, fecha_caducidad) "
                + "VALUES (1, 'DIEZ_BANOS', 10, 10, '2026-07-01', '2026-09-29')");

        jdbc.update("INSERT INTO " + ESQUEMA + ".turnos "
                + "(id, fecha, franja, hora_inicio, hora_fin, aforo_maximo, "
                + "plazas_ocupadas, estado) OVERRIDING SYSTEM VALUE VALUES "
                + "(11, '2026-07-15', 'MANANA', '10:00', '14:30', 100, 3, 'ABIERTO'), "
                + "(12, '2026-07-15', 'TARDE', '15:30', '20:30', 50, 2, 'ABIERTO'), "
                + "(13, '2026-07-16', 'TARDE', '15:30', '20:30', 30, 0, 'CERRADO')");

        jdbc.update("INSERT INTO " + ESQUEMA + ".reservas "
                + "(turno_id, usuario_id, origen, modalidad_pago, plazas, estado) VALUES "
                + "(11, 1, 'VECINO', 'PAGADO_TAQUILLA', 2, 'ACTIVA'), "
                + "(12, 1, 'VECINO', 'PAGADO_TAQUILLA', 1, 'ACTIVA'), "
                + "(12, 2, 'VECINO', 'PAGADO_TAQUILLA', 2, 'ACTIVA'), "
                + "(11, null, 'TAQUILLA', 'PAGADO_TAQUILLA', 1, 'ACTIVA'), "
                + "(12, null, 'TAQUILLA', 'PAGADO_TAQUILLA', 2, 'VALIDADA'), "
                + "(13, 2, 'VECINO', 'PAGADO_TAQUILLA', 1, 'ACTIVA')");

        flyway().load().migrate();

        assertThat(contar(jdbc, "jornadas")).isEqualTo(2);
        assertThat(contar(jdbc, "usuarios")).isEqualTo(2);
        assertThat(contar(jdbc, "bonos")).isEqualTo(1);
        assertThat(contar(jdbc, "reservas")).isEqualTo(6);

        Map<String, Object> consolidada = jdbc.queryForMap(
                "SELECT * FROM " + ESQUEMA + ".jornadas WHERE fecha = '2026-07-15'");
        assertThat(((Number) consolidada.get("id")).longValue()).isEqualTo(11L);
        assertThat(consolidada.get("hora_inicio").toString()).startsWith("10:00");
        assertThat(consolidada.get("hora_fin").toString()).startsWith("20:30");
        assertThat(((Number) consolidada.get("aforo_maximo")).intValue()).isEqualTo(100);
        assertThat(((Number) consolidada.get("plazas_ocupadas")).intValue()).isEqualTo(5);
        assertThat(consolidada.get("estado")).isEqualTo("ABIERTO");

        Map<String, Object> cerrada = jdbc.queryForMap(
                "SELECT * FROM " + ESQUEMA + ".jornadas WHERE fecha = '2026-07-16'");
        assertThat(cerrada.get("estado")).isEqualTo("CERRADO");

        List<Long> jornadasReferenciadas = jdbc.queryForList(
                "SELECT DISTINCT jornada_id FROM " + ESQUEMA + ".reservas", Long.class);
        assertThat(jornadasReferenciadas).containsExactlyInAnyOrder(11L, 13L);

        Integer activasVecinoUno = jdbc.queryForObject(
                "SELECT count(*) FROM " + ESQUEMA + ".reservas "
                        + "WHERE usuario_id = 1 AND jornada_id = 11 AND estado = 'ACTIVA'",
                Integer.class);
        assertThat(activasVecinoUno).isEqualTo(1);

        Integer canceladasDefensivas = jdbc.queryForObject(
                "SELECT count(*) FROM " + ESQUEMA + ".reservas "
                        + "WHERE usuario_id = 1 AND estado = 'CANCELADA' "
                        + "AND cancelada_en IS NOT NULL",
                Integer.class);
        assertThat(canceladasDefensivas).isEqualTo(1);

        Integer activasVecinoDos = jdbc.queryForObject(
                "SELECT count(*) FROM " + ESQUEMA + ".reservas "
                        + "WHERE usuario_id = 2 AND jornada_id = 11 AND estado = 'ACTIVA'",
                Integer.class);
        assertThat(activasVecinoDos).isEqualTo(1);

        Integer columnasTurnoId = jdbc.queryForObject(
                "SELECT count(*) FROM information_schema.columns "
                        + "WHERE table_schema = ? AND table_name = 'reservas' "
                        + "AND column_name = 'turno_id'",
                Integer.class, ESQUEMA);
        assertThat(columnasTurnoId).isZero();

        Integer columnasFranja = jdbc.queryForObject(
                "SELECT count(*) FROM information_schema.columns "
                        + "WHERE table_schema = ? AND table_name = 'jornadas' "
                        + "AND column_name = 'franja'",
                Integer.class, ESQUEMA);
        assertThat(columnasFranja).isZero();

        Boolean rls = jdbc.queryForObject(
                "SELECT relrowsecurity FROM pg_class WHERE relname = 'jornadas'", Boolean.class);
        assertThat(rls).isTrue();

        for (String restriccion : List.of(
                "jornadas_pkey",
                "jornadas_fecha_unique",
                "jornadas_aforo_maximo_check",
                "jornadas_horario_check",
                "jornadas_plazas_ocupadas_check",
                "jornadas_estado_check")) {
            Integer existe = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_constraint WHERE conname = ?",
                    Integer.class, restriccion);
            assertThat(existe).as("restricción %s", restriccion).isEqualTo(1);
        }

        for (String indice : List.of(
                "reservas_jornada_id_idx",
                "reservas_vecino_jornada_activa_uidx")) {
            Integer existe = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_indexes WHERE schemaname = ? "
                            + "AND tablename = 'reservas' AND indexname = ?",
                    Integer.class, ESQUEMA, indice);
            assertThat(existe).as("índice %s", indice).isEqualTo(1);
        }
    }

    private FluentConfiguration flyway() {
        return Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .schemas(ESQUEMA)
                .defaultSchema(ESQUEMA)
                .locations("classpath:db/migration");
    }

    private JdbcTemplate jdbcTemplate() {
        PGSimpleDataSource dataSource = new PGSimpleDataSource();
        dataSource.setUrl(postgres.getJdbcUrl());
        dataSource.setUser(postgres.getUsername());
        dataSource.setPassword(postgres.getPassword());
        return new JdbcTemplate(dataSource);
    }

    private int contar(JdbcTemplate jdbc, String tabla) {
        Integer total = jdbc.queryForObject(
                "SELECT count(*) FROM " + ESQUEMA + "." + tabla, Integer.class);
        return total == null ? 0 : total;
    }
}
