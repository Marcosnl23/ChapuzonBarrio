package es.chapuzonbarrio.model;

import java.time.Instant;

public record JwtClaims(String email, Rol rol, Instant issuedAt, Instant expiresAt) {
}
