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
    private final Clock clock;

    public BonoService(
            BonoRepository bonoRepository,
            UsuarioRepository usuarioRepository,
            BonoProperties bonoProperties,
            Clock clock) {
        this.bonoRepository = bonoRepository;
        this.usuarioRepository = usuarioRepository;
        this.bonoProperties = bonoProperties;
        this.clock = clock;
    }

    @Transactional
    public BonoResponse comprar(String email, TipoBono tipo) {
        Usuario vecino = buscarVecino(email);
        return crear(vecino, tipo);
    }

    @Transactional(readOnly = true)
    public List<BonoResponse> listarPropios(String email) {
        Usuario vecino = buscarUsuario(email);
        return listarDe(vecino);
    }

    @Transactional
    public BonoResponse emitirEnTaquilla(String emailVecino, TipoBono tipo) {
        Usuario vecino = buscarVecino(emailVecino);
        return crear(vecino, tipo);
    }

    @Transactional(readOnly = true)
    public List<BonoResponse> listarVecino(String emailVecino) {
        Usuario vecino = buscarVecino(emailVecino);
        return listarDe(vecino);
    }

    @Transactional
    public BonoResponse consumirUsos(Long bonoId, Long usuarioId, int cantidad) {
        validarCantidad(cantidad);
        Bono bono = buscar(bonoId);
        if (!bono.getUsuario().getId().equals(usuarioId)) {
            throw new BonoNoPerteneceAlUsuarioException(
                    "El bono no pertenece al usuario indicado");
        }
        if (LocalDate.now(clock).isAfter(bono.getFechaCaducidad())) {
            throw new BonoCaducadoException("El bono ha caducado");
        }
        if (bono.getUsosRestantes() < cantidad) {
            throw new SaldoBonoInsuficienteException(
                    "El bono no tiene usos suficientes");
        }
        bono.consumir(cantidad);
        return aResponse(bono);
    }

    @Transactional
    public Bono consumirUsosAutomaticoFefo(Long usuarioId, int cantidad) {
        validarCantidad(cantidad);
        LocalDate hoy = LocalDate.now(clock);
        Bono elegido = bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(usuarioId)
                .stream()
                .filter(bono -> !hoy.isAfter(bono.getFechaCaducidad()))
                .filter(bono -> bono.getUsosRestantes() >= cantidad)
                .findFirst()
                .orElseThrow(() -> new SaldoBonoInsuficienteException(
                        "No dispones de ningún bono activo con usos suficientes"));
        elegido.consumir(cantidad);
        return elegido;
    }

    @Transactional
    public BonoResponse devolverUsos(Long bonoId, int cantidad) {
        validarCantidad(cantidad);
        Bono bono = buscar(bonoId);
        if (bono.getUsosRestantes() + cantidad > bono.getUsosTotales()) {
            throw new ConflictoBonoException(
                    "No se pueden devolver más usos de los que tiene el bono");
        }
        bono.devolver(cantidad);
        return aResponse(bono);
    }

    private BonoResponse crear(Usuario vecino, TipoBono tipo) {
        if (tipo == null) {
            throw new IllegalArgumentException("El tipo de bono es obligatorio");
        }
        LocalDate hoy = LocalDate.now(clock);
        Bono bono = new Bono(
                vecino,
                tipo,
                hoy,
                hoy.plusDays(bonoProperties.getValidezDias()));
        return aResponse(bonoRepository.save(bono));
    }

    private List<BonoResponse> listarDe(Usuario vecino) {
        return bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(vecino.getId())
                .stream()
                .map(this::aResponse)
                .toList();
    }

    private BonoResponse aResponse(Bono bono) {
        return BonoResponse.desde(bono, LocalDate.now(clock));
    }

    private Usuario buscarVecino(String email) {
        Usuario usuario = buscarUsuario(email);
        if (usuario.getRol() != Rol.VECINO) {
            throw new ConflictoBonoException(
                    "El usuario destino no es un vecino");
        }
        return usuario;
    }

    private Usuario buscarUsuario(String email) {
        return usuarioRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UsuarioBonoNoEncontradoException(
                        "El usuario " + email + " no existe"));
    }

    private Bono buscar(Long bonoId) {
        return bonoRepository.findById(bonoId)
                .orElseThrow(() -> new BonoNoEncontradoException(
                        "El bono " + bonoId + " no existe"));
    }

    private void validarCantidad(int cantidad) {
        if (cantidad <= 0) {
            throw new IllegalArgumentException(
                    "La cantidad de usos debe ser mayor que cero");
        }
    }
}
