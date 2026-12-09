package es.chapuzonbarrio.service;

public class SaldoBonoInsuficienteException extends RuntimeException {

    public SaldoBonoInsuficienteException(String message) {
        super(message);
    }
}
