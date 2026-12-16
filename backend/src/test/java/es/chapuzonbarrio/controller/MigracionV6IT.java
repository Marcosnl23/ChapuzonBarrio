package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class MigracionV6IT {

    private static final String ESQUEMA = "migracion_v6";

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Test
    void deberia_aplicar_snapshot_de_precios_backfill_y_checks_sobre_esquema_v5() {
        flyway().target(MigrationVersion.fromVersion("5")).load().migrate();

        JdbcTemplate jdbc = jdbcTemplate();
        jdbc.update("INSERT INTO " + ESQUEMA + ".usuarios "
                + "(nombre, email, password_hash, rol) VALUES "
                + "('Vecino Uno', 'v6@demo.es', '$2a$10$hash', 'VECINO')");
        jdbc.update("INSERT INTO " + ESQUEMA + ".jornadas "
                + "(fecha, hora_inicio, hora_fin, aforo_maximo, plazas_ocupadas, estado) "
                + "VALUES ('2026-07-15', '10:00', '20:30', 100, 3, 'ABIERTO')");
        jdbc.update("INSERT INTO " + ESQUEMA + ".bonos "
                + "(usuario_id, tipo, usos_totales, usos_restantes, fecha_compra, fecha_caducidad) "
                + "VALUES (1, 'DIEZ_BANOS', 10, 10, '2026-07-01', '2026-09-29'), "
                + "(1, 'VEINTE_BANOS', 20, 20, '2026-07-01', '2026-10-13')");
        jdbc.update("INSERT INTO " + ESQUEMA + ".reservas "
                + "(jornada_id, usuario_id, origen, modalidad_pago, plazas, estado) "
                + "VALUES (1, 1, 'VECINO', 'PAGADO_TAQUILLA', 2, 'ACTIVA')");
        jdbc.update("INSERT INTO " + ESQUEMA + ".reservas "
                + "(jornada_id, usuario_id, bono_id, origen, modalidad_pago, plazas, estado) "
                + "VALUES (1, 1, 1, 'VECINO', 'BONO', 1, 'CANCELADA')");

        flyway().load().migrate();

        Map<String, Object> bonoDiez = jdbc.queryForMap(
                "SELECT precio_centimos FROM " + ESQUEMA + ".bonos WHERE tipo = 'DIEZ_BANOS'");
        Map<String, Object> bonoVeinte = jdbc.queryForMap(
                "SELECT precio_centimos FROM " + ESQUEMA + ".bonos WHERE tipo = 'VEINTE_BANOS'");
        assertThat(((Number) bonoDiez.get("precio_centimos")).intValue()).isEqualTo(2000);
        assertThat(((Number) bonoVeinte.get("precio_centimos")).intValue()).isEqualTo(3500);

        Integer pagado = jdbc.queryForObject(
                "SELECT importe_centimos FROM " + ESQUEMA + ".reservas "
                        + "WHERE modalidad_pago = 'PAGADO_TAQUILLA'",
                Integer.class);
        Integer bono = jdbc.queryForObject(
                "SELECT importe_centimos FROM " + ESQUEMA + ".reservas "
                        + "WHERE modalidad_pago = 'BONO'",
                Integer.class);
        assertThat(pagado).isEqualTo(600);
        assertThat(bono).isZero();

        assertThat(contarColumnas(jdbc, "bonos", "precio_centimos")).isEqualTo(1);
        assertThat(contarColumnas(jdbc, "reservas", "importe_centimos")).isEqualTo(1);

        for (String restriccion : new String[]{
                "bonos_precio_centimos_check",
                "reservas_importe_centimos_check"}) {
            Integer existe = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_constraint WHERE conname = ?",
                    Integer.class, restriccion);
            assertThat(existe).isEqualTo(1);
        }

        assertThatThrownBy(() -> jdbc.update(
                "UPDATE " + ESQUEMA + ".bonos SET precio_centimos = -1"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                "UPDATE " + ESQUEMA + ".reservas SET importe_centimos = -1"))
                .isInstanceOf(DataIntegrityViolationException.class);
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

    private int contarColumnas(JdbcTemplate jdbc, String tabla, String columna) {
        Integer total = jdbc.queryForObject(
                "SELECT count(*) FROM information_schema.columns "
                        + "WHERE table_schema = ? AND table_name = ? AND column_name = ?",
                Integer.class, ESQUEMA, tabla, columna);
        return total == null ? 0 : total;
    }
}
