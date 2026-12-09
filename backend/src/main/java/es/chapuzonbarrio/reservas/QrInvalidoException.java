package es.chapuzonbarrio.reservas;

public class QrInvalidoException extends RuntimeException {

    public QrInvalidoException(String message) {
        super(message);
    }
}
