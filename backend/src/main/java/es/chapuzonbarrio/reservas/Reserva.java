package es.chapuzonbarrio.reservas;

import es.chapuzonbarrio.auth.Usuario;
import es.chapuzonbarrio.bonos.Bono;
import es.chapuzonbarrio.turnos.Turno;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "reservas")
public class Reserva {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "turno_id", nullable = false)
    private Turno turno;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bono_id")
    private Bono bono;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private OrigenReserva origen;

    @Enumerated(EnumType.STRING)
    @Column(name = "modalidad_pago", nullable = false, length = 24)
    private ModalidadPago modalidadPago;

    @Column(nullable = false)
    private int plazas;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private EstadoReserva estado = EstadoReserva.ACTIVA;

    @Column(name = "token_qr", unique = true, length = 255)
    private String tokenQr;

    @Column(name = "validada_en")
    private Instant validadaEn;

    @Column(name = "cancelada_en")
    private Instant canceladaEn;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    protected Reserva() {
    }

    public Reserva(
            Turno turno,
            Usuario usuario,
            Bono bono,
            OrigenReserva origen,
            ModalidadPago modalidadPago,
            int plazas) {
        this.turno = turno;
        this.usuario = usuario;
        this.bono = bono;
        this.origen = origen;
        this.modalidadPago = modalidadPago;
        this.plazas = plazas;
        this.estado = EstadoReserva.ACTIVA;
        this.creadoEn = Instant.now();
    }

    public void asignarTokenQr(String tokenQr) {
        this.tokenQr = tokenQr;
    }

    public void marcarValidada(Instant momento) {
        this.estado = EstadoReserva.VALIDADA;
        this.validadaEn = momento;
    }

    public void marcarCancelada(Instant momento) {
        this.estado = EstadoReserva.CANCELADA;
        this.canceladaEn = momento;
    }

    public Long getId() {
        return id;
    }

    public Turno getTurno() {
        return turno;
    }

    public Usuario getUsuario() {
        return usuario;
    }

    public Bono getBono() {
        return bono;
    }

    public OrigenReserva getOrigen() {
        return origen;
    }

    public ModalidadPago getModalidadPago() {
        return modalidadPago;
    }

    public int getPlazas() {
        return plazas;
    }

    public EstadoReserva getEstado() {
        return estado;
    }

    public String getTokenQr() {
        return tokenQr;
    }

    public Instant getValidadaEn() {
        return validadaEn;
    }

    public Instant getCanceladaEn() {
        return canceladaEn;
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreadoEn() {
        return creadoEn;
    }
}
