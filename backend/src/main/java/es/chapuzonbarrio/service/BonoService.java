package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import es.chapuzonbarrio.security.BonoProperties;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BonoService {

    private final BonoRepository bonoRepository;
    private final UsuarioRepository usuarioRepository;
    private final BonoProperties bonoProperties;
    private final PrecioService precioService;
    private final Clock clock;

    public BonoService(
            BonoRepository bonoRepository,
            UsuarioRepository usuarioRepository,
            BonoProperties bonoProperties,
            PrecioService precioService,
            Clock clock) {
        this.bonoRepository = bonoRepository;
        this.usuarioRepository = usuarioRepository;
        this.bonoProperties = bonoProperties;
        this.precioService = precioService;
        this.clock = clock;
    }

    @Transactional
    public BonoResponse comprar(String emailVecino, TipoBono tipo) {
        Usuario usuario = buscarVecino(emailVecino);
        if (tipo == null) {
            throw new IllegalArgumentException("El tipo de bono es obligatorio");
        }

        LocalDate hoy = LocalDate.now(clock);
        LocalDate caducidad = hoy.plusDays(bonoProperties.getValidezDias());
        Bono bono = new Bono(usuario, tipo, hoy, caducidad, precioService.precioBonoCentimos(tipo));
        return BonoResponse.desde(bonoRepository.save(bono), hoy);
    }

    @Transactional
    public BonoResponse emitirEnTaquilla(String emailVecino, TipoBono tipo) {
        if (tipo == null) {
            throw new IllegalArgumentException("El tipo de bono es obligatorio");
        }
        Usuario usuario = buscarVecino(emailVecino);

        LocalDate hoy = LocalDate.now(clock);
        LocalDate caducidad = hoy.plusDays(bonoProperties.getValidezDias());
        Bono bono = new Bono(usuario, tipo, hoy, caducidad, precioService.precioBonoCentimos(tipo));
        return BonoResponse.desde(bonoRepository.save(bono), hoy);
    }

    @Transactional(readOnly = true)
    public List<BonoResponse> listarPropios(String emailVecino) {
        Usuario usuario = buscarVecino(emailVecino);
        LocalDate hoy = LocalDate.now(clock);
        return bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(usuario.getId()).stream()
                .map(bono -> BonoResponse.desde(bono, hoy))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BonoResponse> listarVecino(String emailVecino) {
        Usuario usuario = buscarVecino(emailVecino);
        LocalDate hoy = LocalDate.now(clock);
        return bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(usuario.getId()).stream()
                .map(bono -> BonoResponse.desde(bono, hoy))
                .toList();
    }

    @Transactional
    public BonoResponse consumirUsos(Long bonoId, Long usuarioId, int cantidad) {
        validarCantidad(cantidad);
        Bono bono = bonoRepository.findById(bonoId)
                .orElseThrow(() -> new BonoNoEncontradoException("El bono " + bonoId + " no existe"));
        if (!bono.getUsuario().getId().equals(usuarioId)) {
            throw new BonoNoPerteneceAlUsuarioException("El bono no pertenece al usuario indicado");
        }
        LocalDate hoy = LocalDate.now(clock);
        if (bono.getFechaCaducidad().isBefore(hoy)) {
            throw new BonoCaducadoException("El bono ha caducado");
        }
        if (bono.getUsosRestantes() < cantidad) {
            throw new SaldoBonoInsuficienteException("El bono no tiene saldo suficiente");
        }
        bono.consumir(cantidad);
        return BonoResponse.desde(bono, hoy);
    }

    @Transactional
    public BonoResponse devolverUsos(Long bonoId, int cantidad) {
        validarCantidad(cantidad);
        Bono bono = bonoRepository.findById(bonoId)
                .orElseThrow(() -> new BonoNoEncontradoException("El bono " + bonoId + " no existe"));
        if (bono.getUsosRestantes() + cantidad > bono.getUsosTotales()) {
            throw new ConflictoBonoException("No se pueden devolver más usos de los consumidos");
        }
        bono.devolver(cantidad);
        return BonoResponse.desde(bono, LocalDate.now(clock));
    }

    @Transactional
    public Bono consumirUsosAutomaticoFefo(Long usuarioId, int cantidad) {
        validarCantidad(cantidad);
        LocalDate hoy = LocalDate.now(clock);
        List<Bono> bonos = bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(usuarioId);
        for (Bono bono : bonos) {
            if (!bono.getFechaCaducidad().isBefore(hoy) && bono.getUsosRestantes() >= cantidad) {
                bono.consumir(cantidad);
                return bono;
            }
        }
        throw new SaldoBonoInsuficienteException("No dispones de ningún bono activo con saldo suficiente");
    }

    private Usuario buscarVecino(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("El email del vecino es obligatorio");
        }
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new UsuarioBonoNoEncontradoException("El usuario no existe"));
        if (usuario.getRol() != Rol.VECINO) {
            throw new ConflictoBonoException("El usuario destino no es un vecino");
        }
        return usuario;
    }

    private void validarCantidad(int cantidad) {
        if (cantidad <= 0) {
            throw new IllegalArgumentException("La cantidad de usos debe ser mayor que cero");
        }
    }
}
