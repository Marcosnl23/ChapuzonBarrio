package es.chapuzonbarrio.security;

import es.chapuzonbarrio.model.JwtClaims;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKey secretKey;
    private final long expirationSeconds;

    public JwtService(JwtProperties properties) {
        if (properties == null || properties.getSecret() == null) {
            throw new IllegalArgumentException("El secreto JWT es obligatorio");
        }
        byte[] secretBytes = properties.getSecret().getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException("El secreto JWT debe tener al menos 32 bytes");
        }
        if (properties.getExpirationSeconds() <= 0) {
            throw new IllegalArgumentException("La expiración del JWT debe ser positiva");
        }
        this.secretKey = Keys.hmacShaKeyFor(secretBytes);
        this.expirationSeconds = properties.getExpirationSeconds();
    }

    public String generarToken(Usuario usuario) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Instant exp = now.plusSeconds(expirationSeconds);
        return Jwts.builder()
                .subject(usuario.getEmail())
                .claim("role", usuario.getRol().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .signWith(secretKey, Jwts.SIG.HS256)
                .compact();
    }

    public JwtClaims validarYExtraer(String token) {
        if (token == null || token.isBlank()) {
            throw new MalformedJwtException("Token JWT vacío");
        }
        Claims payload = Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String email = payload.getSubject();
        String roleValue = payload.get("role", String.class);
        Date issuedAt = payload.getIssuedAt();
        Date expiration = payload.getExpiration();

        if (email == null || email.isBlank() || roleValue == null || issuedAt == null || expiration == null) {
            throw new MalformedJwtException("Claims JWT inválidas");
        }
        Rol rol;
        try {
            rol = Rol.valueOf(roleValue);
        } catch (IllegalArgumentException ex) {
            throw new MalformedJwtException("Rol JWT inválido");
        }
        return new JwtClaims(email, rol, issuedAt.toInstant(), expiration.toInstant());
    }
}
