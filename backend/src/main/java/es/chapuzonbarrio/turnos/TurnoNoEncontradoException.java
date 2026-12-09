package es.chapuzonbarrio.turnos;

public class TurnoNoEncontradoException extends RuntimeException {

    public TurnoNoEncontradoException(String message) {
        super(message);
    }
}
