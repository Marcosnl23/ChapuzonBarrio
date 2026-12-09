package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.service.BonoCaducadoException;
import es.chapuzonbarrio.service.BonoNoEncontradoException;
import es.chapuzonbarrio.service.BonoNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.ConflictoAforoTurnoException;
import es.chapuzonbarrio.service.ConflictoBonoException;
import es.chapuzonbarrio.service.ConflictoReservaException;
import es.chapuzonbarrio.service.QrInvalidoException;
import es.chapuzonbarrio.service.ReservaNoEncontradaException;
import es.chapuzonbarrio.service.ReservaNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.SaldoBonoInsuficienteException;
import es.chapuzonbarrio.service.TurnoNoEncontradoException;
import jakarta.validation.ConstraintViolationException;
import java.util.Map;
import org.springframework.core.annotation.Order;
import org.springframework.core.Ordered;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(assignableTypes = ReservaController.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ReservaExceptionHandler {

    @ExceptionHandler({
            MethodArgumentNotValidException.class,
            HandlerMethodValidationException.class,
            ConstraintViolationException.class
    })
    public ResponseEntity<Map<String, String>> handleValidacion(Exception ex) {
        return error(HttpStatus.BAD_REQUEST, "Datos de entrada inválidos");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleCuerpoInvalido(HttpMessageNotReadableException ex) {
        return error(HttpStatus.BAD_REQUEST, "Cuerpo de petición inválido");
    }

    @ExceptionHandler({
            MissingServletRequestParameterException.class,
            MethodArgumentTypeMismatchException.class
    })
    public ResponseEntity<Map<String, String>> handleParametrosInvalidos(Exception ex) {
        return error(HttpStatus.BAD_REQUEST, "Parámetros de consulta inválidos");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleArgumentoInvalido(IllegalArgumentException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(QrInvalidoException.class)
    public ResponseEntity<Map<String, String>> handleQrInvalido(QrInvalidoException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler({
            ReservaNoPerteneceAlUsuarioException.class,
            BonoNoPerteneceAlUsuarioException.class
    })
    public ResponseEntity<Map<String, String>> handleNoPertenece(RuntimeException ex) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    @ExceptionHandler({
            ReservaNoEncontradaException.class,
            TurnoNoEncontradoException.class,
            BonoNoEncontradoException.class
    })
    public ResponseEntity<Map<String, String>> handleNoEncontrado(RuntimeException ex) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler({
            ConflictoReservaException.class,
            ConflictoAforoTurnoException.class,
            BonoCaducadoException.class,
            SaldoBonoInsuficienteException.class,
            ConflictoBonoException.class
    })
    public ResponseEntity<Map<String, String>> handleConflicto(RuntimeException ex) {
        return error(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler({
            ObjectOptimisticLockingFailureException.class,
            OptimisticLockingFailureException.class,
            DataIntegrityViolationException.class
    })
    public ResponseEntity<Map<String, String>> handleConflictoTecnico(RuntimeException ex) {
        return error(HttpStatus.CONFLICT,
                "Conflicto de concurrencia o integridad en la reserva");
    }

    private ResponseEntity<Map<String, String>> error(HttpStatus status, String mensaje) {
        return ResponseEntity.status(status)
                .body(Map.of("error", mensaje == null ? status.getReasonPhrase() : mensaje));
    }
}
