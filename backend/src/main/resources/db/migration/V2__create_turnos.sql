create table turnos (
    id bigint generated always as identity primary key,
    fecha date not null,
    franja varchar(16) not null,
    hora_inicio time not null,
    hora_fin time not null,
    aforo_maximo integer not null,
    plazas_ocupadas integer not null default 0,
    estado varchar(16) not null default 'ABIERTO',
    version bigint not null default 0,
    creado_en timestamptz not null default now(),
    constraint turnos_fecha_franja_unique unique (fecha, franja),
    constraint turnos_franja_check check (franja in ('MANANA', 'TARDE')),
    constraint turnos_aforo_maximo_check check (aforo_maximo > 0),
    constraint turnos_horario_check check (hora_fin > hora_inicio),
    constraint turnos_plazas_ocupadas_check check (plazas_ocupadas >= 0 and plazas_ocupadas <= aforo_maximo),
    constraint turnos_estado_check check (estado in ('ABIERTO', 'CERRADO'))
);
