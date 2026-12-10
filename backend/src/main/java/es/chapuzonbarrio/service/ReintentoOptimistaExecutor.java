package es.chapuzonbarrio.service;

import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class ReintentoOptimistaExecutor {

    private static final int MAX_INTENTOS = 3;

    private final TransactionTemplate transactionTemplate;

    @Autowired
    public ReintentoOptimistaExecutor(PlatformTransactionManager transactionManager) {
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    private ReintentoOptimistaExecutor() {
        this.transactionTemplate = null;
    }

    public static ReintentoOptimistaExecutor directo() {
        return new ReintentoOptimistaExecutor();
    }

    public <T> T ejecutarConReintento(Supplier<T> accion) {
        for (int intento = 1; intento <= MAX_INTENTOS; intento++) {
            try {
                return ejecutar(accion);
            } catch (OptimisticLockingFailureException ex) {
                if (intento == MAX_INTENTOS) {
                    throw ex;
                }
            }
        }
        throw new IllegalStateException("No se pudo completar la operación");
    }

    private <T> T ejecutar(Supplier<T> accion) {
        if (transactionTemplate == null) {
            return accion.get();
        }
        return transactionTemplate.execute(status -> accion.get());
    }
}
