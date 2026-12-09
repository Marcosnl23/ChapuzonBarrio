package es.chapuzonbarrio.service;

public class ReservaNoPerteneceAlUsuarioException extends RuntimeException {

    public ReservaNoPerteneceAlUsuarioException(String message) {
        super(message);
    }
}
