package es.chapuzonbarrio.reservas;

public class ReservaNoEncontradaException extends RuntimeException {

    public ReservaNoEncontradaException(String message) {
        super(message);
    }
}
