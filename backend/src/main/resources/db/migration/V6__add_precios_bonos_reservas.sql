-- V6: snapshot de precios (céntimos). No modifica V1-V5.
alter table bonos add column precio_centimos integer;
update bonos
set precio_centimos = case tipo
    when 'DIEZ_BANOS' then 2000
    when 'VEINTE_BANOS' then 3500
    else 0
end
where precio_centimos is null;
alter table bonos alter column precio_centimos set not null;
alter table bonos add constraint bonos_precio_centimos_check check (precio_centimos >= 0);

alter table reservas add column importe_centimos integer;
update reservas
set importe_centimos = case
    when modalidad_pago = 'PAGADO_TAQUILLA' then plazas * 300
    else 0
end
where importe_centimos is null;
alter table reservas alter column importe_centimos set not null;
alter table reservas add constraint reservas_importe_centimos_check check (importe_centimos >= 0);
