package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.security.QrProperties;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.format.DateTimeParseException;
import java.time.LocalDate;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

@Service
public class QrTokenService {

    private static final int MIN_SECRET_BYTES = 32;
    private static final String VERSION = "v1";
    private static final String ALGORITMO = "HmacSHA256";
    private static final char SEPARADOR_PAYLOAD = ':';
    private static final char SEPARADOR_TOKEN = '.';
    private static final Base64.Encoder CODIFICADOR = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODIFICADOR = Base64.getUrlDecoder();

    private final SecretKeySpec clave;

    public QrTokenService(QrProperties properties) {
        if (properties == null || properties.getSecret() == null) {
            throw new IllegalArgumentException("El secreto QR es obligatorio");
        }
        byte[] secretBytes = properties.getSecret().getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException("El secreto QR debe tener al menos 32 bytes");
        }
        this.clave = new SecretKeySpec(secretBytes, ALGORITMO);
    }

    public String generar(Long reservaId, Long jornadaId, LocalDate fecha, int plazas) {
        if (reservaId == null || jornadaId == null || fecha == null) {
            throw new IllegalArgumentException("Los datos del token QR son obligatorios");
        }
        String canonico = VERSION + SEPARADOR_PAYLOAD
                + reservaId + SEPARADOR_PAYLOAD
                + jornadaId + SEPARADOR_PAYLOAD
                + fecha + SEPARADOR_PAYLOAD
                + plazas;
        String payloadB64 = CODIFICADOR.encodeToString(canonico.getBytes(StandardCharsets.UTF_8));
        String firmaB64 = CODIFICADOR.encodeToString(firmar(payloadB64));
        return payloadB64 + SEPARADOR_TOKEN + firmaB64;
    }

    public QrPayload validar(String tokenQr) {
        if (tokenQr == null) {
            throw new QrInvalidoException("El token QR es obligatorio");
        }
        String[] partes = tokenQr.split("\\" + SEPARADOR_TOKEN, -1);
        if (partes.length != 2 || partes[0].isEmpty() || partes[1].isEmpty()) {
            throw new QrInvalidoException("El token QR tiene un formato inválido");
        }

        byte[] firmaRecibida;
        try {
            firmaRecibida = DECODIFICADOR.decode(partes[1]);
        } catch (IllegalArgumentException ex) {
            throw new QrInvalidoException("La firma del token QR es inválida");
        }
        if (!MessageDigest.isEqual(firmar(partes[0]), firmaRecibida)) {
            throw new QrInvalidoException("La firma del token QR no es válida");
        }

        String canonico;
        try {
            canonico = new String(DECODIFICADOR.decode(partes[0]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            throw new QrInvalidoException("El payload del token QR es inválido");
        }
        String[] campos = canonico.split(String.valueOf(SEPARADOR_PAYLOAD), -1);
        if (campos.length != 5 || !VERSION.equals(campos[0])) {
            throw new QrInvalidoException("El payload del token QR es inválido");
        }

        try {
            long reservaId = Long.parseLong(campos[1]);
            long jornadaId = Long.parseLong(campos[2]);
            LocalDate fecha = LocalDate.parse(campos[3]);
            int plazas = Integer.parseInt(campos[4]);
            if (reservaId <= 0 || jornadaId <= 0 || plazas < 1 || plazas > 4) {
                throw new QrInvalidoException("El payload del token QR es inválido");
            }
            return new QrPayload(reservaId, jornadaId, fecha, plazas);
        } catch (NumberFormatException | DateTimeParseException ex) {
            throw new QrInvalidoException("El payload del token QR es inválido");
        }
    }

    private byte[] firmar(String payloadB64) {
        try {
            Mac mac = Mac.getInstance(ALGORITMO);
            mac.init(clave);
            return mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("No se pudo calcular la firma del token QR", ex);
        }
    }
}
