package es.chapuzonbarrio.service;

public class QrInvalidoException extends RuntimeException {

    public QrInvalidoException(String message) {
        super(message);
    }
}
