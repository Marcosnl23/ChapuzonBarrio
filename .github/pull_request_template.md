<!--
  Copia este fichero a .github/pull_request_template.md en tu proyecto.
  GitHub lo usará como texto inicial de cada pull request.
  Aunque trabajes solo, abre una PR por funcionalidad: te obliga a leer
  tu diff en otro formato y deja un historial que un tech lead reconoce.
  Borra estos comentarios al rellenarla.
-->

## Qué cambia

<!-- Una o dos frases. Enlaza la spec que implementa. -->
Implementa specs/NNN-nombre.

## Por qué

<!-- El problema que resuelve, no la solución. -->

## Cómo se ha verificado

<!-- Marca lo que has hecho y deja sin marcar lo que falta.
     Documentar lo que NO has verificado también es criterio. -->
- [ ] Tests de cada criterio de aceptación de la spec (N/N)
- [ ] Prueba de sabotaje sobre las reglas de negocio principales
- [ ] Sin dependencias nuevas (o justificadas abajo)
- [ ] Tests de integración con Testcontainers para lo que toca la base de datos
- [ ] `scripts/verificar.sh` sin bloqueos
- [ ] Pendiente:

## Decisiones

<!-- Decisiones tomadas en esta PR y su ADR, si lo merecen. -->
- 
