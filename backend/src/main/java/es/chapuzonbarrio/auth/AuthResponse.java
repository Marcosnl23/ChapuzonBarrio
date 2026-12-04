package es.chapuzonbarrio.auth;

public record AuthResponse(String token, UsuarioResponse usuario) {
}
