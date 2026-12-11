package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.security.QrProperties;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class QrTokenServiceTest {

    private static final String SECRETO =
            "secreto-qr-chapuzon-barrio-de-al-menos-32-bytes";
    private static final String OTRO_SECRETO =
            "otro-secreto-qr-diferente-pero-tambien-de-32-bytes";
    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);

    private final QrTokenService qrTokenService =
            new QrTokenService(new QrProperties(SECRETO));

    @Test
    void deberia_rechazar_secreto_qr_nulo_o_menor_de_32_bytes() {
        assertThatThrownBy(() -> new QrTokenService(new QrProperties(null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new QrTokenService(new QrProperties("")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new QrTokenService(new QrProperties("secreto-corto")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_generar_y_validar_un_token_qr_autentico() {
        String token = qrTokenService.generar(5L, 7L, FECHA, 3);

        assertThat(token).contains(".");
        assertThat(token.split("\\.")).hasSize(2);

        QrPayload payload = qrTokenService.validar(token);

        assertThat(payload.reservaId()).isEqualTo(5L);
        assertThat(payload.jornadaId()).isEqualTo(7L);
        assertThat(payload.fecha()).isEqualTo(FECHA);
        assertThat(payload.plazas()).isEqualTo(3);
    }

    @Test
    void deberia_rechazar_token_qr_con_formato_malformado() {
        assertThatThrownBy(() -> qrTokenService.validar(null))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(""))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar("sin-separador"))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar("uno.dos.tres"))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(".firma"))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar("payload."))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar("payload.@@@"))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_token_qr_con_firma_alterada() {
        String token = qrTokenService.generar(5L, 7L, FECHA, 3);
        String[] partes = token.split("\\.");
        char primero = partes[1].charAt(0);
        char alterado = primero == 'A' ? 'B' : 'A';
        String tokenAlterado = partes[0] + "." + alterado + partes[1].substring(1);

        assertThatThrownBy(() -> qrTokenService.validar(tokenAlterado))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_token_qr_con_payload_alterado() {
        String token = qrTokenService.generar(5L, 7L, FECHA, 3);
        String[] partes = token.split("\\.");
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("v1:5:7:2026-07-15:4".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> qrTokenService.validar(payloadB64 + "." + partes[1]))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_token_qr_firmado_con_otro_secreto() {
        QrTokenService otroServicio = new QrTokenService(new QrProperties(OTRO_SECRETO));
        String token = otroServicio.generar(5L, 7L, FECHA, 3);

        assertThatThrownBy(() -> qrTokenService.validar(token))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_payload_con_version_desconocida_o_campos_invalidos() throws Exception {
        assertThatThrownBy(() -> qrTokenService.validar(
                firmar("v2:5:7:2026-07-15:3")))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(
                firmar("v1:5:7:no-es-fecha:3")))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(
                firmar("v1:5:7:2026-07-15")))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_payload_con_identificadores_o_plazas_fuera_de_rango() {
        assertThatThrownBy(() -> qrTokenService.validar(qrTokenService.generar(0L, 7L, FECHA, 3)))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(qrTokenService.generar(5L, 0L, FECHA, 3)))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(qrTokenService.generar(5L, 7L, FECHA, 0)))
                .isInstanceOf(QrInvalidoException.class);
        assertThatThrownBy(() -> qrTokenService.validar(qrTokenService.generar(5L, 7L, FECHA, 5)))
                .isInstanceOf(QrInvalidoException.class);
    }

    private String firmar(String canonico) throws Exception {
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(canonico.getBytes(StandardCharsets.UTF_8));
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRETO.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String firmaB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8)));
        return payloadB64 + "." + firmaB64;
    }
}
