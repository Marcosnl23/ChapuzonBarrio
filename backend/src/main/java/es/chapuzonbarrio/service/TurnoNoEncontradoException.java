package es.chapuzonbarrio.service;

public class TurnoNoEncontradoException extends RuntimeException {

    public TurnoNoEncontradoException(String message) {
        super(message);
    }
}
