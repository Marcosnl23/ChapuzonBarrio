package es.chapuzonbarrio.model;

public record UsuarioResponse(Long id, String email, String nombre, Rol rol) {
}
