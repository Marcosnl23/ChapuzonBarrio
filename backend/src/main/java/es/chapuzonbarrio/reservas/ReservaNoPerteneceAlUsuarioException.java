package es.chapuzonbarrio.reservas;

public class ReservaNoPerteneceAlUsuarioException extends RuntimeException {

    public ReservaNoPerteneceAlUsuarioException(String message) {
        super(message);
    }
}
