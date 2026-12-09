package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotBlank;

public record ValidarQrRequest(@NotBlank String tokenQr) {
}
