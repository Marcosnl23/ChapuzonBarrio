package es.chapuzonbarrio.model;

public enum TipoBono {

    DIEZ_BANOS(10),
    VEINTE_BANOS(20);

    private final int usosTotales;

    TipoBono(int usosTotales) {
        this.usosTotales = usosTotales;
    }

    public int getUsosTotales() {
        return usosTotales;
    }
}
