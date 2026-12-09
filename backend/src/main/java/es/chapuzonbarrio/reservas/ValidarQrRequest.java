package es.chapuzonbarrio.reservas;

import jakarta.validation.constraints.NotBlank;

public record ValidarQrRequest(@NotBlank String tokenQr) {
}
