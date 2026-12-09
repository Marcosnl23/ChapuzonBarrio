package es.chapuzonbarrio.reservas;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(QrProperties.class)
public class QrConfig {
}
