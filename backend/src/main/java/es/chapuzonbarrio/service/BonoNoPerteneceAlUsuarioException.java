package es.chapuzonbarrio.service;

public class BonoNoPerteneceAlUsuarioException extends RuntimeException {

    public BonoNoPerteneceAlUsuarioException(String message) {
        super(message);
    }
}
