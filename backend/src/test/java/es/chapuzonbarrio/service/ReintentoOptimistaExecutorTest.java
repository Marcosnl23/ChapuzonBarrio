package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.JornadaRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import es.chapuzonbarrio.service.PrecioService;
import java.time.Clock;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;

class ReintentoOptimistaExecutorTest {

    @Test
    void deberia_reintentar_hasta_tres_veces_y_completar_la_operacion() {
        AtomicInteger intentos = new AtomicInteger();
        ReintentoOptimistaExecutor executor = ReintentoOptimistaExecutor.directo();

        String resultado = executor.ejecutarConReintento(() -> {
            if (intentos.incrementAndGet() < 3) {
                throw new OptimisticLockingFailureException("colisión transitoria");
            }
            return "completado";
        });

        assertThat(resultado).isEqualTo("completado");
        assertThat(intentos).hasValue(3);
    }

    @Test
    void deberia_relanzar_la_colision_optimista_tras_el_tercer_intento() {
        AtomicInteger intentos = new AtomicInteger();
        ReintentoOptimistaExecutor executor = ReintentoOptimistaExecutor.directo();

        assertThatThrownBy(() -> executor.ejecutarConReintento(() -> {
            intentos.incrementAndGet();
            throw new OptimisticLockingFailureException("colisión persistente");
        }))
                .isInstanceOf(OptimisticLockingFailureException.class)
                .hasMessageContaining("colisión persistente");
        assertThat(intentos).hasValue(3);
    }

    @Test
    void deberia_no_reintentar_errores_que_no_son_de_bloqueo_optimista() {
        AtomicInteger intentos = new AtomicInteger();
        ReintentoOptimistaExecutor executor = ReintentoOptimistaExecutor.directo();

        assertThatThrownBy(() -> executor.ejecutarConReintento(() -> {
            intentos.incrementAndGet();
            throw new IllegalStateException("fallo de negocio");
        }))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("fallo de negocio");
        assertThat(intentos).hasValue(1);
    }

    @Test
    void deberia_instanciar_executor_desde_spring_con_transaction_manager_y_requires_new() {
        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        SimpleTransactionStatus status = new SimpleTransactionStatus();
        when(txManager.getTransaction(any())).thenReturn(status);

        try (var ctx = new AnnotationConfigApplicationContext()) {
            ctx.registerBean(PlatformTransactionManager.class, () -> txManager);
            ctx.register(ReintentoOptimistaExecutor.class);
            ctx.refresh();

            ReintentoOptimistaExecutor executor = ctx.getBean(ReintentoOptimistaExecutor.class);
            String resultado = executor.ejecutarConReintento(() -> "ok");

            assertThat(resultado).isEqualTo("ok");
            verify(txManager).getTransaction(
                    argThat(def -> def.getPropagationBehavior()
                            == TransactionDefinition.PROPAGATION_REQUIRES_NEW));
            verify(txManager).commit(status);
        }
    }

    @Test
    void deberia_instanciar_reserva_service_desde_spring_con_reintento_optimista() {
        try (var ctx = new AnnotationConfigApplicationContext()) {
            ctx.registerBean(ReservaRepository.class, () -> mock(ReservaRepository.class));
            ctx.registerBean(UsuarioRepository.class, () -> mock(UsuarioRepository.class));
            ctx.registerBean(JornadaRepository.class, () -> mock(JornadaRepository.class));
            ctx.registerBean(BonoRepository.class, () -> mock(BonoRepository.class));
            ctx.registerBean(JornadaService.class, () -> mock(JornadaService.class));
            ctx.registerBean(BonoService.class, () -> mock(BonoService.class));
            ctx.registerBean(QrTokenService.class, () -> mock(QrTokenService.class));
            ctx.registerBean(PrecioService.class, () -> mock(PrecioService.class));
            ctx.registerBean(
                    PlatformTransactionManager.class, () -> mock(PlatformTransactionManager.class));
            ctx.registerBean(Clock.class, Clock::systemUTC);
            ctx.register(ReintentoOptimistaExecutor.class, ReservaService.class);
            ctx.refresh();

            assertThat(ctx.getBean(ReservaService.class)).isNotNull();
        }
    }
}
