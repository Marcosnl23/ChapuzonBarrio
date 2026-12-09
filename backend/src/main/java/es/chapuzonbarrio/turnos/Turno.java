package es.chapuzonbarrio.turnos;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "turnos")
public class Turno {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate fecha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FranjaTurno franja;

    @Column(name = "hora_inicio", nullable = false)
    private LocalTime horaInicio;

    @Column(name = "hora_fin", nullable = false)
    private LocalTime horaFin;

    @Column(name = "aforo_maximo", nullable = false)
    private int aforoMaximo;

    @Column(name = "plazas_ocupadas", nullable = false)
    private int plazasOcupadas;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private EstadoTurno estado = EstadoTurno.ABIERTO;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    protected Turno() {
    }

    public Turno(
            LocalDate fecha,
            FranjaTurno franja,
            LocalTime horaInicio,
            LocalTime horaFin,
            int aforoMaximo) {
        this.fecha = fecha;
        this.franja = franja;
        this.horaInicio = horaInicio;
        this.horaFin = horaFin;
        this.aforoMaximo = aforoMaximo;
        this.plazasOcupadas = 0;
        this.estado = EstadoTurno.ABIERTO;
        this.creadoEn = Instant.now();
    }

    public void actualizarAforo(int aforoMaximo) {
        this.aforoMaximo = aforoMaximo;
    }

    public void cambiarEstado(EstadoTurno estado) {
        this.estado = estado;
    }

    public void ocupar(int cantidad) {
        this.plazasOcupadas += cantidad;
    }

    public void liberar(int cantidad) {
        this.plazasOcupadas -= cantidad;
    }

    public int getPlazasLibres() {
        return aforoMaximo - plazasOcupadas;
    }

    public Long getId() {
        return id;
    }

    public LocalDate getFecha() {
        return fecha;
    }

    public FranjaTurno getFranja() {
        return franja;
    }

    public LocalTime getHoraInicio() {
        return horaInicio;
    }

    public LocalTime getHoraFin() {
        return horaFin;
    }

    public int getAforoMaximo() {
        return aforoMaximo;
    }

    public int getPlazasOcupadas() {
        return plazasOcupadas;
    }

    public EstadoTurno getEstado() {
        return estado;
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreadoEn() {
        return creadoEn;
    }
}
