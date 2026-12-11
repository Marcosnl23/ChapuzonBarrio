-- Consolida los turnos partidos (MANANA/TARDE) en una jornada única por fecha.
-- No se modifican V1-V4: toda la transformacion vive en esta migracion.

-- 1. Cancelar de forma defensiva la reserva ACTIVA del turno secundario cuando un
--    mismo vecino ya tiene otra reserva ACTIVA en la fila conservada de esa fecha.
--    Asi el indice unico parcial de reserva activa por vecino y jornada sigue siendo
--    valido tras reasignar los turnos.
with keeper as (
    select distinct on (fecha) id, fecha
    from turnos
    order by fecha, case when franja = 'MANANA' then 0 else 1 end, id
),
secundarios as (
    select t.id, k.id as keeper_id
    from turnos t
    join keeper k on k.fecha = t.fecha
    where t.id <> k.id
)
update reservas r
set estado = 'CANCELADA',
    cancelada_en = now()
from secundarios s
where r.turno_id = s.id
  and r.usuario_id is not null
  and r.estado = 'ACTIVA'
  and exists (
      select 1
      from reservas r2
      where r2.usuario_id = r.usuario_id
        and r2.turno_id = s.keeper_id
        and r2.estado = 'ACTIVA'
  );

-- 2. Reasignar todas las reservas de los turnos secundarios a la fila conservada.
with keeper as (
    select distinct on (fecha) id, fecha
    from turnos
    order by fecha, case when franja = 'MANANA' then 0 else 1 end, id
),
secundarios as (
    select t.id, k.id as keeper_id
    from turnos t
    join keeper k on k.fecha = t.fecha
    where t.id <> k.id
)
update reservas r
set turno_id = s.keeper_id
from secundarios s
where r.turno_id = s.id;

-- 3. Consolidar los datos de aforo y horario en la fila conservada.
with keeper as (
    select distinct on (fecha) id, fecha
    from turnos
    order by fecha, case when franja = 'MANANA' then 0 else 1 end, id
),
agregados as (
    select k.id as keeper_id,
           min(t.hora_inicio) as hora_inicio,
           max(t.hora_fin) as hora_fin,
           greatest(max(t.aforo_maximo), sum(t.plazas_ocupadas)) as aforo_maximo,
           sum(t.plazas_ocupadas) as plazas_ocupadas,
           bool_or(t.estado = 'ABIERTO') as abierta
    from turnos t
    join keeper k on k.fecha = t.fecha
    group by k.id
)
update turnos t
set hora_inicio = a.hora_inicio,
    hora_fin = a.hora_fin,
    aforo_maximo = a.aforo_maximo,
    plazas_ocupadas = a.plazas_ocupadas,
    estado = case when a.abierta then 'ABIERTO' else 'CERRADO' end
from agregados a
where t.id = a.keeper_id;

-- 4. Eliminar las filas secundarias ya consolidadas.
with keeper as (
    select distinct on (fecha) id, fecha
    from turnos
    order by fecha, case when franja = 'MANANA' then 0 else 1 end, id
)
delete from turnos t
using keeper k
where k.fecha = t.fecha
  and t.id <> k.id;

-- 5. Retirar el modelo de franjas del esquema de jornadas.
alter table turnos drop constraint turnos_fecha_franja_unique;
alter table turnos drop constraint turnos_franja_check;
alter table turnos drop column franja;

-- 6. Renombrar la tabla y sus restricciones al nuevo dominio.
alter table turnos rename to jornadas;
alter table jornadas rename constraint turnos_pkey to jornadas_pkey;
alter table jornadas rename constraint turnos_aforo_maximo_check to jornadas_aforo_maximo_check;
alter table jornadas rename constraint turnos_horario_check to jornadas_horario_check;
alter table jornadas rename constraint turnos_plazas_ocupadas_check to jornadas_plazas_ocupadas_check;
alter table jornadas rename constraint turnos_estado_check to jornadas_estado_check;
alter table jornadas add constraint jornadas_fecha_unique unique (fecha);
alter table jornadas enable row level security;

-- 7. Renombrar la referencia de reservas y sus indices.
alter table reservas rename column turno_id to jornada_id;
alter table reservas rename constraint reservas_turno_id_fkey to reservas_jornada_id_fkey;
alter index reservas_turno_id_idx rename to reservas_jornada_id_idx;
alter index reservas_vecino_turno_activa_uidx rename to reservas_vecino_jornada_activa_uidx;
