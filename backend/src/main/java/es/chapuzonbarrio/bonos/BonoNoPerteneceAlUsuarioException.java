package es.chapuzonbarrio.bonos;

public class BonoNoPerteneceAlUsuarioException extends RuntimeException {

    public BonoNoPerteneceAlUsuarioException(String message) {
        super(message);
    }
}
