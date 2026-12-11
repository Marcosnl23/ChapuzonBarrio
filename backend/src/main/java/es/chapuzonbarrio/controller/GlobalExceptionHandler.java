package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.service.BonoCaducadoException;
import es.chapuzonbarrio.service.BonoNoEncontradoException;
import es.chapuzonbarrio.service.BonoNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.ConflictoAforoJornadaException;
import es.chapuzonbarrio.service.ConflictoBonoException;
import es.chapuzonbarrio.service.ConflictoReservaException;
import es.chapuzonbarrio.service.CredencialesInvalidasException;
import es.chapuzonbarrio.service.EmailYaRegistradoException;
import es.chapuzonbarrio.service.HorarioJornadaInvalidoException;
import es.chapuzonbarrio.service.JornadaDuplicadaException;
import es.chapuzonbarrio.service.JornadaNoEncontradaException;
import es.chapuzonbarrio.service.QrInvalidoException;
import es.chapuzonbarrio.service.ReservaNoEncontradaException;
import es.chapuzonbarrio.service.ReservaNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.SaldoBonoInsuficienteException;
import es.chapuzonbarrio.service.UsuarioBonoNoEncontradoException;
import jakarta.validation.ConstraintViolationException;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class GlobalExceptionHandler {

    @ExceptionHandler(CredencialesInvalidasException.class)
    public ResponseEntity<Map<String, String>> handleCredencialesInvalidas(
            CredencialesInvalidasException ex) {
        return error(HttpStatus.UNAUTHORIZED, ex.getMessage());
    }

    @ExceptionHandler(EmailYaRegistradoException.class)
    public ResponseEntity<Map<String, String>> handleEmailYaRegistrado(
            EmailYaRegistradoException ex) {
        return error(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler({
            MethodArgumentNotValidException.class,
            HandlerMethodValidationException.class,
            ConstraintViolationException.class
    })
    public ResponseEntity<Map<String, String>> handleValidacion(Exception ex) {
        return error(HttpStatus.BAD_REQUEST, "Datos de entrada inválidos");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleCuerpoInvalido(
            HttpMessageNotReadableException ex) {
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
    public ResponseEntity<Map<String, String>> handleArgumentoInvalido(
            IllegalArgumentException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler({HorarioJornadaInvalidoException.class, QrInvalidoException.class})
    public ResponseEntity<Map<String, String>> handleSolicitudInvalida(RuntimeException ex) {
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
            JornadaNoEncontradaException.class,
            BonoNoEncontradoException.class,
            UsuarioBonoNoEncontradoException.class
    })
    public ResponseEntity<Map<String, String>> handleNoEncontrado(RuntimeException ex) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler({
            ConflictoReservaException.class,
            ConflictoAforoJornadaException.class,
            BonoCaducadoException.class,
            SaldoBonoInsuficienteException.class,
            ConflictoBonoException.class,
            JornadaDuplicadaException.class
    })
    public ResponseEntity<Map<String, String>> handleConflicto(RuntimeException ex) {
        return error(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler({
            ObjectOptimisticLockingFailureException.class,
            OptimisticLockingFailureException.class,
            DataIntegrityViolationException.class
    })
    public ResponseEntity<Map<String, String>> handleConflictoTecnico(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, mensajeConflictoTecnico(request));
    }

    private String mensajeConflictoTecnico(HttpServletRequest request) {
        String ruta = request.getRequestURI();
        if (ruta.startsWith("/api/bonos")
                || ruta.startsWith("/api/vecino/bonos")
                || ruta.startsWith("/api/taquillero/bonos")) {
            return "Conflicto de concurrencia o integridad en el bono";
        }
        if (ruta.startsWith("/api/jornadas")
                || ruta.startsWith("/api/taquillero/jornadas")) {
            return "Conflicto de concurrencia o integridad en la jornada";
        }
        if (ruta.startsWith("/api/reservas")
                || ruta.startsWith("/api/taquillero/reservas")
                || ruta.startsWith("/api/taquillero/ventas")
                || ruta.startsWith("/api/taquillero/accesos")) {
            return "Conflicto de concurrencia o integridad en la reserva";
        }
        return "Conflicto de concurrencia o integridad en la operación";
    }

    private ResponseEntity<Map<String, String>> error(HttpStatus status, String mensaje) {
        return ResponseEntity.status(status)
                .body(Map.of("error", mensaje == null ? status.getReasonPhrase() : mensaje));
    }
}
