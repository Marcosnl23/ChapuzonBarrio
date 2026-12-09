package es.chapuzonbarrio.model;

public record AuthResponse(String token, UsuarioResponse usuario) {
}
