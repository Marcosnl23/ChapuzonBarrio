package es.chapuzonbarrio.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.JwtClaims;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String SECRET_VALIDO = "secreto-jwt-chapuzon-barrio-de-al-menos-32-bytes";

    @Test
    void deberia_rechazar_secreto_jwt_menor_de_32_bytes() {
        assertThatThrownBy(() -> new JwtService(new JwtProperties(null, 10800L)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new JwtService(new JwtProperties("", 10800L)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new JwtService(new JwtProperties("secreto-demasiado-corto", 10800L)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_generar_jwt_con_claims_y_expiracion_de_3_horas() {
        JwtService jwtService = new JwtService(new JwtProperties(SECRET_VALIDO, 10800L));
        Usuario vecino = new Usuario("Ana Vecina", "vecino@demo.es", "$2a$10$hash", Rol.VECINO);
        Usuario taquillero = new Usuario("Luis Taquilla", "taquillero@demo.es", "$2a$10$hash", Rol.TAQUILLERO);

        String tokenVecino = jwtService.generarToken(vecino);
        JwtClaims claimsVecino = jwtService.validarYExtraer(tokenVecino);

        assertThat(claimsVecino.email()).isEqualTo("vecino@demo.es");
        assertThat(claimsVecino.rol()).isEqualTo(Rol.VECINO);
        assertThat(claimsVecino.issuedAt()).isNotNull();
        assertThat(claimsVecino.expiresAt().getEpochSecond() - claimsVecino.issuedAt().getEpochSecond())
                .isEqualTo(10800L);

        String tokenTaquillero = jwtService.generarToken(taquillero);
        JwtClaims claimsTaquillero = jwtService.validarYExtraer(tokenTaquillero);

        assertThat(claimsTaquillero.email()).isEqualTo("taquillero@demo.es");
        assertThat(claimsTaquillero.rol()).isEqualTo(Rol.TAQUILLERO);
        assertThat(claimsTaquillero.expiresAt().getEpochSecond() - claimsTaquillero.issuedAt().getEpochSecond())
                .isEqualTo(10800L);
    }

    @Test
    void deberia_rechazar_jwt_malformado_firma_alterada_o_expirado() {
        JwtService jwtService = new JwtService(new JwtProperties(SECRET_VALIDO, 10800L));

        assertThatThrownBy(() -> jwtService.validarYExtraer("token.malformado"))
                .isInstanceOf(JwtException.class);

        SecretKey otraClave = Keys.hmacShaKeyFor(
                "otro-secreto-diferente-pero-tambien-de-32-bytes".getBytes(StandardCharsets.UTF_8));
        String tokenOtraFirma = Jwts.builder()
                .subject("vecino@demo.es")
                .claim("role", "VECINO")
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(otraClave)
                .compact();

        assertThatThrownBy(() -> jwtService.validarYExtraer(tokenOtraFirma))
                .isInstanceOf(JwtException.class);

        SecretKey claveValida = Keys.hmacShaKeyFor(SECRET_VALIDO.getBytes(StandardCharsets.UTF_8));
        String tokenExpirado = Jwts.builder()
                .subject("vecino@demo.es")
                .claim("role", "VECINO")
                .issuedAt(Date.from(Instant.now().minusSeconds(12000)))
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(claveValida)
                .compact();

        assertThatThrownBy(() -> jwtService.validarYExtraer(tokenExpirado))
                .isInstanceOf(JwtException.class);
    }
}
