package es.chapuzonbarrio.security;

import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.bonos")
public class BonoProperties {

    @Min(1)
    private int validezDias = 90;

    public BonoProperties() {
    }

    public BonoProperties(int validezDias) {
        this.validezDias = validezDias;
    }

    public int getValidezDias() {
        return validezDias;
    }

    public void setValidezDias(int validezDias) {
        this.validezDias = validezDias;
    }
}
