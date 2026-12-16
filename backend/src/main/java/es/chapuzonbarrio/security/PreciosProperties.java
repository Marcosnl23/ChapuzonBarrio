package es.chapuzonbarrio.security;

import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.precios")
public class PreciosProperties {

    @Min(0)
    private int entradaEntreSemanaCentimos = 300;

    @Min(0)
    private int entradaFinSemanaCentimos = 450;

    @Min(0)
    private int bonoDiezCentimos = 2000;

    @Min(0)
    private int bonoVeinteCentimos = 3500;

    public int getEntradaEntreSemanaCentimos() { return entradaEntreSemanaCentimos; }
    public void setEntradaEntreSemanaCentimos(int v) { this.entradaEntreSemanaCentimos = v; }
    public int getEntradaFinSemanaCentimos() { return entradaFinSemanaCentimos; }
    public void setEntradaFinSemanaCentimos(int v) { this.entradaFinSemanaCentimos = v; }
    public int getBonoDiezCentimos() { return bonoDiezCentimos; }
    public void setBonoDiezCentimos(int v) { this.bonoDiezCentimos = v; }
    public int getBonoVeinteCentimos() { return bonoVeinteCentimos; }
    public void setBonoVeinteCentimos(int v) { this.bonoVeinteCentimos = v; }
}
