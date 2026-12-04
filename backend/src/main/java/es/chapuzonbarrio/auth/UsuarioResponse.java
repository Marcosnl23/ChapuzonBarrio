package es.chapuzonbarrio.auth;

public record UsuarioResponse(Long id, String email, String nombre, Rol rol) {
}
